/**
 * Fantasy Asset Companion — shared, dependency-free asset compiler.
 * SVG is produced from a bounded data vocabulary; submitted strings are never executed.
 */
export const SCHEMA_VERSION = '1.0.0';
export const CORE_VERSION = '0.1.0';
export const MAX_ASSET_BYTES = 131072;
const CANVAS = 256;
const RACES = ['human', 'elf', 'dwarf', 'orc'];
const GENDERS = ['male', 'female'];
const PALETTE = {
  outline: '#273443', metal: '#8195A5', highlight: '#DBE4E8', shadow: '#4E6478',
  trim: '#D6B574', cloth: '#425E79', wood: '#966747', leather: '#735346', gem: '#72BEC2'
};
const number = (title, minimum, maximum, defaultValue, integer = false) => ({
  title, type: integer ? 'integer' : 'number', minimum, maximum, default: defaultValue
});
const choice = (title, values, defaultValue) => ({title, type: 'string', enum: values, default: defaultValue});
const parameterSchema = properties => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false});
const COMMON = {
  canvas: {width: CANVAS, height: CANVAS, viewBox: '0 0 256 256'},
  supportedRaces: RACES,
  palette: PALETTE,
  style: {name: 'Original fantasy cel-shaded starter art', strokeWidth: 3, maxStrokeWidth: 8},
  shapeTypes: ['path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline'],
  pathCommands: ['M', 'L', 'H', 'V', 'Q', 'C', 'Z'],
  limits: {assetBytes: MAX_ASSET_BYTES, layersPerView: 16, shapesPerLayer: 64, totalShapes: 384},
  notes: [
    'Coordinates are absolute within a 256 × 256 canvas.',
    'Colors in shapes are palette token names or "none"; palette values are six-digit hex colors.',
    'Template mode draws the fitted base before custom layers. Custom mode replaces that base.',
    'The compiler owns standard anchors and decal regions; these are exported in the manifest.',
    'Structural validation is not an artistic-quality certification.'
  ]
};
const TEMPLATES = {
  'weapon.sword': {
    ...COMMON, id: 'weapon.sword', name: 'Sword', label: 'Sword', category: 'weapon',
    description: 'A tapered blade, crossguard, wrapped grip and pommel with controlled ornamental variation.',
    supportedGenders: [], requiredViews: ['front'], views: ['front'], optionalViews: [],
    parameterSchema: parameterSchema({
      bladeLength: number('Blade length', 102, 146, 132),
      bladeWidth: number('Blade width', 14, 34, 22),
      guardWidth: number('Crossguard width', 44, 88, 66),
      gripLength: number('Grip length', 28, 43, 36),
      tip: choice('Blade point', ['spear', 'broad'], 'spear'),
      ornament: choice('Decoration', ['plain', 'gem', 'runes'], 'gem')
    })
  },
  'weapon.mace': {
    ...COMMON, id: 'weapon.mace', name: 'Mace', label: 'Mace', category: 'weapon',
    description: 'A compact flanged or studded mace with a fitted handle and reproducible details.',
    supportedGenders: [], requiredViews: ['front'], views: ['front'], optionalViews: [],
    parameterSchema: parameterSchema({
      headWidth: number('Head width', 40, 82, 60),
      headLength: number('Head length', 40, 74, 56),
      shaftLength: number('Shaft length', 92, 132, 112),
      shaftWidth: number('Shaft width', 10, 20, 14),
      headStyle: choice('Head style', ['flanged', 'studded'], 'flanged'),
      ornament: choice('Decoration', ['plain', 'gem'], 'gem')
    })
  },
  'armor.chest': {
    ...COMMON, id: 'armor.chest', name: 'Fitted chest armor', label: 'Chest armor', category: 'armor',
    description: 'Race- and gender-specific armor fits with front, side and back views, a mirrored left view, and a reserved emblem zone.',
    supportedGenders: GENDERS, requiredViews: ['front', 'side', 'back'], views: ['front', 'side', 'back'], optionalViews: ['left'],
    parameterSchema: parameterSchema({
      shoulderScale: number('Shoulder fit', 0.9, 1.1, 1),
      waistScale: number('Waist fit', 0.9, 1.1, 1),
      lengthScale: number('Torso length', 0.92, 1.08, 1),
      pauldronSize: number('Shoulder plates', 0.6, 1.2, 1),
      waistBands: number('Waist bands', 1, 3, 2, true),
      material: choice('Material', ['plate', 'leather'], 'plate'),
      ornament: choice('Decoration', ['plain', 'chevron', 'sunburst'], 'chevron')
    })
  }
};

const clone = value => JSON.parse(JSON.stringify(value));
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const invalidXmlText = /[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
const identifier = value => typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const round = value => Math.round(value * 1000) / 1000;
const escaped = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));
const mulberry32 = seed => () => {
  let value = seed += 0x6D2B79F5;
  value = Math.imul(value ^ value >>> 15, value | 1);
  value ^= value + Math.imul(value ^ value >>> 7, value | 61);
  return ((value ^ value >>> 14) >>> 0) / 4294967296;
};

export function listTemplates() {
  return Object.values(TEMPLATES).map(t => ({
    id: t.id, name: t.name, label: t.label, description: t.description, category: t.category,
    supportedRaces: [...t.supportedRaces], supportedGenders: [...t.supportedGenders],
    requiredViews: [...t.requiredViews], views: [...t.views]
  }));
}

export function getTemplate(id) {
  if (typeof id !== 'string' || !has(TEMPLATES, id)) throw new Error(`Unknown template: ${String(id).slice(0, 80)}`);
  return clone({...TEMPLATES[id], schemaVersion: SCHEMA_VERSION, coreVersion: CORE_VERSION,
    shapeVocabulary: {
      path: {required: ['d'], example: {type: 'path', d: 'M 116 94 L 128 84 L 140 94', fill: 'none', stroke: 'trim', strokeWidth: 2}},
      rect: {required: ['x', 'y', 'width', 'height'], optional: ['rx']},
      circle: {required: ['cx', 'cy', 'r']}, ellipse: {required: ['cx', 'cy', 'rx', 'ry']},
      line: {required: ['x1', 'y1', 'x2', 'y2']},
      polygon: {required: ['points'], pointsFormat: 'Flat array [x1,y1,x2,y2,x3,y3,...]'},
      polyline: {required: ['points'], pointsFormat: 'Flat array [x1,y1,x2,y2,...]'},
      common: {optional: ['fill', 'stroke', 'strokeWidth', 'opacity'], colors: 'Palette token names or none'}
    }
  });
}

export function createExample(templateId = 'weapon.sword', overrides = {}) {
  const t = getTemplate(templateId);
  const parameters = Object.fromEntries(Object.entries(t.parameterSchema.properties).map(([key, rule]) => [key, rule.default]));
  const names = {'weapon.sword': 'Warden sword', 'weapon.mace': 'Stonewatch mace', 'armor.chest': 'Elven guard breastplate'};
  const asset = {
    schemaVersion: SCHEMA_VERSION,
    id: templateId === 'armor.chest' ? 'elven-guard-breastplate' : templateId === 'weapon.mace' ? 'stonewatch-mace' : 'warden-sword',
    name: names[templateId],
    template: templateId,
    race: templateId === 'armor.chest' ? 'elf' : 'human',
    ...(t.supportedGenders.length ? {gender: 'male'} : {}),
    seed: 42,
    palette: clone(PALETTE),
    parameters,
    views: Object.fromEntries(t.requiredViews.map(view => [view, {mode: 'template', layers: []}]))
  };
  if (!isObject(overrides)) return asset;
  return {
    ...asset, ...clone(overrides),
    parameters: {...parameters, ...(overrides.parameters || {})},
    palette: {...asset.palette, ...(overrides.palette || {})},
    views: overrides.views ? clone(overrides.views) : asset.views
  };
}

/** A portable JSON Schema for authoring assistance; validateAsset is the authoritative validator. */
export function getAssetSchema() {
  const paint = {type: 'string', pattern: '^(none|[a-z][a-z0-9_]{0,31})$'};
  const coordinate = {type: 'number', minimum: 0, maximum: CANVAS};
  const geometry = {path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], polygon: ['points'], polyline: ['points']};
  const shapeSchema = {oneOf: Object.entries(geometry).map(([type, keys]) => ({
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

function checkKeys(object, allowed, path, fail) {
  for (const key of Object.keys(object)) if (!allowed.includes(key)) fail('unknown_field', `${path}.${key}`, `Unsupported field "${key}".`);
}

function checkPath(d, path, fail) {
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
  const geometry = {
    path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx'], circle: ['cx', 'cy', 'r'],
    ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], polygon: ['points'], polyline: ['points']
  };
  if (typeof shape.type !== 'string' || !has(geometry, shape.type)) {fail('shape_type', `${path}.type`, `Choose ${Object.keys(geometry).join(', ')}.`); return;}
  checkKeys(shape, ['type', ...geometry[shape.type], 'fill', 'stroke', 'strokeWidth', 'opacity'], path, fail);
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
  const required = geometry[shape.type].filter(key => !(shape.type === 'rect' && key === 'rx'));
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

const path = (d, fill = 'metal', stroke = 'outline', strokeWidth = 3, opacity) => ({type: 'path', d, fill, stroke, strokeWidth, ...(opacity === undefined ? {} : {opacity})});
const rect = (x, y, width, height, fill, rx = 0, stroke = 'outline', strokeWidth = 2) => ({type: 'rect', x, y, width, height, rx, fill, stroke, strokeWidth});
const circle = (cx, cy, r, fill, stroke = 'outline', strokeWidth = 2) => ({type: 'circle', cx, cy, r, fill, stroke, strokeWidth});
const line = (x1, y1, x2, y2, stroke = 'outline', strokeWidth = 2) => ({type: 'line', x1, y1, x2, y2, stroke, strokeWidth});

function swordShapes(asset) {
  const p = asset.parameters, half = p.bladeWidth / 2, guardY = 169, tipY = guardY - p.bladeLength;
  const gripEnd = guardY + p.gripLength + 8, halfGuard = p.guardWidth / 2;
  const tipShoulder = tipY + (p.tip === 'broad' ? 20 : 31);
  const rand = mulberry32(asset.seed), shapes = [];
  shapes.push(path(`M 128 ${tipY} L ${128 + half} ${tipShoulder} L ${128 + half} ${guardY - 7} L 128 ${guardY + 1} L ${128 - half} ${guardY - 7} L ${128 - half} ${tipShoulder} Z`));
  shapes.push(path(`M 128 ${tipY + 4} L 128 ${guardY - 2} L ${128 - half + 3} ${guardY - 9} L ${128 - half + 3} ${tipShoulder + 1} Z`, 'highlight', 'none', 0));
  shapes.push(path(`M 130 ${tipY + 14} L ${128 + half - 2} ${tipShoulder + 1} L ${128 + half - 2} ${guardY - 9} L 130 ${guardY - 4} Z`, 'shadow', 'none', 0));
  shapes.push(line(128, tipY + 24, 128, guardY - 11, 'metal', 1));
  shapes.push(rect(120, guardY + 4, 16, p.gripLength + 6, 'leather', 5));
  for (let y = guardY + 12; y < gripEnd - 4; y += 7) shapes.push(line(121, y, 135, y + 4, 'trim', 1.5));
  const sweep = asset.race === 'elf' ? 10 : asset.race === 'orc' ? -5 : 4;
  shapes.push(path(`M ${128 - halfGuard} ${guardY + 5} L ${128 - halfGuard + 5} ${guardY - 6 - sweep} Q 128 ${guardY + 4} ${128 + halfGuard - 5} ${guardY - 6 - sweep} L ${128 + halfGuard} ${guardY + 5} Q 128 ${guardY + 12} ${128 - halfGuard} ${guardY + 5} Z`, 'trim'));
  shapes.push(circle(128, gripEnd + 4, 10, 'trim'));
  shapes.push(circle(128, gripEnd + 4, 4, p.ornament === 'gem' ? 'gem' : 'metal', 'outline', 1));
  if (p.ornament === 'gem') shapes.push(path(`M 128 ${guardY - 5} L 134 ${guardY + 1} L 128 ${guardY + 7} L 122 ${guardY + 1} Z`, 'gem', 'outline', 1.5));
  if (p.ornament === 'runes') for (let i = 0; i < 4; i++) {
    const y = guardY - 24 - i * 15, sign = rand() > .5 ? 1 : -1;
    shapes.push(path(`M 126 ${y - 4} L 126 ${y + 4} M 126 ${y} L ${126 + sign * 5} ${y - 3}`, 'none', 'trim', 1.5));
  }
  return shapes;
}

function maceShapes(asset) {
  const p = asset.parameters, half = p.headWidth / 2, top = 30, end = top + p.headLength;
  const bottom = end + p.shaftLength, shapes = [];
  shapes.push(rect(128 - p.shaftWidth / 2, end - 5, p.shaftWidth, p.shaftLength + 9, 'wood', 4));
  shapes.push(rect(128 - p.shaftWidth / 2 - 2, bottom - 37, p.shaftWidth + 4, 35, 'leather', 3));
  for (let y = bottom - 31; y < bottom - 4; y += 7) shapes.push(line(128 - p.shaftWidth / 2, y, 128 + p.shaftWidth / 2, y + 4, 'trim', 1.5));
  shapes.push(path(`M ${128 - half + 9} ${top + 7} Q 128 ${top - 2} ${128 + half - 9} ${top + 7} L ${128 + half} ${end - 10} Q 128 ${end + 5} ${128 - half} ${end - 10} Z`));
  if (p.headStyle === 'flanged') {
    for (const offset of [-.65, 0, .65]) {
      const x = 128 + half * offset;
      shapes.push(path(`M ${x - 5} ${top + 4} L ${x + 3} ${top} L ${x + 9} ${end - 9} L ${x + 3} ${end} L ${x - 5} ${end - 4} Z`, offset < 0 ? 'highlight' : 'shadow', 'outline', 2));
    }
  } else {
    const rand = mulberry32(asset.seed);
    for (let row = 0; row < 3; row++) for (const side of [-1, 1]) {
      const x = 128 + side * half * .53, y = top + 13 + row * (p.headLength - 24) / 2;
      shapes.push(circle(x, y, 3 + rand() * 1.2, 'highlight', 'outline', 1.5));
    }
  }
  shapes.push(rect(128 - half + 3, end - 9, p.headWidth - 6, 9, 'trim', 2));
  shapes.push(circle(128, bottom + 5, 8, 'trim'));
  if (p.ornament === 'gem') shapes.push(circle(128, bottom + 5, 3, 'gem', 'outline', 1));
  return shapes;
}

function armorDimensions(asset) {
  const factor = {human: 1, elf: .91, dwarf: 1.1, orc: 1.18}[asset.race];
  const short = asset.race === 'dwarf' ? .88 : asset.race === 'elf' ? 1.03 : 1;
  return {
    shoulder: (asset.gender === 'female' ? 46 : 50) * factor * asset.parameters.shoulderScale,
    waist: (asset.gender === 'female' ? 31 : 37) * factor * asset.parameters.waistScale,
    bottom: 60 + 142 * short * asset.parameters.lengthScale,
    pauldron: 22 * asset.parameters.pauldronSize
  };
}

function armorSideScale(asset) {
  const {shoulder, waist} = armorDimensions(asset);
  return round(Math.max(.86, Math.min(1.2, (shoulder + waist) / 84)));
}

function armorShapes(asset, view) {
  const p = asset.parameters, {shoulder: s, waist: w, bottom: b, pauldron: z} = armorDimensions(asset);
  const fill = p.material === 'leather' ? 'leather' : 'metal';
  const shade = p.material === 'leather' ? 'wood' : 'highlight';
  const shapes = [];
  if (view === 'side') {
    shapes.push(path(`M 111 52 Q 148 42 162 67 L 168 113 Q 160 151 161 ${b - 6} L 109 ${b} Q 116 151 101 113 L 96 76 Z`, fill));
    shapes.push(path(`M 151 66 Q 169 91 157 128 L 153 ${b - 14} L 139 ${b - 11} L 145 105 Z`, 'shadow', 'none', 0));
    shapes.push(path(`M 110 58 Q 126 51 143 61 L 136 79 Q 111 77 100 88 L 96 76 Z`, shade, 'none', 0));
    shapes.push(path(`M 98 64 Q 123 46 149 62 L 154 ${79 + z} Q 130 ${91 + z} 101 ${84 + z} L 88 88 Z`, fill));
    shapes.push(path(`M 98 68 Q 123 53 145 66 L 146 76 Q 120 69 94 88 Z`, shade, 'none', 0));
    shapes.push(path(`M 100 ${83 + z} Q 126 ${91 + z} 152 ${78 + z}`, 'none', 'trim', 3));
    shapes.push(path(`M 107 ${b - 26} L 160 ${b - 30} L 162 ${b - 19} L 108 ${b - 14} Z`, 'trim', 'outline', 2));
    shapes.push(rect(129, b - 30, 15, 14, 'shadow', 2, 'trim', 2));
    return shapes;
  }
  for (const sign of [-1, 1]) {
    const x = 128 + sign * s;
    shapes.push(path(`M ${x} 64 Q ${x + sign * z} 56 ${x + sign * (z + 5)} 91 L ${x + sign * (z - 7)} 111 L ${x - sign * 12} 100 L ${x - sign * 7} 72 Z`, fill));
    shapes.push(path(`M ${x} 67 Q ${x + sign * (z - 4)} 65 ${x + sign * (z + 1)} 86 L ${x - sign * 3} 79 Z`, shade, 'none', 0));
    shapes.push(line(x - sign * 7, 96, x + sign * (z - 6), 105, 'trim', 3));
  }
  shapes.push(path(`M ${128 - s} 65 Q 106 47 111 48 L 128 ${view === 'back' ? 54 : 69} L 145 48 Q 150 47 ${128 + s} 65 L ${128 + s - 7} 123 Q ${128 + w} 160 ${128 + w + 2} ${b - 8} Q 128 ${b + 10} ${128 - w - 2} ${b - 8} Q ${128 - w} 160 ${128 - s + 7} 123 Z`, fill));
  shapes.push(path(`M ${128 - s + 5} 70 L 111 54 L 121 70 L ${128 - s + 13} 125 L ${128 - w + 9} ${b - 16} L ${128 - w + 3} ${b - 12} Q ${128 - w + 2} 151 ${128 - s + 11} 121 Z`, shade, 'none', 0));
  shapes.push(path(`M ${128 + s - 7} 74 L ${128 + s - 12} 122 Q ${128 + w - 2} 159 ${128 + w - 4} ${b - 14} L ${128 + w - 13} ${b - 16} Q ${128 + w - 9} 151 ${128 + s - 23} 119 Z`, 'shadow', 'none', 0));
  shapes.push(path(`M ${128 - s + 2} 66 Q 105 49 111 51 L 128 ${view === 'back' ? 57 : 72} L 145 51 Q 151 49 ${128 + s - 2} 66`, 'none', 'trim', 3));
  if (view === 'back') {
    shapes.push(path(`M 128 61 L 128 ${b - 22} M ${128 - s + 12} 88 Q 128 115 ${128 + s - 12} 88`, 'none', 'shadow', 3));
    shapes.push(path(`M ${128 - s + 16} 118 Q 128 136 ${128 + s - 16} 118`, 'none', 'trim', 2));
    for (let y = 113; y < b - 36; y += 17) shapes.push(circle(128, y, 2.5, 'trim', 'none', 0));
  } else if (p.ornament !== 'plain') {
    // Decorations frame the emblem region rather than filling it.
    if (p.ornament === 'chevron') shapes.push(path(`M ${128 - s + 16} 92 L 111 104 M 145 104 L ${128 + s - 16} 92 M 111 151 L 128 163 L 145 151`, 'none', 'trim', 3));
    if (p.ornament === 'sunburst') {
      for (const sign of [-1, 1]) for (let i = 0; i < 4; i++) {
        const y = 106 + i * 11;
        shapes.push(line(128 + sign * 22, y, 128 + sign * (32 + (i % 2) * 4), y - 5, 'trim', 2.5));
      }
      shapes.push(path('M 116 159 L 128 167 L 140 159', 'none', 'trim', 2.5));
    }
  }
  for (let band = 0; band < p.waistBands; band++) {
    const y = b - 12 - band * 13;
    shapes.push(path(`M ${128 - w - 1} ${y - 6} Q 128 ${y + 5} ${128 + w + 1} ${y - 6} L ${128 + w + 1} ${y + 3} Q 128 ${y + 14} ${128 - w - 1} ${y + 3} Z`, band === 0 ? 'trim' : fill, 'outline', 1.8));
  }
  const rand = mulberry32(asset.seed);
  for (const sign of [-1, 1]) {
    const position = 80 + rand() * 7;
    shapes.push(circle(128 + sign * (s - 9), position, 2.4, 'trim', 'outline', 1));
  }
  return shapes;
}

function anchorData(asset, view) {
  if (asset.template === 'weapon.sword') {
    return {anchors: {grip: {x: 128, y: round(169 + 8 + asset.parameters.gripLength / 2)}, tip: {x: 128, y: 169 - asset.parameters.bladeLength}}, decalZones: []};
  }
  if (asset.template === 'weapon.mace') {
    const end = 30 + asset.parameters.headLength + asset.parameters.shaftLength;
    return {anchors: {grip: {x: 128, y: end - 20}, impact: {x: 128, y: 30 + asset.parameters.headLength / 2}}, decalZones: []};
  }
  const {shoulder, bottom} = armorDimensions(asset);
  if (view === 'side' || view === 'left') {
    const mirror = view === 'left';
    const project = x => round(mirror ? 256 - (128 + (x - 128) * armorSideScale(asset)) : 128 + (x - 128) * armorSideScale(asset));
    return {anchors: {neck: {x: project(133), y: 56}, waist: {x: project(134), y: round(bottom - 10)}, shoulder: {x: project(123), y: 69}}, decalZones: []};
  }
  return {
    anchors: {neck: {x: 128, y: 56}, waist: {x: 128, y: round(bottom - 10)}, shoulder_left: {x: round(128 - shoulder), y: 68}, shoulder_right: {x: round(128 + shoulder), y: 68}},
    decalZones: view === 'front' ? [{id: 'chest_emblem', x: 111, y: 108, width: 34, height: 38, clip: 'rectangle', maxOpacity: 1, layer: 'above_armor'}] : []
  };
}

function shapeSvg(shape, palette) {
  const tag = shape.type;
  const names = {strokeWidth: 'stroke-width'};
  const attrs = [];
  for (const [key, value] of Object.entries(shape)) {
    if (key === 'type') continue;
    let output = value;
    if (key === 'fill' || key === 'stroke') output = value === 'none' ? 'none' : palette[value];
    else if (key === 'points') output = value.map(round).join(' ');
    else if (typeof value === 'number') output = round(value);
    attrs.push(`${names[key] || key}="${escaped(output)}"`);
  }
  if (!has(shape, 'fill')) attrs.push('fill="none"');
  if (!has(shape, 'stroke')) attrs.push('stroke="none"');
  attrs.push('stroke-linecap="round"', 'stroke-linejoin="round"');
  return `<${tag} ${attrs.join(' ')}/>`;
}

function assertValid(asset) {
  const report = validateAsset(asset);
  if (!report.valid) {
    const error = new Error(`Invalid asset: ${report.errors[0].path}: ${report.errors[0].message}`);
    error.name = 'AssetValidationError'; error.validation = report;
    throw error;
  }
  return report;
}

export function renderAsset(asset, view = 'front', options = {}) {
  assertValid(asset);
  return renderValidatedAsset(asset, view, options);
}

function renderValidatedAsset(asset, view, options = {}) {
  const t = TEMPLATES[asset.template];
  if (![...t.requiredViews, ...t.optionalViews].includes(view)) throw new Error(`Unsupported view: ${typeof view === 'string' ? view : '(expected a string)'}`);
  const mirrored = view === 'left' && !asset.views.left;
  const definition = asset.views[mirrored ? 'side' : view];
  const baseView = view === 'left' ? 'side' : view;
  let content = '';
  if (definition.mode === 'template') {
    const shapes = asset.template === 'weapon.sword' ? swordShapes(asset) : asset.template === 'weapon.mace' ? maceShapes(asset) : armorShapes(asset, baseView);
    let base = `<g data-layer="template">${shapes.map(shape => shapeSvg(shape, asset.palette)).join('')}</g>`;
    if (asset.template === 'armor.chest' && baseView === 'side') base = `<g transform="translate(128 0) scale(${armorSideScale(asset)} 1) translate(-128 0)">${base}</g>`;
    if (view === 'left' && !mirrored) base = `<g transform="translate(256 0) scale(-1 1)">${base}</g>`;
    content += base;
  }
  for (const layer of definition.layers) content += `<g data-layer="${escaped(layer.id)}">${layer.shapes.map(shape => shapeSvg(shape, asset.palette)).join('')}</g>`;
  if (mirrored) content = `<g transform="translate(256 0) scale(-1 1)">${content}</g>`;
  const clip = `${asset.id}-${view}-canvas`;
  content = `<defs><clipPath id="${clip}"><rect width="256" height="256"/></clipPath></defs><g clip-path="url(#${clip})">${content}</g>`;
  if (options.showAnchors) {
    const {anchors, decalZones} = anchorData(asset, view);
    content += '<g data-layer="guides" font-family="sans-serif" font-size="8" fill="#76E2C5">';
    for (const [name, point] of Object.entries(anchors)) content += `<circle cx="${point.x}" cy="${point.y}" r="3" fill="#76E2C5" stroke="#162830" stroke-width="1"/><text x="${Math.min(194, point.x + 5)}" y="${Math.max(10, point.y - 5)}">${escaped(name)}</text>`;
    for (const zone of decalZones) content += `<rect x="${zone.x}" y="${zone.y}" width="${zone.width}" height="${zone.height}" fill="#76E2C5" fill-opacity="0.12" stroke="#76E2C5" stroke-width="1" stroke-dasharray="3 3"/><text x="${zone.x - 4}" y="${zone.y - 5}">${escaped(zone.id)}</text>`;
    content += '</g>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="${escaped(`${asset.name} — ${view}`)}"><title>${escaped(`${asset.name} — ${view}`)}</title>${content}</svg>`;
}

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
