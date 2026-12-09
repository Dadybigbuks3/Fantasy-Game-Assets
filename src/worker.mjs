import { listTemplates, getTemplate, SCHEMA_VERSION } from './core.mjs';
import { assetSchemaFor, checkAsset, createAssetDraft, packageAsset, patchAsset, renderAsset as renderRecipe, SUPPORTED_ASSET_SCHEMAS, withRepairHints } from './authoring.mjs';
import { ASSET_SCHEMA_V2, getFamily } from './registry.mjs';
import { TOOL_CONTRACT_VERSION, toolDefinitions } from './mcp-tools.mjs';
import { zipFiles } from './zip.mjs';
import { STATIC_ASSETS } from './static-assets.mjs';
import { appearanceLockDraftSchema, publicSceneSchema, renderBriefSvg, SCENE_BRIEF_MAX_BYTES, validatePublicSceneBrief, validateVisibleSceneBrief } from './scene-brief.mjs';
import { renderPublicScene, samplePng, sceneCapabilities, sceneRequest } from './scene-delivery.mjs';
import { checkPrivateSceneAccess } from './scene-access.mjs';

export const VERSION = '0.1.1';
const MAX_BODY = 192 * 1024;
const MAX_SCENE_BODY = SCENE_BRIEF_MAX_BYTES + 512;
const PRIVATE_SCENE_PATH = '/api/private/scenes/render';
const PRIVATE_CACHE = { 'Cache-Control': 'private, no-store' };
const SERVER_INSTRUCTIONS = 'Get a template and create a v1 or v2 draft. Check the recipe, repair it with patch_asset, and render it for human review. Package the exact validated recipe. A separate authorized GitHub connector can commit every file to a review branch and verify the committed checksums.';

class HttpError extends Error { constructor(status, message, details) { super(message); this.status = status; this.details = details; } }
function json(value, status = 200, extra = {}) { return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } }); }
function securityHeaders(mime) { return { 'Content-Type': mime, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'", 'Cache-Control': 'public, max-age=60' }; }
async function readJson(request, limit = MAX_BODY) {
  const limitMessage = limit === MAX_BODY ? 'Submission exceeds 192 KiB.' : 'Scene request exceeds 4608 bytes.';
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > limit) throw new HttpError(413, limitMessage);
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') throw new HttpError(415, 'Send application/json.');
  const reader = request.body?.getReader(); if (!reader) throw new HttpError(400, 'JSON body required.');
  const chunks = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > limit) { await reader.cancel(); throw new HttpError(413, limitMessage); } chunks.push(value); }
  const bytes = new Uint8Array(size); let pos = 0; for (const c of chunks) { bytes.set(c, pos); pos += c.length; }
  try { const result = JSON.parse(new TextDecoder().decode(bytes)); if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error(); return result; }
  catch { throw new HttpError(400, 'A JSON object is required.'); }
}
function renderAsset(asset, view, options) {
  try { return renderRecipe(asset, view, options); }
  catch (error) {
    if (error.validation) throw new HttpError(422, 'Asset validation failed.', withRepairHints(error.validation, asset));
    throw error;
  }
}

function assetOf(body) { return body.asset ?? body; }
function templateOrThrow(id) { try { const t = getTemplate(id); if (!t) throw new Error(); return t; } catch { throw new HttpError(404, 'Unknown asset template.'); } }
const encoder = new TextEncoder();
async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
async function preparedPackage(asset, format = 'files') {
  if (!['files', 'manifest'].includes(format)) throw new HttpError(400, 'Use package format files or manifest.');
  let result;
  try { result = packageAsset(asset); }
  catch (error) {
    if (error.validation) throw new HttpError(422, 'Asset validation failed.', withRepairHints(error.validation, asset));
    throw error;
  }
  const files = await Promise.all(result.files.map(async ({ content, ...file }) => {
    const bytes = encoder.encode(content);
    return { ...file, bytes: bytes.length, sha256: await digest(bytes), ...(format === 'files' ? { content } : {}) };
  }));
  const { manifest } = result;
  const dependencies = {
    recipeSchema: manifest.schemaVersion, generatorVersion: manifest.generatorVersion,
    family: manifest.family ?? { id: manifest.template, generatorVersion: manifest.generatorVersion },
    ...(manifest.style ? { style: manifest.style, sizeProfile: manifest.sizeProfile } : {})
  };
  return {
    ...result, files, validation: withRepairHints(result.validation, asset), dependencies, format,
    packageSha256: await digest(files.map(file => `${file.path}\0${file.sha256}`).join('\n')),
    savedToGitHub: false,
    nextStep: 'Use an authenticated GitHub connector or Codex to commit the complete package to an asset review branch. Verify all file digests from the resulting commit.'
  };
}

function draftFor(templateId, version = SCHEMA_VERSION, overrides) {
  templateOrThrow(templateId);
  if (!SUPPORTED_ASSET_SCHEMAS.includes(version)) throw new HttpError(400, 'Use schemaVersion 1.0.0 or 2.0.0.');
  const asset = createAssetDraft(templateId, version, overrides);
  return { asset, ...checkAsset(asset) };
}

function templateFor(templateId, version = SCHEMA_VERSION) {
  const template = templateOrThrow(templateId);
  const { asset: example } = draftFor(templateId, version);
  return { template, example, assetSchema: assetSchemaFor(version), ...(version === ASSET_SCHEMA_V2 ? { family: getFamily(example.family) } : {}) };
}
const PUBLISH_DISABLED = 'Direct publishing is disabled. Export a package and use your authenticated GitHub connector or Codex.';
function projectSetup(origin, env) { return { version: VERSION,
  ...(/^[0-9a-f]{40}$/.test(env.RELEASE_SHA || '') ? { releaseSha: env.RELEASE_SHA } : {}), schemaVersion: SCHEMA_VERSION, supportedAssetSchemas: SUPPORTED_ASSET_SCHEMAS, toolContractVersion: TOOL_CONTRACT_VERSION, mcpEndpoint: `${origin}/mcp`,
  github: { configured: false, mode: 'connector-handoff', repository: null, explanation: PUBLISH_DISABLED },
  persistence: 'Stateless. Submissions are processed in memory and are not stored by the application.',
  visualQA: 'Technical validation only. Preview SVGs in the browser or an available rendering tool.',
  limits: { requestBytes: MAX_BODY, arbitraryCodeExecution: false },
  workflow: ['get_asset_template', 'create_asset_draft', 'check_asset', 'patch_asset', 'preview_asset', 'package_asset', 'commit with your authenticated GitHub connection'] }; }

function sceneImageHeaders(type, cache = {}) {
  return {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; sandbox", ...cache
  };
}

function validateScene(body, validator) {
  const input = sceneRequest(body, 'validate');
  return input.valid ? validator(input.brief) : input;
}

async function privateScene(request, env) {
  const access = await checkPrivateSceneAccess(request, env);
  if (!access.authorized) return json({ error: access.message }, access.status, PRIVATE_CACHE);
  const body = await readJson(request, MAX_SCENE_BODY);
  const report = validateScene(body, validateVisibleSceneBrief);
  if (!report.valid) return json(report, 422, PRIVATE_CACHE);
  const { svg } = renderBriefSvg(body.brief);
  return new Response(svg, { headers: sceneImageHeaders('image/svg+xml; charset=utf-8', PRIVATE_CACHE) });
}

async function callTool(name, args, origin, env) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new HttpError(400, 'Tool arguments must be an object.');
  switch (name) {
    case 'list_asset_templates': return { templates: listTemplates(), version: VERSION };
    case 'get_asset_template': return templateFor(args.templateId, args.schemaVersion);
    case 'create_asset_draft': return draftFor(args.templateId, args.schemaVersion, args.overrides);
    case 'check_asset': return checkAsset(args.asset);
    case 'patch_asset': return patchAsset(args.asset, args.operations);
    case 'preview_asset': {
      const view = args.view ?? 'front';
      const svg = renderAsset(args.asset, view, { showAnchors: Boolean(args.showAnchors) });
      return { assetId: args.asset.id, view, mimeType: 'image/svg+xml', svg, visualReviewPerformed: false,
        guidance: 'Render the SVG at game size for visual review. The model has received source, not a raster image.' };
    }
    case 'package_asset': return preparedPackage(args.asset, args.format);
    case 'get_project_setup': return projectSetup(origin, env);
    case 'get_scene_capabilities': {
      if (Object.keys(args).length) throw new HttpError(400, 'This tool accepts no arguments.');
      return sceneCapabilities();
    }
    case 'validate_scene_brief': return validateScene(args, validatePublicSceneBrief);
    case 'render_scene_brief': return renderPublicScene(args, { origin, transport: 'mcp' });
    default: throw new HttpError(404, 'Unknown tool.');
  }
}
async function handleMcp(request, origin, env) {
  if (request.method === 'GET') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.method === 'DELETE') return new Response(null, { status: 204 });
  if (request.method !== 'POST') throw new HttpError(405, 'Use POST for stateless MCP.');
  const msg = await readJson(request), id = msg.id ?? null;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return json({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC request.' } }, 400);
  if (msg.method.startsWith('notifications/')) return new Response(null, { status: 202 });
  const result = value => json({ jsonrpc: '2.0', id, result: value });
  switch (msg.method) {
    case 'initialize': return result({ protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(msg.params?.protocolVersion) ? msg.params.protocolVersion : '2025-06-18',
      capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'fantasy-asset-companion', title: 'Fantasy Asset Companion', version: VERSION }, instructions: SERVER_INSTRUCTIONS });
    case 'ping': return result({});
    case 'tools/list': return result({ tools: toolDefinitions });
    case 'tools/call': {
      try {
        const name = msg.params?.name;
        const reply = await callTool(name, msg.params?.arguments ?? {}, origin, env);
        const value = name === 'render_scene_brief' ? reply.result : reply;
        const content = [{ type: 'text', text: JSON.stringify(value) }];
        if (name === 'render_scene_brief' && reply.image) content.push(reply.image);
        return result({ content, structuredContent: value, isError: value.valid === false });
      }
      catch (e) { return result({ content: [{ type: 'text', text: JSON.stringify({ error: e.message, details: e.details || null }) }], isError: true }); }
    }
    default: return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found.' } });
  }
}

export async function handle(request, env = {}) {
  const url = new URL(request.url), origin = url.origin, path = url.pathname;
  const privatePath = path === PRIVATE_SCENE_PATH;
  const publicScenePath = path.startsWith('/api/scenes/');
  try {
    const requestedOrigin = request.headers.get('Origin');
    if ((privatePath || publicScenePath) && requestedOrigin && requestedOrigin !== origin) throw new HttpError(403, 'Cross-origin scene requests are not accepted.');
    if (privatePath) {
      if (request.method === 'POST') return await privateScene(request, env);
      throw new HttpError(404, 'Not found.');
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'GET, HEAD, POST, OPTIONS', 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
    if (requestedOrigin && requestedOrigin !== origin && request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(403, 'Cross-origin submissions are not accepted.');
    if (path === '/mcp') return await handleMcp(request, origin, env);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (path === '/api/status' || path === '/health') return json(projectSetup(origin, env));
      if (path === '/api/templates') return json({ version: VERSION, templates: listTemplates() });
      if (path === '/api/schema') return json(assetSchemaFor(url.searchParams.get('version')));
      if (path === '/api/scenes/capabilities') return json(sceneCapabilities());
      if (path === '/api/scenes/schema') return json(publicSceneSchema());
      if (path === '/api/scenes/appearance-lock-schema') return json(appearanceLockDraftSchema());
      if (path === '/api/scenes/sample.png') {
        return new Response(request.method === 'HEAD' ? null : samplePng(), { headers: sceneImageHeaders('image/png') });
      }
      if (path.startsWith('/api/templates/')) { const id = decodeURIComponent(path.slice('/api/templates/'.length)); const version = url.searchParams.get('version');
        if (version !== null) return json(templateFor(id, version));
        const { template, example } = templateFor(id);
        return json({ template, example }); }
      const file = STATIC_ASSETS[path === '/' ? '/index.html' : path];
      if (file) return new Response(request.method === 'HEAD' ? null : file.content, { headers: securityHeaders(file.mimeType) });
      throw new HttpError(404, 'Not found.');
    }
    if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    if (path === '/api/github/publish') throw new HttpError(503, PUBLISH_DISABLED);
    const body = await readJson(request, publicScenePath ? MAX_SCENE_BODY : MAX_BODY);
    switch (path) {
      case '/api/scenes/validate': {
        const report = validateScene(body, validatePublicSceneBrief);
        return json(report, report.valid ? 200 : 422);
      }
      case '/api/scenes/render': {
        const { result } = await renderPublicScene(body, { origin, transport: 'http' });
        return json(result, result.valid ? 200 : 422);
      }
      case '/api/draft': return json(draftFor(body.templateId, body.schemaVersion, body.overrides));
      case '/api/validate': return json(checkAsset(assetOf(body)));
      case '/api/patch': {
        const patched = patchAsset(body.asset, body.operations);
        return json(patched, patched.applied ? 200 : 400);
      }
      case '/api/render': { const asset = assetOf(body); return new Response(renderAsset(asset, body.view ?? 'front', { showAnchors: Boolean(body.showAnchors) }), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } }); }
      case '/api/package': return json(await preparedPackage(assetOf(body), body.asset ? body.format : undefined));
      case '/api/package.zip': { const pkg = await preparedPackage(assetOf(body)); return new Response(zipFiles(pkg.files), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${pkg.assetId}.zip"`, 'Cache-Control': 'no-store' } }); }
      default: throw new HttpError(404, 'Not found.');
    }
  } catch (e) { return json({ error: e.message || 'Request failed.', ...(e.details ? { details: e.details } : {}) }, e.status || 400, privatePath ? PRIVATE_CACHE : {}); }
}
export default { fetch: handle };
