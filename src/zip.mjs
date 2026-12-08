// A small ZIP writer using the STORE method. No remote dependency, no executable payloads.
const encoder = new TextEncoder();
const TABLE = Array.from({ length: 256 }, (_, i) => {
  for (let k = 0; k < 8; k++) i = (i & 1) ? (0xedb88320 ^ (i >>> 1)) : (i >>> 1);
  return i >>> 0;
});
function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(size) { const data = new Uint8Array(size); return { data, v: new DataView(data.buffer) }; }
export function zipFiles(files) {
  if (!Array.isArray(files) || files.length > 100) throw new Error('Invalid package file count.');
  const local = [], central = []; let offset = 0;
  for (const file of files) {
    if (!/^[a-zA-Z0-9_./-]+$/.test(file.path) || file.path.startsWith('/') || file.path.split('/').some(p => p === '..' || !p)) throw new Error('Invalid package path.');
    const name = encoder.encode(file.path), body = encoder.encode(file.content);
    if (name.length > 512 || body.length > 1024 * 1024) throw new Error('Package file exceeds limit.');
    const crc = crc32(body), h = chunk(30 + name.length);
    h.v.setUint32(0, 0x04034b50, true); h.v.setUint16(4, 20, true); h.v.setUint16(6, 0x0800, true);
    h.v.setUint16(12, 33, true); h.v.setUint32(14, crc, true); h.v.setUint32(18, body.length, true); h.v.setUint32(22, body.length, true);
    h.v.setUint16(26, name.length, true); h.data.set(name, 30); local.push(h.data, body);
    const c = chunk(46 + name.length);
    c.v.setUint32(0, 0x02014b50, true); c.v.setUint16(4, 20, true); c.v.setUint16(6, 20, true); c.v.setUint16(8, 0x0800, true);
    c.v.setUint16(14, 33, true); c.v.setUint32(16, crc, true); c.v.setUint32(20, body.length, true); c.v.setUint32(24, body.length, true);
    c.v.setUint16(28, name.length, true); c.v.setUint32(42, offset, true); c.data.set(name, 46); central.push(c.data);
    offset += h.data.length + body.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0), end = chunk(22);
  end.v.setUint32(0, 0x06054b50, true); end.v.setUint16(8, files.length, true); end.v.setUint16(10, files.length, true);
  end.v.setUint32(12, centralSize, true); end.v.setUint32(16, offset, true);
  const result = new Uint8Array(offset + centralSize + 22); let pos = 0;
  for (const b of [...local, ...central, end.data]) { result.set(b, pos); pos += b.length; }
  return result;
}
