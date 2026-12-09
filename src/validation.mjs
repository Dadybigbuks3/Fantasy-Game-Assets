import { CANVAS, SCHEMA_VERSION, MAX_ASSET_BYTES, RACES, GENDERS, PALETTE, COMMON, TEMPLATES } from './catalog.mjs';
import { finite, has, identifier, invalidXmlText, isObject } from './primitives.mjs';

const GEOMETRY = {
  path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx'], circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], polygon: ['points'], polyline: ['points']
};

/** A portable JSON Schema for authoring assistance; validateAsset is the authoritative validator. */
export function getAssetSchema() {
  const paint = {type: 'string', pattern: '^(none|[a-z][a-z0-9_]{0,31})$'};
  const coordinate = {type: 'number', minimum: 0, maximum: CANVAS};
  const shapeSchema = {oneOf: Object.entries(GEOMETRY).map(([type, keys]) => ({
    type: 'object', additionalProperties: false,
    required: ['type', ...keys.filter(key => !(type === 'rect' && key === 'rx'))],
    properties: {
      type: {const: type}, fill: paint, stroke: paint,
      strokeWidth: {type: 'number', minimum: 0, maximum: 8}, opacity: {type: 'number', minimum: 0, maximum: 1},
      ...Object.fromEntries(keys.map(key => [key, key === 'd'
        ? {type: 'string', minLength: 3, maxLength: 6000, pattern: '^[MLHVQCZ0-9.,+\\- \\t\\r\\n]+$'}
        : key === 'points' ? {type: 'array', minItems: type === 'polygon' ? 6 : 4, maxItems: 128, items: coordinate} : coordinate]))
    }
  }))};
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Fantasy Asset Companion recipe', type: 'object', additionalProperties: false,
    required: ['schemaVersion', 'id', 'name', 'template', 'race', 'seed', 'palette', 'parameters', 'views'],
    properties: {
      schemaVersion: {const: SCHEMA_VERSION}, id: {type: 'string', pattern: '^[a-z][a-z0-9-]{1,63}$'},
      name: {type: 'string', minLength: 1, maxLength: 100}, description: {type: 'string', maxLength: 1000},
      template: {enum: Object.keys(TEMPLATES)}, race: {enum: RACES}, gender: {enum: GENDERS},
      seed: {type: 'integer', minimum: 0, maximum: 4294967295},
      palette: {type: 'object', required: Object.keys(PALETTE), maxProperties: 24, propertyNames: {pattern: '^[a-z][a-z0-9_]{0,31}$'}, additionalProperties: {type: 'string', pattern: '^#[0-9A-Fa-f]{6}$'}},
      parameters: {type: 'object', description: 'Use getTemplate(template).parameterSchema.'},
      views: {type: 'object', description: 'Required views depend on the template.', additionalProperties: {
        type: 'object', additionalProperties: false, required: ['mode', 'layers'], properties: {
          mode: {enum: ['template', 'custom']}, layers: {type: 'array', maxItems: 16, items: {
            type: 'object', required: ['id', 'shapes'], additionalProperties: false, properties: {
              id: {type: 'string', pattern: '^[a-z][a-z0-9_-]{0,63}$'},
              shapes: {type: 'array', maxItems: 64, items: shapeSchema}
            }
          }}
        }
      }}
    }
  };
}

export function checkKeys(object, allowed, path, fail) {
  for (const key of Object.keys(object)) if (!allowed.includes(key)) fail('unknown_field', `${path}.${key}`, `Unsupported field "${key}".`);
}

export function checkPath(d, path, fail) {
  if (typeof d !== 'string' || d.length < 3 || d.length > 6000) {
    fail('path_length', path, 'Path must be a string of 3–6000 characters.'); return;
  }
  if (!/^[MLHVQCZ0-9.,+\- \t\r\n]+$/.test(d)) {
    fail('path_vocabulary', path, 'Only absolute M, L, H, V, Q, C, Z commands and numeric coordinates are supported.'); return;
  }
  const tokenPattern = /[MLHVQCZ,]|[-+]?(?:\d*\.\d+|\d+\.?\d*)/gy;
  const command = /^[MLHVQCZ]$/;
  const tokens = [];
  let offset = 0;
  while (offset < d.length) {
    if (/[ \t\r\n]/.test(d[offset])) {
      offset++;
      continue;
    }
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(d);
    if (!match) {fail('path_syntax', path, 'Use well-formed numeric coordinates.'); return;}
    tokens.push(match[0]);
    offset = tokenPattern.lastIndex;
  }
  const isNumber = token => token !== undefined && token !== ',' && !command.test(token);
  if (tokens[0] !== 'M' || tokens.some((token, index) => token === ',' && !(isNumber(tokens[index - 1]) && isNumber(tokens[index + 1])))) {
    fail('path_syntax', path, 'Start with M and use commas only between numbers.');
    return;
  }
  const groups = tokens.filter(token => token !== ',');
  let cursor = 0;
  const counts = {M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6};
  while (cursor < groups.length) {
    const cmd = groups[cursor++];
    if (!command.test(cmd)) {fail('path_syntax', path, 'Each coordinate group must follow a supported command.'); return;}
    if (cmd === 'Z') continue;
    let count = 0;
    while (cursor < groups.length && !command.test(groups[cursor])) {
      const value = Number(groups[cursor++]); count++;
      if (!Number.isFinite(value) || value < 0 || value > CANVAS) {fail('path_bounds', path, 'Path coordinates and control points must be between 0 and 256.'); return;}
    }
    if (!count || count % counts[cmd] !== 0) {fail('path_syntax', path, `${cmd} needs coordinate groups of ${counts[cmd]} numbers.`); return;}
  }
}

function checkShape(shape, path, palette, fail) {
  if (!isObject(shape)) {fail('shape_type', path, 'Each shape must be an object.'); return;}
  if (typeof shape.type !== 'string' || !has(GEOMETRY, shape.type)) {fail('shape_type', `${path}.type`, `Choose ${Object.keys(GEOMETRY).join(', ')}.`); return;}
  checkKeys(shape, ['type', ...GEOMETRY[shape.type], 'fill', 'stroke', 'strokeWidth', 'opacity'], path, fail);
  for (const key of ['fill', 'stroke']) if (has(shape, key)) {
    if (typeof shape[key] !== 'string' || (shape[key] !== 'none' && !has(palette, shape[key]))) fail('palette_reference', `${path}.${key}`, 'Use a declared palette token or "none".');
  }
  for (const [key, min, max] of [['strokeWidth', 0, 8], ['opacity', 0, 1]]) if (has(shape, key) && (!finite(shape[key]) || shape[key] < min || shape[key] > max)) fail('shape_range', `${path}.${key}`, `Expected a number from ${min} to ${max}.`);
  if (shape.type === 'path') {checkPath(shape.d, `${path}.d`, fail); return;}
  if (['polygon', 'polyline'].includes(shape.type)) {
    const minimum = shape.type === 'polygon' ? 6 : 4;
    if (!Array.isArray(shape.points) || shape.points.length < minimum || shape.points.length > 128 || shape.points.length % 2) fail('points', `${path}.points`, `Use an even array of ${minimum}–128 numbers.`);
    else if (shape.points.some(n => !finite(n) || n < 0 || n > CANVAS)) fail('shape_bounds', `${path}.points`, 'Point coordinates must be between 0 and 256.');
    return;
  }
  const required = GEOMETRY[shape.type].filter(key => !(shape.type === 'rect' && key === 'rx'));
  for (const key of required) if (!finite(shape[key]) || shape[key] < 0 || shape[key] > CANVAS) fail('shape_bounds', `${path}.${key}`, 'Expected a number between 0 and 256.');
  if (shape.type === 'rect' && has(shape, 'rx') && (!finite(shape.rx) || shape.rx < 0 || shape.rx > CANVAS)) fail('shape_bounds', `${path}.rx`, 'Corner radius must be between 0 and 256.');
  if (shape.type === 'rect' && finite(shape.x) && finite(shape.width) && finite(shape.y) && finite(shape.height) && (shape.x + shape.width > CANVAS || shape.y + shape.height > CANVAS)) fail('shape_bounds', path, 'Rectangle extends outside the canvas.');
  if (shape.type === 'circle' && [shape.cx, shape.cy, shape.r].every(finite) && (shape.cx - shape.r < 0 || shape.cx + shape.r > CANVAS || shape.cy - shape.r < 0 || shape.cy + shape.r > CANVAS)) fail('shape_bounds', path, 'Circle extends outside the canvas.');
  if (shape.type === 'ellipse' && [shape.cx, shape.cy, shape.rx, shape.ry].every(finite) && (shape.cx - shape.rx < 0 || shape.cx + shape.rx > CANVAS || shape.cy - shape.ry < 0 || shape.cy + shape.ry > CANVAS)) fail('shape_bounds', path, 'Ellipse extends outside the canvas.');
}

export function validateAsset(asset) {
  const errors = [], warnings = [];
  const fail = (code, path, message) => {if (errors.length < 80) errors.push({code, path, message});};
  let bytes = 0, totalShapes = 0;
  try {bytes = new TextEncoder().encode(JSON.stringify(asset)).length;} catch {fail('json', '$', 'Asset must be serializable JSON without circular references.');}
  if (bytes > MAX_ASSET_BYTES) fail('size_limit', '$', `Asset exceeds the ${MAX_ASSET_BYTES}-byte limit.`);
  if (!isObject(asset)) {fail('asset_type', '$', 'Asset must be a plain JSON object.'); return {valid: false, errors, warnings, stats: {bytes, shapes: 0}};}
  if (errors.length) return {valid: false, errors, warnings, stats: {bytes, shapes: 0}};
  checkKeys(asset, ['schemaVersion', 'id', 'name', 'description', 'template', 'race', 'gender', 'seed', 'palette', 'parameters', 'views'], '$', fail);
  if (asset.schemaVersion !== SCHEMA_VERSION) fail('schema_version', '$.schemaVersion', `Use schemaVersion "${SCHEMA_VERSION}".`);
  if (typeof asset.id !== 'string' || !/^[a-z][a-z0-9-]{1,63}$/.test(asset.id)) fail('asset_id', '$.id', 'Use 2–64 lowercase letters, numbers and hyphens, beginning with a letter.');
  if (typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 100 || invalidXmlText.test(asset.name)) fail('asset_name', '$.name', 'Use a nonempty name of at most 100 characters using printable XML characters.');
  if (has(asset, 'description') && (typeof asset.description !== 'string' || asset.description.length > 1000)) fail('description', '$.description', 'Description must be at most 1000 characters.');
  const t = typeof asset.template === 'string' && has(TEMPLATES, asset.template) ? TEMPLATES[asset.template] : null;
  if (!t) fail('template', '$.template', `Choose ${Object.keys(TEMPLATES).join(', ')}.`);
  if (!RACES.includes(asset.race)) fail('race', '$.race', `Choose ${RACES.join(', ')}.`);
  if (t?.supportedGenders.length) {
    if (!GENDERS.includes(asset.gender)) fail('gender', '$.gender', 'This armor template requires an explicit male or female category.');
  } else if (has(asset, 'gender')) fail('gender_not_applicable', '$.gender', 'Weapons do not use a gender-specific fit. Omit gender for this category.');
  if (!Number.isInteger(asset.seed) || asset.seed < 0 || asset.seed > 4294967295) fail('seed', '$.seed', 'Seed must be an integer from 0 to 4294967295.');
  const palette = isObject(asset.palette) ? asset.palette : {};
  if (!isObject(asset.palette) || Object.keys(palette).length > 24) fail('palette', '$.palette', 'Palette must be an object with at most 24 colors.');
  for (const [key, value] of Object.entries(palette)) {
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(key)) fail('palette_token', `$.palette.${key}`, 'Palette names must use lowercase letters, numbers and underscores.');
    if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) fail('palette_color', `$.palette.${key}`, 'Palette values must be six-digit hex colors, such as #8195A5.');
  }
  for (const key of Object.keys(PALETTE)) if (!has(palette, key)) fail('missing_color', `$.palette.${key}`, `Required palette token "${key}" is missing.`);
  if (!isObject(asset.parameters)) fail('parameters', '$.parameters', 'Parameters must be an object.');
  else if (t) {
    const rules = t.parameterSchema.properties;
    checkKeys(asset.parameters, Object.keys(rules), '$.parameters', fail);
    for (const [key, rule] of Object.entries(rules)) {
      const value = asset.parameters[key];
      if (rule.type === 'string') {if (!rule.enum.includes(value)) fail('parameter_enum', `$.parameters.${key}`, `Choose ${rule.enum.join(', ')}.`);}
      else if (!finite(value) || value < rule.minimum || value > rule.maximum || (rule.type === 'integer' && !Number.isInteger(value))) fail('parameter_range', `$.parameters.${key}`, `Expected ${rule.type} from ${rule.minimum} to ${rule.maximum}.`);
    }
  }
  if (!isObject(asset.views)) fail('views', '$.views', 'Views must be an object.');
  else if (t) {
    checkKeys(asset.views, [...t.requiredViews, ...t.optionalViews], '$.views', fail);
    for (const view of t.requiredViews) if (!has(asset.views, view)) fail('missing_view', `$.views.${view}`, `The ${view} view is required by ${asset.template}.`);
    for (const [viewName, view] of Object.entries(asset.views)) {
      const vp = `$.views.${viewName}`;
      if (!isObject(view)) {fail('view', vp, 'Each view must be an object.'); continue;}
      checkKeys(view, ['mode', 'layers'], vp, fail);
      if (!['template', 'custom'].includes(view.mode)) fail('view_mode', `${vp}.mode`, 'Choose template or custom.');
      if (!Array.isArray(view.layers) || view.layers.length > 16) {fail('layers', `${vp}.layers`, 'Use an array of at most 16 layers.'); continue;}
      const ids = new Set(); let viewShapes = 0;
      for (let i = 0; i < view.layers.length; i++) {
        const layer = view.layers[i], lp = `${vp}.layers[${i}]`;
        if (!isObject(layer)) {fail('layer', lp, 'Each layer must be an object.'); continue;}
        checkKeys(layer, ['id', 'shapes'], lp, fail);
        if (!identifier(layer.id) || ids.has(layer.id)) fail('layer_id', `${lp}.id`, 'Use a unique lowercase layer identifier.');
        ids.add(layer.id);
        if (!Array.isArray(layer.shapes) || layer.shapes.length > 64) {fail('shapes', `${lp}.shapes`, 'Use an array of at most 64 shapes.'); continue;}
        totalShapes += layer.shapes.length; viewShapes += layer.shapes.length;
        layer.shapes.forEach((shape, index) => checkShape(shape, `${lp}.shapes[${index}]`, palette, fail));
      }
      if (view.mode === 'custom' && viewShapes === 0) fail('empty_custom_view', vp, 'A custom view must contain at least one shape.');
      if (view.mode === 'custom') warnings.push({code: 'custom_fit', path: vp, message: 'Custom artwork keeps standard anchors, but fit and appearance need visual review.'});
    }
    if (t.category === 'armor' && !asset.views.left && asset.views.side?.layers?.length) warnings.push({code: 'mirrored_detail', path: '$.views.side', message: 'The left view mirrors side details. Add an explicit left view for asymmetrical artwork.'});
  }
  if (totalShapes > COMMON.limits.totalShapes) fail('shape_budget', '$.views', `At most ${COMMON.limits.totalShapes} submitted shapes are allowed per asset.`);
  return {valid: errors.length === 0, errors, warnings, stats: {bytes, shapes: totalShapes, views: isObject(asset.views) ? Object.keys(asset.views).length : 0}};
}

export function assertValid(asset) {
  const report = validateAsset(asset);
  if (!report.valid) {
    const error = new Error(`Invalid asset: ${report.errors[0].path}: ${report.errors[0].message}`);
    error.name = 'AssetValidationError'; error.validation = report;
    throw error;
  }
  return report;
}
