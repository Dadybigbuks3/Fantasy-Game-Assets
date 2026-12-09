import { TEMPLATES } from './catalog.mjs';
import { anchorData, armorSideScale, familyShapes } from './families.mjs';
import { escaped, shapeSvg } from './primitives.mjs';
import { assertValid } from './validation.mjs';

export function renderAsset(asset, view = 'front', options = {}) {
  assertValid(asset);
  return renderValidatedAsset(asset, view, options);
}

export function renderValidatedAsset(asset, view, options = {}) {
  const t = TEMPLATES[asset.template];
  if (![...t.requiredViews, ...t.optionalViews].includes(view)) throw new Error(`Unsupported view: ${typeof view === 'string' ? view : '(expected a string)'}`);
  const mirrored = view === 'left' && !asset.views.left;
  const definition = asset.views[mirrored ? 'side' : view];
  const baseView = view === 'left' ? 'side' : view;
  let content = '';
  if (definition.mode === 'template') {
    const shapes = familyShapes(asset, baseView);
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
