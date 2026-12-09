import { RACES, GENDERS } from './catalog.mjs';
import { escaped, has, isObject, shapeSvg } from './primitives.mjs';
import { checkPath } from './validation.mjs';

export const DRAFT_VERSION = 'portrait-draft/1.0.0';
export const RIG_VERSION = 'portrait-rig/1.0.0';
export const EXPRESSION_VERSION = 'portrait-expression/1.0.0';
export const PORTRAIT_FILE_LIMIT = 2 * 1024 ** 2;
export const FEATURES = ['near', 'far', 'mouth'];
export const OVERRIDES = [
  'nearBrowLift', 'farBrowLift', 'nearLidOpen', 'farLidOpen',
  'nearCornerLift', 'farCornerLift', 'mouthOpen', 'cheekLift'
];
const PRESETS = {
  neutral: { brow: 0, slant: 0, close: 0, smile: 0, open: 0, cheek: 0 },
  amused: { brow: -.065, slant: -.045, close: .94, smile: .18, open: .27, cheek: .46 },
  annoyed: { brow: .065, slant: .185, close: .57, smile: -.09, open: 0, cheek: .09 }
};
const encoder = new TextEncoder();
const coordinate = n => Number.isFinite(n) && n >= 0 && n <= 256;
const bounded = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const identifier = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
const color = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
const polygon = value => Array.isArray(value) && value.length >= 3 && value.length <= 32 &&
  value.every(point => Array.isArray(point) && point.length === 2 && point.every(coordinate));

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(value, required, optional = []) {
  return isObject(value) && required.every(key => has(value, key)) &&
    Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

export function validatePortraitDraft(draft) {
  ensure(fields(draft, ['schemaVersion', 'sourceSha256', 'alphaBounds', 'trace', 'palette', 'view']) &&
    draft.schemaVersion === DRAFT_VERSION, 'Use a portrait draft from the local converter.');
  ensure(typeof draft.sourceSha256 === 'string' && /^[a-f0-9]{64}$/.test(draft.sourceSha256), 'Invalid source hash.');
  const bounds = draft.alphaBounds;
  ensure(Array.isArray(bounds) && bounds.length === 4 && bounds.every(coordinate) &&
    bounds[0] < bounds[2] && bounds[1] < bounds[3], 'Invalid alpha bounds.');
  const trace = draft.trace;
  ensure(fields(trace, ['mode', 'resolution', 'tolerance', 'minimumArea', 'engine']) &&
    ['detailed', 'compact'].includes(trace.mode) && [256, 384, 512].includes(trace.resolution) &&
    bounded(trace.tolerance, .1, 4) && Number.isInteger(trace.minimumArea) &&
    bounded(trace.minimumArea, 1, 64) && trace.engine === 'potracelib 1.16', 'Invalid trace settings.');
  ensure(isObject(draft.palette), 'Invalid portrait palette.');
  const palette = Object.entries(draft.palette);
  ensure(palette.length > 0 && palette.length <= 24 && palette.every(([id, value]) =>
    /^[a-z][a-z0-9_]{0,31}$/.test(id) && color(value)), 'Invalid portrait palette.');
  ensure(fields(draft.view, ['mode', 'layers']) && draft.view.mode === 'custom' &&
    Array.isArray(draft.view.layers) && draft.view.layers.length > 0 && draft.view.layers.length <= 8,
  'Invalid portrait layers.');
  let paths = 0;
  let numbers = 0;
  const ids = new Set();
  for (const layer of draft.view.layers) {
    ensure(fields(layer, ['id', 'role', 'shapes']) && identifier(layer.id) &&
      !ids.has(layer.id) && layer.role === 'body' && Array.isArray(layer.shapes) &&
      layer.shapes.length > 0 && layer.shapes.length <= 64, 'Invalid or duplicate portrait layer.');
    ids.add(layer.id);
    for (const shape of layer.shapes) {
      ensure(fields(shape, ['type', 'd', 'fill']) && shape.type === 'path' &&
        typeof shape.fill === 'string' && has(draft.palette, shape.fill), 'Only palette-filled vector paths are accepted.');
      checkPath(shape.d, 'portrait geometry', (_code, _path, message) => { throw new Error(message); });
      numbers += (shape.d.match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)/g) ?? []).length;
      paths++;
    }
  }
  ensure(paths <= (trace.mode === 'compact' ? 384 : 512) && numbers <= 300000 &&
    encoder.encode(JSON.stringify(draft)).length <= PORTRAIT_FILE_LIMIT, 'Portrait geometry exceeds the local limits.');
  return draft;
}

function validFeature(feature) {
  return fields(feature, ['x', 'y', 'width', 'angle', 'skin', 'shade'], ['mask', 'occluders']) &&
    coordinate(feature.x) && coordinate(feature.y) && bounded(feature.width, 4, 70) &&
    bounded(feature.angle, -45, 45) && color(feature.skin) && color(feature.shade) &&
    (!has(feature, 'mask') || polygon(feature.mask)) &&
    (!has(feature, 'occluders') || Array.isArray(feature.occluders) &&
      feature.occluders.length <= 8 && feature.occluders.every(polygon));
}

export function validatePortraitRig(rig) {
  ensure(fields(rig, ['schemaVersion', 'appearanceId', 'appearanceRevision', 'poseId', 'label',
    'identity', 'draft', 'features', 'inks']) && rig.schemaVersion === RIG_VERSION, 'Use a portrait rig from the editor.');
  ensure(identifier(rig.appearanceId) && identifier(rig.poseId) && Number.isSafeInteger(rig.appearanceRevision) &&
    rig.appearanceRevision > 0 && typeof rig.label === 'string' && rig.label.trim() &&
    rig.label.length <= 80 && !/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(rig.label), 'Invalid appearance metadata.');
  ensure(fields(rig.identity, ['race', 'gender']) && RACES.includes(rig.identity.race) &&
    GENDERS.includes(rig.identity.gender), 'Choose a supported race and gender.');
  ensure(fields(rig.features, FEATURES) && FEATURES.every(key => validFeature(rig.features[key])), 'Invalid face map.');
  ensure(fields(rig.inks, ['iris', 'line', 'brow', 'lip']) && Object.values(rig.inks).every(color), 'Invalid feature inks.');
  ensure(encoder.encode(JSON.stringify(rig)).length <= PORTRAIT_FILE_LIMIT, 'Rig exceeds the local size limit.');
  validatePortraitDraft(rig.draft);
  return rig;
}

export function defaultExpression(rig) {
  const { appearanceId, appearanceRevision, poseId } = rig;
  return { schemaVersion: EXPRESSION_VERSION, appearanceId, appearanceRevision, poseId,
    preset: 'neutral', intensity: 1, gaze: { x: 0, y: 0 }, overrides: {} };
}

function validateExpression(rig, expression) {
  const expected = defaultExpression(rig);
  ensure(fields(expression, Object.keys(expected)) &&
    ['schemaVersion', 'appearanceId', 'appearanceRevision', 'poseId'].every(key =>
      expression[key] === expected[key]), 'Expression belongs to a different appearance revision.');
  ensure(typeof expression.preset === 'string' && has(PRESETS, expression.preset) &&
    bounded(expression.intensity, 0, 1) && fields(expression.gaze, ['x', 'y']) &&
    Object.values(expression.gaze).every(n => bounded(n, -1, 1)) && fields(expression.overrides, [], OVERRIDES) &&
    Object.values(expression.overrides).every(n => bounded(n, -1, 1)), 'Expression controls are out of range.');
}

const n = value => Number(value.toFixed(4));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const points = value => value.map(point => point.join(',')).join(' ');
const skinPaint = (name, feature) => `<defs><linearGradient id="${name}-skin" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="${feature.shade}"/><stop offset="1" stop-color="${feature.skin}"/></linearGradient></defs><rect width="256" height="256" fill="url(#${name}-skin)"/>`;
const position = feature => `translate(${feature.x} ${feature.y}) rotate(${feature.angle}) scale(${feature.width})`;

function region(name, feature) {
  const { mask, occluders = [] } = feature;
  const outline = mask ? `<polygon points="${points(mask)}" fill="white"/>` : name === 'mouth'
    ? `<ellipse transform="${position(feature)}" cy=".01" rx=".7" ry=".43" fill="white"/>`
    : `<ellipse transform="${position(feature)}" cy="-.12" rx=".68" ry=".63" fill="white"/>`;
  return `<mask id="${name}-region" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256">${outline}${occluders.map(poly => `<polygon points="${points(poly)}" fill="black"/>`).join('')}</mask>`;
}

function eye(name, facing, amount, mood, gaze, overrides, inks) {
  // Anger lowers the nose-side brow. A raised cheek lifts the lower lid on a smile.
  const inner = name === 'near' ? facing : -facing;
  const cheek = clamp(mood.cheek * amount + (overrides.cheekLift ?? 0) * .35, -.25, .7);
  const shut = clamp(mood.close * amount - (overrides[`${name}LidOpen`] ?? 0) * .55, -.32, 1);
  const brow = n(-.29 + mood.brow * amount - (overrides[`${name}BrowLift`] ?? 0) * .19);
  const slant = n(mood.slant * amount * inner);
  const browD = `M-.52 ${n(brow - slant * .65)} Q-.33 ${n(brow - .16)} -.03 ${n(brow - .09)} Q.28 ${n(brow - .06)} .46 ${n(brow + slant)} Q.26 ${n(brow + slant + .032)} -.03 ${n(brow - .043)} Q-.36 ${n(brow - .094)} -.52 ${n(brow - slant * .65)} Z`;
  const top = n(-.31 * (1 - shut) - cheek * .065);
  const lower = n(.30 * (1 - shut) - cheek * .15);
  const outer = n(-.04 - cheek * .11);
  const opening = `M-.49 ${outer} Q-.11 ${top} .47 .04 Q.12 ${lower} -.49 ${outer} Z`;
  const upper = `M-.56 ${n(outer - .02)} Q-.27 ${n(top - .048)} .03 ${n(top * .7)} Q.32 ${n(top * .43)} .5 .046`;
  const lowerLid = `M-.42 ${n(outer + .03)} Q.13 ${lower} .43 .064`;
  const closedLid = `M-.51 ${outer} Q-.02 ${n(-.26 - cheek * .13)} .49 .032`;
  const irisX = n((name === 'near' ? .29 : .16) * facing + gaze.x * .24);
  const irisY = n(.02 + gaze.y * .15);
  const closed = shut >= .86;
  const iris = closed ? '' : `<defs><clipPath id="${name}-lid"><path d="${opening}"/></clipPath></defs>
    <path d="${opening}" fill="#f9e9dc"/><g clip-path="url(#${name}-lid)">
      <ellipse cx="${irisX}" cy="${irisY}" rx=".132" ry=".24" fill="${inks.iris}" stroke="${inks.line}" stroke-width=".018"/>
      <ellipse cx="${irisX}" cy="${n(irisY - .024)}" rx=".052" ry=".155" fill="${inks.line}"/>
      <ellipse cx="${n(irisX - .048)}" cy="${n(irisY - .079)}" rx=".036" ry=".049" fill="#fff6db"/>
      <ellipse cx="${n(irisX + .042)}" cy="${n(irisY + .063)}" rx=".018" ry=".026" fill="#fff6db" opacity=".68"/>
    </g><path d="${lowerLid}" fill="none" stroke="${inks.lip}" stroke-width=".024"/>`;
  const lash = closed ? closedLid : upper;
  return `<path d="${browD}" fill="${inks.brow}"/>${iris}<path d="${lash}" fill="none" stroke="${inks.line}" stroke-width=".046" stroke-linecap="round"/>
    <path d="M-.48 ${n(outer + .012)} Q-.59 ${n(outer - .018)} -.63 ${n(outer - .076)}" fill="none" stroke="${inks.line}" stroke-width=".029" stroke-linecap="round"/>
    <path d="M-.37 .28 Q-.21 .31 -.01 .28" fill="none" stroke="${inks.lip}" opacity="${n(clamp(cheek * .5, 0, .34))}" stroke-width=".04" stroke-linecap="round"/>`;
}

function mouth(facing, amount, mood, overrides, inks) {
  const corner = control => n(-mood.smile * amount - (overrides[control] ?? 0) * .15);
  const left = corner(facing === 1 ? 'nearCornerLift' : 'farCornerLift');
  const right = corner(facing === 1 ? 'farCornerLift' : 'nearCornerLift');
  const open = clamp(mood.open * amount + (overrides.mouthOpen ?? 0) * .21, 0, .35);
  const middle = n((left + right) * .5 + .072 + mood.smile * amount * .5);
  const smile = `M-.48 ${left} Q.01 ${middle} .5 ${right}`;
  const opening = `${smile} Q.32 ${n(middle + open * 1.22)} -.02 ${n(middle + open)} Q-.34 ${n(middle + open * .54)} -.48 ${left} Z`;
  const interior = open < .052 ? '' : `<defs><clipPath id="mouth-opening"><path d="${opening}"/></clipPath></defs>
    <path d="${opening}" fill="${inks.line}"/><g clip-path="url(#mouth-opening)">
      <path d="M-.56 ${n(middle - .43)}H.55V${n(middle + open * .16)}Q.08 ${n(middle + open * .48)} -.56 ${n(middle + open * .09)}Z" fill="#fff1df"/>
      <ellipse cy="${n(middle + open * 1.22)}" rx=".29" ry=".12" fill="${inks.lip}"/>
    </g>`;
  return `${interior}<path d="${smile}" fill="none" stroke="${inks.line}" stroke-width=".026" stroke-linecap="round"/>
    <path d="M-.1 ${n(middle + open + .15)}Q.02 ${n(middle + open + .19)} .17 ${n(middle + open + .14)}" fill="none" stroke="${inks.lip}" opacity=".44" stroke-width=".026"/>`;
}

export function renderPortraitLayers(draft) {
  return draft.view.layers.map(layer => `<g id="portrait-base-${layer.id}">${layer.shapes.map(shape => shapeSvg(shape, draft.palette)).join('')}</g>`).join('');
}

export function wrapPortrait(content, label, crop = [0, 0, 256, 256], size = 256) {
  const safe = escaped(label);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop.join(' ')}" width="${size}" height="${size}" role="img" aria-label="${safe}"><title>${safe}</title>${content}</svg>`;
}

export function preparePortrait(input) {
  validatePortraitRig(input);
  const rig = structuredClone(input);
  const base = `<g id="locked-appearance">${renderPortraitLayers(rig.draft)}</g>`;
  const regions = FEATURES.map(name => region(name, rig.features[name])).join('');
  const facing = rig.features.near.x <= rig.features.far.x ? 1 : -1;
  const centerX = (rig.features.near.x + rig.features.far.x) / 2;
  const centerY = (rig.features.near.y + rig.features.mouth.y) / 2;
  const crop = [clamp(Math.round(centerX - 68), 0, 120), clamp(Math.round(centerY - 64), 0, 120), 136, 136];

  function changes(expression) {
    validateExpression(rig, expression);
    const { preset, intensity, gaze, overrides } = expression;
    const edited = [gaze.x, gaze.y, ...Object.values(overrides)].some(value => value !== 0);
    if (!edited && (preset === 'neutral' || intensity === 0)) return '';
    const mood = PRESETS[preset];
    return `<g id="expression" opacity="${edited ? 1 : n(Math.min(intensity * 5, 1))}"><defs>${regions}</defs>${FEATURES.map(name => {
      const feature = rig.features[name];
      if (name === 'mouth' && (preset === 'neutral' || intensity === 0) &&
          !['nearCornerLift', 'farCornerLift', 'mouthOpen'].some(key => overrides[key])) return '';
      const marks = name === 'mouth' ? mouth(facing, intensity, mood, overrides, rig.inks)
        : eye(name, facing, intensity, mood, gaze, overrides, rig.inks);
      return `<g mask="url(#${name}-region)">${skinPaint(name, feature)}<g transform="${position(feature)}">${marks}</g></g>`;
    }).join('')}</g>`;
  }
  return {
    crop,
    base: (thumbnail = false) => wrapPortrait(base, rig.label, thumbnail ? crop : undefined),
    overlay: (expression, thumbnail = false) => wrapPortrait(changes(expression), rig.label, thumbnail ? crop : undefined),
    render: (expression, thumbnail = false) => wrapPortrait(base + changes(expression),
      rig.label, thumbnail ? crop : undefined, thumbnail ? 192 : 256),
    masks: () => wrapPortrait(`<defs>${regions}</defs>${FEATURES.map(name =>
      `<rect width="256" height="256" mask="url(#${name}-region)" fill="#63e6be" opacity=".48"/>`).join('')}`, 'Editable facial regions')
  };
}

export function parsePortraitFile(source) {
  ensure(encoder.encode(source).length <= PORTRAIT_FILE_LIMIT, 'Portrait file exceeds 2 MiB.');
  const data = JSON.parse(source);
  if (data?.schemaVersion === RIG_VERSION) return validatePortraitRig(data);
  return validatePortraitDraft(data);
}

export function startPortraitRig(draft) {
  const [left, top, right, bottom] = draft.alphaBounds;
  const width = right - left;
  const height = bottom - top;
  const feature = (x, y, w) => ({ x: Math.round(left + width * x), y: Math.round(top + height * y),
    width: Math.round(clamp(width * w, 4, 70)), angle: 0, skin: '#f0b99c', shade: '#ebb097' });
  return { schemaVersion: RIG_VERSION, appearanceId: 'new-portrait', appearanceRevision: 1, poseId: 'front',
    label: 'New portrait', identity: { race: 'elf', gender: 'female' }, draft,
    features: { near: feature(.43, .34, .12), far: feature(.56, .34, .12), mouth: feature(.5, .48, .1) },
    inks: { iris: '#567442', line: '#352226', brow: '#623b36', lip: '#a55756' } };
}
