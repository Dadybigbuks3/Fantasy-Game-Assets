import { circle, line, path, rect, round } from './primitives.mjs';

const mulberry32 = seed => () => {
  let value = seed += 0x6D2B79F5;
  value = Math.imul(value ^ value >>> 15, value | 1);
  value ^= value + Math.imul(value ^ value >>> 7, value | 61);
  return ((value ^ value >>> 14) >>> 0) / 4294967296;
};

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

export function armorSideScale(asset) {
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

export function anchorData(asset, view) {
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

const drawings = {
  'weapon.sword': swordShapes,
  'weapon.mace': maceShapes,
  'armor.chest': armorShapes
};

export function familyShapes(asset, view) {
  return drawings[asset.template](asset, view);
}
