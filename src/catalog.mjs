import { clone, has, isObject } from './primitives.mjs';

export const SCHEMA_VERSION = '1.0.0';
export const CORE_VERSION = '0.1.0';
export const MAX_ASSET_BYTES = 131072;
export const CANVAS = 256;
export const RACES = ['human', 'elf', 'dwarf', 'orc'];
export const GENDERS = ['male', 'female'];
export const PALETTE = {
  outline: '#273443', metal: '#8195A5', highlight: '#DBE4E8', shadow: '#4E6478',
  trim: '#D6B574', cloth: '#425E79', wood: '#966747', leather: '#735346', gem: '#72BEC2'
};
const number = (title, minimum, maximum, defaultValue, integer = false) => ({
  title, type: integer ? 'integer' : 'number', minimum, maximum, default: defaultValue
});
const choice = (title, values, defaultValue) => ({title, type: 'string', enum: values, default: defaultValue});
const parameterSchema = properties => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false});
export const COMMON = {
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
export const TEMPLATES = {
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
