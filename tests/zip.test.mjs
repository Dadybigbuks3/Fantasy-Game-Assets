import test from 'node:test';
import assert from 'node:assert/strict';
import {zipFiles} from '../src/zip.mjs';
import {createExample, packageAsset} from '../src/core.mjs';

test('packs all expected asset text files into a ZIP', () => {
  const result = packageAsset(createExample('weapon.sword'));
  const bytes = zipFiles(result.files);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.ok(bytes.length > 500);
});
