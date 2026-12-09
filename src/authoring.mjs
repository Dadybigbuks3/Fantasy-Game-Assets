import { createExample, getAssetSchema, packageAsset as packageV1, renderAsset as renderV1, SCHEMA_VERSION, MAX_ASSET_BYTES, validateAsset as validateV1 } from './core.mjs';
import { getAssetSchemaV2, migrateAssetV1, packageAssetV2, renderAssetV2, validateAssetV2 } from './asset-v2.mjs';
import { ASSET_SCHEMA_V2 } from './registry.mjs';
import { has, isObject } from './primitives.mjs';

export const SUPPORTED_ASSET_SCHEMAS = Object.freeze([SCHEMA_VERSION, ASSET_SCHEMA_V2]);
export const MAX_PATCH_OPERATIONS = 16;
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const isVersionedAsset = asset => asset?.schemaVersion === ASSET_SCHEMA_V2;
export const assetTemplateId = asset => isVersionedAsset(asset) ? asset.family?.id : asset?.template;
export const renderAsset = (asset, view, options) => isVersionedAsset(asset)
  ? renderAssetV2(asset, view, options) : renderV1(asset, view, options);
export const packageAsset = asset => isVersionedAsset(asset) ? packageAssetV2(asset) : packageV1(asset);
export const assetSchemaFor = version => version === ASSET_SCHEMA_V2 ? getAssetSchemaV2() : getAssetSchema();

export function createAssetDraft(templateId, version = SCHEMA_VERSION, overrides) {
  if (version === SCHEMA_VERSION) return createExample(templateId, overrides);
  if (version !== ASSET_SCHEMA_V2) throw new Error(`Use a supported recipe schema: ${SUPPORTED_ASSET_SCHEMAS.join(', ')}.`);
  const draft = migrateAssetV1(createExample(templateId));
  if (!isObject(overrides)) return draft;
  return {
    ...draft, ...overrides, schemaVersion: draft.schemaVersion, family: draft.family, kind: draft.kind,
    identity: { ...draft.identity, ...overrides.identity },
    parameters: { ...draft.parameters, ...overrides.parameters }
  };
}

const REPAIRS = {
  path_syntax: 'Use valid SVG command groups, beginning with M, such as M 96 110 L 160 110 Z.',
  path_vocabulary: 'Use absolute M, L, H, V, Q, C and Z commands with numeric coordinates.',
  path_bounds: 'Keep path coordinates and control points within 0–256.',
  missing_view: 'Add the missing view with a mode and layers array.',
  empty_custom_view: 'Add at least one valid shape or switch this view to template mode.',
  palette_reference: 'Use a declared palette token or "none".',
  geometry_bounds: 'Place the entire socket or decal rectangle within the 256-unit view.',
  explicit_left_required: 'Add an explicit left view and place its details in left-view coordinates.',
  decal_zone: 'Choose a decal zone for the same view.',
  shape_bounds: 'Move or resize the shape so its coordinates remain within 0–256.',
  unknown_field: 'Remove the unsupported field or check the template schema for its correct name.'
};

const escapePointer = segment => segment.replaceAll('~', '~0').replaceAll('/', '~1');

// Validator paths are deliberately simple. Only emit a repair pointer when that path can
// be followed unambiguously through the current JSON, or identifies one missing property.
function issuePointer(path, asset) {
  if (typeof path !== 'string' || path[0] !== '$') return null;
  if (path === '$') return '';
  let rest = path.slice(1);
  let value = asset;
  const segments = [];
  while (rest) {
    if (rest.startsWith('.') && isObject(value)) {
      const keys = Object.keys(value).filter(key => rest === `.${key}` || rest.startsWith(`.${key}.`) || rest.startsWith(`.${key}[`));
      if (keys.length > 1) return null;
      const key = keys[0] ?? (/^\.([a-zA-Z0-9_-]+)$/.exec(rest)?.[1]);
      if (!key || BLOCKED_KEYS.has(key)) return null;
      segments.push(key);
      rest = rest.slice(key.length + 1);
      value = has(value, key) ? value[key] : undefined;
      continue;
    }
    const match = /^\[(0|[1-9]\d*)\]/.exec(rest);
    if (!match || !Array.isArray(value) || !has(value, match[1])) return null;
    segments.push(match[1]);
    value = value[match[1]];
    rest = rest.slice(match[0].length);
  }
  return '/' + segments.map(escapePointer).join('/');
}

export function withRepairHints(report, asset) {
  const version = asset?.schemaVersion;
  const sourceSchemaVersion = typeof version === 'string' ? version.slice(0, 64) : null;
  return {
    ...report,
    sourceSchemaVersion,
    targetSchemaVersion: SUPPORTED_ASSET_SCHEMAS.includes(sourceSchemaVersion) ? sourceSchemaVersion : SCHEMA_VERSION,
    errors: report.errors.map(issue => {
      const pointer = issuePointer(issue.path, asset);
      const repair = issue.code === 'schema_version'
        ? `Use ${SUPPORTED_ASSET_SCHEMAS.join(' or ')} and the matching recipe fields. Migrate v1 with the versioned recipe conversion.`
        : REPAIRS[issue.code] ?? issue.message;
      return { ...issue, ...(pointer === null ? {} : { pointer }), repair };
    })
  };
}

export function checkAsset(asset) {
  return withRepairHints(isVersionedAsset(asset) ? validateAssetV2(asset) : validateV1(asset), asset);
}

function readSegments(pointer) {
  if (typeof pointer !== 'string' || pointer.length > 512 || !pointer.startsWith('/')) {
    throw new Error('Use a non-root JSON pointer starting with "/".');
  }
  const segments = pointer.slice(1).split('/');
  if (segments.length > 24) throw new Error('Use a JSON pointer with at most 24 segments.');
  return segments.map(segment => {
    if (/~(?![01])/.test(segment)) throw new Error('Use ~0 for "~" and ~1 for "/".');
    const key = segment.replaceAll('~1', '/').replaceAll('~0', '~');
    if (BLOCKED_KEYS.has(key)) throw new Error('This property name is reserved.');
    return key;
  });
}

function arrayIndex(array, key, allowEnd) {
  if (allowEnd && key === '-') return array.length;
  if (!/^(0|[1-9]\d*)$/.test(key)) throw new Error('Use a valid array index.');
  const index = Number(key);
  if (!Number.isSafeInteger(index) || index > array.length || (!allowEnd && index === array.length)) {
    throw new Error('Array index is outside the current array.');
  }
  return index;
}

function applyOperation(candidate, operation) {
  if (!isObject(operation) || !['add', 'replace', 'remove'].includes(operation.op) ||
      Object.keys(operation).some(key => !['op', 'path', 'value'].includes(key))) {
    throw new Error('Use an add, replace or remove operation with a path.');
  }
  const { op, path, value } = operation;
  if (has(operation, 'value') !== (op !== 'remove')) throw new Error('Supply a value for add or replace. Omit it for remove.');
  const keys = readSegments(path);
  const key = keys.pop();
  let parent = candidate;
  for (const part of keys) {
    const index = Array.isArray(parent) ? arrayIndex(parent, part, false) : part;
    if ((!Array.isArray(parent) && !isObject(parent)) || !has(parent, index)) throw new Error('The parent path does not exist.');
    parent = parent[index];
  }
  if (Array.isArray(parent)) {
    const index = arrayIndex(parent, key, op === 'add');
    if (op === 'remove') parent.splice(index, 1);
    else if (op === 'add') parent.splice(index, 0, structuredClone(value));
    else parent[index] = structuredClone(value);
    return;
  }
  if (!isObject(parent) || (op !== 'add' && !has(parent, key))) throw new Error('The target path does not exist.');
  if (op === 'remove') delete parent[key];
  else parent[key] = structuredClone(value);
}

export function patchAsset(asset, operations) {
  const reject = (code, message, operationIndex = null) => ({
    applied: false, valid: false,
    error: { code, message, ...(operationIndex === null ? {} : { operationIndex }) }
  });
  if (!isObject(asset)) return reject('patch_asset', 'Provide a JSON object as the input asset.');
  if (!Array.isArray(operations) || !operations.length || operations.length > MAX_PATCH_OPERATIONS) {
    return reject('patch_operations', `Provide between one and ${MAX_PATCH_OPERATIONS} operations.`);
  }
  let candidate;
  try { candidate = structuredClone(asset); }
  catch { return reject('patch_asset', 'Provide serializable asset data.'); }
  for (const [index, operation] of operations.entries()) {
    try { applyOperation(candidate, operation); }
    catch (error) { return reject('patch_path', error.message, index); }
  }
  const validation = checkAsset(candidate);
  if (validation.stats?.bytes > MAX_ASSET_BYTES) return reject('size_limit', 'The patched asset exceeds 128 KiB.');
  return { applied: true, valid: validation.valid, asset: candidate, changedPaths: operations.map(op => op.path), validation };
}
