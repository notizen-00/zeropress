import { test, expect, request, type APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { useTestServers } from './servers';

let client: APIRequestContext,
  csrf = '',
  jobId = '',
  homeId = '';
const errors: string[] = [];
async function api(path: string, method = 'GET', data?: unknown) {
  const response = await client.fetch('/api/' + path, {
    method,
    data,
    headers: csrf ? { 'x-csrf-token': csrf } : {},
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const value = await response.json();
  return value.data ?? value;
}
useTestServers(async () => {
  client = await request.newContext({ baseURL: 'http://localhost:4100' });
  await api('auth/setup', 'POST', {
    name: 'Theme QA',
    email: 'material@example.test',
    password: 'materialyou-test-password',
    siteTitle: 'Universitas Contoh (Demo)',
    samples: false,
  });
  csrf = (await api('auth/me')).csrf;
  const settings = await api('settings');
  await api('settings', 'PUT', {
    ...settings,
    language: 'id',
    tagline:
      'Ruang belajar, meneliti, dan berkontribusi. Portal universitas fiktif untuk meninjau tema.',
  });
  const imported = await api('v1/themes/zeropress-materialyou/demo', 'POST');
  expect((await api('v1/themes/zeropress-materialyou/demo', 'POST')).content).toEqual(
    imported.content,
  );
  const picture = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: '#afa88d' },
  })
    .webp()
    .toBuffer();
  const upload = await client.post('/api/media', {
    headers: { 'x-csrf-token': csrf },
    multipart: { file: { name: 'qa-geometry.webp', mimeType: 'image/webp', buffer: picture } },
  });
  expect(upload.ok()).toBeTruthy();
  const media = await upload.json();
  for (const record of imported.content) {
    const item = await api('content/' + record.id);
    if (item.template === 'front-page') {
      homeId = item.id;
      item.featuredImage = media.url;
    }
    await api('content/' + record.id, 'PUT', { ...item, status: 'published' });
  }
  const state = await api('v1/themes/zeropress-materialyou/settings');
  state.draft.homepage = { mode: 'page', pageId: homeId, postsPageId: '' };
  const menus = await api('v1/navigations');
  for (const [location, suffix] of Object.entries({
    primary: 'Utama',
    programs: 'Program studi',
    about: 'Profil',
    admissions: 'Penerimaan',
    'quick-access': 'Akses cepat',
  })) {
    state.draft.navigationLocations[location] = menus.find(
      (menu: any) => menu.name === 'MaterialYou Demo · ' + suffix,
    ).id;
  }
  state.draft.navigations.utility = [
    { id: 'missing-sdm', label: 'SDM belum diterbitkan', url: '/sdm' },
  ];
  const saved = await api('v1/themes/zeropress-materialyou/settings', 'PATCH', {
    revision: state.revision,
    draft: state.draft,
  });
  for (const job of await api('v1/builds'))
    if (job.status === 'queued') await api(`v1/builds/${job.id}/cancel`, 'POST', {});
  jobId = (
    await api('v1/themes/zeropress-materialyou/activate', 'POST', {
      revision: saved.revision,
      idempotencyKey: crypto.randomUUID(),
    })
  ).jobId;
});

test.afterAll(async () => {
  await client?.dispose();
});

test('MaterialYou public theme: production, responsive, palettes, directory, navigation and accessibility', async ({
  page,
  browser,
}) => {
  await expect
    .poll(async () => (await api('v1/builds/' + jobId)).status, { timeout: 90000 })
    .toBe('ready');
  page.on('pageerror', (error) => errors.push(error.message));
  await page.context().addCookies((await client.storageState()).cookies);
  await page.goto('/appearance');
  const card = page
    .locator('.theme-entry')
    .filter({ has: page.getByRole('heading', { name: 'MaterialYou Theme', exact: true }) });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Details', exact: true }).click();
  await page.getByText('Optional university demo', { exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Remove untouched demo drafts', exact: true }),
  ).toBeVisible();
  await page.goto('http://localhost:4180/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Universitas Contoh (Demo)');
  await expect(page.locator('.zp-site')).toHaveAttribute('data-zp-material', 'system');
  await expect(page.locator('[data-zp-block="my-hero-photo"] img')).toHaveAttribute(
    'loading',
    'eager',
  );
  const accessibility: any[] = [];
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const mode of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy();
      await expect(page.locator('main')).toHaveCount(1);
      await page.screenshot({ path: `.data/qa-materialyou-${width}-${mode}.png`, fullPage: true });
      if (width === 390 || width === 1440) {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        accessibility.push({ width, mode, violations: result.violations });
        expect(result.violations).toEqual([]);
      }
    }
    if (width < 1024) {
      const open = page.getByRole('button', { name: 'Menu', exact: true });
      await open.click();
      const drawer = page.getByRole('dialog', { name: 'Navigasi utama' });
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole('button', { name: 'Tutup menu' })).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBeTruthy();
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(open).toBeFocused();
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const education = page
    .getByRole('navigation', { name: 'Navigasi utama' })
    .locator('summary')
    .filter({ hasText: 'Pendidikan' });
  await education.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Fakultas', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(education).toBeFocused();
  await page.goto('http://localhost:4180/materialyou-demo-direktori/');
  await expect(page.locator('[data-zp-row]')).toHaveCount(8);
  expect(await page.content()).not.toContain('Staf Contoh 14');
  await expect(page.locator('.zp-initials')).toHaveCount(8);
  await expect(page.locator('.zp-data-card a')).toHaveCount(0);
  await page.getByLabel('Cari pada halaman ini', { exact: true }).fill('Contoh 03');
  await expect(page.locator('[data-zp-row]:visible')).toHaveCount(1);
  await page.getByLabel('Cari pada halaman ini', { exact: true }).fill('');
  await page.getByLabel('Unit pada halaman ini', { exact: true }).selectOption('Fakultas Contoh');
  await expect(page.locator('[data-zp-row]:visible')).toHaveCount(4);
  await page.getByLabel('Unit pada halaman ini', { exact: true }).selectOption('');
  await page.getByRole('link', { name: 'Halaman berikutnya', exact: true }).click();
  await expect(page.locator('[data-zp-row]')).toHaveCount(6);
  await expect(page.getByText('Staf Contoh 14 (Demo)', { exact: true })).toBeVisible();
  await page.goto('http://localhost:4180/search/?q=Penelitian');
  await expect(page.locator('[data-zp-search-results]')).toContainText('Penelitian');
  for (const path of [
    'profil',
    'fakultas',
    'program',
    'penerimaan',
    'penelitian',
    'pengabdian',
    'kampus',
    'laporan',
  ]) {
    const response = await page.goto(`http://localhost:4180/materialyou-demo-${path}/`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
  expect((await page.goto('http://localhost:4180/nonexistent-materialyou/'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
  const staticContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 900 },
  });
  const staticPage = await staticContext.newPage();
  await staticPage.goto('http://localhost:4180/');
  await expect(staticPage.getByRole('heading', { level: 1 })).toBeVisible();
  await staticPage.getByRole('link', { name: 'Jelajahi program studi', exact: true }).click();
  await expect(staticPage.getByRole('heading', { level: 1 })).toHaveText(
    'Program Studi Contoh (Demo)',
  );
  await staticContext.close();
  const state = await api('v1/themes/zeropress-materialyou/settings');
  state.draft.overrides.settings = { material: { seed: '#006a60', mode: 'dark' } };
  await api('v1/themes/zeropress-materialyou/settings', 'PATCH', {
    revision: state.revision,
    draft: state.draft,
  });
  const preview = await api('v1/themes/zeropress-materialyou/preview', 'POST', { draft: true });
  await page.goto('http://localhost:5180' + preview.url);
  await expect(page.locator('.zp-site')).toHaveAttribute('data-zp-material', 'dark');
  expect(await page.locator('[data-zp-material-tokens]').textContent()).toContain('--zp-primary:');
  const custom = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(custom.violations).toEqual([]);
  writeFileSync(
    '.data/materialyou-browser-qa.json',
    JSON.stringify({ accessibility, customSeedViolations: custom.violations, errors }, null, 2),
  );
  expect(errors).toEqual([]);
});
