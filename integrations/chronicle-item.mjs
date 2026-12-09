import { sampleSceneBrief } from '../src/scene-brief.mjs';
import { SCENE_RASTER } from '../src/static-assets.mjs';

export const SYNTHETIC_CAMPAIGN = 'qa-c4-field-sword';
export const SAMPLE_CARD = 'field-sword-display';

const decline = reason => ({ status: 'narration_only', reason, inlineDisplayVerified: false });
const revision = value => Number.isSafeInteger(value) && value > 0;

async function verifiedPng(reply) {
  const result = reply?.structuredContent;
  const image = Array.isArray(reply?.content) && reply.content.find(block => block?.type === 'image');
  if (reply?.isError !== false || result?.valid !== true || result.adapter !== 'mcp_png' ||
      result.contentType !== 'image/png' || result.width !== 256 || result.height !== 256 ||
      image?.mimeType !== 'image/png' || typeof image.data !== 'string' || image.data.length > 12000) return null;

  const bytes = Uint8Array.from(atob(image.data), character => character.charCodeAt(0));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hash === SCENE_RASTER.pngSha256 ? { type: 'image', mimeType: 'image/png', data: image.data } : null;
}

// Offline reference orchestration over normalized synthetic receipts. The caller owns
// narration and progression. This capability accepts three Chronicle reads and no writes.
export async function illustrateSyntheticItem(request, { chronicle, companion }) {
  if (request?.campaignId !== SYNTHETIC_CAMPAIGN) return decline('synthetic_only');
  if (request.event === 'confirmed_reveal') {
    if (request.revealEnabled !== true || !revision(request.confirmedRevision)) return decline('trigger_not_confirmed');
  } else if (request.event !== 'explicit') {
    return decline('no_illustration_requested');
  }
  if (request.cardId !== SAMPLE_CARD) return decline('no_approved_art');

  const scope = { campaign_id: SYNTHETIC_CAMPAIGN };
  const selected = { ...scope, ids: [SAMPLE_CARD] };
  try {
    const state = await chronicle.get_state(scope);
    if (!revision(state?.revision) || (request.event === 'confirmed_reveal' && state.revision !== request.confirmedRevision)) {
      return decline('stale_context');
    }
    const context = await chronicle.prepare_turn({
      ...selected, context_mode: 'routine', card_limit: 1, history_limit: 0
    });
    if (context?.revision !== state.revision) return decline('stale_context');
    if (!Array.isArray(context.visibleItemIds) || !context.visibleItemIds.includes(SAMPLE_CARD)) {
      return decline('item_not_visible');
    }
    const cards = await chronicle.get_cards(selected);
    if (cards?.snapshotRevision !== state.revision) return decline('stale_context');
    const card = Array.isArray(cards.cards) && cards.cards.length === 1 ? cards.cards[0] : null;
    if (card?.id !== SAMPLE_CARD || card.visibility !== 'player' || card.kind !== 'item' ||
        card.approvedAppearance !== 'field-sword') return decline('no_approved_art');

    // Construct outbound data from the public catalogue, never by copying card text or metadata.
    const brief = sampleSceneBrief();
    const validation = await companion.validate_scene_brief({ brief });
    if (validation?.isError !== false || validation.structuredContent?.valid !== true) return decline('scene_validation_failed');
    const rendered = await companion.render_scene_brief({ brief, adapter: 'mcp_png' });
    const image = await verifiedPng(rendered);
    if (!image) return decline('image_unavailable');
    if ((await chronicle.get_state(scope))?.revision !== state.revision) return decline('stale_context');
    return { status: 'png_payload', altText: 'Field sword with a pale steel blade and a green gem in the guard', image, inlineDisplayVerified: false };
  } catch {
    // Tool errors can include privileged context. Only return an established reason code.
    return decline('tool_unavailable');
  }
}
