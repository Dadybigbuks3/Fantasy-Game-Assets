import test from 'node:test';
import assert from 'node:assert/strict';
import { SaxesParser } from 'saxes';
import { starters, readFixture } from './starter-fixtures.mjs';
import {
  createExample, getTemplate, listTemplates, validateAsset, renderAsset, packageAsset
} from '../src/core.mjs';

test('three starter templates are available', () => {
  const names = listTemplates().map(t => t.id);
  assert.deepEqual(names.sort(), ['armor.chest', 'weapon.mace', 'weapon.sword']);
});

for (const asset of starters) test('reproduces every committed file for ' + asset.id, () => {
  const result = packageAsset(asset);
  const files = ['definition.json', 'manifest.json', 'front.svg'];
  if (asset.template === 'armor.chest') files.push('side.svg', 'back.svg', 'left.svg');
  assert.deepEqual(result.files.map(file => file.path), files.map(file => `art/source/${asset.id}/${file}`));
  for (const { path, content, mimeType } of result.files) {
    assert.equal(content, readFixture(path), path);
    if (mimeType === 'image/svg+xml') new SaxesParser({ xmlns: true }).write(content).close();
  }
});

test('SVG metadata escapes XML characters and preserves valid Unicode', () => {
  const asset = createExample('weapon.sword', { name: `Ä & < > " ' 🛡` });
  const svg = renderAsset(asset);
  let label;
  const parser = new SaxesParser({ xmlns: true });
  parser.on('opentag', node => {
    if (node.name === 'svg') label = node.attributes['aria-label'].value;
  });
  parser.write(svg).close();
  assert.equal(label, `${asset.name} — front`);
  assert.match(svg, /&amp; &lt; &gt; &quot; &apos;/);
  for (const name of ['\u0000', '\uffff', '\ud800']) {
    assert.equal(validateAsset({ ...asset, name }).errors[0].code, 'asset_name');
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

test('valid compact SVG path syntax and decimal coordinates are supported', () => {
  const asset = createExample('weapon.sword');
  asset.views.front.layers.push({ id: 'detail', shapes: [{ type: 'path', d: 'M 0,0 L5.5.7 8 9 H12 V14 Q15,16 17,18 C19 20 21 22 23 24 Z', stroke: 'trim' }] });
  assert.equal(validateAsset(asset).valid, true);
});

for (const d of ['M ,1 2', 'M1,,2', 'M1 2, L3 4', 'M1 2,', 'M1 . L3 4', 'L1 2', 'M1 2 Q3 4 5', 'M1\v2', 'M1 2 Z 3 4']) {
  test(`rejects invalid path syntax ${JSON.stringify(d)}`, () => {
    const asset = createExample('weapon.sword');
    asset.views.front.layers.push({ id: 'detail', shapes: [{ type: 'path', d, stroke: 'trim' }] });
    assert.equal(validateAsset(asset).errors[0].path, '$.views.front.layers[0].shapes[0].d');
  });
}

test('bounds, paint references, and type checks match the declared vocabulary', () => {
  const asset = createExample('weapon.mace');
  asset.views.front.layers.push({ id: 'detail', shapes: [
    { type: 'path', d: 'M 0 0 Q 257 0 20 30' },
    { type: 'rect', x: 240, y: 20, width: 17, height: 30 },
    { type: 'circle', cx: 1, cy: 100, r: 2 },
    { type: 'ellipse', cx: 12, cy: 254, rx: 1, ry: 3 },
    { type: 'polygon', points: [0, 0, 0, 20, 257, 20] },
    { type: 'line', x1: 0, y1: Infinity, x2: -1, y2: 10, stroke: 'undeclared' },
    { type: ['rect'], x: 20, y: 20, width: 20, height: 20 }
  ] });
  asset.palette.trim = '#abc';
  asset.palette['bad-token'] = '#ffffff';
  delete asset.palette.outline;
  asset.parameters.headLength = 75;
  const codes = validateAsset(asset).errors.map(issue => issue.code);
  for (const code of ['path_bounds', 'shape_bounds', 'palette_reference', 'shape_type', 'palette_color', 'palette_token', 'missing_color', 'parameter_range']) {
    assert.ok(codes.includes(code), code);
  }
  assert.throws(() => getTemplate(['weapon.sword']), /Unknown template/);
});

test('oversized UTF-8 recipes and unknown schema fields are reported', () => {
  const asset = createExample('weapon.sword');
  assert.equal(validateAsset({ ...asset, description: '界'.repeat(50000) }).errors[0].code, 'size_limit');
  const invalid = { ...asset, schemaVersion: '99.0.0', custom: true };
  assert.deepEqual(validateAsset(invalid).errors.map(issue => issue.code), ['unknown_field', 'schema_version']);
});

test('all explicit armor fits preserve per-view anchor and decal metadata', () => {
  const { supportedRaces, supportedGenders } = getTemplate('armor.chest');
  for (const race of supportedRaces) {
    for (const gender of supportedGenders) {
      const asset = createExample('armor.chest', { race, gender });
      const { fit, views } = packageAsset(asset).manifest;
      assert.equal(fit, `${race}_${gender}`);
      assert.deepEqual(Object.keys(views), ['front', 'side', 'back', 'left']);
      for (const [name, point] of Object.entries(views.side.anchors)) {
        assert.ok(Math.abs(point.x + views.left.anchors[name].x - 256) < 1e-6);
        assert.equal(point.y, views.left.anchors[name].y);
      }
      assert.equal(views.front.decalZones[0].id, 'chest_emblem');
      for (const view of ['back', 'side', 'left']) assert.deepEqual(views[view].decalZones, []);
    }
  }
  for (const gender of ['unisex', '', null]) assert.equal(validateAsset(createExample('armor.chest', { gender })).errors[0].code, 'gender');
  assert.equal(validateAsset(createExample('weapon.sword', { gender: 'male' })).errors[0].code, 'gender_not_applicable');
});

test('explicit left artwork can replace or supplement the mirrored armor base', () => {
  const armor = createExample('armor.chest');
  armor.views.side.layers.push({ id: 'side_mark', shapes: [{ type: 'circle', cx: 30, cy: 40, r: 5, fill: 'gem' }] });
  assert.equal(validateAsset(armor).warnings[0].code, 'mirrored_detail');
  assert.match(renderAsset(armor, 'left'), /scale\(-1 1\).*data-layer="side_mark"/);
  armor.views.left = { mode: 'custom', layers: [{ id: 'left_mark', shapes: [{ type: 'circle', cx: 50, cy: 60, r: 5, fill: 'gem' }] }] };
  const explicit = renderAsset(armor, 'left', { showAnchors: true });
  assert.match(explicit, /data-layer="left_mark".*cx="50".*data-layer="guides"/);
  assert.doesNotMatch(explicit, /scale\(-1 1\)|side_mark|data-layer="template"/);
  assert.equal(packageAsset(armor).manifest.views.left.mirroredFrom, undefined);
  armor.views.left.mode = 'template';
  assert.match(renderAsset(armor, 'left'), /scale\(-1 1\).*data-layer="template".*<\/g><g data-layer="left_mark"/);
  assert.throws(() => renderAsset(createExample('weapon.sword'), 'left'), /Unsupported view/);
});
