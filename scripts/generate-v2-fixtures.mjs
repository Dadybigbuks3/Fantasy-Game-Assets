import { readFileSync, writeFileSync } from 'node:fs';
import { migrateAssetV1, packageAssetV2 } from '../src/asset-v2.mjs';
import { renderScene, SCENE_SCHEMA_VERSION } from '../src/scene.mjs';

const directory = new URL('../tests/fixtures/v2/', import.meta.url);
const starter = id => JSON.parse(readFileSync(new URL(`../art/source/${id}/definition.json`, import.meta.url), 'utf8'));
const write = (name, content) => writeFileSync(new URL(name, directory), content);
const shape = (cx, cy, r, fill) => ({ type: 'circle', cx, cy, r, fill, stroke: 'outline', strokeWidth: 1.5 });
const style = { profile: 'anime-cel-01', version: '1.0.0' };

const sword = migrateAssetV1(starter('warden-sword'));
sword.id = 'moonwatch-sword';
sword.name = 'Moonwatch sword';
sword.style = style;
sword.palette = { gem: '#8EE4DA' };
sword.sizeProfile = 'inventory-icon';
sword.views.front.layers.push({
  id: 'moon_badge', role: 'decals', decalZone: 'guard_emblem',
  shapes: [shape(128, 170, 5, 'gem'), shape(130, 168, 3, 'highlight')]
});

const armor = migrateAssetV1(starter('orc-warlady-cuirass'));
armor.id = 'ember-watch-cuirass';
armor.name = 'Ember Watch cuirass';
armor.style = style;
armor.palette = { trim: '#D98C6B', gem: '#F5C489' };
armor.sizeProfile = 'portrait';
armor.views.front.layers.push({
  id: 'ember_crest', role: 'decals', decalZone: 'chest_emblem', shapes: [
    { type: 'path', d: 'M 128 112 Q 146 137 128 143 Q 110 137 128 112 Z', fill: 'gem', stroke: 'outline', strokeWidth: 2 }
  ]
});
armor.views.side.sockets = { badge: { x: 129, y: 103 } };
armor.views.side.decalZones = { badge: { x: 121, y: 95, width: 16, height: 16 } };
armor.views.side.layers.push({
  id: 'right_badge', role: 'decals', decalZone: 'badge', asymmetric: true, shapes: [shape(129, 103, 6, 'gem')]
});
armor.views.left = {
  mode: 'template', sockets: { badge: { x: 116, y: 101 } },
  decalZones: { badge: { x: 109, y: 94, width: 14, height: 14 } },
  layers: [{
    id: 'left_badge', role: 'decals', decalZone: 'badge', asymmetric: true,
    shapes: [{ type: 'polygon', points: [116, 95, 122, 101, 116, 107, 110, 101], fill: 'highlight', stroke: 'outline', strokeWidth: 1.5 }]
  }]
};

for (const [name, asset] of [['sword', sword], ['armor', armor]]) {
  const { files } = packageAssetV2(asset);
  for (const file of files) write(`${name}-${file.path.split('/').at(-1)}`, file.content);
}
const scene = {
  schemaVersion: SCENE_SCHEMA_VERSION, camera: 'equipment-inspection', background: 'parchment',
  instances: [
    { id: 'sword', assetId: sword.id, view: 'front', x: 183, y: 327, scale: 1.48, depth: 1, socket: 'grip' },
    { id: 'armor_front', assetId: armor.id, view: 'front', x: 395, y: 252, scale: 1.56, depth: 0 },
    { id: 'armor_left', assetId: armor.id, view: 'left', x: 620, y: 245, scale: 1.35, depth: 0 }
  ]
};
write('scene.json', JSON.stringify(scene, null, 2) + '\n');
write('scene.svg', renderScene(scene, { [sword.id]: sword, [armor.id]: armor }) + '\n');
