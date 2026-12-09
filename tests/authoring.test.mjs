import assert from 'node:assert/strict';
import test from 'node:test';
import { checkAsset, createAssetDraft, patchAsset } from '../src/authoring.mjs';

test('a failed color reference supplies a repair pointer and accepts an atomic repair', () => {
  const asset = createAssetDraft('weapon.sword', '2.0.0');
  const layer = { id: 'badge', role: 'decals', decalZone: 'guard_emblem',
    shapes: [{ type: 'circle', cx: 128, cy: 170, r: 5, fill: 'unknown' }] };
  asset.views.front.layers.push(layer);
  const report = checkAsset(asset);
  assert.equal(report.valid, false);
  assert.equal(report.sourceSchemaVersion, '2.0.0');
  assert.equal(report.targetSchemaVersion, '2.0.0');
  const issue = report.errors.find(entry => entry.code === 'palette_reference');
  assert.equal(issue.pointer, '/views/front/layers/0/shapes/0/fill');
  assert.match(issue.repair, /palette token/);
  const result = patchAsset(asset, [{ op: 'replace', path: issue.pointer, value: 'gem' }]);
  assert.equal(result.valid, true);
  assert.equal(result.asset.views.front.layers[0].shapes[0].fill, 'gem');
  assert.equal(asset.views.front.layers[0].shapes[0].fill, 'unknown');
});

test('patch supports array edits and escaped object keys and never changes its input', () => {
  const asset = createAssetDraft('weapon.sword');
  asset.palette['old/key~'] = '#ffffff';
  const first = { id: 'first', shapes: [] };
  const second = { id: 'second', shapes: [] };
  const operations = [
    { op: 'add', path: '/views/front/layers/-', value: first },
    { op: 'add', path: '/views/front/layers/0', value: second },
    { op: 'remove', path: '/palette/old~1key~0' }
  ];
  const result = patchAsset(asset, operations);
  assert.equal(result.valid, true);
  assert.deepEqual(result.asset.views.front.layers, [second, first]);
  assert.notEqual(result.asset.views.front.layers[0], second);
  assert.equal(asset.palette['old/key~'], '#ffffff');
  assert.deepEqual(asset.views.front.layers, []);
});

test('an unapplicable group is rejected without returning partially applied edits', () => {
  const asset = createAssetDraft('weapon.sword');
  for (const path of ['', '/__proto__/flag', '/views/constructor', '/views/front/layers/01', '/x/missing', '/name~2']) {
    const result = patchAsset(asset, [
      { op: 'replace', path: '/name', value: 'Changed' },
      { op: 'replace', path, value: true }
    ]);
    assert.equal(result.applied, false);
    assert.equal(result.error.operationIndex, 1);
    assert.equal(result.asset, undefined);
    assert.notEqual(asset.name, 'Changed');
  }
  assert.equal(patchAsset(asset, Array(17).fill({ op: 'remove', path: '/name' })).error.code, 'patch_operations');
});

test('applied edits may return a new validation error and unknown versions get explicit migration guidance', () => {
  const asset = createAssetDraft('weapon.sword');
  const result = patchAsset(asset, [{ op: 'replace', path: '/schemaVersion', value: '9.0.0' }]);
  assert.equal(result.applied, true);
  assert.equal(result.valid, false);
  assert.equal(result.validation.sourceSchemaVersion, '9.0.0');
  assert.equal(result.validation.targetSchemaVersion, '1.0.0');
  assert.match(result.validation.errors[0].repair, /matching recipe fields/);
  assert.throws(() => createAssetDraft('weapon.sword', '9.0.0'), /supported recipe schema/);
});

test('v2 draft overrides preserve pinned category and fitted identity defaults', () => {
  const asset = createAssetDraft('armor.chest', '2.0.0', {
    identity: { gender: 'female' }, kind: 'weapon', family: { id: 'weapon.sword' }
  });
  assert.equal(asset.kind, 'armor');
  assert.deepEqual(asset.family, { id: 'armor.chest', version: '1.0.0' });
  assert.equal(checkAsset(asset).valid, true);
});
