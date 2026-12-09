export const clone = value => JSON.parse(JSON.stringify(value));
export const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
export const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export const invalidXmlText = /[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
export const identifier = value => typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value);
export const finite = value => typeof value === 'number' && Number.isFinite(value);
export const round = value => Math.round(value * 1000) / 1000;
export const escaped = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));

export const path = (d, fill = 'metal', stroke = 'outline', strokeWidth = 3, opacity) => ({type: 'path', d, fill, stroke, strokeWidth, ...(opacity === undefined ? {} : {opacity})});
export const rect = (x, y, width, height, fill, rx = 0, stroke = 'outline', strokeWidth = 2) => ({type: 'rect', x, y, width, height, rx, fill, stroke, strokeWidth});
export const circle = (cx, cy, r, fill, stroke = 'outline', strokeWidth = 2) => ({type: 'circle', cx, cy, r, fill, stroke, strokeWidth});
export const line = (x1, y1, x2, y2, stroke = 'outline', strokeWidth = 2) => ({type: 'line', x1, y1, x2, y2, stroke, strokeWidth});

export function shapeSvg(shape, palette) {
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
