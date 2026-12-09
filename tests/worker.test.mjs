import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import { handle, VERSION } from '../src/worker.mjs';
import { createExample, MAX_ASSET_BYTES } from '../src/core.mjs';
import { readFixture, starters } from './starter-fixtures.mjs';
import { sampleSceneBrief } from '../src/scene-brief.mjs';

const origin = process.env.SMOKE_BASE_URL || 'http://workshop.test';
const version = process.env.EXPECTED_VERSION || VERSION;
const tools = ['list_asset_templates', 'get_asset_template', 'create_asset_draft', 'check_asset', 'preview_asset', 'package_asset', 'get_project_setup', 'patch_asset', 'get_scene_capabilities', 'validate_scene_brief', 'render_scene_brief'];

function request(path, options) {
  const url = new URL(path, origin);
  return process.env.SMOKE_BASE_URL
    ? fetch(url, { ...options, signal: AbortSignal.timeout(20000) })
    : handle(new Request(url, options));
}
function post(path, value, headers = {}) {
  return request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(value) });
}
async function rpc(method, params) {
  const response = await post('/mcp', { jsonrpc: '2.0', id: 7, method, params }, { Accept: 'application/json, text/event-stream' });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.jsonrpc, '2.0');
  assert.equal(result.id, 7);
  return result;
}
const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
const sha = text => createHash('sha256').update(text).digest('hex');

test('workshop, health, schema, templates, and setup report the expected deployment', async () => {
  const page = await request('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('Content-Security-Policy'), /script-src 'self'/);
  assert.match(await page.text(), /Fantasy Asset Companion/);
  for (const path of ['/health', '/api/status']) {
    const response = await request(path);
    assert.equal(response.status, 200);
    const setup = await response.json();
    assert.equal(setup.version, version);
    if (process.env.EXPECTED_RELEASE_SHA) assert.equal(setup.releaseSha, process.env.EXPECTED_RELEASE_SHA);
    assert.equal(setup.mcpEndpoint, new URL('/mcp', origin).href);
    assert.equal(setup.github.configured, false);
    assert.equal(setup.github.repository, null);
    assert.equal(setup.limits.requestBytes, 192 * 1024);
  }
  const schema = await (await request('/api/schema')).json();
  assert.equal(schema.properties.schemaVersion.const, '1.0.0');
  const catalog = await (await request('/api/templates')).json();
  assert.equal(catalog.version, version);
  assert.equal(catalog.templates.length, 3);
  const template = await (await request('/api/templates/armor.chest')).json();
  assert.deepEqual(template.template.supportedGenders, ['male', 'female']);
  assert.equal((await request('/api/templates/unknown')).status, 404);
});

for (const asset of starters) {
  test(`HTTP reproduces every ${asset.id} file, SHA-256 digest, view and ZIP`, async () => {
    const response = await post('/api/package', { asset });
    assert.equal(response.status, 200);
    const bundle = await response.json();
    assert.equal(bundle.savedToGitHub, false);
    assert.equal(bundle.assetId, asset.id);
    assert.deepEqual(bundle.manifest, JSON.parse(readFixture(`art/source/${asset.id}/manifest.json`)));
    for (const { path, content, sha256 } of bundle.files) {
      assert.equal(content, readFixture(path));
      assert.equal(sha256, sha(content));
    }
    assert.equal(bundle.files.length, 2 + Object.keys(bundle.manifest.views).length);
    assert.equal(bundle.packageSha256, sha(bundle.files.map(file => `${file.path}\0${file.sha256}`).join('\n')));
    for (const view of Object.keys(bundle.manifest.views)) {
      const render = await post('/api/render', { asset, view });
      assert.equal(render.status, 200);
      assert.match(render.headers.get('Content-Type'), /^image\/svg\+xml/);
      assert.match(render.headers.get('Content-Security-Policy'), /sandbox/);
      assert.equal((await render.text()) + '\n', readFixture(`art/source/${asset.id}/${view}.svg`));
    }
    const zip = await post('/api/package.zip', { asset });
    assert.equal(zip.status, 200);
    assert.equal(zip.headers.get('Content-Type'), 'application/zip');
    assert.equal(zip.headers.get('Content-Disposition'), `attachment; filename="${asset.id}.zip"`);
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    assert.deepEqual(Object.keys(files), bundle.files.map(file => file.path));
    for (const { path, sha256 } of bundle.files) assert.equal(sha(strFromU8(files[path])), sha256);
  });
}

test('HTTP handles valid drafts, malformed bodies, invalid assets, and request size limits', async () => {
  const draft = await post('/api/draft', { templateId: 'armor.chest', overrides: { race: 'orc', gender: 'female' } });
  assert.equal(draft.status, 200);
  const { asset, valid } = await draft.json();
  assert.equal(valid, true);
  const accepted = await post('/api/validate', asset);
  assert.equal((await accepted.json()).valid, true);
  delete asset.views.back;
  assert.equal((await (await post('/api/validate', { asset })).json()).valid, false);
  for (const path of ['/api/render', '/api/package', '/api/package.zip']) {
    assert.equal((await post(path, { asset })).status, 422);
  }
  const large = await post('/api/validate', { ...asset, description: 'x'.repeat(MAX_ASSET_BYTES) });
  assert.equal((await large.json()).errors[0].code, 'size_limit');
  const limit = await post('/api/validate', { description: 'x'.repeat(192 * 1024) });
  assert.equal(limit.status, 413);
  const malformed = await request('/api/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
  assert.equal((await post('/api/validate', {}, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('/api/validate', {}, { Origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await post('/api/render', { asset: createExample('weapon.sword'), view: 'left' })).status, 400);
});

test('streamed request overflow is rejected without trusting Content-Length', async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(128 * 1024));
      controller.enqueue(new Uint8Array(65 * 1024));
      controller.close();
    }
  });
  const response = await handle(new Request(origin + '/api/validate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body, duplex: 'half'
  }));
  assert.equal(response.status, 413);
});

test('dormant publisher returns 503 and ignores legacy credentials', async () => {
  assert.equal((await post('/api/github/publish', {})).status, 503);
  const response = await handle(new Request(origin + '/api/github/publish', { method: 'POST' }), {
    GITHUB_TOKEN: 'fixture-only', GITHUB_REPOSITORY: 'fixture/example', PUBLISH_TOKEN: 'fixture-only'
  });
  assert.equal(response.status, 503);
});

test('MCP negotiates the existing protocol and exercises the original plugin tools', async () => {
  const initialized = await rpc('initialize', { protocolVersion: '2025-11-25' });
  assert.equal(initialized.result.protocolVersion, '2025-11-25');
  assert.equal(initialized.result.serverInfo.version, version);
  assert.equal((await post('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  assert.equal((await request('/mcp')).status, 405);
  assert.equal((await rpc('missing')).error.code, -32601);

  const discovered = (await rpc('tools/list')).result.tools;
  assert.deepEqual(discovered.map(tool => tool.name), tools);
  assert.ok(discovered.every(tool => tool.annotations.readOnlyHint && tool.inputSchema.type === 'object'));
  assert.equal((await call('list_asset_templates', {})).structuredContent.templates.length, 3);
  const template = (await call('get_asset_template', { templateId: 'armor.chest' })).structuredContent.template;
  assert.deepEqual(template.optionalViews, ['left']);
  const { asset } = (await call('create_asset_draft', { templateId: 'armor.chest' })).structuredContent;
  assert.equal((await call('check_asset', { asset })).isError, false);
  const preview = await call('preview_asset', { asset, view: 'left', showAnchors: true });
  assert.equal(preview.content[0].type, 'text');
  assert.equal(preview.structuredContent.visualReviewPerformed, false);
  assert.match(preview.structuredContent.svg, /scale\(-1 1\).*data-layer="guides"/);
  const packaged = (await call('package_asset', { asset })).structuredContent;
  assert.equal(packaged.savedToGitHub, false);
  assert.equal(packaged.files.length, 6);
  assert.equal((await call('get_project_setup', {})).structuredContent.github.configured, false);
  delete asset.gender;
  assert.equal((await call('check_asset', { asset })).isError, true);
});

test('existing HTTP and MCP routes compile opted-in v2 assets and keep the general scene renderer internal', async () => {
  const asset = JSON.parse(readFixture('tests/fixtures/v2/armor-definition.json'));
  const schema = await (await request('/api/schema?version=2.0.0')).json();
  assert.equal(schema.properties.schemaVersion.const, '2.0.0');
  const report = await (await post('/api/validate', { asset })).json();
  assert.equal(report.valid, true);
  assert.equal((await call('check_asset', { asset })).structuredContent.valid, true);
  const response = await post('/api/render', { asset, view: 'left' });
  assert.equal(response.status, 200);
  assert.equal((await response.text()) + '\n', readFixture('tests/fixtures/v2/armor-left.svg'));
  const bundle = await (await post('/api/package', { asset })).json();
  assert.deepEqual(bundle.manifest, JSON.parse(readFixture('tests/fixtures/v2/armor-manifest.json')));
  assert.equal(bundle.manifest.identity.gender, 'female');
  assert.equal((await post('/api/v2/scenes/preview', {})).status, 404);
  assert.equal((await request('/api/scenes')).status, 404);
});

test('MCP discovers versioned schemas, repairs an asset, and returns compact or complete packages', async () => {
  const setup = (await call('get_project_setup', {})).structuredContent;
  assert.equal(setup.toolContractVersion, '1.2.0');
  const discovery = (await rpc('tools/list')).result.tools;
  for (const tool of discovery) assert.equal(tool.outputSchema.type, 'object');
  const template = (await call('get_asset_template', { templateId: 'weapon.sword', schemaVersion: '2.0.0' })).structuredContent;
  assert.equal(template.assetSchema.properties.schemaVersion.const, '2.0.0');
  const asset = template.example;
  asset.parameters.bladeWidth = -4;
  const report = (await call('check_asset', { asset })).structuredContent;
  assert.equal(report.valid, false);
  const { pointer } = report.errors.find(issue => issue.code === 'parameter_range');
  const operations = [{ op: 'replace', path: pointer, value: 23 }];
  const patch = await call('patch_asset', { asset, operations });
  assert.equal(patch.isError, false);
  assert.equal(patch.structuredContent.asset.parameters.bladeWidth, 23);
  const onHttp = await post('/api/patch', { asset, operations });
  assert.equal(onHttp.status, 200);
  assert.deepEqual(await onHttp.json(), patch.structuredContent);
  assert.equal((await post('/api/patch', { asset, operations: [{ op: 'remove', path: '/missing' }] })).status, 400);
  const repaired = patch.structuredContent.asset;
  const complete = (await call('package_asset', { asset: repaired })).structuredContent;
  const audit = (await call('package_asset', { asset: repaired, format: 'manifest' })).structuredContent;
  assert.deepEqual(audit.files, complete.files.map(({ content, ...file }) => {
    assert.equal(file.bytes, Buffer.byteLength(content));
    assert.equal(file.sha256, sha(content));
    return file;
  }));
  assert.equal(audit.packageSha256, complete.packageSha256);
  assert.equal(audit.dependencies.family.id, 'weapon.sword');
  assert.equal(audit.savedToGitHub, false);
});

test('public scene HTTP and MCP negotiate real PNG bytes and truthful source fallbacks', async () => {
  const brief = sampleSceneBrief();
  const caps = await (await request('/api/scenes/capabilities')).json();
  assert.equal(caps.chatInlineImageVerified, false);
  assert.equal(caps.serverRasterization, false);
  assert.deepEqual((await call('get_scene_capabilities', {})).structuredContent, caps);
  assert.deepEqual((await call('validate_scene_brief', { brief })).structuredContent, { valid: true, errors: [] });
  assert.equal((await post('/api/scenes/validate', { brief })).status, 200);
  assert.equal((await (await request('/api/scenes/schema')).json()).properties.schemaVersion.const, brief.schemaVersion);
  assert.equal((await (await request('/api/scenes/appearance-lock-schema')).json()).properties.schemaVersion.const, 'appearance-lock/1.0.0');

  const png = await request('/api/scenes/sample.png');
  assert.equal(png.headers.get('Content-Type'), 'image/png');
  assert.equal(png.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(png.headers.get('Cross-Origin-Resource-Policy'), 'same-origin');
  assert.match(png.headers.get('Content-Security-Policy'), /sandbox/);
  const pngBytes = Buffer.from(await png.arrayBuffer());
  assert.deepEqual(pngBytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(sha(pngBytes), JSON.parse(readFixture('tests/fixtures/c3/sample-render.json')).pngSha256);
  const head = await request('/api/scenes/sample.png', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('Content-Type'), 'image/png');

  const imageReply = await call('render_scene_brief', { brief, adapter: 'mcp_png' });
  assert.equal(imageReply.isError, false);
  assert.equal(imageReply.structuredContent.imageDisplayedInChat, false);
  assert.equal(imageReply.structuredContent.visualReviewPerformed, false);
  assert.equal(imageReply.structuredContent.adapter, 'mcp_png');
  assert.deepEqual(imageReply.content[1], { type: 'image', mimeType: 'image/png', data: pngBytes.toString('base64') });
  const staticReply = await call('render_scene_brief', { brief, adapter: 'approved_static_image' });
  assert.equal(staticReply.structuredContent.imageUrl, new URL('/api/scenes/sample.png', origin).href);
  assert.equal(staticReply.content.length, 1);
  const defaultReply = await call('render_scene_brief', { brief });
  assert.equal(defaultReply.structuredContent.adapter, 'svg_source');
  assert.equal(defaultReply.content.length, 1);

  const slate = { ...brief, composition: { ...brief.composition, backdrop: 'slate', resolution: 'standard' } };
  const unavailable = await call('render_scene_brief', { brief: slate, adapter: 'mcp_png' });
  assert.equal(unavailable.structuredContent.adapter, 'unavailable');
  assert.equal(unavailable.structuredContent.fallback.adapter, 'svg_source');
  assert.equal(unavailable.content.length, 1);
  const browser = await (await post('/api/scenes/render', { brief: slate, adapter: 'browser_png' })).json();
  assert.equal(browser.adapter, 'browser_png');
  assert.equal(browser.width, 512);
  assert.match(browser.svg, /^<svg /);
  const httpPng = await (await post('/api/scenes/render', { brief, adapter: 'mcp_png' })).json();
  assert.equal(httpPng.adapter, 'unavailable');
  assert.equal((await post('/api/scenes/render', { brief, adapter: null })).status, 422);
});

test('public scene routes reject oversized, cross-origin and non-public inputs', async () => {
  const brief = sampleSceneBrief();
  const privateBrief = { ...brief, source: { type: 'chronicle' }, visibility: { classification: 'player-visible', visibleOnly: true } };
  const response = await post('/api/scenes/validate', { brief: { ...privateBrief, NARRATOR_FIXTURE: 'PRIVATE_FIXTURE' } });
  assert.equal(response.status, 422);
  assert.doesNotMatch(await response.text(), /NARRATOR_FIXTURE|PRIVATE_FIXTURE/);
  const privateMcp = await call('render_scene_brief', { brief: privateBrief, adapter: 'mcp_png' });
  assert.equal(privateMcp.isError, true);
  assert.equal(privateMcp.content.length, 1);
  assert.equal((await post('/api/scenes/render', { brief, extra: 'a'.repeat(4609) })).status, 413);
  const foreign = { Origin: 'https://foreign.example.test' };
  for (const [path, method] of [['/api/scenes/render', 'OPTIONS'], ['/api/scenes/sample.png', 'GET']]) {
    const denied = await request(path, { method, headers: foreign });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  }
  assert.equal((await post('/api/scenes/render', { brief }, foreign)).status, 403);
  assert.equal((await post('/api/private/scenes/render', { brief: privateBrief })).status, 404);
});
