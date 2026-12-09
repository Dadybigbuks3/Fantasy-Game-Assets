import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { unzipSync, strFromU8 } from 'fflate';
import { zipFiles } from '../src/zip.mjs';
import { packageAsset } from '../src/core.mjs';
import { starters } from './starter-fixtures.mjs';

for (const asset of starters) {
  test(`ZIP round-trips all files and CRCs for ${asset.id}`, () => {
    const { files } = packageAsset(asset);
    const bytes = zipFiles(files);
    const expanded = unzipSync(bytes);
    assert.deepEqual(Object.keys(expanded), files.map(file => file.path));
    const header = new DataView(bytes.buffer);
    let offset = 0;
    for (const { path, content } of files) {
      const extracted = expanded[path];
      assert.equal(strFromU8(extracted), content);
      assert.equal(header.getUint32(offset, true), 0x04034b50);
      assert.equal(header.getUint32(offset + 14, true), crc32(extracted));
      offset += 30 + header.getUint16(offset + 26, true) + extracted.length;
    }
    const end = bytes.length - 22;
    assert.equal(header.getUint32(end, true), 0x06054b50);
    assert.equal(header.getUint16(end + 10, true), files.length);
    assert.equal(header.getUint32(end + 16, true), offset);
    assert.deepEqual(zipFiles(files), bytes);
  });
}
