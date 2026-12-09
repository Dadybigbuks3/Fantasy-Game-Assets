import assert from 'node:assert/strict';
import test from 'node:test';
import { SaxesParser } from 'saxes';
import { createExample, packageAsset, renderAsset } from '../src/core.mjs';
import { getAssetSchemaV2, migrateAssetV1, packageAssetV2, renderAssetV2, validateAssetV2 } from '../src/asset-v2.mjs';
import { getFamily, getSizeProfile, getStyleProfile, listFamilies } from '../src/registry.mjs';
import { renderScene } from '../src/scene.mjs';
import { readFixture, starters } from './starter-fixtures.mjs';

const fixture = name => readFixture(`tests/fixtures/v2/${name}`);
const recipe = name => JSON.parse(fixture(`${name}-definition.json`));
const sceneFixture = () => JSON.parse(fixture('scene.json'));
const assets = () => {
  const pair = [recipe('sword'), recipe('armor')];
  return Object.fromEntries(pair.map(asset => [asset.id, asset]));
};

test('the registry pins family, style and size data and returns detached metadata', () => {
  const families = listFamilies();
  assert.deepEqual(families.map(family => family.id), ['weapon.sword', 'weapon.mace', 'armor.chest']);
  const armor = getFamily({ id: 'armor.chest', version: '1.0.0' });
  assert.deepEqual(armor.supportedGenders, ['male', 'female']);
  assert.deepEqual(armor.viewFallbacks, { left: { from: 'side', mirror: 'x' } });
  armor.supportedGenders.push('other');
  assert.equal(getFamily(armor).supportedGenders.length, 2);
  assert.equal(getFamily({ id: 'weapon.sword', version: '0.0.0' }), null);
  assert.equal(getStyleProfile({ profile: 'constructor', version: '1.0.0' }), null);
  assert.equal(getSizeProfile('inventory-icon').width, 64);
  assert.equal(getSizeProfile('world-sprite').width, 128);
  assert.equal(getSizeProfile('portrait').width, 256);
  assert.equal(getSizeProfile('illustrated-scene').height, 512);
  assert.equal(getAssetSchemaV2().allOf.length, 3);
});

test('all four C0 recipes migrate explicitly and their v1 packages still match every committed byte', () => {
  for (const legacy of starters) {
    const migrated = migrateAssetV1(legacy);
    assert.equal(migrated.schemaVersion, '2.0.0');
    assert.deepEqual(migrated.identity, { race: legacy.race, ...('gender' in legacy ? { gender: legacy.gender } : {}) });
    assert.deepEqual(migrated.palette, legacy.palette);
    assert.equal(migrated.style.profile, 'legacy-cel');
    assert.equal(validateAssetV2(migrated).valid, true);
    const oldPackage = packageAsset(legacy);
    for (const file of oldPackage.files) assert.equal(file.content, readFixture(file.path));
    for (const view of Object.keys(oldPackage.manifest.views)) {
      const shapes = svg => svg.match(/<(?:path|line|circle|rect) [^>]+\/>/g)
        .filter(tag => !tag.startsWith('<rect width="256"') && !tag.startsWith('<rect x="0" y="0" width="256"'));
      assert.deepEqual(shapes(renderAssetV2(migrated, view)), shapes(renderAsset(legacy, view)));
    }
  }
});

test('version 2 sword and armor packages reproduce their XML, source and manifests', () => {
  for (const item of ['sword', 'armor']) {
    const asset = recipe(item);
    const actual = packageAssetV2(asset);
    for (const file of actual.files) {
      if (file.mimeType === 'image/svg+xml') new SaxesParser({ xmlns: true }).write(file.content).close();
      assert.equal(file.content, fixture(`${item}-${file.path.split('/').at(-1)}`));
    }
    assert.equal(actual.manifest.family.version, '1.0.0');
    assert.equal(actual.manifest.generatorVersion, '0.2.0');
  }
});

test('semantic order is stable and a decal is clipped to its view-specific zone', () => {
  const sword = recipe('sword');
  const detail = { type: 'circle', cx: 128, cy: 171, r: 20, fill: 'gem' };
  sword.views.front.layers = [
    { id: 'spark', role: 'effects', shapes: [detail] },
    { id: 'stamped', role: 'decals', decalZone: 'guard_emblem', shapes: [detail] },
    { id: 'wrap', role: 'foreground-equipment', shapes: [detail] },
    { id: 'guard', role: 'foreground-equipment', shapes: [detail] }
  ];
  const svg = renderAssetV2(sword);
  const layers = [...svg.matchAll(/data-layer="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(layers, ['template', 'wrap', 'guard', 'stamped', 'spark']);
  assert.match(svg, /<clipPath id="moonwatch-sword-front-decal-stamped"><rect x="120" y="164" width="16" height="13"/);
  assert.match(svg, /data-layer="stamped" clip-path="url\(#moonwatch-sword-front-decal-stamped\)"/);
  assert.match(svg, /width="64" height="64"/);
  assert.match(svg, /stroke-width="2.55"/);
});

test('explicit left details keep their coordinates while fallback geometry, sockets and zones reflect', () => {
  const armor = recipe('armor');
  const explicit = packageAssetV2(armor).manifest.views.left;
  assert.deepEqual(explicit.sockets.badge, { x: 116, y: 101 });
  assert.equal(explicit.mirroredFrom, undefined);
  assert.match(renderAssetV2(armor, 'left'), /data-layer="left_badge"/);
  assert.doesNotMatch(renderAssetV2(armor, 'left'), /right_badge/);
  delete armor.views.left;
  assert.ok(validateAssetV2(armor).errors.some(issue => issue.code === 'explicit_left_required'));
  delete armor.views.side.layers.at(-1).asymmetric;
  const fallback = packageAssetV2(armor).manifest.views.left;
  assert.deepEqual(fallback.sockets.badge, { x: 127, y: 103 });
  assert.deepEqual(fallback.decalZones.badge, { x: 119, y: 95, width: 16, height: 16 });
  assert.deepEqual(fallback.transform, { mirror: 'x', axis: 128 });
  assert.match(renderAssetV2(armor, 'left'), /scale\(-1 1\)[\s\S]*right_badge/);
});

test('versioned assets reject bad family, fit, palette, layers, zone bounds and raw geometry', () => {
  const armor = recipe('armor');
  for (const [mutate, code] of [
    [asset => { asset.family.version = '0.0.0'; }, 'family_version'],
    [asset => { asset.family.id = { toString: null }; }, 'family_version'],
    [asset => { asset.kind = 'weapon'; }, 'asset_kind'],
    [asset => { asset.identity.gender = 'unisex'; }, 'gender'],
    [asset => { asset.identity.race = 'other'; }, 'race'],
    [asset => { asset.palette.metal = 'red'; }, 'palette_color'],
    [asset => { asset.sizeProfile = 'illustrated-scene'; }, 'size_profile'],
    [asset => { asset.views.front.layers.at(-1).role = 'custom'; }, 'layer_role'],
    [asset => { asset.views.front.layers.at(-1).decalZone = 'missing'; }, 'decal_zone'],
    [asset => { asset.views.side.decalZones.badge.width = 500; }, 'geometry_bounds'],
    [asset => { asset.views.front.layers.at(-1).shapes[0].type = 'image'; }, 'shape_type']
  ]) {
    const candidate = structuredClone(armor);
    mutate(candidate);
    const report = validateAssetV2(candidate);
    assert.ok(report.errors.some(issue => issue.code === code), JSON.stringify(report.errors));
    assert.throws(() => renderAssetV2(candidate), error => error.name === 'AssetValidationError');
  }
  assert.throws(() => migrateAssetV1(createExample('armor.chest', { gender: 'unisex' })), { name: 'AssetValidationError' });
});

test('scene output is repeatable, depth-ordered, socket-positioned and has unique clip IDs', () => {
  const svg = renderScene(sceneFixture(), assets());
  assert.equal(svg + '\n', fixture('scene.svg'));
  const parser = new SaxesParser({ xmlns: true });
  parser.write(svg).close();
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(match[1]));
  const instances = [...svg.matchAll(/data-instance="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(instances, ['armor_front', 'armor_left', 'sword']);
  assert.match(svg, /data-instance="sword" transform="translate\(183 327\) scale\(1.48\) translate\(-128 -195\)"/);
  assert.match(svg, /width="768" height="512"/);
  const scene = sceneFixture();
  scene.instances[1].view = 'left';
  assert.match(renderScene(scene, assets()), /id="scene-1-decal-left_badge".*id="scene-2-decal-left_badge"/);
});

test('scene rejects unknown references, repeated IDs and invalid camera and placement data', () => {
  const known = assets();
  for (const [mutate, expected] of [
    [scene => { scene.camera = 'arbitrary'; }, /camera/],
    [scene => { scene.background = '#ffffff'; }, /background/],
    [scene => { scene.instances[0].socket = 'missing'; }, /socket/],
    [scene => { scene.instances[0].depth = 99; }, /bounds/],
    [scene => { scene.instances[0].scale = 0.01; }, /bounds/],
    [scene => { scene.instances[1].id = scene.instances[0].id; }, /unique/],
    [scene => { scene.instances[0].assetId = 'missing'; }, /Unknown scene asset/],
    [scene => { scene.instances[0].view = 'top'; }, /Unsupported asset view/],
    [scene => { scene.instances = Array(5).fill(scene.instances[0]); }, /between one and 4/]
  ]) {
    const scene = sceneFixture();
    mutate(scene);
    assert.throws(() => renderScene(scene, known), expected);
  }
});
