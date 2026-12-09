// Stable v1 browser, Worker and local asset-compiler entrypoint.
import { COMMON, CORE_VERSION, SCHEMA_VERSION, TEMPLATES } from './catalog.mjs';
import { anchorData } from './families.mjs';
import { clone, has } from './primitives.mjs';
import { renderValidatedAsset } from './renderer.mjs';
import { assertValid } from './validation.mjs';

export { CORE_VERSION, SCHEMA_VERSION, MAX_ASSET_BYTES, createExample, getTemplate, listTemplates } from './catalog.mjs';
export { getAssetSchema, validateAsset } from './validation.mjs';
export { renderAsset } from './renderer.mjs';

export function packageAsset(asset) {
  const validation = assertValid(asset), t = TEMPLATES[asset.template];
  const views = [...t.requiredViews, ...(t.category === 'armor' ? ['left'] : [])];
  const manifest = {
    schemaVersion: SCHEMA_VERSION, generatorVersion: CORE_VERSION, id: asset.id, name: asset.name,
    template: asset.template, category: t.category, race: asset.race,
    ...(has(asset, 'gender') ? {gender: asset.gender, fit: `${asset.race}_${asset.gender}`} : {}),
    seed: asset.seed, source: 'definition.json', canvas: clone(COMMON.canvas),
    imageFormat: 'svg', coordinateOrigin: 'top-left',
    views: Object.fromEntries(views.map(view => [view, {
      file: `${view}.svg`, ...anchorData(asset, view),
      ...(view === 'left' && !asset.views.left ? {mirroredFrom: 'side'} : {})
    }])),
    exportNotes: ['SVGs contain static vector artwork. The game importer reads view files and manifest anchors.', 'Pixel exports should use one pinned renderer for reproducible rasterization.'],
    validation: {structural: 'passed', artisticReview: 'not_automated'}
  };
  const base = `art/source/${asset.id}`;
  const files = [
    {path: `${base}/definition.json`, content: JSON.stringify(asset, null, 2) + '\n', mimeType: 'application/json'},
    {path: `${base}/manifest.json`, content: JSON.stringify(manifest, null, 2) + '\n', mimeType: 'application/json'},
    ...views.map(view => ({path: `${base}/${view}.svg`, content: renderValidatedAsset(asset, view) + '\n', mimeType: 'image/svg+xml'}))
  ];
  return {assetId: asset.id, files, manifest, validation};
}
