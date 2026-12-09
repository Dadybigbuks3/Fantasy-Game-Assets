import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { packageAsset } from '../../src/core.mjs';
import { starters, readFixture } from '../starter-fixtures.mjs';

test('workshop edits, previews, validates, and exports an asset', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  const artwork = page.locator('#artwork svg');
  const stale = page.locator('#preview-stale');
  const exportButton = page.getByRole('button', { name: 'Export asset package' });
  await expect(artwork).toHaveAttribute('aria-label', /Elven guard breastplate — front/);
  await expect(page.getByRole('button', { name: 'Publish to GitHub' })).toBeDisabled();
  const gameScale = page.locator('#small-preview img');
  await expect(gameScale).toBeVisible();
  await expect.poll(() => gameScale.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  expect((await gameScale.boundingBox()).width).toBe(64);

  for (const [name, tabs] of [['Sword', 1], ['Mace', 1], ['Chest armor', 4]]) {
    await page.getByRole('button', { name: new RegExp(`^${name}\\b`) }).click();
    await expect(page.getByRole('tab')).toHaveCount(tabs);
  }
  await page.locator('#race-select').selectOption('orc');
  await page.locator('#gender-select').selectOption('female');
  await page.locator('#parameter-waistScale').press('ArrowRight');
  await expect(stale).toBeHidden();
  await page.getByRole('button', { name: 'Anchors' }).click();
  await expect(artwork.locator('[data-layer="guides"]')).toContainText('chest_emblem');

  for (const name of ['Side', 'Back', 'Left', 'Front']) {
    await page.getByRole('tab', { name, exact: true }).click();
    await expect(artwork).toHaveAttribute('aria-label', new RegExp(`— ${name.toLowerCase()}$`));
    if (name === 'Left') await expect(artwork.locator('g[transform*="scale(-1 1)"]')).toHaveCount(1);
    if (name !== 'Front') await expect(artwork.locator('[data-layer="guides"]')).not.toContainText('chest_emblem');
  }
  if (testInfo.project.name === 'desktop') {
    await page.getByRole('tab', { name: 'Front' }).press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Side' })).toBeFocused();
  }
  await page.getByRole('tab', { name: 'Front' }).click();
  await page.getByRole('button', { name: 'Anchors' }).click();
  const viewport = page.viewportSize();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  await page.locator('#preview-heading').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('workshop.png') });

  await page.getByText('Asset definition', { exact: true }).click();
  const editor = page.locator('#source-editor');
  const original = JSON.parse(await editor.inputValue());
  expect(original).toMatchObject({ race: 'orc', gender: 'female' });
  expect(original.parameters.waistScale).toBeGreaterThan(1);
  await editor.fill('{');
  await expect(page.getByText('Unapplied edits')).toBeVisible();
  await expect(stale).toHaveText('Preview excludes unapplied JSON edits');
  await expect(exportButton).toBeDisabled();
  await page.getByRole('button', { name: /^Sword\b/ }).click();
  await expect(editor).toHaveValue('{');
  await page.locator('#apply-button').click();
  await expect(page.locator('#source-message')).toContainText(/JSON|property name/);
  await expect(artwork).toHaveAttribute('aria-label', /Elven guard breastplate — front/);
  await page.locator('#discard-button').click();
  await expect(stale).toBeHidden();

  const invalid = { ...original, views: { front: original.views.front } };
  await editor.fill(JSON.stringify(invalid));
  await page.locator('#apply-button').click();
  await expect(stale).toHaveText('Last valid preview');
  await expect(page.locator('#validation-results')).toContainText('missing_view');
  await expect(exportButton).toBeDisabled();
  const asset = { ...original, name: 'Orc field cuirass' };
  await editor.fill(JSON.stringify(asset));
  await page.locator('#apply-button').click();
  await expect(artwork).toHaveAttribute('aria-label', 'Orc field cuirass — front');
  await expect(stale).toBeHidden();

  const zipEvent = page.waitForEvent('download');
  await exportButton.click();
  const zip = await zipEvent;
  expect(zip.suggestedFilename()).toBe(`${asset.id}.zip`);
  const contents = unzipSync(await readFile(await zip.path()));
  const expected = packageAsset(asset);
  expect(Object.keys(contents)).toEqual(expected.files.map(file => file.path));
  for (const file of expected.files) expect(strFromU8(contents[file.path])).toBe(file.content);
  for (const [selector, name] of [['#svg-button', `${asset.id}.front.svg`], ['#definition-button', `${asset.id}.json`]]) {
    const event = page.waitForEvent('download');
    await page.locator(selector).click();
    expect((await event).suggestedFilename()).toBe(name);
  }

  // Import a checked-in recipe through the normal file input.
  await page.locator('#import-file').setInputFiles({
    name: 'orc-war-mace.json',
    mimeType: 'application/json',
    buffer: Buffer.from(readFixture('art/source/orc-war-mace/definition.json'))
  });
  await expect(artwork).toHaveAttribute('aria-label', `${starters[1].name} — front`);
  expect(errors).toEqual([]);
});

test('renders the starter fixture contact sheet at game and authoring sizes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One contact sheet covers all viewports.');
  await page.setContent('<main aria-label="Starter fixtures"></main>');
  const files = starters.flatMap(asset => packageAsset(asset).files.filter(file => file.mimeType === 'image/svg+xml'));
  await page.locator('main').evaluate((sheet, svgs) => {
    sheet.style.cssText = 'display:grid;grid-template-columns:repeat(5, 1fr);gap:12px;font:14px system-ui';
    for (const { path, content } of svgs) {
      const card = document.createElement('article');
      card.style.cssText = 'background:#edece5;padding:8px;display:grid;gap:8px;';
      const label = document.createElement('strong');
      label.textContent = path.split('/').slice(-2).join(' / ');
      card.append(label);
      const sizes = document.createElement('div');
      sizes.style.cssText = 'display:flex;align-items:center;gap:6px';
      for (const size of [32, 64, 256]) {
        const image = document.createElement('img');
        image.src = `data:image/svg+xml,${encodeURIComponent(content)}`;
        image.width = size;
        image.height = size;
        image.alt = `${size}px`;
        if (size === 256) card.append(image);
        else sizes.append(image);
      }
      card.append(sizes);
      sheet.append(card);
    }
  }, files);
  const images = page.locator('img');
  await expect(images).toHaveCount(30);
  await expect.poll(() => images.evaluateAll(nodes => nodes.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('starter-contact-sheet.png'), fullPage: true });
});
