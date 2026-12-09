import { createExample } from './catalog.mjs';
import { migrateAssetV1 } from './asset-v2.mjs';
import { has, isObject } from './primitives.mjs';
import { renderScene, SCENE_SCHEMA_VERSION } from './scene.mjs';

export const SCENE_BRIEF_VERSION = 'scene-brief/1.0.0';
export const SCENE_BRIEF_MAX_BYTES = 4096;
export const SCENE_OUTPUTS = Object.freeze(['svg_source', 'browser_png', 'mcp_png', 'approved_static_image']);
const ITEM = 'field-sword';
const sizes = { small: 256, standard: 512 };
const backgrounds = ['parchment', 'slate'];
const encoder = new TextEncoder();

const sword = migrateAssetV1(createExample('weapon.sword', {
  id: ITEM, name: 'Field sword', race: 'elf', parameters: { bladeWidth: 26, ornament: 'gem' }
}));
sword.style = { profile: 'anime-cel-01', version: '1.0.0' };
sword.palette = { ...sword.palette, metal: '#7E91B3', highlight: '#E6F0FA', shadow: '#455675', trim: '#E3BA79', gem: '#67C6B4' };
sword.views.front.layers.push({
  id: 'field-crest', role: 'decals', decalZone: 'guard_emblem',
  shapes: [{ type: 'polygon', points: [128, 165, 132, 170, 128, 175, 124, 170], fill: 'gem', stroke: 'outline', strokeWidth: 1 }]
});
const approvedAssets = { [ITEM]: sword };

export function sampleSceneBrief() {
  return {
    schemaVersion: SCENE_BRIEF_VERSION,
    mode: 'equipment',
    source: { type: 'generic-sample' },
    visibility: { classification: 'public-sample', visibleOnly: true },
    composition: { item: ITEM, backdrop: 'parchment', camera: 'item-card', resolution: 'small' }
  };
}

const shape = (properties, extra = {}) => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false, ...extra
});
const value = constant => ({ const: constant });
const sourceSchema = type => shape({ type: value(type) });
const visibilitySchema = classification => shape({ classification: value(classification), visibleOnly: value(true) });
const compositionSchema = () => shape({
  item: value(ITEM), backdrop: { enum: [...backgrounds] }, camera: value('item-card'),
  resolution: { enum: Object.keys(sizes) }
});

export function publicSceneSchema() {
  return shape({
    schemaVersion: value(SCENE_BRIEF_VERSION), mode: value('equipment'),
    source: sourceSchema('generic-sample'), visibility: visibilitySchema('public-sample'),
    composition: compositionSchema()
  }, { $schema: 'https://json-schema.org/draft/2020-12/schema' });
}

const checks = {
  'public-sample': 'generic-sample',
  'player-visible': 'chronicle'
};

function validateBrief(brief, classification) {
  const errors = [];
  const reject = (code, path, message) => errors.push({ code, path, message });
  let bytes;
  try { bytes = encoder.encode(JSON.stringify(brief)).length; }
  catch { return { valid: false, errors: [{ code: 'invalid_scene_brief', path: '$', message: 'Use a serializable scene brief.' }] }; }
  if (bytes > SCENE_BRIEF_MAX_BYTES) {
    return { valid: false, errors: [{ code: 'scene_too_large', path: '$', message: 'Use a scene brief of at most 4096 UTF-8 bytes.' }] };
  }

  // Error paths and messages are selected from this contract. Submitted keys and values are
  // never reflected, since even a malformed field may contain private story information.
  function check(record, fields, path) {
    if (!isObject(record) || Object.keys(record).some(key => !has(fields, key))) {
      reject('unsupported_scene_fields', path, 'Only the listed fields for this scene brief are accepted.');
      return;
    }
    for (const [key, rule] of Object.entries(fields)) {
      const subpath = `${path}.${key}`;
      if (!has(record, key)) reject('missing_scene_field', subpath, 'This scene field is required.');
      else if (rule.type === 'object') check(record[key], rule.properties, subpath);
      else if (rule.enum ? !rule.enum.includes(record[key]) : record[key] !== rule.const) {
        reject('unsupported_scene_value', subpath, 'Choose a value allowed by the scene contract.');
      }
    }
  }
  check(brief, {
    schemaVersion: value(SCENE_BRIEF_VERSION), mode: value('equipment'),
    source: sourceSchema(checks[classification]), visibility: visibilitySchema(classification),
    composition: compositionSchema()
  }, '$');
  return { valid: errors.length === 0, errors };
}

export function validatePublicSceneBrief(brief) {
  return validateBrief(brief, 'public-sample');
}

export function validateVisibleSceneBrief(brief) {
  return validateBrief(brief, 'player-visible');
}

// This compiler consumes only a validated closed brief and never receives narration or asset code.
export function renderBriefSvg(brief) {
  const { resolution, backdrop } = brief.composition;
  const side = sizes[resolution];
  const svg = renderScene({
    schemaVersion: SCENE_SCHEMA_VERSION, camera: 'portrait-frame', background: backdrop,
    instances: [{ id: 'sample-item', assetId: ITEM, view: 'front', x: 384, y: 256, scale: 1.7, depth: 0 }]
  }, approvedAssets, { width: side, height: side });
  return { svg, width: side, height: side };
}

export const APPEARANCE_LOCK_VERSION = 'appearance-lock/1.0.0';
const slug = { type: 'string', pattern: '^[a-z][a-z0-9-]{1,47}$', maxLength: 48 };

// Draft contract for local reference. Character families and private lookup arrive in C5.
export function appearanceLockDraftSchema() {
  return shape({
    schemaVersion: value(APPEARANCE_LOCK_VERSION),
    appearanceId: slug,
    revision: { type: 'integer', minimum: 1, maximum: 2147483647 },
    visibility: visibilitySchema('player-visible'),
    identity: shape({ race: { enum: ['human', 'elf', 'dwarf', 'orc'] }, gender: { enum: ['male', 'female'] } }),
    style: shape({ profile: { enum: ['legacy-cel', 'anime-cel-01'] }, version: value('1.0.0') }),
    components: shape({ body: slug, face: slug, hair: slug }),
    distinctiveMarks: { type: 'array', items: slug, uniqueItems: true, maxItems: 4 },
    seed: { type: 'integer', minimum: 0, maximum: 4294967295 }
  }, { $schema: 'https://json-schema.org/draft/2020-12/schema' });
}
