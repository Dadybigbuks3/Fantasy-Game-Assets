// Internal composition primitive for already selected asset definitions.
import { CANVAS, MAX_ASSET_BYTES } from './catalog.mjs';
import { composeAssetView, resolveAssetV2 } from './asset-v2.mjs';
import { finite, has, identifier, isObject, round } from './primitives.mjs';
import { getSizeProfile } from './registry.mjs';

export const SCENE_SCHEMA_VERSION = 'scene/1.0.0';
const MAX_INSTANCES = 4;

const cameras = {
  'equipment-inspection': { x: 0, y: 0, width: 768, height: 512 },
  'portrait-frame': { x: 128, y: 0, width: 512, height: 512 }
};
const backgrounds = { parchment: '#E9DDC9', slate: '#31364D' };

function checkObject(value, keys, path) {
  if (!isObject(value) || Object.keys(value).some(key => !keys.includes(key))) {
    throw new Error(`Invalid scene object at ${path}.`);
  }
}

function between(value, min, max) {
  return finite(value) && value >= min && value <= max;
}

export function renderScene(scene, assets, output = getSizeProfile('illustrated-scene')) {
  if (!Number.isInteger(output?.width) || !Number.isInteger(output?.height) ||
      !between(output.width, 1, 768) || !between(output.height, 1, 512)) throw new Error('Invalid scene output size.');
  checkObject(scene, ['schemaVersion', 'camera', 'background', 'instances'], '$');
  if (scene.schemaVersion !== SCENE_SCHEMA_VERSION) throw new Error('Unsupported scene version.');
  if (typeof scene.camera !== 'string' || !has(cameras, scene.camera)) throw new Error('Unknown scene camera.');
  if (typeof scene.background !== 'string' || !has(backgrounds, scene.background)) throw new Error('Unknown scene background.');
  if (!Array.isArray(scene.instances) || !scene.instances.length || scene.instances.length > MAX_INSTANCES) {
    throw new Error(`Use between one and ${MAX_INSTANCES} asset instances.`);
  }
  if (!isObject(assets) || Object.keys(assets).length > MAX_INSTANCES) throw new Error('Use a bounded asset map.');

  const camera = cameras[scene.camera];
  const compiled = new Map();
  const seen = new Set();
  let bytes = 0;
  const parts = scene.instances.map((instance, index) => {
    checkObject(instance, ['id', 'assetId', 'view', 'x', 'y', 'scale', 'depth', 'socket'], `$.instances[${index}]`);
    const { id, assetId, view, x, y, scale, depth, socket } = instance;
    if (!identifier(id) || seen.has(id)) throw new Error('Use a unique scene instance ID.');
    seen.add(id);
    if (!identifier(assetId) || !has(assets, assetId) || assets[assetId]?.id !== assetId) throw new Error('Unknown scene asset.');
    if (!between(x, camera.x, camera.x + camera.width) || !between(y, camera.y, camera.y + camera.height) ||
        !between(scale, 0.125, 2) || !Number.isInteger(depth) || !between(depth, -16, 16)) {
      throw new Error('Scene placement exceeds camera, scale or depth bounds.');
    }
    if (typeof view !== 'string' || (has(instance, 'socket') && !identifier(socket))) throw new Error('Invalid scene view or socket.');
    const asset = assets[assetId];
    if (!compiled.has(assetId)) {
      const prepared = resolveAssetV2(asset);
      bytes += prepared.result.stats.bytes;
      if (bytes > MAX_ASSET_BYTES) throw new Error('Scene asset payload exceeds the byte limit.');
      compiled.set(assetId, prepared);
    }

    const { defs, content, sockets } = composeAssetView(asset, compiled.get(assetId), view, `scene-${index}`);
    if (socket !== undefined && !has(sockets, socket)) throw new Error('Unknown socket for this scene asset view.');
    const anchor = socket === undefined ? { x: CANVAS / 2, y: CANVAS / 2 } : sockets[socket];
    const transform = `translate(${round(x)} ${round(y)}) scale(${round(scale)}) translate(${round(-anchor.x)} ${round(-anchor.y)})`;
    return { defs, content: `<g data-instance="${id}" transform="${transform}">${content}</g>`, depth, index };
  });
  parts.sort((a, b) => a.depth - b.depth || a.index - b.index);
  const { width, height } = output;
  const backdrop = `<rect x="${camera.x}" y="${camera.y}" width="${camera.width}" height="${camera.height}" fill="${backgrounds[scene.background]}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${camera.x} ${camera.y} ${camera.width} ${camera.height}" width="${width}" height="${height}" role="img" aria-label="Asset scene"><defs>${parts.map(part => part.defs).join('')}</defs>${backdrop}${parts.map(part => part.content).join('')}</svg>`;
}
