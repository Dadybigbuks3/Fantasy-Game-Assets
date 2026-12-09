import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { SaxesParser } from 'saxes';
import { handle } from '../src/worker.mjs';
import { appearanceLockDraftSchema, renderBriefSvg, sampleSceneBrief, validatePublicSceneBrief } from '../src/scene-brief.mjs';

const fixture = name => readFileSync(new URL(`./fixtures/c3/${name}`, import.meta.url));
const hash = value => createHash('sha256').update(value).digest('hex');
const privateUrl = 'https://scenes.example.test/api/private/scenes/render';

test('all four scene profiles render deterministic, closed SVG with the requested raster dimensions', () => {
  const manifest = JSON.parse(fixture('sample-render.json'));
  for (const backdrop of ['parchment', 'slate']) {
    for (const [resolution, size] of [['small', 256], ['standard', 512]]) {
      const brief = sampleSceneBrief();
      Object.assign(brief.composition, { backdrop, resolution });
      assert.deepEqual(validatePublicSceneBrief(brief), { valid: true, errors: [] });
      const preview = renderBriefSvg(brief);
      assert.deepEqual(preview, renderBriefSvg(brief));
      assert.equal(preview.width, size);
      assert.equal(preview.height, size);
      const names = [];
      const parser = new SaxesParser();
      parser.on('opentag', ({ name, attributes }) => {
        names.push(name);
        if (name === 'svg') {
          assert.equal(attributes.width, String(size));
          assert.equal(attributes.height, String(size));
          assert.equal(attributes.viewBox, '128 0 512 512');
        }
        assert.ok(Object.keys(attributes).every(key => !/^(?:on|src|style)|href/i.test(key)));
        assert.ok(Object.values(attributes).every(value => !/url\s*\(/i.test(value) || /^url\(#scene-0-[a-z-]+\)$/.test(value)));
      });
      parser.write(preview.svg).close();
      assert.deepEqual([...new Set(names)].sort(), ['circle', 'clipPath', 'defs', 'g', 'line', 'path', 'polygon', 'rect', 'svg']);
    }
  }
  const svg = fixture('sample.svg');
  const png = fixture('sample.png');
  assert.equal(renderBriefSvg(sampleSceneBrief()).svg, svg.toString());
  assert.equal(manifest.svgSha256, hash(svg));
  assert.equal(manifest.pngSha256, hash(png));
  assert.equal(png.readUInt32BE(16), 256);
  assert.equal(png.readUInt32BE(20), 256);
  assert.ok([2, 6].includes(png[25]), "PNG uses a truecolor profile");
  const chunks = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) chunks.push(png.toString('ascii', at + 4, at + 8));
  assert.deepEqual([...new Set(chunks)], ['IHDR', 'IDAT', 'IEND']);
});

test('scene briefs are closed, bounded and emit fixed errors without reflecting submitted story data', () => {
  const variants = [
    { mode: 'world', token: 'unexpected' },
    { source: { type: 'chronicle', NARRATOR_FIXTURE: 'PRIVATE_FIXTURE' } },
    { visibility: { classification: 'narrator-only', visibleOnly: false } },
    { composition: { ...sampleSceneBrief().composition, item: 'https://private.example.test/PRIVATE_FIXTURE.png' } },
    { composition: { ...sampleSceneBrief().composition, camera: 'free', depth: 999, resolution: 8096 } },
    { composition: { ...sampleSceneBrief().composition, resolution: 'PRIVATE_FIXTURE'.repeat(600) } }
  ];
  for (const variant of variants) {
    const report = validatePublicSceneBrief({ ...sampleSceneBrief(), ...variant });
    assert.equal(report.valid, false);
    assert.doesNotMatch(JSON.stringify(report), /PRIVATE_FIXTURE|NARRATOR_FIXTURE|private\.example|unexpected/);
  }
  const appearance = appearanceLockDraftSchema();
  assert.deepEqual(appearance.properties.identity.properties.gender.enum, ['male', 'female']);
  assert.deepEqual(appearance.properties.identity.properties.race.enum, ['human', 'elf', 'dwarf', 'orc']);
  assert.equal(appearance.properties.distinctiveMarks.maxItems, 4);
  assert.equal(appearance.additionalProperties, false);
});

test('private authentication and explicit consent precede reading any submitted body', async () => {
  const keys = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const kid = 'ephemeral-test-key';
  const jwk = { ...await crypto.subtle.exportKey('jwk', keys.publicKey), kid };
  const env = {
    SCENE_ACCESS_ORIGIN: new URL(privateUrl).origin,
    SCENE_ACCESS_TEAM: 'test-scenes',
    SCENE_ACCESS_AUDIENCE: 'a'.repeat(64),
    SCENE_ACCESS_JWKS: JSON.stringify({ keys: [jwk] })
  };
  const now = Math.floor(Date.now() / 1000);
  const encode = object => Buffer.from(JSON.stringify(object)).toString('base64url');
  async function assertion(overrides = {}, algorithm = 'RS256') {
    const payload = {
      type: 'app', iss: 'https://test-scenes.cloudflareaccess.com', aud: [env.SCENE_ACCESS_AUDIENCE],
      sub: 'test-reader', email: 'reader@example.test', iat: now - 60, exp: now + 60, ...overrides
    };
    const data = `${encode({ alg: algorithm, kid })}.${encode(payload)}`;
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, Buffer.from(data));
    return `${data}.${Buffer.from(signature).toString('base64url')}`;
  }
  const token = await assertion();
  const brief = { ...sampleSceneBrief(), source: { type: 'chronicle' }, visibility: { classification: 'player-visible', visibleOnly: true } };
  const consent = 'render-transient';
  function request(token, consent, body = JSON.stringify({ brief }), url = privateUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Cf-Access-Jwt-Assertion'] = token;
    if (consent) headers['X-Scene-Consent'] = consent;
    return new Request(url, { method: 'POST', headers, body });
  }
  const wrongSignature = token.slice(0, token.lastIndexOf('.') + 1) + Buffer.alloc(256).toString('base64url');
  for (const [req, config, status] of [
    [request(token, consent), {}, 404],
    [request(token, consent, '{}', 'https://other.example.test/api/private/scenes/render'), env, 404],
    [request(null, consent), env, 401],
    [request(token, consent), { ...env, SCENE_ACCESS_TEAM: 'other-scenes' }, 401],
    [request(wrongSignature, consent), env, 401],
    [request(await assertion({ aud: ['b'.repeat(64)] }), consent), env, 401],
    [request(await assertion({ exp: now - 1 }), consent), env, 401],
    [request(await assertion({ nbf: now + 60 }), consent), env, 401],
    [request(await assertion({}, 'HS256'), consent), env, 401],
    [request(token, null, 'invalid json with PRIVATE_FIXTURE'), env, 403]
  ]) {
    const response = await handle(req, config);
    assert.equal(response.status, status);
    assert.equal(req.bodyUsed, false);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.doesNotMatch(await response.text(), /PRIVATE_FIXTURE|reader@example|test-reader/);
  }
  const accepted = await handle(request(token, consent), env);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
  assert.equal(accepted.headers.get('Cache-Control'), 'private, no-store');
  assert.match(accepted.headers.get('Content-Security-Policy'), /default-src 'none'; sandbox/);
  assert.equal(await accepted.text(), fixture('sample.svg').toString());
  const rejected = await handle(request(token, consent, JSON.stringify({
    brief: { ...brief, source: { ...brief.source, NARRATOR_FIXTURE: 'PRIVATE_FIXTURE' } }
  })), env);
  assert.equal(rejected.status, 422);
  assert.doesNotMatch(await rejected.text(), /NARRATOR_FIXTURE|PRIVATE_FIXTURE/);
  assert.equal((await handle(new Request(privateUrl), env)).status, 404);
});
