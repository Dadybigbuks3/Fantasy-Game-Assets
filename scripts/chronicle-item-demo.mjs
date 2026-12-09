// Exercise the synthetic Chronicle adapter against the unchanged C3 Worker MCP tools.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { illustrateSyntheticItem, SAMPLE_CARD, SYNTHETIC_CAMPAIGN } from '../integrations/chronicle-item.mjs';
import { decoy, mockChronicle, turns } from '../tests/fixtures/c4/campaign.mjs';
import { handle } from '../src/worker.mjs';

export function companionFixture({ calls, outbound, baseURL }) {
  let id = 0;
  async function call(name, args) {
    calls.push(name);
    outbound.push(structuredClone(args));
    const messageId = ++id;
    const request = new Request(new URL('/mcp', baseURL ?? 'http://fixture.test'), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: messageId, method: 'tools/call', params: { name, arguments: args } }),
      signal: AbortSignal.timeout(5000)
    });
    const response = baseURL ? await fetch(request) : await handle(request);
    if (!response.ok) throw new Error('Companion MCP request failed.');
    const rpc = await response.json();
    if (rpc.id !== messageId || rpc.error) throw new Error('Companion MCP reply was invalid.');
    return rpc.result;
  }
  return {
    validate_scene_brief: args => call('validate_scene_brief', args),
    render_scene_brief: args => call('render_scene_brief', args)
  };
}

export async function replay({ illustrations, baseURL }) {
  const calls = [];
  const outbound = [];
  const companion = companionFixture({ calls, outbound, baseURL });
  const story = [];
  const receipts = [];
  const times = [];

  for (const frame of turns) {
    const start = performance.now();
    story.push({ revision: frame.revision, elapsedMinutes: frame.elapsedMinutes ?? story.at(-1)?.elapsedMinutes ?? 0, narration: frame.narration });
    if (illustrations) {
      const firstCall = calls.length;
      const receipt = await illustrateSyntheticItem({
        campaignId: SYNTHETIC_CAMPAIGN, event: frame.event, cardId: frame.cardId ?? SAMPLE_CARD,
        revealEnabled: true, confirmedRevision: frame.revision
      }, { chronicle: mockChronicle(frame, calls), companion });
      receipts.push({ turn: story.length, receipt, calls: calls.slice(firstCall) });
    }
    times.push(performance.now() - start);
  }
  return { story, receipts, times, calls, outbound };
}

function summarize(result) {
  return {
    turns: result.story.length,
    elapsedMs: Number(result.times.reduce((total, ms) => total + ms, 0).toFixed(2)),
    revision: result.story.at(-1).revision,
    fictionalMinutes: result.story.at(-1).elapsedMinutes,
    chronicleReads: result.calls.filter(method => ['get_state', 'prepare_turn', 'get_cards'].includes(method)).length,
    chronicleWrites: result.calls.filter(method => method === 'commit_turn').length,
    companionCalls: result.outbound.length,
    illustrationTurns: result.receipts.filter(entry => entry.receipt.status === 'png_payload')
      .map(({ turn, calls }) => ({ turn, elapsedMs: Number(result.times[turn - 1].toFixed(2)), calls }))
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baseURL = process.env.SMOKE_BASE_URL;
  if (baseURL && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(baseURL).hostname)) {
    throw new Error('Run the synthetic replay against a local Worker.');
  }
  const control = await replay({ illustrations: false, baseURL });
  const illustrated = await replay({ illustrations: true, baseURL });
  assert.deepEqual(control.story, illustrated.story);
  assert.doesNotMatch(JSON.stringify([illustrated.outbound, illustrated.receipts]), new RegExp(decoy));
  assert.ok(!illustrated.calls.includes('commit_turn'));
  assert.deepEqual(illustrated.receipts.filter(entry => entry.receipt.status === 'png_payload').map(entry => entry.turn), [4, 6]);
  console.log(JSON.stringify({
    control: summarize(control), illustrated: summarize(illustrated), narrationMatchedControl: true,
    inlineDisplayVerified: false
  }, null, 2));
}
