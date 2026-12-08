import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {packageAsset, validateAsset} from '../src/core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const examples = ['warden-sword', 'orc-war-mace', 'elven-guard-breastplate', 'orc-warlady-cuirass'];

for (const id of examples) {
  const file = path.join(root, 'art/source', id, 'definition.json');
  const recipe = JSON.parse(await readFile(file, 'utf8'));
  const validation = validateAsset(recipe);
  if (!validation.valid) throw Error(id + ': ' + JSON.stringify(validation.errors));
  const output = packageAsset(recipe);
  for (const {path: relative, content} of output.files) {
    const absolute = path.join(root, relative);
    await mkdir(path.dirname(absolute), {recursive: true});
    await writeFile(absolute, content, 'utf8');
  }
  console.log(id + ': ' + output.files.length + ' files updated');
}
