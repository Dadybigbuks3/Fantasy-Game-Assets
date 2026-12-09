// Regenerate the reviewed sample PNG locally, using Inkscape from the system package manager.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderBriefSvg, sampleSceneBrief } from '../src/scene-brief.mjs';

const fixture = new URL('../tests/fixtures/c3/', import.meta.url);
const { svg, width, height } = renderBriefSvg(sampleSceneBrief());
const work = mkdtempSync(join(tmpdir(), 'companion-scene-'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
try {
  const svgPath = join(work, 'sample.svg');
  const pngPath = join(work, 'sample.png');
  writeFileSync(svgPath, svg);
  execFileSync('inkscape', [svgPath, `--export-filename=${pngPath}`], { stdio: 'pipe' });
  const raw = readFileSync(pngPath);
  const keep = [raw.subarray(0, 8)];
  // Retain the truecolor image payload and discard timestamps and textual metadata.
  for (let pos = 8; pos < raw.length;) {
    const size = raw.readUInt32BE(pos);
    const type = raw.toString('ascii', pos + 4, pos + 8);
    const end = pos + size + 12;
    if (end > raw.length) throw new Error('Incomplete PNG chunk.');
    if (['IHDR', 'IDAT', 'IEND'].includes(type)) keep.push(raw.subarray(pos, end));
    pos = end;
  }
  const png = Buffer.concat(keep);
  if (png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height || ![2, 6].includes(png[25])) {
    throw new Error('Use a truecolor sample PNG at the scene dimensions.');
  }
  const renderer = execFileSync('inkscape', ['--version'], { encoding: 'utf8' }).trim();
  writeFileSync(new URL('sample.svg', fixture), svg);
  writeFileSync(new URL('sample.png', fixture), png);
  writeFileSync(new URL('sample-render.json', fixture), JSON.stringify({
    width, height, renderer, svgSha256: hash(svg), pngSha256: hash(png)
  }, null, 2) + '\n');
} finally {
  rmSync(work, { recursive: true, force: true });
}
