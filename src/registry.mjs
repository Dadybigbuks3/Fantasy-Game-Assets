import { CANVAS, PALETTE, TEMPLATES } from './catalog.mjs';
import { clone, has } from './primitives.mjs';

export const ASSET_SCHEMA_V2 = '2.0.0';
export const V2_GENERATOR_VERSION = '0.2.0';
export const FAMILY_VERSION = '1.0.0';

const styles = {
  'legacy-cel': {
    version: '1.0.0', palette: PALETTE, strokeScale: 1,
    highlights: 'Use highlight and shadow as distinct material panels.',
    silhouette: 'Preserve the original starter silhouettes and ornament.'
  },
  'anime-cel-01': {
    version: '1.0.0',
    palette: {
      outline: '#23263B', metal: '#828EAE', highlight: '#E8F1FC', shadow: '#515878',
      trim: '#EEBA74', cloth: '#426982', wood: '#A46659', leather: '#624859', gem: '#69DECB'
    },
    strokeScale: 0.85,
    highlights: 'Use opaque, hard-edged highlights against a single shadow color.',
    silhouette: 'Use a dark contour and keep small ornaments within the main silhouette.'
  }
};

const sizes = {
  'inventory-icon': { kind: 'asset', width: 64, height: 64 },
  portrait: { kind: 'asset', width: 256, height: 256 },
  'world-sprite': { kind: 'asset', width: 128, height: 128 },
  'illustrated-scene': { kind: 'scene', width: 768, height: 512 }
};

export const LAYER_ROLES = Object.freeze([
  'body', 'clothes', 'foreground-equipment', 'hair', 'decals', 'occlusion', 'effects'
]);

function describeFamily({ id, category, requiredViews, optionalViews, supportedRaces, supportedGenders, parameterSchema }) {
  return clone({
    id, version: FAMILY_VERSION, kind: category, canvas: { width: CANVAS, height: CANVAS },
    requiredViews, optionalViews, supportedRaces, supportedGenders, parameterSchema,
    viewFallbacks: optionalViews.includes('left') ? { left: { from: 'side', mirror: 'x' } } : {}
  });
}

export function listFamilies() {
  return Object.values(TEMPLATES).map(describeFamily);
}

export function getFamily(reference) {
  if (reference?.version !== FAMILY_VERSION || typeof reference.id !== 'string' || !has(TEMPLATES, reference.id)) return null;
  return describeFamily(TEMPLATES[reference.id]);
}

export function getStyleProfile(reference) {
  if (typeof reference?.profile !== 'string' || !has(styles, reference.profile) ||
      styles[reference.profile].version !== reference.version) return null;
  return clone(styles[reference.profile]);
}

export function getSizeProfile(id) {
  return typeof id === 'string' && has(sizes, id) ? { ...sizes[id] } : null;
}

export const styleProfiles = () => Object.keys(styles).map(profile => ({ profile, version: styles[profile].version }));
export const sizeProfiles = () => Object.keys(sizes).map(id => ({ id, ...sizes[id] }));
