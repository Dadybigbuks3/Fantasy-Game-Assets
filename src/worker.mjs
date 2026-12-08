import { listTemplates, getTemplate, getAssetSchema, createExample, validateAsset, renderAsset, packageAsset } from './core.mjs';
import { zipFiles } from './zip.mjs';
import { STATIC_ASSETS } from './static-assets.mjs';

export const VERSION = '0.1.0';
const MAX_BODY = 192 * 1024;
const SERVER_INSTRUCTIONS = `Fantasy Asset Companion creates code-driven SVG asset packages for fantasy games. First get the relevant template and a draft; edit only supported parameters or structured SVG shapes; run check_asset and correct errors before packaging. Use explicit race and male/female categories for fitted armor. Templates own anchors, canvas and decal regions. No image generation or arbitrary code execution is involved. preview_asset returns SVG source, not a PNG or proof of visual review; use the preview UI or an available renderer for visual inspection. package_asset returns all files plus SHA-256 digests, not a saved GitHub commit. When the user asks to save, use the conversation's authorized GitHub connector or Codex to commit ALL returned files to a named asset branch and verify the commit. Never claim a GitHub write occurred from packaging alone. Respect the target project's import convention. The current starter artwork proves the workflow; passing technical checks does not establish artistic quality.`;

class HttpError extends Error { constructor(status, message, details) { super(message); this.status = status; this.details = details; } }
function json(value, status = 200, extra = {}) { return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } }); }
function securityHeaders(mime) { return { 'Content-Type': mime, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'", 'Cache-Control': 'public, max-age=60' }; }
async function readJson(request) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) throw new HttpError(413, 'Submission exceeds 192 KiB.');
  if (!(request.headers.get('Content-Type') || '').includes('application/json')) throw new HttpError(415, 'Send application/json.');
  const reader = request.body?.getReader(); if (!reader) throw new HttpError(400, 'JSON body required.');
  const chunks = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX_BODY) { await reader.cancel(); throw new HttpError(413, 'Submission exceeds 192 KiB.'); } chunks.push(value); }
  const bytes = new Uint8Array(size); let pos = 0; for (const c of chunks) { bytes.set(c, pos); pos += c.length; }
  try { const result = JSON.parse(new TextDecoder().decode(bytes)); if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error(); return result; }
  catch { throw new HttpError(400, 'A JSON object is required.'); }
}
function assetOf(body) { return body.asset ?? body; }
function requireValid(asset) { const validation = validateAsset(asset); if (!validation.valid) throw new HttpError(422, 'Asset validation failed.', validation); return validation; }
function templateOrThrow(id) { try { const t = getTemplate(id); if (!t) throw new Error(); return t; } catch { throw new HttpError(404, 'Unknown asset template.'); } }
async function digest(text) { const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join(''); }
async function preparedPackage(asset) {
  requireValid(asset); const result = packageAsset(asset);
  const files = await Promise.all(result.files.map(async f => ({ ...f, sha256: await digest(f.content) })));
  return { ...result, files, packageSha256: await digest(files.map(f => `${f.path}\0${f.sha256}`).join('\n')), savedToGitHub: false,
    nextStep: 'Commit all files to the selected game repository with its authenticated GitHub connector or the local CLI. This response has not changed a repository.' };
}
function publishConfigured(env) { return Boolean(env.GITHUB_TOKEN && env.GITHUB_REPOSITORY && env.PUBLISH_TOKEN); }
function projectSetup(env, origin) { return { version: VERSION, schemaVersion: '1.0.0', mcpEndpoint: `${origin}/mcp`,
  github: { configured: publishConfigured(env), mode: publishConfigured(env) ? 'authenticated-server' : 'connector-handoff',
    repository: publishConfigured(env) ? env.GITHUB_REPOSITORY : null,
    explanation: publishConfigured(env) ? 'Repository publishing requires the private publish credential.' : 'Use package_asset with an authenticated GitHub connector or Codex. No repository credential is stored in this public service.' },
  persistence: 'Stateless. Submissions are processed in memory and are not stored by the application.',
  visualQA: 'Technical validation only. Preview SVGs in the browser or an available rendering tool.',
  limits: { requestBytes: MAX_BODY, arbitraryCodeExecution: false },
  workflow: ['get_asset_template', 'create_asset_draft', 'check_asset', 'preview_asset', 'package_asset', 'commit with your authenticated GitHub connection'] }; }

const objectSchema = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const assetSchema = { type: 'object', description: 'Complete declarative asset from create_asset_draft, edited according to get_asset_template. No raw executable code.' };
const templateIds = listTemplates().map(template => template.id);
const definitions = [
  { name: 'list_asset_templates', description: 'List the implemented asset families. Use before choosing a new template.', inputSchema: objectSchema({}) },
  { name: 'get_asset_template', description: 'Get the exact versioned rules, supported SVG shape vocabulary, fit constraints, anchors, example and output convention for one asset family.', inputSchema: objectSchema({ templateId: { type: 'string', enum: templateIds } }, ['templateId']) },
  { name: 'create_asset_draft', description: 'Create a starter recipe for a weapon or fitted armor. Returns validation status and creates no stored files. Modify the returned recipe before validation.', inputSchema: objectSchema({ templateId: { type: 'string', enum: templateIds }, overrides: { type: 'object', description: 'Optional valid identity, race, gender, seed, palette and parameter overrides.' } }, ['templateId']) },
  { name: 'check_asset', description: 'Validate structure, parameter bounds, palettes, required directional views and supported drawing shapes. Returns exact repair locations. Does not score beauty or visual gender cues.', inputSchema: objectSchema({ asset: assetSchema }, ['asset']) },
  { name: 'preview_asset', description: 'Return a sanitized standalone SVG and layout metadata for one view. This is vector source, not a model-visible PNG; use the web studio or a rendering tool for visual review.', inputSchema: objectSchema({ asset: assetSchema, view: { type: 'string', enum: ['front', 'side', 'back', 'left'] }, showAnchors: { type: 'boolean' } }, ['asset']) },
  { name: 'package_asset', description: 'Validate and assemble ALL source, SVG and manifest files with checksums for the selected game repository. Does not write to GitHub. Follow with an authorized GitHub connector/Codex commit when requested.', inputSchema: objectSchema({ asset: assetSchema }, ['asset']) },
  { name: 'get_project_setup', description: 'Explain the deployed version, endpoint, implemented workflow and GitHub handoff status. Use to configure a client or understand publishing.', inputSchema: objectSchema({}) }
].map(t => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

async function callTool(name, args, env, origin) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new HttpError(400, 'Tool arguments must be an object.');
  switch (name) {
    case 'list_asset_templates': return { templates: listTemplates(), version: VERSION };
    case 'get_asset_template': return { template: templateOrThrow(args.templateId), assetSchema: getAssetSchema(), example: createExample(args.templateId) };
    case 'create_asset_draft': { templateOrThrow(args.templateId); const asset = createExample(args.templateId, args.overrides || {}); return { asset, ...validateAsset(asset) }; }
    case 'check_asset': return validateAsset(args.asset);
    case 'preview_asset': {
      requireValid(args.asset); const view = args.view || 'front';
      const svg = renderAsset(args.asset, view, { showAnchors: Boolean(args.showAnchors) });
      return { assetId: args.asset.id, view, mimeType: 'image/svg+xml', svg, visualReviewPerformed: false,
        guidance: 'Render the SVG at game size for visual review. The model has received source, not a raster image.' };
    }
    case 'package_asset': return preparedPackage(args.asset);
    case 'get_project_setup': return projectSetup(env, origin);
    default: throw new HttpError(404, 'Unknown tool.');
  }
}
async function handleMcp(request, env, origin) {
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
    case 'tools/list': return result({ tools: definitions });
    case 'tools/call': {
      try { const value = await callTool(msg.params?.name, msg.params?.arguments || {}, env, origin);
        return result({ content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value, isError: value.valid === false }); }
      catch (e) { return result({ content: [{ type: 'text', text: JSON.stringify({ error: e.message, details: e.details || null }) }], isError: true }); }
    }
    default: return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found.' } });
  }
}

async function githubRequest(env, path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}${path}`, { method,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'User-Agent': 'Fantasy-Asset-Companion', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  let data; try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new HttpError(response.status === 409 || response.status === 422 ? 409 : 502, `GitHub rejected the operation (${response.status}): ${data.message || 'Request failed'}`);
  return data;
}
async function publishAsset(request, body, env) {
  if (!publishConfigured(env)) throw new HttpError(503, 'Direct publishing is not configured. Export a package and use your authenticated GitHub connector or Codex.');
  if (request.headers.get('Authorization') !== `Bearer ${env.PUBLISH_TOKEN}`) throw new HttpError(401, 'A private publishing credential is required.');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.GITHUB_REPOSITORY)) throw new HttpError(503, 'Repository configuration is invalid.');
  const asset = body.asset; requireValid(asset);
  if (!/^[a-f0-9]{40}$/.test(body.baseSha || '')) throw new HttpError(400, 'Supply the 40-character baseSha of the repository revision used for this change.');
  const branch = body.branch || `assets/${asset.id}-${body.baseSha.slice(0, 7)}`;
  if (!/^assets\/[a-z0-9][a-z0-9/-]{0,100}$/.test(branch) || branch.includes('//') || branch.endsWith('/')) throw new HttpError(400, 'Publishing is restricted to a new assets/ branch.');
  const repo = await githubRequest(env, '');
  const base = await githubRequest(env, `/git/ref/heads/${encodeURIComponent(repo.default_branch)}`);
  if (base.object.sha !== body.baseSha) throw new HttpError(409, 'The repository changed. Read its current revision and revalidate before publishing.');
  const source = await githubRequest(env, `/git/commits/${body.baseSha}`);
  const pkg = await preparedPackage(asset);
  const tree = await githubRequest(env, '/git/trees', 'POST', { base_tree: source.tree.sha, tree: pkg.files.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.content })) });
  const commit = await githubRequest(env, '/git/commits', 'POST', { message: `Add ${asset.name} asset package`, tree: tree.sha, parents: [body.baseSha] });
  await githubRequest(env, '/git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: commit.sha });
  return { savedToGitHub: true, repository: env.GITHUB_REPOSITORY, branch, commitSha: commit.sha, commitUrl: commit.html_url, packageSha256: pkg.packageSha256, merged: false };
}

export async function handle(request, env = {}) {
  const url = new URL(request.url), origin = url.origin, path = url.pathname;
  try {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'GET, HEAD, POST, OPTIONS', 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
    const requestedOrigin = request.headers.get('Origin');
    if (requestedOrigin && requestedOrigin !== origin && request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(403, 'Cross-origin submissions are not accepted.');
    if (path === '/mcp') return await handleMcp(request, env, origin);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (path === '/api/status' || path === '/health') return json(projectSetup(env, origin));
      if (path === '/api/templates') return json({ version: VERSION, templates: listTemplates() });
      if (path === '/api/schema') return json(getAssetSchema());
      if (path.startsWith('/api/templates/')) { const id = decodeURIComponent(path.slice('/api/templates/'.length)); return json({ template: templateOrThrow(id), example: createExample(id) }); }
      const file = STATIC_ASSETS[path === '/' ? '/index.html' : path];
      if (file) return new Response(request.method === 'HEAD' ? null : file.content, { headers: securityHeaders(file.mimeType) });
      throw new HttpError(404, 'Not found.');
    }
    if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    const body = await readJson(request);
    switch (path) {
      case '/api/draft': { templateOrThrow(body.templateId); const asset = createExample(body.templateId, body.overrides || {}); return json({ asset, ...validateAsset(asset) }); }
      case '/api/validate': return json(validateAsset(assetOf(body)));
      case '/api/render': { const asset = assetOf(body); requireValid(asset); return new Response(renderAsset(asset, body.view || 'front', { showAnchors: Boolean(body.showAnchors) }), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } }); }
      case '/api/package': return json(await preparedPackage(assetOf(body)));
      case '/api/package.zip': { const pkg = await preparedPackage(assetOf(body)); return new Response(zipFiles(pkg.files), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${pkg.assetId}.zip"`, 'Cache-Control': 'no-store' } }); }
      case '/api/github/publish': return json(await publishAsset(request, body, env));
      default: throw new HttpError(404, 'Not found.');
    }
  } catch (e) { return json({ error: e.message || 'Request failed.', ...(e.details ? { details: e.details } : {}) }, e.status || 400); }
}
export default { fetch: handle };
