import { renderBriefSvg, SCENE_BRIEF_MAX_BYTES, SCENE_BRIEF_VERSION, SCENE_OUTPUTS, validatePublicSceneBrief } from './scene-brief.mjs';
import { SCENE_RASTER } from './static-assets.mjs';
import { has, isObject } from './primitives.mjs';

const PNG_PATH = '/api/scenes/sample.png';
const encoder = new TextEncoder();

export function sceneCapabilities() {
  return {
    sceneVersion: SCENE_BRIEF_VERSION,
    privacy: 'transient',
    publicScope: 'generic-sample',
    limits: { briefBytes: SCENE_BRIEF_MAX_BYTES, items: 1, maxPixels: 512 * 512 },
    adapters: ['svg_source', 'browser_png', 'mcp_png', 'approved_static_image', 'unavailable'],
    mcpPngScope: 'pinned-small-parchment-sample',
    chatInlineImageVerified: false,
    serverRasterization: false
  };
}

export function samplePng() {
  return Uint8Array.from(atob(SCENE_RASTER.base64), char => char.charCodeAt(0));
}

export function sceneRequest(body, kind) {
  const allowed = kind === 'render' ? ['brief', 'adapter'] : ['brief'];
  if (!isObject(body) || !Object.keys(body).includes('brief') ||
      Object.keys(body).some(key => !allowed.includes(key))) {
    return { valid: false, errors: [{ code: 'scene_request_fields', path: '$', message: 'Use a scene brief and only the fields for this operation.' }] };
  }
  return { valid: true, brief: body.brief, requestedAdapter: has(body, 'adapter') ? body.adapter : 'svg_source' };
}

export async function renderPublicScene(body, { origin, transport }) {
  const request = sceneRequest(body, 'render');
  if (!request.valid) return { result: request };
  const { brief, requestedAdapter } = request;
  const validation = validatePublicSceneBrief(brief);
  if (!validation.valid) return { result: validation };
  if (!SCENE_OUTPUTS.includes(requestedAdapter)) {
    return { result: { valid: false, errors: [{ code: 'unknown_scene_adapter', path: '$.adapter', message: 'Choose an advertised image output adapter.' }] } };
  }

  const { svg, width, height } = renderBriefSvg(brief);
  const result = {
    valid: true, errors: [], sceneVersion: SCENE_BRIEF_VERSION, privacy: 'transient',
    width, height, requestedAdapter, imageDisplayedInChat: false, visualReviewPerformed: false
  };
  if (requestedAdapter === 'svg_source' || requestedAdapter === 'browser_png') {
    return { result: { ...result, adapter: requestedAdapter, contentType: 'image/svg+xml', svg } };
  }

  const sampleProfile = brief.composition.backdrop === 'parchment' && brief.composition.resolution === 'small';
  const svgHash = sampleProfile ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(svg))),
    byte => byte.toString(16).padStart(2, '0')).join('') : '';
  if (svgHash === SCENE_RASTER.svgSha256) {
    if (requestedAdapter === 'approved_static_image') {
      return { result: { ...result, adapter: requestedAdapter, contentType: 'image/png', imageUrl: origin + PNG_PATH } };
    }
    if (transport === 'mcp') {
      return {
        result: { ...result, adapter: requestedAdapter, contentType: 'image/png' },
        image: { type: 'image', mimeType: 'image/png', data: SCENE_RASTER.base64 }
      };
    }
  }
  return {
    result: { ...result, adapter: 'unavailable', contentType: 'image/svg+xml', svg,
      fallback: { adapter: 'svg_source', reason: sampleProfile && transport !== 'mcp' && requestedAdapter === 'mcp_png'
        ? 'Request the image block through MCP, or use the approved static sample.'
        : 'Use the browser renderer for this backdrop or resolution.' } }
  };
}
