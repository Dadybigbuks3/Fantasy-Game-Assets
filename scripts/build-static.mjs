import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import { renderBriefSvg, sampleSceneBrief } from '../src/scene-brief.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const definitions = {
  '/index.html': ['web/index.html', 'text/html; charset=utf-8'],
  '/app.mjs': ['web/app.mjs', 'text/javascript; charset=utf-8'],
  '/scene-preview.html': ['web/scene-preview.html', 'text/html; charset=utf-8'],
  '/scene-preview.mjs': ['web/scene-preview.mjs', 'text/javascript; charset=utf-8'],
  '/scene-preview.css': ['web/scene-preview.css', 'text/css; charset=utf-8'],
  '/portrait-editor.html': ['web/portrait-editor.html', 'text/html; charset=utf-8'],
  '/portrait-editor.mjs': ['web/portrait-editor.mjs', 'text/javascript; charset=utf-8'],
  '/portrait-editor.css': ['web/portrait-editor.css', 'text/css; charset=utf-8'],
  '/styles.css': ['web/styles.css', 'text/css; charset=utf-8'],
  ...Object.fromEntries(['core', 'catalog', 'families', 'primitives', 'renderer', 'validation', 'authoring', 'asset-v2', 'registry', 'portrait-rig'].map(name => [
    `/${name}.mjs`, [`src/${name}.mjs`, 'text/javascript; charset=utf-8']
  ])),
  '/zip.mjs': ['src/zip.mjs', 'text/javascript; charset=utf-8']
};
const embedded = {};
for (const [url, [filename, mimeType]] of Object.entries(definitions)) {
  embedded[url] = {content: await readFile(path.join(root, filename), 'utf8'), mimeType};
}
const sample = path.join(root, 'tests/fixtures/c3');
const [png, manifest, svg] = await Promise.all([
  readFile(path.join(sample, 'sample.png')),
  readFile(path.join(sample, 'sample-render.json'), 'utf8').then(JSON.parse),
  readFile(path.join(sample, 'sample.svg'), 'utf8')
]);
const hash = data => createHash('sha256').update(data).digest('hex');
const rendered = renderBriefSvg(sampleSceneBrief());
if (rendered.svg !== svg || rendered.width !== manifest.width || rendered.height !== manifest.height ||
    hash(svg) !== manifest.svgSha256 || hash(png) !== manifest.pngSha256 || png.length > 32768) {
  throw new Error('The pinned scene raster has drifted. Regenerate and review the sample before building.');
}
const output = 'import { PORTRAIT_PILOT } from "./portrait-pilot-data.mjs";\n' +
  'export const STATIC_ASSETS = ' + JSON.stringify(embedded) + ';\n' +
  'STATIC_ASSETS["/portrait-pilot"] = { content: PORTRAIT_PILOT, mimeType: "text/plain; charset=utf-8" };\n' +
  'export const SCENE_RASTER = ' + JSON.stringify({ ...manifest, base64: png.toString('base64') }) + ';\n';
await writeFile(path.join(root, 'src/static-assets.mjs'), output, 'utf8');
console.log('Bundled ' + Object.keys(embedded).length + ' static routes into src/static-assets.mjs');
