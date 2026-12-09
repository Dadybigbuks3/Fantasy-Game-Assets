import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('curated scene renders and downloads real PNGs at both sizes', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Scene preview' }).click();
  await expect(page.getByRole('heading', { name: 'Scene preview' })).toBeVisible();
  const preview = page.getByRole('img', { name: 'Field sword scene' });
  const download = page.getByRole('link', { name: 'Download PNG' });

  for (const [size, resolution, backdrop] of [[256, 'small', 'parchment'], [512, 'standard', 'slate']]) {
    await page.getByLabel('Resolution').selectOption(resolution);
    await page.getByLabel('Backdrop').selectOption(backdrop);
    await page.getByRole('button', { name: 'Render sample' }).click();
    await expect(page.getByRole('status')).toHaveText('PNG ready.');
    await expect(preview).toBeVisible();
    expect(await preview.evaluate(element => [element.naturalWidth, element.naturalHeight])).toEqual([size, size]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    const pending = page.waitForEvent('download');
    await download.click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe('field-sword.png');
    const bytes = await readFile(await file.path());
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size, size]);
    const info = await page.locator('#render-info').textContent();
    expect(info).toMatch(/bytes · [0-9.]+ ms · OffscreenCanvas/);
    console.log(`${testInfo.project.name} ${info}`);
    await testInfo.attach(`scene-${size}.png`, { body: bytes, contentType: 'image/png' });
    await page.screenshot({ path: testInfo.outputPath(`scene-${size}-viewport.png`), fullPage: true });
  }
});

test('scene downloads still work through HTML canvas', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Canvas fallback uses the same module across viewport sizes.');
  await page.addInitScript(() => { Object.defineProperty(window, 'OffscreenCanvas', { value: undefined }); });
  await page.goto('/scene-preview.html');
  await page.getByRole('button', { name: 'Render sample' }).click();
  await expect(page.getByRole('status')).toHaveText('PNG ready.');
  await expect(page.locator('#render-info')).toHaveText(/bytes · [0-9.]+ ms · Canvas$/);
  await expect(page.getByRole('link', { name: 'Download PNG' })).toBeVisible();
});
