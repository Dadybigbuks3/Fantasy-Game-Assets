import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { SaxesParser } from 'saxes';
import { PORTRAIT_PILOT } from '../src/portrait-pilot-data.mjs';
import { defaultExpression, parsePortraitFile, preparePortrait, startPortraitRig } from '../src/portrait-rig.mjs';
import { handle } from '../src/worker.mjs';

const source = gunzipSync(Buffer.from(PORTRAIT_PILOT, 'base64')).toString();
const pilot = parsePortraitFile(source);
const digest = value => createHash('sha256').update(value).digest('hex');
const variants = ['neutral', 'amused', 'annoyed'];

test('portrait pilot renders repeatable SVG with identical locked appearance across presets', () => {
  const rig = preparePortrait(pilot);
  const baseline = defaultExpression(pilot);
  const renderings = variants.map(preset => rig.render({ ...baseline, preset }));
  const locked = svg => svg.slice(svg.indexOf('<g id="locked-appearance">'), svg.indexOf('<g id="expression"') === -1
    ? svg.lastIndexOf('</svg>') : svg.indexOf('<g id="expression"'));
  assert.equal(new Set(renderings.map(svg => digest(locked(svg)))).size, 1);
  assert.equal(new Set(renderings.map(digest)).size, 3);
  assert.equal(renderings[0], rig.render({ ...baseline, preset: 'annoyed', intensity: 0 }));
  assert.equal(renderings[1], preparePortrait(pilot).render({ ...baseline, preset: 'amused' }));
  assert.match(rig.render(baseline, true), /width="192" height="192"/);
  assert.equal(rig.crop[2], 136);
  for (const svg of renderings) new SaxesParser({ xmlns: true }).write(svg).close();
});

test('closed eyes remove irises, mouth contents are clipped and one-sided controls work', () => {
  const rig = preparePortrait(pilot);
  const neutral = defaultExpression(pilot);
  const smile = rig.overlay({ ...neutral, preset: 'amused' });
  assert.doesNotMatch(smile, /<clipPath id="(?:near|far)-lid"/);
  assert.match(smile, /<g clip-path="url\(#mouth-opening\)">/);
  const asymmetric = rig.overlay({ ...neutral, preset: 'amused', overrides: { nearLidOpen: .8 } });
  assert.match(asymmetric, /<clipPath id="near-lid"/);
  assert.doesNotMatch(asymmetric, /<clipPath id="far-lid"/);
  const glare = rig.overlay({ ...neutral, preset: 'annoyed' });
  assert.match(glare, /<g clip-path="url\(#far-lid\)">/);
  assert.doesNotMatch(glare, /id="mouth-opening"/);
  assert.notEqual(glare, rig.overlay({ ...neutral, preset: 'annoyed', gaze: { x: 1, y: -.5 } }));
});

test('the other three-quarter pose keeps the glasses frame above both eye edits', () => {
  const glasses = parsePortraitFile(gunzipSync(readFileSync(
    new URL('./fixtures/portraits/glasses.rig.json.gz', import.meta.url))).toString());
  const compiled = preparePortrait(glasses);
  const svg = compiled.overlay({ ...defaultExpression(glasses), preset: 'annoyed' });
  for (const name of ['near', 'far']) {
    const region = svg.match(new RegExp(`<mask id="${name}-region".*?</mask>`))[0];
    const frame = glasses.features[name].occluders[0].map(point => point.join(',')).join(' ');
    assert(region.includes(`<polygon points="${frame}" fill="black"/>`));
    assert(svg.includes(`<g mask="url(#${name}-region)">`));
  }
  new SaxesParser({ xmlns: true }).write(svg).close();
});

test('malformed imports and cross-revision expressions leave the current compiled appearance intact', () => {
  const valid = startPortraitRig(pilot.draft);
  const compiled = preparePortrait(valid);
  const pristine = compiled.render(defaultExpression(valid));
  const badDraft = structuredClone(valid.draft);
  badDraft.view.layers[0].shapes[0].d = 'M1 1" onload="run()';
  assert.throws(() => parsePortraitFile(JSON.stringify(badDraft)), /absolute/);
  badDraft.view.layers[0].shapes[0].d = 'M1234 1 Z';
  assert.throws(() => parsePortraitFile(JSON.stringify(badDraft)), /between 0 and 256/);
  const badMap = { ...valid, features: { ...valid.features, near: { ...valid.features.near, mask: [[-1, 0], [0, 10], [1, 0]] } } };
  assert.throws(() => preparePortrait(badMap), /face map/);
  assert.throws(() => compiled.render({ ...defaultExpression(valid), appearanceRevision: 2 }), /different appearance revision/);
  assert.throws(() => compiled.render({ ...defaultExpression(valid), overrides: { eyes: 1 } }), /out of range/);
  valid.draft = badDraft;
  assert.equal(compiled.render(defaultExpression(valid)), pristine);
});

test('the Worker serves the editor and compressed rig with local-only browser policy', async () => {
  const route = path => handle(new Request(`http://127.0.0.1${path}`));
  const responses = await Promise.all(['/portrait-editor.html', '/portrait-editor.mjs', '/portrait-rig.mjs',
    '/portrait-editor.css', '/portrait-pilot'].map(route));
  assert(responses.every(response => response.ok));
  assert.match(responses[0].headers.get('Content-Security-Policy'), /connect-src 'self'/);
  assert.match(await responses[0].text(), /role="textbox" aria-label="Sample dialogue"/);
  assert.equal(await responses.at(-1).text(), PORTRAIT_PILOT);
});
