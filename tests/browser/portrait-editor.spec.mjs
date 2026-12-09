import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test('portrait controls keep the appearance fixed and export beside selectable dialogue', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'Portrait editor' }).click();
  await expect(page.getByRole('heading', { name: 'Crimson-haired elf' })).toBeVisible();

  const base = await page.locator('#active-base').getAttribute('src');
  await page.getByRole('button', { name: 'Amused', exact: true }).click();
  await expect(page.locator('#expression-label')).toHaveText('Amused');
  await expect(page.locator('#active-base')).toHaveAttribute('src', base);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('#expression-label')).toHaveText('Neutral');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('#expression-label')).toHaveText('Amused');

  const pixels = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const imageData = async id => {
      const img = document.getElementById(id);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const context = canvas.getContext('2d');
      context.drawImage(img, 0, 0, 256, 256);
      return context.getImageData(0, 0, 256, 256).data;
    };
    const [changes, masks] = await Promise.all([imageData('active-overlay'), imageData('masks')]);
    let painted = 0;
    let outsideMask = 0;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        if (!changes[(y * 256 + x) * 4 + 3]) continue;
        painted++;
        const nearby = [-2, -1, 0, 1, 2].some(dy => [-2, -1, 0, 1, 2].some(dx =>
          masks[((y + dy) * 256 + x + dx) * 4 + 3]));
        if (!nearby) outsideMask++;
      }
    }
    return { painted, outsideMask };
  });
  expect(pixels.painted).toBeGreaterThan(200);
  expect(pixels.outsideMask).toBe(0);

  const dialogue = page.getByRole('textbox', { name: 'Sample dialogue' });
  await dialogue.fill('“You owe me a story.”');
  const thumbnail = await page.locator('.thumbnail').boundingBox();
  const text = await dialogue.boundingBox();
  expect(thumbnail.x + thumbnail.width).toBeLessThan(text.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);

  for (const [name, ext] of [['Download SVG', 'svg'], ['Download 192 px PNG', 'png']]) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`amused\\.${ext}$`));
    const bytes = await readFile(await download.path());
    if (ext === 'svg') expect(bytes.toString()).toContain('id="expression"');
    else {
      expect(bytes.subarray(1, 4).toString()).toBe('PNG');
      expect(bytes.readUInt32BE(16)).toBe(192);
      expect(bytes.readUInt32BE(20)).toBe(192);
      expect(bytes[25]).toBe(6);
    }
  }

  await page.locator('#portrait-file').setInputFiles({
    name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg onload="alert(1)"/>')
  });
  await expect(page.getByRole('status')).toHaveText(/Could not open file/);
  await expect(page.locator('#expression-label')).toHaveText('Amused');
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('portrait-editor.png'), fullPage: true });
});
