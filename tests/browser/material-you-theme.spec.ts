import { test, expect } from '@playwright/test';
import { useTestServers } from './servers';

useTestServers();

test('Material You theme publishes editable native blocks and responds on phones', async ({ page }) => {
  await expect(await page.request.post('/api/auth/setup', { data: {
    name: 'Editor', email: 'material@example.test', password: 'material-you-password', siteTitle: 'ZeroPress', samples: false,
  } })).toBeOK();
  const auth = await (await page.request.get('/api/auth/me')).json();
  for (const [slug, content] of [['short-page', 'Konten pendek.'], ['long-page', 'Konten panjang. '.repeat(1200)]]) {
    await expect(await page.request.post('/api/content', { headers: { 'x-csrf-token': auth.csrf }, data: {
      type: 'page', title: slug, slug, status: 'published',
      blocks: [{ id: 'copy', type: 'core/paragraph', version: 1, props: { content } }],
    } })).toBeOK();
  }
  const api = '/api/v1/themes/material-you';
  const state = (await (await page.request.get(api + '/settings')).json()).data;
  await expect(await page.request.post(api + '/activate', { headers: { 'x-csrf-token': auth.csrf }, data: {
    revision: state.revision, idempotencyKey: crypto.randomUUID(),
  } })).toBeOK();
  const home = 'http://localhost:4180/';
  await expect.poll(async () => (await page.request.get(home)).text(), { timeout: 95000 }).toContain('data-theme-layout="material-you"');
  await page.goto(home);
  await page.setViewportSize({ width: 1200, height: 1400 });
  await expect(page.getByRole('heading', { name: 'Build your ideas. Make them' })).toBeVisible();
  await expect.poll(() => page.locator('.my-art img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.fonts.check('600 16px MaterialInter'))).toBe(true);
  await page.screenshot({ path: test.info().outputPath('desktop.png'), fullPage: true });
  await page.getByRole('link', { name: 'Features', exact: true }).click();
  await expect(page).toHaveURL(/#features$/);
  await page.getByRole('link', { name: 'How it works', exact: true }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await page.getByRole('link', { name: 'Themes', exact: true }).click();
  await expect(page.locator('#themes')).toHaveCount(1);
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(home);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Close menu', exact: true }).click();
  }
  await page.screenshot({ path: test.info().outputPath('mobile.png'), fullPage: true });
  expect(await page.locator('.my-benefits').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto(home + 'short-page/');
    const footer = page.getByRole('contentinfo');
    const shortBounds = await footer.boundingBox();
    expect(shortBounds!.y + shortBounds!.height).toBeCloseTo(1100, 0);
    await page.goto(home + 'long-page/');
    const longBounds = await footer.boundingBox();
    const contentBounds = await page.locator('[data-zp-block="copy"]').boundingBox();
    expect(longBounds!.y).toBeGreaterThan(1100);
    expect(longBounds!.y).toBeGreaterThanOrEqual(contentBounds!.y + contentBounds!.height);
  }
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/appearance?tab=editor&theme=material-you');
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  const heading = frame.locator('[data-zp-block="hero-heading"] h1');
  await heading.dblclick();
  await heading.fill('Build your next idea.');
  await heading.press('Enter');
  await heading.click();
  const inspector = page.getByRole('complementary', { name: 'Settings panel' });
  await inspector.getByRole('button', { name: 'Design', exact: true }).click();
  await inspector.locator('summary').filter({ hasText: /^Text$/ }).click();
  const font = inspector.getByRole('textbox', { name: 'Font size', exact: true });
  await font.fill('48px');
  await font.press('Tab');
  await expect(heading).toHaveCSS('font-size', '48px');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(async () => JSON.stringify((await (await page.request.get(api + '/settings')).json()).data.draft)).toContain('Build your next idea.');
  await page.reload();
  await expect(heading).toHaveText('Build your next idea.');
  await expect(heading).toHaveCSS('font-size', '48px');
});
