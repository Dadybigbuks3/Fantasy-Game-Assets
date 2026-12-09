import { listTemplates, getTemplate } from '/core.mjs';
import { assetSchemaFor, assetTemplateId, checkAsset, createAssetDraft, isVersionedAsset, packageAsset, renderAsset } from '/authoring.mjs';
import { migrateAssetV1 } from '/asset-v2.mjs';
import { getStyleProfile } from '/registry.mjs';
import { zipFiles } from '/zip.mjs';

const $ = (id) => document.getElementById(id);
const state = { templates: [], template: null, asset: null, validation: null, view: 'front', compareView: '', anchors: false, lastValidAsset: null, draftDirty: false, status: null };
const DRAFT_KEY = 'fantasy-asset-companion:draft:1';
const SOURCE_LIMIT = 1048576;
let toastTimer;
let undoSnapshot;

function snapshot(includeSource = false) {
  return structuredClone({
    asset: state.asset, lastValidAsset: state.validation?.valid ? null : state.lastValidAsset,
    view: state.view, compareView: state.compareView,
    source: includeSource && state.draftDirty ? $('source-editor').value : null
  });
}

function saveDraft() {
  try {
    const draft = snapshot(true);
    if (draft.source !== null && draft.source.length > SOURCE_LIMIT) throw new Error();
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    $('local-draft-status').textContent = 'Draft saved in this browser.';
  } catch {
    $('local-draft-status').textContent = 'Draft backup unavailable.';
  }
}

function checkpoint(includeSource = false) {
  if (!state.asset) return;
  undoSnapshot = snapshot(includeSource);
  $('undo-button').disabled = false;
}

function restoreSnapshot(draft) {
  if (!draft?.asset || typeof draft.asset !== 'object' || Array.isArray(draft.asset)) return false;
  state.asset = draft.asset;
  const template = state.templates.find(item => item.id === assetTemplateId(state.asset));
  if (template) state.template = getTemplate(template.id);
  state.lastValidAsset = draft.lastValidAsset && checkCandidate(draft.lastValidAsset).valid ? draft.lastValidAsset : null;
  state.view = draft.view || 'front';
  state.compareView = draft.compareView || '';
  const dirty = typeof draft.source === 'string' && draft.source.length <= SOURCE_LIMIT;
  setDraftDirty(dirty);
  if (dirty) $('source-editor').value = draft.source;
  refresh();
  if (dirty || !state.validation.valid) $('source-details').open = true;
  return true;
}

function readDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); }
  catch { return null; }
}

function fitFields() {
  return isVersionedAsset(state.asset) ? state.asset.identity : state.asset;
}


function titleCase(value) {
  return String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function element(tag, properties = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(properties)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'className') node.className = value;
    else node.setAttribute(key, String(value));
  }
  for (const child of children) node.append(child);
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function notify(message, error = false) {
  const toast = $('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('error', error);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, error ? 7000 : 3500);
}

async function copy(text, successMessage = 'Copied to clipboard.') {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const field = document.createElement('textarea');
      field.value = text;
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      document.body.append(field);
      field.select();
      const done = document.execCommand('copy');
      field.remove();
      if (!done) throw new Error('Clipboard access is not available in this browser.');
    }
    notify(successMessage);
  } catch (error) {
    notify(error.message || 'Could not copy. Please select and copy the text manually.', true);
  }
}

function download(name, content, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function previewAsset() {
  return state.validation?.valid ? state.asset : state.lastValidAsset;
}

function getViews() {
  const candidate = previewAsset();
  const template = candidate ? getTemplate(assetTemplateId(candidate)) : state.template;
  return [...template.requiredViews, ...template.optionalViews];
}

function updatePreviewStatus() {
  const stale = $('preview-stale');
  const message = state.draftDirty ? 'Preview excludes unapplied JSON edits'
    : !state.validation?.valid ? 'Last valid preview' : '';
  stale.hidden = !message || !previewAsset();
  stale.textContent = stale.hidden ? '' : message;
}

function cleanDraft() {
  if (!state.draftDirty) return true;
  notify('Apply or discard your source edits before changing the design.', true);
  $('source-details').open = true;
  if (state.validation?.valid) syncForm();
  return false;
}

function setDraftDirty(value) {
  state.draftDirty = value;
  $('source-dirty').hidden = !value;
  $('discard-button').disabled = !value;
  $('source-message').textContent = value ? 'Edits have not been applied.' : '';
  updatePreviewStatus();
  updateExports();
  $('upgrade-button').disabled = !state.validation?.valid || value || isVersionedAsset(state.asset);
}

function drawTemplateButtons() {
  const fragment = document.createDocumentFragment();
  for (const template of state.templates) {
    const button = element('button', { className: 'template-card', type: 'button', 'data-template': template.id, 'aria-pressed': template.id === assetTemplateId(state.asset) });
    button.classList.toggle('active', template.id === assetTemplateId(state.asset));
    const templateIcon = element('span', { className: 'template-icon' }, [icon(template.category === 'armor' || template.id.includes('armor') ? 'armor' : 'sword')]);
    const { requiredViews, optionalViews } = getTemplate(template.id);
    const count = requiredViews.length + optionalViews.length;
    const labels = element('span', {}, [element('strong', { text: template.label || template.name || titleCase(template.id) }), element('small', { text: `${count} ${count === 1 ? 'view' : 'views'} · editable artwork` })]);
    button.append(templateIcon, labels);
    button.addEventListener('click', () => { if (cleanDraft()) loadTemplate(template.id); });
    fragment.append(button);
  }
  $('template-list').replaceChildren(fragment);
}

function drawSelect(select, values, selected) {
  const list = [...new Set(values || [])];
  if (selected && !list.includes(selected)) list.push(selected);
  select.replaceChildren(...list.map((value) => element('option', { value, text: titleCase(value) })));
  if (selected != null) select.value = selected;
}

function drawParameters() {
  const properties = state.template?.parameterSchema?.properties || {};
  const fragment = document.createDocumentFragment();
  for (const [key, schema] of Object.entries(properties)) {
    const current = state.asset?.parameters?.[key] ?? schema.default;
    const label = schema.title || titleCase(key);
    if (schema.enum) {
      const wrapper = element('label', { className: 'field parameter-field', text: label });
      const select = element('select', { 'data-parameter': key, 'aria-label': label });
      drawSelect(select, schema.enum, current);
      select.addEventListener('change', () => {
        if (!cleanDraft()) return;
        checkpoint();
        state.asset.parameters[key] = select.value;
        refresh();
      });
      wrapper.append(select);
      fragment.append(wrapper);
    } else if (schema.type === 'number' || schema.type === 'integer' || typeof current === 'number') {
      const minimum = schema.minimum ?? 0;
      const maximum = schema.maximum ?? 100;
      const step = schema.multipleOf ?? (schema.type === 'integer' || (maximum - minimum >= 10 && Number.isInteger(minimum) && Number.isInteger(maximum)) ? 1 : 0.01);
      const wrapper = element('div', { className: 'parameter-field' });
      const controlId = `parameter-${key}`;
      const output = element('output', { for: controlId, text: formatNumber(current) });
      wrapper.append(element('div', { className: 'parameter-top' }, [element('label', { for: controlId, text: label }), output]));
      const input = element('input', { id: controlId, type: 'range', min: minimum, max: maximum, step, value: current, 'data-parameter': key });
      input.addEventListener('input', () => {
        if (!cleanDraft()) return;
        checkpoint();
        state.asset.parameters[key] = Number(input.value);
        output.textContent = formatNumber(input.value);
        refresh({ syncControls: false });
      });
      wrapper.append(input);
      fragment.append(wrapper);
    } else if (schema.type === 'boolean' || typeof current === 'boolean') {
      const wrapper = element('label', { className: 'field' });
      const select = element('select', { 'data-parameter': key, 'aria-label': label });
      select.append(element('option', { value: 'true', text: 'Yes' }), element('option', { value: 'false', text: 'No' }));
      select.value = String(current);
      select.addEventListener('change', () => { if (cleanDraft()) { checkpoint(); state.asset.parameters[key] = select.value === 'true'; refresh(); } });
      wrapper.append(element('span', { text: label }), select);
      fragment.append(wrapper);
    }
  }
  if (!fragment.childNodes.length) fragment.append(element('p', { className: 'muted', text: 'Edit the asset definition to change this design.' }));
  $('parameter-controls').replaceChildren(fragment);
}

function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Number(number.toFixed(2)).toString() : String(value ?? '');
}

function drawPalette() {
  const fragment = document.createDocumentFragment();
  const defaults = isVersionedAsset(state.asset) ? getStyleProfile(state.asset.style)?.palette : {};
  for (const [key, color] of Object.entries({ ...defaults, ...state.asset.palette })) {
    const wrapper = element('label', { className: 'palette-field' });
    const input = element('input', { type: 'color', value: /^#[a-f\d]{6}$/i.test(color) ? color : '#000000', 'aria-label': `${titleCase(key)} color`, title: `${titleCase(key)} · ${color}` });
    input.addEventListener('input', () => {
      if (!cleanDraft()) return;
      checkpoint();
      (state.asset.palette ??= {})[key] = input.value;
      input.title = `${titleCase(key)} · ${input.value}`;
      refresh({ syncControls: false });
    });
    wrapper.append(input, element('span', { text: titleCase(key) }));
    fragment.append(wrapper);
  }
  $('palette-controls').replaceChildren(fragment);
}

function syncForm() {
  if (!state.asset) return;
  $('asset-name').value = state.asset.name || '';
  $('seed-input').value = state.asset.seed ?? 0;
  drawSelect($('race-select'), state.template?.supportedRaces || [], fitFields().race);
  $('race-select').closest('.field').hidden = !state.template?.supportedRaces?.length;
  const genders = state.template?.supportedGenders || [];
  $('gender-field').hidden = !genders.length;
  if (genders.length) drawSelect($('gender-select'), genders, fitFields().gender);
  drawParameters();
  drawPalette();
  drawTemplateButtons();
}

function checkCandidate(asset) {
  try {
    const result = checkAsset(asset);
    return { ...result, errors: result.errors || [], warnings: result.warnings || [] };
  } catch (error) {
    return { valid: false, errors: [{ code: 'VALIDATION_ERROR', path: '$', message: error.message || 'The definition could not be checked.' }], warnings: [] };
  }
}

function drawChecks() {
  const result = state.validation;
  const summary = $('validation-summary');
  summary.className = `validation-summary ${result.valid ? 'valid' : 'invalid'}`;
  const issueCount = result.errors.length;
  summary.replaceChildren(element('span', { className: 'status-dot' }), element('div', {}, [element('strong', { text: result.valid ? 'Structure checks passed' : `${issueCount} ${issueCount === 1 ? 'issue needs' : 'issues need'} attention` }), element('p', { text: result.valid ? 'The asset is ready to package.' : 'Correct the definition and check again.' })]));
  const fragment = document.createDocumentFragment();
  if (result.valid) {
    const checks = ['Template & parameters', 'Required views & layers', 'Supported drawing shapes', 'Asset format & metadata'];
    const list = element('ul');
    for (const text of checks) list.append(element('li', { className: 'check-line' }, [icon('check'), element('span', { text })]));
    fragment.append(list);
  } else {
    const list = element('ul');
    for (const issue of result.errors.slice(0, 8)) {
      const item = element('li', { className: 'issue-line' });
      item.append(element('strong', { text: issue.code || 'Check required' }), element('code', { text: issue.pointer || issue.path || '$' }), element('span', { text: issue.message || String(issue) }));
      if (issue.repair && issue.repair !== issue.message) item.append(element('span', { className: 'issue-repair', text: issue.repair }));
      list.append(item);
    }
    if (result.errors.length > 8) list.append(element('li', { className: 'muted', text: `${result.errors.length - 8} more issues. Correct these and check again.` }));
    fragment.append(list);
  }
  if (result.warnings.length) {
    const details = element('details');
    details.append(element('summary', { text: `${result.warnings.length} ${result.warnings.length === 1 ? 'note' : 'notes'} to review` }));
    const list = element('ul');
    for (const warning of result.warnings) list.append(element('li', { className: 'issue-line warning', text: warning.message || String(warning) }));
    details.append(list);
    fragment.append(details);
  }
  $('validation-results').replaceChildren(fragment);
  updateExports();
}

function drawViews() {
  const views = getViews();
  if (!views.includes(state.view)) state.view = views[0] || 'front';
  const fragment = document.createDocumentFragment();
  for (const view of views) {
    const button = element('button', { role: 'tab', 'aria-selected': view === state.view, text: titleCase(view), type: 'button', tabindex: view === state.view ? 0 : -1 });
    button.addEventListener('click', () => { state.view = view; drawViews(); drawPreview(); saveDraft(); });
    button.addEventListener('keydown', (event) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = views.indexOf(view);
      state.view = event.key === 'Home' ? views[0] : event.key === 'End' ? views.at(-1) : views[(index + (event.key === 'ArrowRight' ? 1 : -1) + views.length) % views.length];
      drawViews();
      drawPreview();
      $('view-tabs').querySelector('[aria-selected="true"]')?.focus();
      saveDraft();
    });
    fragment.append(button);
  }
  $('view-tabs').replaceChildren(fragment);
  const otherViews = views.filter(view => view !== state.view);
  if (state.compareView && !otherViews.includes(state.compareView)) state.compareView = otherViews[0] ?? '';
  const comparison = $('compare-view');
  comparison.replaceChildren(element('option', { value: '', text: 'Off' }), ...otherViews.map(view =>
    element('option', { value: view, text: titleCase(view) })));
  comparison.value = state.compareView;
  comparison.disabled = !otherViews.length;
}

function previewImage(svg, size, alt = '') {
  return element('img', { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt, width: size, height: size });
}

function showComparison(candidate) {
  const active = Boolean(candidate && state.compareView);
  $('preview-stage').classList.toggle('is-comparing', active);
  $('compare-panel').hidden = !active;
  $('compare-artwork').replaceChildren();
  if (!active) return;
  const label = titleCase(state.compareView);
  const svg = renderAsset(candidate, state.compareView, { showAnchors: state.anchors });
  $('compare-artwork').append(previewImage(svg, 256, `${candidate.name} — ${label}`));
  $('compare-caption').textContent = label;
}

function drawPreview() {
  const candidate = previewAsset();
  $('preview-heading').textContent = candidate?.name || 'Untitled asset';
  updatePreviewStatus();
  $('visual-review-status').hidden = !candidate;
  if (!candidate) {
    $('artwork').replaceChildren(element('p', { className: 'muted', text: 'Apply a valid definition to see its artwork.' }));
    $('small-preview').replaceChildren();
    $('tiny-preview').replaceChildren();
    showComparison(null);
    return;
  }
  try {
    const svg = renderAsset(candidate, state.view);
    // Only the canonical renderer may place SVG in the document.
    $('artwork').innerHTML = state.anchors ? renderAsset(candidate, state.view, { showAnchors: true }) : svg;
    // Keep clipping IDs isolated from the inline preview above.
    $('small-preview').replaceChildren(previewImage(svg, 64));
    $('tiny-preview').replaceChildren(previewImage(svg, 32));
    showComparison(candidate);
  } catch (error) {
    $('artwork').replaceChildren(element('p', { className: 'muted', text: `Preview unavailable: ${error.message}` }));
    $('small-preview').replaceChildren();
    $('tiny-preview').replaceChildren();
    showComparison(null);
  }
}

function refresh({ syncControls = true, syncSource = true, formEdit = false } = {}) {
  state.validation = checkCandidate(state.asset);
  if (state.validation.valid) state.lastValidAsset = structuredClone(state.asset);
  if (syncControls && state.validation.valid) syncForm();
  const canEditForm = state.validation.valid || (formEdit &&
    state.validation.errors.every(issue => ['asset_name', 'seed'].includes(issue.code)));
  for (const control of document.querySelectorAll('.controls-panel input, .controls-panel select, #variation-button')) control.disabled = !canEditForm;
  if (syncSource && !state.draftDirty) $('source-editor').value = JSON.stringify(state.asset, null, 2);
  drawViews();
  drawChecks();
  drawPreview();
  $('upgrade-button').disabled = !state.validation.valid || state.draftDirty || isVersionedAsset(state.asset);
  saveDraft();
}

function loadTemplate(id) {
  try {
    checkpoint();
    const version = state.validation?.valid ? state.asset.schemaVersion : undefined;
    state.template = getTemplate(id);
    state.asset = createAssetDraft(id, version);
    state.view = 'front';
    state.compareView = '';
    setDraftDirty(false);
    refresh();
  } catch (error) {
    notify(`Could not load this template: ${error.message}`, true);
  }
}

function applyDefinition(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The asset definition must be a JSON object.');
  checkpoint();
  state.asset = value;
  const matching = state.templates.find(template => template.id === assetTemplateId(value));
  if (matching) state.template = getTemplate(matching.id);
  setDraftDirty(false);
  refresh();
  if (!state.validation.valid) $('source-details').open = true;
  return state.validation.valid;
}

function briefText() {
  return [
    '# Create artwork with Fantasy Asset Companion',
    '',
    'Use the existing asset contract below. Return one complete valid asset-definition JSON object. Preserve its schema version, allowed category values, required directional views, palette references, and metadata. Male/female are the explicit supported gender values where the template requires gender.',
    '',
    'The tool owns the 256 × 256 canvas and required attachment/decal metadata. Artwork uses the supported shape primitives in named view layers. Use view mode "template" for the base drawing plus added layers, or "custom" for a complete replacement drawing. Use the exact shape format described by the contract; do not add executable code, external resources, or embedded images.',
    '',
    'First retrieve the current template and an example from the companion when its tools are connected. Submit the candidate to its validator, fix all errors, and inspect the rendered result. Technical validation does not prove artistic quality. Preserve parameters and template versions so this asset can be reused by a game or batch generator.',
    '',
    `MCP endpoint: ${state.status?.mcpEndpoint || `${location.origin}/mcp`}`,
    '',
    '## Template contract',
    JSON.stringify(state.template, null, 2),
    '',
    ...(isVersionedAsset(state.asset) ? ['## Versioned recipe schema', JSON.stringify(assetSchemaFor(state.asset.schemaVersion), null, 2), ''] : []),
    '## Current asset definition',
    JSON.stringify(state.asset, null, 2),
    '',
    'Package the validated definition, directional SVG artwork, and manifest together. Save to the configured game repository only when requested, using its existing branch and review policy.'
  ].join('\n');
}

function updateExports() {
  for (const id of ['export-button', 'svg-button', 'definition-button']) {
    $(id).disabled = !state.validation?.valid || state.draftDirty;
  }
}

function showConnection() {
  $('mcp-endpoint').value = state.status?.mcpEndpoint || `${location.origin}/mcp`;
  const container = $('dialog-repository');
  container.replaceChildren(element('strong', { text: 'GitHub publishing' }), element('p', { text: 'Export a package or use your authenticated GitHub connector or Codex to commit its files.' }));
  if (typeof $('connection-dialog').showModal === 'function') $('connection-dialog').showModal();
  else $('connection-dialog').setAttribute('open', '');
}

async function loadStatus() {
  try {
    const response = await fetch('/api/status', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Status unavailable');
    state.status = await response.json();
    const version = String(state.status.version || '0.1.0');
    $('version-pill').textContent = `v${version}`;
    $('footer-version').textContent = version;
    $('repo-status').textContent = 'Connector handoff';
    $('repo-caption').textContent = 'Export a package for your coding agent, or use your connected GitHub account in ChatGPT.';
  } catch {
    state.status = { github: { configured: false }, mcpEndpoint: `${location.origin}/mcp` };
    $('repo-status').textContent = 'Unavailable';
    $('repo-caption').textContent = 'Publishing status is unavailable. Preview and file exports still work in your browser.';
  }
}

function bindEvents() {
  $('asset-name').addEventListener('change', () => { if (cleanDraft()) { checkpoint(); state.asset.name = $('asset-name').value; refresh({ formEdit: true }); } });
  $('race-select').addEventListener('change', () => { if (cleanDraft()) { checkpoint(); fitFields().race = $('race-select').value; refresh(); } });
  $('gender-select').addEventListener('change', () => { if (cleanDraft()) { checkpoint(); fitFields().gender = $('gender-select').value; refresh(); } });
  $('seed-input').addEventListener('change', () => { if (cleanDraft()) { checkpoint(); state.asset.seed = $('seed-input').value === '' ? null : Number($('seed-input').value); refresh({ formEdit: true }); } });
  $('variation-button').addEventListener('click', () => {
    if (!cleanDraft()) return;
    checkpoint();
    state.asset.seed = ((Number(state.asset.seed) || 0) + 1) >>> 0;
    refresh();
    notify(`Variation seed ${state.asset.seed}.`);
  });
  $('anchors-button').addEventListener('click', () => { state.anchors = !state.anchors; $('anchors-button').setAttribute('aria-pressed', String(state.anchors)); drawPreview(); });
  $('compare-view').addEventListener('change', () => {
    state.compareView = $('compare-view').value;
    drawPreview();
    saveDraft();
  });
  $('upgrade-button').addEventListener('click', () => {
    if (!cleanDraft()) return;
    applyDefinition(migrateAssetV1(state.asset));
    notify('Recipe upgraded to v2.');
  });
  $('undo-button').addEventListener('click', () => {
    if (!undoSnapshot) return;
    const previous = undoSnapshot;
    undoSnapshot = null;
    $('undo-button').disabled = true;
    restoreSnapshot(previous);
    notify('Last change undone.');
  });
  $('forget-draft').addEventListener('click', () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
      $('local-draft-status').textContent = 'Saved draft cleared.';
    } catch {
      $('local-draft-status').textContent = 'Draft storage unavailable.';
    }
  });
  $('source-editor').addEventListener('input', () => { setDraftDirty(true); saveDraft(); });
  $('source-editor').addEventListener('keydown', (event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); $('apply-button').click(); } });
  $('apply-button').addEventListener('click', () => {
    try {
      const source = $('source-editor').value;
      if (new TextEncoder().encode(source).length > SOURCE_LIMIT) throw new Error('Keep JSON source below 1 MiB. The parsed asset is limited to 128 KiB.');
      const candidate = JSON.parse(source);
      const valid = applyDefinition(candidate);
      notify(valid ? 'Definition applied. Structure checks passed.' : 'Definition applied. Review the reported issues.', !valid);
    } catch (error) {
      setDraftDirty(true);
      $('source-message').textContent = error.message;
      notify(`Could not apply the definition: ${error.message}`, true);
    }
  });
  $('discard-button').addEventListener('click', () => {
    checkpoint(true);
    setDraftDirty(false);
    refresh();
    notify('Unapplied edits discarded.');
  });
  $('validate-button').addEventListener('click', () => {
    if (state.draftDirty) { $('apply-button').click(); return; }
    refresh();
    notify(state.validation.valid ? 'Structure checks passed.' : 'Review the issues in Check the essentials.', !state.validation.valid);
  });
  $('brief-button').addEventListener('click', () => { if (cleanDraft()) copy(briefText(), 'GPT brief copied with this template and asset.'); });
  $('export-button').addEventListener('click', () => {
    if (!cleanDraft()) return;
    try { const bundle = packageAsset(state.asset); download(`${state.asset.id}.zip`, zipFiles(bundle.files), 'application/zip'); notify('Asset ZIP exported with the definition, SVG artwork, and manifest.'); }
    catch (error) { notify(error.message, true); }
  });
  $('svg-button').addEventListener('click', () => { if (cleanDraft()) { try { download(`${state.asset.id}.${state.view}.svg`, renderAsset(state.asset, state.view), 'image/svg+xml'); } catch (error) { notify(error.message, true); } } });
  $('definition-button').addEventListener('click', () => { if (cleanDraft()) download(`${state.asset.id}.json`, JSON.stringify(state.asset, null, 2)); });
  $('import-button').addEventListener('click', () => { if (cleanDraft()) $('import-file').click(); });
  $('import-file').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1048576) throw new Error('Import a definition or package smaller than 1 MB.');
      let candidate = JSON.parse(await file.text());
      if (!cleanDraft()) return;
      if (Array.isArray(candidate.files)) {
        const definition = candidate.files.find((item) => /(?:^|\/)definition\.json$/.test(item.path)) || candidate.files.find((item) => /\.asset\.json$/.test(item.path));
        if (!definition || typeof definition.content !== 'string') throw new Error('The package does not contain a recognizable definition file.');
        candidate = JSON.parse(definition.content);
      } else if (candidate.asset && !candidate.template) candidate = candidate.asset;
      const valid = applyDefinition(candidate);
      notify(valid ? 'Asset imported and checked.' : 'Asset imported. Review the validation issues.', !valid);
    } catch (error) { notify(`Import failed: ${error.message}`, true); }
    event.target.value = '';
  });
  $('connect-button').addEventListener('click', showConnection);
  $('repository-help').addEventListener('click', showConnection);
  $('close-dialog').addEventListener('click', () => $('connection-dialog').close());
  $('connection-dialog').addEventListener('click', (event) => { if (event.target === $('connection-dialog')) { const bounds = $('connection-dialog').getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) $('connection-dialog').close(); } });
  $('copy-endpoint').addEventListener('click', () => copy($('mcp-endpoint').value, 'MCP endpoint copied.'));
}

async function boot() {
  try {
    const available = listTemplates();
    state.templates = Array.isArray(available) ? available : available.templates || [];
    if (!state.templates.length) throw new Error('No asset templates are available.');
    bindEvents();
    const id = state.templates.find(template => template.id === 'armor.chest')?.id || state.templates[0].id;
    state.template = getTemplate(id);
    if (restoreSnapshot(readDraft())) notify('Draft restored from this browser.');
    else loadTemplate(id);
    await loadStatus();
  } catch (error) {
    $('template-list').replaceChildren(element('p', { className: 'muted', text: `The workshop could not start: ${error.message}` }));
    notify('The workshop could not start. Please reload or check the deployment.', true);
  }
}

boot();
