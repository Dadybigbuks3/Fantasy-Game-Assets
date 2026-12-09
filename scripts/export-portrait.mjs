import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createAssetDraft, renderAsset } from '../src/authoring.mjs';
import { validateAssetV2 } from '../src/asset-v2.mjs';
import { DRAFT_VERSION, parsePortraitFile, renderPortraitLayers, wrapPortrait } from '../src/portrait-rig.mjs';

try {
  const { positionals: [mode, input, output, recipe], values } = parseArgs({
    options: Object.fromEntries(['id', 'name', 'race', 'gender'].map(key => [key, { type: 'string' }])),
    allowPositionals: true
  });
  if (!['svg', 'companion'].includes(mode) || !input || !output || (mode === 'companion' && !recipe)) {
    throw new Error('Usage: export-portrait.mjs svg INPUT OUTPUT or export-portrait.mjs companion INPUT SVG RECIPE --id ID --name NAME --race RACE --gender GENDER');
  }
  const draft = parsePortraitFile(await readFile(input, 'utf8'));
  if (draft.schemaVersion !== DRAFT_VERSION) throw new Error('Use a converter draft. Export rig expressions in the editor.');
  if (mode === 'svg') {
    const svg = wrapPortrait(renderPortraitLayers(draft), 'Portrait master');
    await writeFile(output, svg, { flag: 'wx' });
    console.log(JSON.stringify({ svgBytes: Buffer.byteLength(svg) }));
  } else {
    if (draft.trace.mode !== 'compact') throw new Error('Use a compact converter draft.');
    // The v2 prototype has no portrait asset kind. This temporary envelope exposes
    // the imported geometry through its validated custom front view.
    const { id, name, race, gender } = values;
    if (!id || !name || !race || !gender) throw new Error('Provide --id, --name, --race and --gender for a Companion export.');
    const asset = createAssetDraft('armor.chest', '2.0.0', {
      id, name, identity: { race, gender }, palette: draft.palette, sizeProfile: 'portrait'
    });
    asset.views.front = draft.view;
    const report = validateAssetV2(asset);
    if (!report.valid) throw new Error(JSON.stringify(report.errors));
    const svg = renderAsset(asset, 'front');
    const definition = JSON.stringify(asset);
    await writeFile(recipe, definition, { flag: 'wx' });
    await writeFile(output, svg, { flag: 'wx' });
    console.log(JSON.stringify({ svgBytes: Buffer.byteLength(svg), recipeBytes: report.stats.bytes }));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
