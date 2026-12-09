import { RACES, GENDERS } from './catalog.mjs';
import {
  EXPRESSION_VERSION, OVERRIDES, PORTRAIT_FILE_LIMIT, RIG_VERSION,
  defaultExpression, parsePortraitFile, preparePortrait, startPortraitRig
} from './portrait-rig.mjs';

const $ = id => document.getElementById(id);
const featureFields = ['x', 'y', 'width', 'angle', 'skin', 'shade'];
const inkFields = ['iris', 'line', 'brow', 'lip'];
const headFields = { label: 'identity-label', appearanceId: 'appearance-id', poseId: 'pose' };
const presetButtons = [...document.querySelectorAll('[data-preset]')];
const history = [];
let future = [];
let rig, compiled, expression, animationFrame, request = 0;
const status = message => { $('status').textContent = message; };
const title = value => value[0].toUpperCase() + value.slice(1);
const svgBlob = svg => new Blob([svg], { type: 'image/svg+xml' });

function showSvg(id, svg) {
  const element = $(id);
  if (element.src.startsWith('blob:')) URL.revokeObjectURL(element.src);
  element.src = URL.createObjectURL(svgBlob(svg));
}

function syncExpression() {
  for (const button of presetButtons) button.setAttribute('aria-pressed', button.dataset.preset === expression.preset);
  $('intensity').value = expression.intensity;
  $('gaze-x').value = expression.gaze.x;
  $('gaze-y').value = expression.gaze.y;
  for (const control of OVERRIDES) $(control).value = expression.overrides[control] ?? 0;
  for (const output of document.querySelectorAll('output')) output.textContent = Number($(output.htmlFor.value).value).toFixed(2);
  $('undo').disabled = !history.length;
  $('redo').disabled = !future.length;
  $('expression-label').textContent = title(expression.preset);
  $('active-base').alt = `${rig.label}, ${expression.preset}`;
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(() => {
    showSvg('active-overlay', compiled.overlay(expression));
    showSvg('thumbnail-overlay', compiled.overlay(expression, true));
  });
}

function commitExpression(value) {
  if (JSON.stringify(value) === JSON.stringify(expression)) return;
  if (history.length === 50) history.shift();
  history.push(expression);
  future = [];
  expression = value;
  syncExpression();
}

function syncFeature() {
  const feature = rig.features[$('feature').value];
  for (const field of featureFields) $(`feature-${field}`).value = feature[field];
  const polygon = points => points.map(point => point.join(',')).join(' ');
  $('feature-mask').value = feature.mask ? polygon(feature.mask) : '';
  $('feature-occluders').value = (feature.occluders ?? []).map(polygon).join('\n');
}

function loadRig(value, settings) {
  const next = preparePortrait(value);
  rig = value;
  compiled = next;
  expression = settings ?? defaultExpression(rig);
  future = [];
  history.length = 0;
  $('appearance-label').textContent = rig.label;
  $('speaker').textContent = rig.label;
  for (const [key, id] of Object.entries(headFields)) $(id).value = rig[key];
  $('race').value = rig.identity.race;
  $('gender').value = rig.identity.gender;
  for (const ink of inkFields) $(`ink-${ink}`).value = rig.inks[ink];
  syncFeature();
  const base = compiled.base();
  showSvg('neutral', base);
  showSvg('active-base', base);
  showSvg('thumbnail-base', compiled.base(true));
  showSvg('masks', compiled.masks());
  $('editor').hidden = false;
  syncExpression();
  status(`Appearance revision ${rig.appearanceRevision} · ${rig.poseId.replaceAll('-', ' ')}`);
}

async function loadSample() {
  const current = ++request;
  status('Loading sample…');
  try {
    const response = await fetch('/portrait-pilot');
    if (!response.ok) throw new Error('Sample request failed.');
    const encoded = await response.text();
    if (current !== request) return;
    const packed = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const source = await new Response(stream).text();
    if (current === request) loadRig(parsePortraitFile(source));
  } catch (error) {
    if (current === request) status(`Could not load sample. ${error.message}`);
  }
}

$('load-sample').addEventListener('click', loadSample);
$('portrait-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const current = ++request;
  try {
    if (file.size > PORTRAIT_FILE_LIMIT) throw new Error('Portrait files must be 2 MiB or smaller.');
    const source = await file.text();
    if (current !== request) return;
    const record = JSON.parse(source);
    if (record?.schemaVersion === EXPRESSION_VERSION) {
      if (!compiled) throw new Error('Open the matching rig first.');
      compiled.overlay(record);
      commitExpression(record);
      status('Expression loaded.');
      return;
    }
    const data = parsePortraitFile(source);
    const isRig = data.schemaVersion === RIG_VERSION;
    loadRig(isRig ? data : startPortraitRig(data));
    if (!isRig) {
      $('prepare-face').open = true;
      status('Draft opened. Map the eyes, brows and mouth in Prepare face.');
    }
  } catch (error) {
    if (current === request) status(`Could not open file. ${error.message}`);
  }
});

for (const button of presetButtons) button.addEventListener('click', () =>
  commitExpression({ ...defaultExpression(rig), preset: button.dataset.preset }));
$('reset').addEventListener('click', () => commitExpression(defaultExpression(rig)));
$('undo').addEventListener('click', () => {
  if (!history.length) return;
  future.push(expression);
  expression = history.pop();
  syncExpression();
});
$('redo').addEventListener('click', () => {
  if (!future.length) return;
  history.push(expression);
  expression = future.pop();
  syncExpression();
});

for (const control of OVERRIDES) {
  const label = document.createElement('label');
  label.className = 'range';
  label.append(title(control.replace(/([A-Z])/g, ' $1').toLowerCase()));
  const input = Object.assign(document.createElement('input'), { id: control, type: 'range', min: -1, max: 1, step: .01, value: 0 });
  const output = document.createElement('output');
  output.htmlFor.add(control);
  label.append(input, output);
  $('override-controls').append(label);
}

for (const id of ['intensity', 'gaze-x', 'gaze-y', ...OVERRIDES]) {
  const input = $(id);
  const getValue = () => {
    const value = Number(input.value);
    if (id === 'intensity') return { ...expression, intensity: value };
    if (id.startsWith('gaze')) return { ...expression, gaze: { ...expression.gaze, [id.at(-1)]: value } };
    return { ...expression, overrides: { ...expression.overrides, [id]: value } };
  };
  input.addEventListener('input', () => {
    const value = getValue();
    input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(2);
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(() => {
      showSvg('active-overlay', compiled.overlay(value));
      showSvg('thumbnail-overlay', compiled.overlay(value, true));
    });
  });
  input.addEventListener('change', () => commitExpression(getValue()));
}

$('background').addEventListener('change', event => { $('portraits').dataset.background = event.target.value; });
$('show-masks').addEventListener('change', event => { $('masks').hidden = !event.target.checked; });
for (const [id, values] of [['race', RACES], ['gender', GENDERS]]) {
  for (const value of values) $(id).add(new Option(title(value), value));
}
$('feature').addEventListener('change', syncFeature);

function parsePolygon(text) {
  return text.trim().split(/\s+/).map(pair => pair.split(',').map(Number));
}

$('face-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const next = structuredClone(rig);
    Object.assign(next, Object.fromEntries(Object.entries(headFields).map(([key, id]) => [key, $(id).value.trim()])));
    next.identity = { race: $('race').value, gender: $('gender').value };
    next.inks = Object.fromEntries(inkFields.map(key => [key, $(`ink-${key}`).value]));
    next.appearanceRevision++;
    const feature = Object.fromEntries(featureFields.map((key, index) => {
      const value = $(`feature-${key}`).value;
      return [key, index < 4 ? Number(value) : value];
    }));
    if ($('feature-mask').value.trim()) feature.mask = parsePolygon($('feature-mask').value);
    if ($('feature-occluders').value.trim()) {
      feature.occluders = $('feature-occluders').value.trim().split(/\r?\n/).filter(line => line.trim()).map(parsePolygon);
    }
    next.features[$('feature').value] = feature;
    loadRig(next, { ...expression, ...Object.fromEntries(['appearanceId', 'appearanceRevision', 'poseId'].map(key => [key, next[key]])) });
    $('show-masks').checked = true;
    $('masks').hidden = false;
    status(`Appearance revision ${rig.appearanceRevision} prepared. Save the rig to keep it.`);
  } catch (error) {
    status(`Could not apply face map. ${error.message}`);
  }
});

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement('a'), { href: url, download: filename });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

const stem = () => `${rig.appearanceId}-v${rig.appearanceRevision}-${rig.poseId}-${expression.preset}`;
const jsonBlob = value => new Blob([JSON.stringify(value)], { type: 'application/json' });
$('save-rig').addEventListener('click', () => download(jsonBlob(rig), `${rig.appearanceId}-v${rig.appearanceRevision}.rig.json`));
$('save-expression').addEventListener('click', () => download(jsonBlob(expression), `${stem()}.expression.json`));
$('save-svg').addEventListener('click', () => download(svgBlob(compiled.render(expression)), `${stem()}.svg`));
$('save-png').addEventListener('click', async () => {
  const filename = `${stem()}.png`;
  const url = URL.createObjectURL(svgBlob(compiled.render(expression, true)));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    canvas.getContext('2d').drawImage(img, 0, 0, 192, 192);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed.');
    download(blob, filename);
  } catch (error) {
    status(error.message);
  } finally {
    URL.revokeObjectURL(url);
  }
});
loadSample();
