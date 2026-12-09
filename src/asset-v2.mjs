import { CANVAS, MAX_ASSET_BYTES, SCHEMA_VERSION } from './catalog.mjs';
import { anchorData, armorSideScale, familyShapes } from './families.mjs';
import { clone, escaped, finite, has, identifier, isObject, round, shapeSvg } from './primitives.mjs';
import { ASSET_SCHEMA_V2, FAMILY_VERSION, getFamily, getSizeProfile, getStyleProfile, LAYER_ROLES, listFamilies, sizeProfiles, styleProfiles, V2_GENERATOR_VERSION } from './registry.mjs';
import { assertValid, checkKeys, getAssetSchema, validateAsset } from './validation.mjs';

const ASSET_FIELDS = ['schemaVersion', 'id', 'name', 'description', 'kind', 'family', 'identity',
  'seed', 'style', 'palette', 'parameters', 'views', 'sizeProfile'];
const VIEW_FIELDS = ['mode', 'layers', 'sockets', 'decalZones'];
const LAYER_FIELDS = ['id', 'shapes', 'role', 'decalZone', 'asymmetric'];
const MIRROR_X = `translate(${CANVAS} 0) scale(-1 1)`;

export function migrateAssetV1(asset) {
  assertValid(asset);
  const { id, name, description, template, race, gender, seed, palette, parameters, views } = asset;
  const family = { id: template, version: FAMILY_VERSION };
  return clone({
    schemaVersion: ASSET_SCHEMA_V2, id, name, description, kind: getFamily(family).kind, family,
    identity: { race, ...(gender === undefined ? {} : { gender }) }, seed,
    style: { profile: 'legacy-cel', version: '1.0.0' }, palette, parameters, sizeProfile: 'world-sprite',
    views: Object.fromEntries(Object.entries(views).map(([view, { mode, layers }]) => [view, {
      mode, layers: layers.map(layer => ({ ...layer, role: 'foreground-equipment' }))
    }]))
  });
}

function objectFields(value, keys, path, fail) {
  if (!isObject(value)) {
    fail('object', path, 'Expected a plain JSON object.');
    return false;
  }
  checkKeys(value, keys, path, fail);
  return true;
}

function coordinate(value) {
  return finite(value) && value >= 0 && value <= CANVAS;
}

function checkNamedGeometry(entries, fields, path, fail) {
  if (!isObject(entries) || Object.keys(entries).length > 16) {
    fail('named_geometry', path, 'Use an object with at most 16 named entries.');
    return;
  }
  for (const [id, entry] of Object.entries(entries)) {
    const ep = `${path}.${id}`;
    if (!identifier(id)) fail('geometry_id', ep, 'Use a lowercase geometry identifier.');
    if (!objectFields(entry, fields, ep, fail)) continue;
    if (!fields.every(field => coordinate(entry[field]))) {
      fail('geometry_bounds', ep, 'Use coordinates within the 256-unit canvas.');
    } else if (fields.includes('width') && (entry.width <= 0 || entry.height <= 0 ||
      entry.x + entry.width > CANVAS || entry.y + entry.height > CANVAS)) {
      fail('geometry_bounds', ep, 'Use a positive rectangle fully inside the canvas.');
    }
  }
}

function zonesForView(legacy, view, definition) {
  const zones = Object.fromEntries(anchorData(legacy, view).decalZones.map(({ id, x, y, width, height }) => [id, { x, y, width, height }]));
  if (legacy.template === 'weapon.sword' && view === 'front') {
    zones.guard_emblem = { x: 120, y: 164, width: 16, height: 13 };
  }
  return { ...zones, ...definition.decalZones };
}

function projectLegacy(asset, palette) {
  return {
    schemaVersion: SCHEMA_VERSION, id: asset.id, name: asset.name,
    ...(has(asset, 'description') ? { description: asset.description } : {}),
    template: asset.family?.id, race: asset.identity?.race,
    ...(has(asset.identity ?? {}, 'gender') ? { gender: asset.identity.gender } : {}),
    seed: asset.seed, palette, parameters: asset.parameters,
    views: isObject(asset.views) ? Object.fromEntries(Object.entries(asset.views).map(([view, definition]) => [
      view, isObject(definition) ? {
        mode: definition.mode,
        layers: Array.isArray(definition.layers) ? definition.layers.map(layer =>
          isObject(layer) ? { id: layer.id, shapes: layer.shapes } : layer) : definition.layers
      } : definition
    ])) : asset.views
  };
}

function inspectAsset(asset) {
  const errors = [], warnings = [];
  const fail = (code, path, message) => { if (errors.length < 80) errors.push({ code, path, message }); };
  const result = { valid: false, errors, warnings, stats: { bytes: 0, shapes: 0 } };
  try { result.stats.bytes = new TextEncoder().encode(JSON.stringify(asset)).length; }
  catch { fail('json', '$', 'Use serializable JSON.'); }
  if (result.stats.bytes > MAX_ASSET_BYTES) fail('size_limit', '$', `Asset exceeds the ${MAX_ASSET_BYTES}-byte limit.`);
  if (errors.length || !objectFields(asset, ASSET_FIELDS, '$', fail)) return { result };

  if (asset.schemaVersion !== ASSET_SCHEMA_V2) fail('schema_version', '$.schemaVersion', `Use schemaVersion "${ASSET_SCHEMA_V2}".`);
  const family = objectFields(asset.family, ['id', 'version'], '$.family', fail) && getFamily(asset.family);
  if (!family) fail('family_version', '$.family', 'Use a registered family ID and its pinned version.');
  if (family && asset.kind !== family.kind) fail('asset_kind', '$.kind', `Use "${family.kind}" for this family.`);
  objectFields(asset.identity, ['race', 'gender'], '$.identity', fail);
  const style = objectFields(asset.style, ['profile', 'version'], '$.style', fail) && getStyleProfile(asset.style);
  if (!style) fail('style_version', '$.style', 'Use a registered style profile and its pinned version.');
  const size = getSizeProfile(asset.sizeProfile);
  if (size?.kind !== 'asset') fail('size_profile', '$.sizeProfile', 'Use an asset size profile.');
  if (has(asset, 'palette') && !isObject(asset.palette)) fail('palette', '$.palette', 'Use a token-to-color object.');
  if (errors.length) return { result };

  const legacy = projectLegacy(asset, { ...style.palette, ...asset.palette });
  const legacyReport = validateAsset(legacy);
  const identityPaths = { '$.template': '$.family.id', '$.race': '$.identity.race', '$.gender': '$.identity.gender' };
  for (const issue of legacyReport.errors) fail(issue.code, identityPaths[issue.path] ?? issue.path, issue.message);
  for (const issue of legacyReport.warnings) {
    if (issue.code === 'custom_fit') warnings.push({ ...issue, message: 'Review custom artwork, sockets and decal fit together.' });
  }
  result.stats = { ...legacyReport.stats, bytes: result.stats.bytes };
  if (errors.length) return { result };

  for (const [view, definition] of Object.entries(asset.views)) {
    const vp = `$.views.${view}`;
    objectFields(definition, VIEW_FIELDS, vp, fail);
    if (has(definition, 'sockets')) checkNamedGeometry(definition.sockets, ['x', 'y'], `${vp}.sockets`, fail);
    if (has(definition, 'decalZones')) checkNamedGeometry(definition.decalZones, ['x', 'y', 'width', 'height'], `${vp}.decalZones`, fail);
    const zones = zonesForView(legacy, view, definition);
    for (const [index, layer] of definition.layers.entries()) {
      const lp = `${vp}.layers[${index}]`;
      objectFields(layer, LAYER_FIELDS, lp, fail);
      if (!LAYER_ROLES.includes(layer.role)) fail('layer_role', `${lp}.role`, 'Use a registered semantic layer role.');
      if (has(layer, 'asymmetric') && typeof layer.asymmetric !== 'boolean') fail('asymmetry', `${lp}.asymmetric`, 'Use true or false.');
      if (view === 'side' && layer.asymmetric === true && family.viewFallbacks.left && !asset.views.left) {
        fail('explicit_left_required', lp, 'Provide an explicit left view for this asymmetric side layer.');
      }
      if (layer.role === 'decals' && (!identifier(layer.decalZone) || !has(zones, layer.decalZone))) {
        fail('decal_zone', `${lp}.decalZone`, 'Name a decal zone defined for this view.');
      } else if (layer.role !== 'decals' && has(layer, 'decalZone')) {
        fail('decal_zone', `${lp}.decalZone`, 'Decal zones apply to decal layers.');
      }
    }
  }
  result.valid = errors.length === 0;
  return { result, legacy, family, style, size };
}

export function validateAssetV2(asset) {
  return inspectAsset(asset).result;
}

export function getAssetSchemaV2() {
  const legacy = getAssetSchema();
  const { id, name, description, seed } = legacy.properties;
  const { parameters, palette, race } = legacy.properties;
  const shape = legacy.properties.views.additionalProperties.properties.layers.items.properties.shapes.items;
  const strict = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, properties, required });
  const coord = { type: 'number', minimum: 0, maximum: CANVAS };
  const named = additionalProperties => ({
    type: 'object', maxProperties: 16, propertyNames: { pattern: '^[a-z][a-z0-9_-]{0,63}$' }, additionalProperties
  });
  return {
    $schema: legacy.$schema,
    title: 'Fantasy Asset Companion versioned recipe',
    allOf: listFamilies().map(family => ({
      if: { properties: { family: { properties: { id: { const: family.id } } } } },
      then: { properties: {
        kind: { const: family.kind },
        identity: family.supportedGenders.length
          ? { required: ['race', 'gender'], properties: { gender: { enum: family.supportedGenders } } }
          : { properties: { gender: false } },
        parameters: family.parameterSchema,
        views: { required: family.requiredViews, propertyNames: { enum: [...family.requiredViews, ...family.optionalViews] } }
      } }
    })),
    ...strict({
      schemaVersion: { const: ASSET_SCHEMA_V2 }, id, name, description,
      kind: { enum: ['weapon', 'armor'] },
      family: strict({ id: legacy.properties.template, version: { const: FAMILY_VERSION } }),
      identity: strict({ race, gender: legacy.properties.gender }, ['race']),
      seed, parameters,
      style: { oneOf: styleProfiles().map(({ profile, version }) => strict({ profile: { const: profile }, version: { const: version } })) },
      palette: { ...palette, required: [] },
      sizeProfile: { enum: sizeProfiles().filter(size => size.kind === 'asset').map(size => size.id) },
      views: {
        type: 'object', propertyNames: { enum: ['front', 'side', 'back', 'left'] }, required: ['front'],
        additionalProperties: strict({
          mode: { enum: ['template', 'custom'] },
          sockets: named(strict({ x: coord, y: coord })),
          decalZones: named(strict({ x: coord, y: coord, width: coord, height: coord })),
          layers: { type: 'array', maxItems: 16, items: strict({
            id: { type: 'string', pattern: '^[a-z][a-z0-9_-]{0,63}$' },
            role: { enum: LAYER_ROLES }, shapes: { type: 'array', maxItems: 64, items: shape },
            decalZone: { type: 'string' }, asymmetric: { type: 'boolean' }
          }, ['id', 'role', 'shapes']) }
        }, ['mode', 'layers'])
      }
    }, ASSET_FIELDS.filter(key => !['description', 'palette'].includes(key)))
  };
}

export function resolveAssetV2(asset) {
  const compiled = inspectAsset(asset);
  if (!compiled.result.valid) {
    const { path, message } = compiled.result.errors[0];
    const error = new Error(`Invalid asset: ${path}: ${message}`);
    error.name = 'AssetValidationError';
    error.validation = compiled.result;
    throw error;
  }
  return compiled;
}

function clipRect({ x, y, width, height }) {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}"/>`;
}

function scaleStroke(shape, strokeScale) {
  return has(shape, 'strokeWidth') && strokeScale !== 1
    ? { ...shape, strokeWidth: Math.min(8, shape.strokeWidth * strokeScale) } : shape;
}

export function composeAssetView(asset, compiled, view, prefix) {
  const { legacy, family, style } = compiled;
  if (typeof view !== 'string' || ![...family.requiredViews, ...family.optionalViews].includes(view)) {
    throw new Error('Unsupported asset view.');
  }
  if (typeof prefix !== 'string' || !/^[a-z][a-z0-9_-]{0,80}$/.test(prefix)) throw new Error('Invalid SVG namespace.');
  const fallback = family.viewFallbacks[view];
  const mirror = fallback?.mirror === 'x' && !has(asset.views, view);
  const sourceView = mirror ? fallback.from : view;
  const definition = asset.views[sourceView];
  const zones = zonesForView(legacy, sourceView, definition);
  const anchors = { ...anchorData(legacy, sourceView).anchors, ...definition.sockets };
  const defs = [];
  const draw = shapes => shapes.map(shape => shapeSvg(scaleStroke(shape, style.strokeScale), legacy.palette)).join('');
  let body = '';
  if (definition.mode === 'template') {
    // An explicit left view keeps the family silhouette mirrored. Its authored layers and sockets use left-view coordinates.
    const templateView = fallback?.from ?? view;
    body = `<g data-role="body" data-layer="template">${draw(familyShapes(legacy, templateView))}</g>`;
    if (legacy.template === 'armor.chest' && templateView === 'side') {
      body = `<g transform="translate(128 0) scale(${armorSideScale(legacy)} 1) translate(-128 0)">${body}</g>`;
    }
    if (fallback?.mirror === 'x' && !mirror) body = `<g transform="${MIRROR_X}">${body}</g>`;
  }
  const layers = [...definition.layers].sort((a, b) => LAYER_ROLES.indexOf(a.role) - LAYER_ROLES.indexOf(b.role));
  for (const layer of layers) {
    let clip = '';
    if (layer.role === 'decals') {
      const id = `${prefix}-decal-${layer.id}`;
      defs.push(`<clipPath id="${id}">${clipRect(zones[layer.decalZone])}</clipPath>`);
      clip = ` clip-path="url(#${id})"`;
    }
    body += `<g data-role="${layer.role}" data-layer="${layer.id}"${clip}>${draw(layer.shapes)}</g>`;
  }
  if (mirror) body = `<g transform="${MIRROR_X}">${body}</g>`;
  const canvasClip = `${prefix}-canvas`;
  defs.push(`<clipPath id="${canvasClip}">${clipRect({ x: 0, y: 0, width: CANVAS, height: CANVAS })}</clipPath>`);
  const reflect = (objects, extent) => mirror ? Object.fromEntries(Object.entries(objects).map(([id, entry]) => [
    id, { ...entry, x: round(CANVAS - entry.x - extent(entry)) }
  ])) : objects;
  return {
    defs: defs.join(''), content: `<g clip-path="url(#${canvasClip})">${body}</g>`,
    sockets: reflect(anchors, () => 0), decalZones: reflect(zones, zone => zone.width),
    ...(mirror ? { mirroredFrom: sourceView, transform: { mirror: 'x', axis: CANVAS / 2 } } : {})
  };
}

function renderView(asset, view, size, composition, showAnchors) {
  const { defs, content, sockets, decalZones } = composition;
  const label = escaped(`${asset.name} — ${view}`);
  const guides = showAnchors ? '<g data-role="guides" fill="none" stroke="#76E2C5">' +
    Object.values(sockets).map(({ x, y }) => `<circle cx="${round(x)}" cy="${round(y)}" r="3"/>`).join('') +
    Object.values(decalZones).map(clipRect).join('') + '</g>' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${size.width}" height="${size.height}" role="img" aria-label="${label}"><title>${label}</title><defs>${defs}</defs>${content}${guides}</svg>`;
}

export function renderAssetV2(asset, view = 'front', options = {}) {
  const compiled = resolveAssetV2(asset);
  const composition = composeAssetView(asset, compiled, view, typeof view === 'string' ? `${asset.id}-${view}` : '');
  return renderView(asset, view, compiled.size, composition, options.showAnchors);
}

export function packageAssetV2(asset) {
  const compiled = resolveAssetV2(asset);
  const views = [...compiled.family.requiredViews, ...compiled.family.optionalViews];
  const path = `art/source/${asset.id}`;
  const manifest = {
    schemaVersion: ASSET_SCHEMA_V2, generatorVersion: V2_GENERATOR_VERSION, id: asset.id, name: asset.name,
    kind: asset.kind, family: clone(asset.family), identity: clone(asset.identity), seed: asset.seed,
    source: 'definition.json', style: clone(asset.style), sizeProfile: asset.sizeProfile,
    canvas: compiled.family.canvas, output: { width: compiled.size.width, height: compiled.size.height },
    imageFormat: 'svg', coordinateOrigin: 'top-left', views: {},
    validation: { structural: 'passed', artisticReview: 'not_automated' }
  };
  const svgFiles = views.map(view => {
    const { defs, content, ...metadata } = composeAssetView(asset, compiled, view, typeof view === 'string' ? `${asset.id}-${view}` : '');
    manifest.views[view] = { file: `${view}.svg`, ...clone(metadata) };
    return { path: `${path}/${view}.svg`, content: renderView(asset, view, compiled.size, { defs, content, ...metadata }) + '\n', mimeType: 'image/svg+xml' };
  });
  return {
    assetId: asset.id, manifest, validation: compiled.result,
    files: [
      { path: `${path}/definition.json`, content: JSON.stringify(asset, null, 2) + '\n', mimeType: 'application/json' },
      { path: `${path}/manifest.json`, content: JSON.stringify(manifest, null, 2) + '\n', mimeType: 'application/json' },
      ...svgFiles
    ]
  };
}
