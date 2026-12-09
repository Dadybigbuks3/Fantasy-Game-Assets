import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const definitions = {
  '/index.html': ['web/index.html', 'text/html; charset=utf-8'],
  '/app.mjs': ['web/app.mjs', 'text/javascript; charset=utf-8'],
  '/styles.css': ['web/styles.css', 'text/css; charset=utf-8'],
  ...Object.fromEntries(['core', 'catalog', 'families', 'primitives', 'renderer', 'validation', 'authoring', 'asset-v2', 'registry'].map(name => [
    `/${name}.mjs`, [`src/${name}.mjs`, 'text/javascript; charset=utf-8']
  ])),
  '/zip.mjs': ['src/zip.mjs', 'text/javascript; charset=utf-8']
};
const embedded = {};
for (const [url, [filename, mimeType]] of Object.entries(definitions)) {
  embedded[url] = {content: await readFile(path.join(root, filename), 'utf8'), mimeType};
}
const output = 'export const STATIC_ASSETS = ' + JSON.stringify(embedded) + ';\n';
await writeFile(path.join(root, 'src/static-assets.mjs'), output, 'utf8');
console.log('Bundled ' + Object.keys(embedded).length + ' static routes into src/static-assets.mjs');
