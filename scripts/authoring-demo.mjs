import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const base = new URL(process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:8787');
const output = process.argv[2];
let id = 0;
const digest = value => createHash('sha256').update(value).digest('hex');

async function rpc(method, params) {
  const response = await fetch(new URL('/mcp', base), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    signal: AbortSignal.timeout(15000)
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.id, id);
  assert.equal(payload.error, undefined, JSON.stringify(payload.error));
  return payload.result;
}

const call = (name, args) => rpc('tools/call', { name, arguments: args });
const initialized = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'authoring-demo', version: '1.0.0' } });
assert.equal(initialized.protocolVersion, '2025-11-25');
const { tools } = await rpc('tools/list');
for (const name of ['get_asset_template', 'create_asset_draft', 'check_asset', 'patch_asset', 'preview_asset', 'package_asset']) {
  assert.ok(tools.find(tool => tool.name === name)?.outputSchema);
}
const { structuredContent: template } = await call('get_asset_template', { templateId: 'weapon.sword', schemaVersion: '2.0.0' });
assert.equal(template.family.id, 'weapon.sword');

const { structuredContent: draft } = await call('create_asset_draft', {
  templateId: 'weapon.sword', schemaVersion: '2.0.0',
  overrides: {
    id: 'oathlight-sword', name: 'Oathlight sword', description: 'A violet-steel fantasy sword with a sunburst guard mark.',
    identity: { race: 'elf' }, style: { profile: 'anime-cel-01', version: '1.0.0' },
    palette: { outline: '#2C2540', metal: '#8485AF', shadow: '#524D79', highlight: '#E5E8FC', trim: '#F0B887', gem: '#66D9CE' },
    parameters: { bladeWidth: 28, guardWidth: 80, ornament: 'runes' }, sizeProfile: 'world-sprite'
  }
});
assert.equal(draft.valid, true);
const { asset } = draft;
asset.views.front.layers.push({
  id: 'guard_sunburst', role: 'decals', decalZone: 'guard_emblem',
  shapes: [{ type: 'polygon', points: [128, 164, 133, 170, 128, 176, 123, 170], fill: 'oath_glow', stroke: 'outline', strokeWidth: 1.5 }]
});

const failed = await call('check_asset', { asset });
assert.equal(failed.isError, true);
const repair = failed.structuredContent.errors.find(issue => issue.code === 'palette_reference');
assert.equal(repair.pointer, '/views/front/layers/0/shapes/0/fill');
const repaired = await call('patch_asset', { asset, operations: [{ op: 'replace', path: repair.pointer, value: 'gem' }] });
assert.equal(repaired.isError, false, JSON.stringify(repaired.structuredContent));
assert.equal(repaired.structuredContent.valid, true);
assert.equal(asset.views.front.layers[0].shapes[0].fill, 'oath_glow');
const candidate = repaired.structuredContent.asset;

const { structuredContent: preview } = await call('preview_asset', { asset: candidate });
assert.equal(preview.visualReviewPerformed, false);
assert.match(preview.svg, /clip-path="url\(#oathlight-sword-front-decal-guard_sunburst\)"/);
const { structuredContent: compact } = await call('package_asset', { asset: candidate, format: 'manifest' });
const { structuredContent: complete } = await call('package_asset', { asset: candidate });
assert.equal(compact.savedToGitHub, false);
assert.equal(compact.packageSha256, complete.packageSha256);
assert.equal(complete.files.length, 3);
for (const { path, content, ...file } of complete.files) {
  assert.match(path, /^art\/source\/oathlight-sword\/(definition\.json|manifest\.json|front\.svg)$/);
  assert.equal(file.sha256, digest(content));
  assert.equal(file.bytes, Buffer.byteLength(content));
  assert.deepEqual(compact.files.find(item => item.path === path), { path, ...file });
  if (output) {
    const destination = join(output, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, content);
  }
}
const packagedSvg = complete.files.find(file => file.path.endsWith('front.svg')).content;
assert.equal(packagedSvg, preview.svg + '\n');
console.log(JSON.stringify({ protocol: initialized.protocolVersion, tools: tools.length, repair: repair.pointer,
  assetId: complete.assetId, packageSha256: complete.packageSha256, files: compact.files,
  visualReviewPerformed: preview.visualReviewPerformed, savedToGitHub: complete.savedToGitHub }, null, 2));
