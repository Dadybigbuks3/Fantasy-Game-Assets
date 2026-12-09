import assert from 'node:assert/strict';
import test from 'node:test';
import { illustrateSyntheticItem, SAMPLE_CARD, SYNTHETIC_CAMPAIGN } from '../integrations/chronicle-item.mjs';
import { sampleSceneBrief } from '../src/scene-brief.mjs';
import { companionFixture, replay } from '../scripts/chronicle-item-demo.mjs';
import { decoy, mockChronicle } from './fixtures/c4/campaign.mjs';

const explicit = { campaignId: SYNTHETIC_CAMPAIGN, cardId: SAMPLE_CARD, event: 'explicit' };
const visible = { revision: 12, visible: true };

function ports(frame = visible) {
  const calls = [];
  const outbound = [];
  return { calls, outbound, chronicle: mockChronicle(frame, calls), companion: companionFixture({ calls, outbound }) };
}

test('the ten-turn illustrated replay preserves narration, time and revision and emits only two approved PNGs', async () => {
  const control = await replay({ illustrations: false });
  const illustrated = await replay({ illustrations: true });
  assert.deepEqual(illustrated.story, control.story);
  assert.equal(control.story.length, 10);
  assert.equal(control.story.at(-1).revision, 14);
  assert.equal(control.story.at(-1).elapsedMinutes, 4);
  assert.deepEqual(control.calls, []);
  const pngs = illustrated.receipts.filter(({ receipt }) => receipt.status === 'png_payload');
  assert.deepEqual(pngs.map(({ turn }) => turn), [4, 6]);
  assert.equal(pngs[0].receipt.image.data, pngs[1].receipt.image.data);
  for (const { receipt, calls } of pngs) {
    assert.equal(receipt.image.mimeType, 'image/png');
    assert.equal(receipt.inlineDisplayVerified, false);
    assert.deepEqual(calls, ['get_state', 'prepare_turn', 'get_cards', 'validate_scene_brief', 'render_scene_brief', 'get_state']);
  }
  assert.equal(illustrated.receipts[1].receipt.reason, 'item_not_visible');
  assert.equal(illustrated.receipts[6].receipt.reason, 'no_illustration_requested');
  assert.equal(illustrated.receipts[8].receipt.reason, 'no_approved_art');
  assert.equal(illustrated.calls.filter(method => method === 'get_state' || method === 'prepare_turn' || method === 'get_cards').length, 10);
  assert.equal(illustrated.calls.includes('commit_turn'), false);
  assert.deepEqual(illustrated.outbound, [
    { brief: sampleSceneBrief() }, { brief: sampleSceneBrief(), adapter: 'mcp_png' },
    { brief: sampleSceneBrief() }, { brief: sampleSceneBrief(), adapter: 'mcp_png' }
  ]);
  assert.doesNotMatch(JSON.stringify([illustrated.receipts, illustrated.outbound, illustrated.story]),
    new RegExp(`${decoy}|${SYNTHETIC_CAMPAIGN}|${SAMPLE_CARD}`));
});

test('synthetic gate, unsupported items and disabled triggers make zero tool calls', async () => {
  for (const [request, reason] of [
    [{ ...explicit, campaignId: 'different-campaign' }, 'synthetic_only'],
    [{ ...explicit, cardId: 'visible-unregistered-shield' }, 'no_approved_art'],
    [{ ...explicit, event: 'confirmed_reveal', confirmedRevision: 12, revealEnabled: false }, 'trigger_not_confirmed'],
    [{ ...explicit, event: 'hypothetical' }, 'no_illustration_requested']
  ]) {
    const access = ports();
    assert.equal((await illustrateSyntheticItem(request, access)).reason, reason);
    assert.deepEqual(access.calls, []);
  }
});

test('narrator-only or unapproved card matches stop before sending a scene brief', async () => {
  for (const fields of [{ visibility: 'narrator' }, { visibility: undefined }, { approvedAppearance: 'other' }, { kind: 'character' }]) {
    const access = ports();
    const read = access.chronicle.get_cards;
    access.chronicle.get_cards = async args => {
      const result = await read(args);
      return { ...result, cards: [{ ...result.cards[0], ...fields, description: decoy }] };
    };
    const receipt = await illustrateSyntheticItem(explicit, access);
    assert.deepEqual(receipt, { status: 'narration_only', reason: 'no_approved_art', inlineDisplayVerified: false });
    assert.deepEqual(access.calls, ['get_state', 'prepare_turn', 'get_cards']);
    assert.deepEqual(access.outbound, []);
  }
});

test('mixed revision, changed revision and rollback never surface an image of stale state', async () => {
  const missed = ports();
  missed.chronicle.prepare_turn = async () => ({ revision: 11, visibleItemIds: [SAMPLE_CARD] });
  assert.equal((await illustrateSyntheticItem(explicit, missed)).reason, 'stale_context');
  assert.deepEqual(missed.outbound, []);

  const triggered = ports();
  const staleTrigger = { ...explicit, event: 'confirmed_reveal', revealEnabled: true, confirmedRevision: 11 };
  assert.equal((await illustrateSyntheticItem(staleTrigger, triggered)).reason, 'stale_context');
  assert.deepEqual(triggered.calls, ['get_state']);

  const advanced = ports();
  const read = advanced.chronicle.get_state;
  advanced.chronicle.get_state = args => {
    const state = read(args);
    return advanced.calls.includes('render_scene_brief') ? { ...state, revision: 13 } : state;
  };
  assert.deepEqual(await illustrateSyntheticItem(explicit, advanced),
    { status: 'narration_only', reason: 'stale_context', inlineDisplayVerified: false });
  assert.equal(advanced.outbound.length, 2);

  const rolledBack = ports({ revision: 10 });
  assert.equal((await illustrateSyntheticItem(explicit, rolledBack)).reason, 'item_not_visible');
  assert.deepEqual(rolledBack.outbound, []);
});

test('validation, unavailable raster, corrupt PNG and tool errors return truthful fallback', async () => {
  const invalid = ports();
  invalid.companion.validate_scene_brief = async () => ({ isError: true, structuredContent: { valid: false, errors: [decoy] } });
  assert.equal((await illustrateSyntheticItem(explicit, invalid)).reason, 'scene_validation_failed');
  assert.ok(!invalid.calls.includes('render_scene_brief'));

  const unavailable = ports();
  unavailable.companion.render_scene_brief = async () => ({ isError: false, structuredContent: { valid: true, adapter: 'unavailable' } });
  assert.equal((await illustrateSyntheticItem(explicit, unavailable)).reason, 'image_unavailable');

  const wrongPng = ports();
  const render = wrongPng.companion.render_scene_brief;
  wrongPng.companion.render_scene_brief = async args => {
    const result = await render(args);
    return { ...result, content: [{ type: 'image', mimeType: 'image/png', data: Buffer.from(decoy).toString('base64') }] };
  };
  assert.equal((await illustrateSyntheticItem(explicit, wrongPng)).reason, 'image_unavailable');

  const failed = ports();
  failed.chronicle.get_cards = async () => { throw new Error(decoy); };
  assert.deepEqual(await illustrateSyntheticItem(explicit, failed),
    { status: 'narration_only', reason: 'tool_unavailable', inlineDisplayVerified: false });
  assert.deepEqual(failed.outbound, []);
});
