const form = document.querySelector('#scene-form');
const button = document.querySelector('#render');
const status = document.querySelector('#scene-status');
const image = document.querySelector('#scene-image');
const download = document.querySelector('#scene-download');
const renderInfo = document.querySelector('#render-info');
let previewUrl;

async function rasterize(svg, width, height) {
  if (![256, 512].includes(width) || height !== width || typeof svg !== 'string' || svg.length > 16384) {
    throw new Error('The sample preview exceeded its render bounds.');
  }
  const source = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const graphic = new Image();
    graphic.src = source;
    await graphic.decode();
    if (typeof OffscreenCanvas === 'function' && typeof OffscreenCanvas.prototype.convertToBlob === 'function') {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(graphic, 0, 0, width, height);
        return { blob: await canvas.convertToBlob({ type: 'image/png' }), engine: 'OffscreenCanvas' };
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('PNG rendering is unavailable in this browser.');
    context.drawImage(graphic, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(value =>
      value ? resolve(value) : reject(new Error('PNG encoding failed.')), 'image/png'));
    return { blob, engine: 'Canvas' };
  } finally {
    URL.revokeObjectURL(source);
  }
}

function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  image.removeAttribute('src');
  download.removeAttribute('href');
  image.hidden = true;
  download.hidden = true;
  renderInfo.hidden = true;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  clearPreview();
  button.disabled = true;
  status.textContent = 'Rendering…';
  const brief = {
    schemaVersion: 'scene-brief/1.0.0', mode: 'equipment',
    source: { type: 'generic-sample' },
    visibility: { classification: 'public-sample', visibleOnly: true },
    composition: {
      item: 'field-sword', camera: 'item-card', backdrop: document.querySelector('#backdrop').value,
      resolution: document.querySelector('#resolution').value
    }
  };
  try {
    const response = await fetch('/api/scenes/render', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief, adapter: 'browser_png' }), signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.valid || result.adapter !== 'browser_png') throw new Error('The scene preview is unavailable.');
    const start = performance.now();
    const { blob, engine } = await rasterize(result.svg, result.width, result.height);
    previewUrl = URL.createObjectURL(blob);
    image.src = previewUrl;
    await image.decode();
    image.hidden = false;
    download.href = previewUrl;
    download.hidden = false;
    renderInfo.textContent = `${result.width} × ${result.height} PNG · ${blob.size.toLocaleString('en-US')} bytes · ${(performance.now() - start).toFixed(1)} ms · ${engine}`;
    renderInfo.hidden = false;
    status.textContent = 'PNG ready.';
  } catch (error) {
    clearPreview();
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
