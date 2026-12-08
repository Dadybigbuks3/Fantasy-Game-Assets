import { listTemplates, getTemplate, createExample, validateAsset, renderAsset, packageAsset } from '/core.mjs';
import { zipFiles } from '/zip.mjs';

const $ = (id) => document.getElementById(id);
const state = { templates: [], template: null, asset: null, validation: null, view: 'front', anchors: false, lastValidAsset: null, draftDirty: false, status: null, busy: false };
let toastTimer;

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

function getViews(asset = state.asset) {
  const templateViews = state.template?.requiredViews || state.template?.views || ['front'];
  return [...new Set([...templateViews.map((view) => typeof view === 'string' ? view : view.id), ...(state.template?.optionalViews || [])])].filter(Boolean);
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
}

function drawTemplateButtons() {
  const fragment = document.createDocumentFragment();
  for (const template of state.templates) {
    const button = element('button', { className: 'template-card', type: 'button', 'data-template': template.id, 'aria-pressed': template.id === state.asset?.template });
    button.classList.toggle('active', template.id === state.asset?.template);
    const templateIcon = element('span', { className: 'template-icon' }, [icon(template.category === 'armor' || template.id.includes('armor') ? 'armor' : 'sword')]);
    const count = (template.requiredViews || template.views || ['front']).length;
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
      select.addEventListener('change', () => { if (cleanDraft()) { state.asset.parameters[key] = select.value === 'true'; refresh(); } });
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
  for (const [key, color] of Object.entries(state.asset?.palette || {})) {
    const wrapper = element('label', { className: 'palette-field' });
    const input = element('input', { type: 'color', value: /^#[a-f\d]{6}$/i.test(color) ? color : '#000000', 'aria-label': `${titleCase(key)} color`, title: `${titleCase(key)} · ${color}` });
    input.addEventListener('input', () => {
      if (!cleanDraft()) return;
      state.asset.palette[key] = input.value;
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
  drawSelect($('race-select'), state.template?.supportedRaces || [], state.asset.race);
  $('race-select').closest('.field').hidden = !state.template?.supportedRaces?.length;
  const genders = state.template?.supportedGenders || [];
  $('gender-field').hidden = !genders.length;
  if (genders.length) drawSelect($('gender-select'), genders, state.asset.gender);
  drawParameters();
  drawPalette();
  drawTemplateButtons();
}

function checkCandidate(asset) {
  try {
    const result = validateAsset(asset);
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
      item.append(element('strong', { text: issue.code || 'Check required' }), element('code', { text: issue.path || '$' }), element('span', { text: issue.message || String(issue) }));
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
  for (const id of ['export-button', 'svg-button', 'definition-button']) $(id).disabled = !result.valid;
  updatePublishButton();
}

function drawViews() {
  const views = getViews();
  if (!views.includes(state.view)) state.view = views[0] || 'front';
  const fragment = document.createDocumentFragment();
  for (const view of views) {
    const button = element('button', { role: 'tab', 'aria-selected': view === state.view, text: titleCase(view), type: 'button', tabindex: view === state.view ? 0 : -1 });
    button.addEventListener('click', () => { state.view = view; drawViews(); drawPreview(); });
    button.addEventListener('keydown', (event) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = views.indexOf(view);
      state.view = event.key === 'Home' ? views[0] : event.key === 'End' ? views.at(-1) : views[(index + (event.key === 'ArrowRight' ? 1 : -1) + views.length) % views.length];
      drawViews();
      drawPreview();
      $('view-tabs').querySelector('[aria-selected="true"]')?.focus();
    });
    fragment.append(button);
  }
  $('view-tabs').replaceChildren(fragment);
}

function drawPreview() {
  const candidate = state.validation?.valid ? state.asset : state.lastValidAsset;
  $('preview-heading').textContent = typeof state.asset?.name === 'string' ? state.asset.name.slice(0, 100) : 'Untitled asset';
  $('preview-stale').hidden = Boolean(state.validation?.valid);
  if (!candidate) {
    $('artwork').replaceChildren(element('p', { className: 'muted', text: 'Apply a valid definition to see its artwork.' }));
    $('small-preview').replaceChildren();
    return;
  }
  let optionalViews = [];
  try { optionalViews = getTemplate(candidate.template)?.optionalViews || []; } catch { /* Keep the last known renderable view. */ }
  const availableViews = [...Object.keys(candidate.views || {}), ...optionalViews];
  const view = availableViews.includes(state.view) ? state.view : availableViews[0] || 'front';
  try {
    // Only the canonical renderer may place SVG in the document. Raw imported strings never reach innerHTML.
    $('artwork').innerHTML = renderAsset(candidate, view, { showAnchors: state.anchors, showDecals: state.anchors });
    $('small-preview').innerHTML = renderAsset(candidate, view, { showAnchors: false });
  } catch (error) {
    $('artwork').replaceChildren(element('p', { className: 'muted', text: `Preview unavailable: ${error.message}` }));
    $('small-preview').replaceChildren();
  }
}

function refresh({ syncControls = true, syncSource = true } = {}) {
  state.validation = checkCandidate(state.asset);
  if (state.validation.valid) state.lastValidAsset = structuredClone(state.asset);
  if (syncControls && state.validation.valid) syncForm();
  for (const control of document.querySelectorAll('.controls-panel input, .controls-panel select, #variation-button')) control.disabled = !state.validation.valid;
  if (syncSource && !state.draftDirty) $('source-editor').value = JSON.stringify(state.asset, null, 2);
  drawViews();
  drawChecks();
  drawPreview();
}

function loadTemplate(id) {
  try {
    state.template = getTemplate(id);
    state.asset = createExample(id);
    state.view = 'front';
    setDraftDirty(false);
    refresh();
  } catch (error) {
    notify(`Could not load this template: ${error.message}`, true);
  }
}

function applyDefinition(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The asset definition must be a JSON object.');
  state.asset = value;
  const matching = state.templates.find((template) => template.id === value.template);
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
    '## Current asset definition',
    JSON.stringify(state.asset, null, 2),
    '',
    'Package the validated definition, directional SVG artwork, and manifest together. Save to the configured game repository only when requested, using its existing branch and review policy.'
  ].join('\n');
}

function updatePublishButton() {
  $('publish-button').disabled = !state.status?.github?.configured || !state.validation?.valid || state.busy || state.draftDirty;
}

function showConnection() {
  $('mcp-endpoint').value = state.status?.mcpEndpoint || `${location.origin}/mcp`;
  const container = $('dialog-repository');
  const github = state.status?.github;
  container.replaceChildren(element('strong', { text: 'GitHub publishing' }), element('p', { text: github?.configured ? `Publishing is configured for ${github.repository || 'the selected repository'}${github.branch ? ` on ${github.branch}` : ''}. Validated asset packages can be sent from the workshop.` : 'Direct publishing has not been configured for this deployment. Export a package, or have Codex use your connected GitHub account to commit its files. No manual editing of the package is required.' }));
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
    const github = state.status.github || {};
    $('repo-status').textContent = github.configured ? 'Connected' : 'Not connected';
    $('repo-status').classList.toggle('connected', Boolean(github.configured));
    $('repo-caption').textContent = github.configured ? `${github.repository || 'Repository configured'}${github.branch ? ` · ${github.branch}` : ''}` : 'Export a package for your coding agent, or configure a repository connection for direct publishing.';
  } catch {
    state.status = { github: { configured: false }, mcpEndpoint: `${location.origin}/mcp` };
    $('repo-status').textContent = 'Unavailable';
    $('repo-caption').textContent = 'Publishing status is unavailable. Preview and file exports still work in your browser.';
  }
  updatePublishButton();
}

async function publish() {
  if (!cleanDraft() || !state.validation?.valid || !state.status?.github?.configured || state.busy) return;
  state.busy = true;
  $('publish-button').textContent = 'Publishing…';
  updatePublishButton();
  try {
    const response = await fetch('/api/github/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ asset: state.asset, message: `Add ${state.asset.name || state.asset.id} asset package` }) });
    const result = await response.json();
    if (!response.ok || result.error) throw new Error(typeof result.error === 'string' ? result.error : result.error?.message || result.message || 'Publishing did not complete.');
    notify('Asset package published to GitHub.');
    const url = result.url || result.commitUrl || result.pullRequestUrl || result.html_url;
    if (url && /^https:\/\/(www\.)?github\.com\//i.test(url)) {
      const link = element('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: 'View the saved change on GitHub.' });
      $('repo-caption').replaceChildren(link);
    } else $('repo-caption').textContent = result.message || 'The asset package was saved to the configured repository.';
  } catch (error) {
    notify(error.message || 'Could not publish the asset package.', true);
  } finally {
    state.busy = false;
    $('publish-button').replaceChildren(document.createTextNode('Publish to GitHub'), icon('arrow'));
    updatePublishButton();
  }
}

function bindEvents() {
  $('asset-name').addEventListener('change', () => { if (cleanDraft()) { state.asset.name = $('asset-name').value; refresh(); } });
  $('race-select').addEventListener('change', () => { if (cleanDraft()) { state.asset.race = $('race-select').value; refresh(); } });
  $('gender-select').addEventListener('change', () => { if (cleanDraft()) { state.asset.gender = $('gender-select').value; refresh(); } });
  $('seed-input').addEventListener('change', () => { if (cleanDraft()) { state.asset.seed = Number($('seed-input').value); refresh(); } });
  $('variation-button').addEventListener('click', () => {
    if (!cleanDraft()) return;
    state.asset.seed = ((Number(state.asset.seed) || 0) + 1) >>> 0;
    refresh();
    notify(`Variation seed ${state.asset.seed}.`);
  });
  $('anchors-button').addEventListener('click', () => { state.anchors = !state.anchors; $('anchors-button').setAttribute('aria-pressed', String(state.anchors)); drawPreview(); });
  $('source-editor').addEventListener('input', () => { setDraftDirty(true); updatePublishButton(); });
  $('source-editor').addEventListener('keydown', (event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); $('apply-button').click(); } });
  $('apply-button').addEventListener('click', () => {
    try {
      if ($('source-editor').value.length > 131072) throw new Error('The definition is too large. Keep it below 128 KB.');
      const valid = applyDefinition(JSON.parse($('source-editor').value));
      notify(valid ? 'Definition applied. Structure checks passed.' : 'Definition applied. Review the reported issues.', !valid);
    } catch (error) {
      $('source-message').textContent = error.message;
      notify(`Could not apply the definition: ${error.message}`, true);
    }
  });
  $('discard-button').addEventListener('click', () => { setDraftDirty(false); $('source-editor').value = JSON.stringify(state.asset, null, 2); updatePublishButton(); notify('Unapplied edits discarded.'); });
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
  $('publish-button').addEventListener('click', publish);
}

async function boot() {
  try {
    const available = listTemplates();
    state.templates = Array.isArray(available) ? available : available.templates || [];
    if (!state.templates.length) throw new Error('No asset templates are available.');
    bindEvents();
    loadTemplate(state.templates.find((template) => template.id === 'armor.chest')?.id || state.templates[0].id);
    await loadStatus();
  } catch (error) {
    $('template-list').replaceChildren(element('p', { className: 'muted', text: `The workshop could not start: ${error.message}` }));
    notify('The workshop could not start. Please reload or check the deployment.', true);
  }
}

boot();
