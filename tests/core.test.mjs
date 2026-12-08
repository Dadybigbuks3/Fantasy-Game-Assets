import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {
  createExample, getTemplate, listTemplates, validateAsset, renderAsset, packageAsset
} from '../src/core.mjs';

const examples = ['warden-sword', 'orc-war-mace', 'elven-guard-breastplate', 'orc-warlady-cuirass'];
const loaded = examples.map(id => JSON.parse(
  readFileSync(fileURLToPath(new URL('../art/source/' + id + '/definition.json', import.meta.url)), 'utf8')
));

test('three starter templates are available', () => {
  const names = listTemplates().map(t => t.id);
  assert.deepEqual(names.sort(), ['armor.chest', 'weapon.mace', 'weapon.sword']);
});

for (const asset of loaded) test('starter recipe validates and packages: ' + asset.id, () => {
  assert.equal(validateAsset(asset).valid, true);
  const result = packageAsset(asset);
  assert.equal(result.assetId, asset.id);
  assert.ok(result.files.find(file => file.path.endsWith('/definition.json')));
  assert.ok(result.files.find(file => file.path.endsWith('/manifest.json')));
  assert.ok(result.files.find(file => file.path.endsWith('/front.svg')));
  for (const file of result.files.filter(file => file.path.endsWith('.svg'))) {
    assert.match(file.content, /<svg /);
    assert.doesNotMatch(file.content, /<script/i);
  }
});

test('armor requires an explicit male/female category', () => {
  const invalid = createExample('armor.chest');
  delete invalid.gender;
  assert.equal(validateAsset(invalid).valid, false);
  assert.ok(validateAsset(invalid).errors.some(error => error.code === 'gender'));
});

test('armor requires front, side and back definitions', () => {
  const invalid = createExample('armor.chest');
  delete invalid.views.back;
  assert.equal(validateAsset(invalid).valid, false);
  assert.ok(validateAsset(invalid).errors.some(error => error.code === 'missing_view'));
});

test('invalid shape markup is rejected before SVG rendering', () => {
  const invalid = createExample('weapon.sword');
  invalid.views.front.layers.push({
    id: 'unsafe',
    shapes: [{type: 'path', d: 'M 50 50 <script>alert(1)</script>', stroke: 'trim'}]
  });
  assert.equal(validateAsset(invalid).valid, false);
  assert.throws(() => renderAsset(invalid, 'front'), /Invalid asset/);
});

test('armor carries anchors and a front emblem zone', () => {
  const armor = createExample('armor.chest', {race: 'orc', gender: 'female'});
  const manifest = packageAsset(armor).manifest;
  assert.equal(manifest.fit, 'orc_female');
  assert.ok(manifest.views.front.decalZones.some(zone => zone.id === 'chest_emblem'));
  assert.equal(manifest.views.left.mirroredFrom, 'side');
  assert.match(renderAsset(armor, 'front', {showAnchors: true}), /chest_emblem/);
});

test('repeated rendering is deterministic', () => {
  const sword = createExample('weapon.sword', {seed: 987});
  assert.equal(renderAsset(sword, 'front'), renderAsset(sword, 'front'));
});
