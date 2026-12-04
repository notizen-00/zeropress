import { test, expect, request, type APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useTestServers } from './servers';
import { kampusTheme } from '../../packages/shared/src/kampus-theme';
import { walkBlocks } from '../../packages/shared/src/theme';

let client: APIRequestContext;
let csrf = '', jobId = '', homeId = '';
async function api(path: string, method = 'GET', data?: unknown) {
  const response = await client.fetch('/api/' + path, {
    method, data, headers: csrf ? { 'x-csrf-token': csrf } : {},
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const result = await response.json();
  return result.data ?? result;
}
const paragraph = (text: string) => [{ id: 'text', type: 'core/paragraph', version: 1, props: { content: text } }];
useTestServers(async () => {
  client = await request.newContext({ baseURL: 'http://localhost:4100' });
  await api('auth/setup', 'POST', { name: 'Theme QA', email: 'kampus@example.test', password: 'kampus-browser-test-password', siteTitle: 'Universitas Contoh (Demo)', samples: false });
  csrf = (await api('auth/me')).csrf;
  const settings = await api('settings');
  await api('settings', 'PUT', { ...settings, language: 'id', tagline: 'Situs demonstrasi untuk meninjau informasi pendidikan, riset, dan layanan kampus.' });
  const pages = [
    ['beranda', 'Beranda (Demo)', 'front-page'],
    ['profil', 'Profil Institusi (Demo)', 'campus-profile'],
    ['program-studi', 'Program Studi Contoh (Demo)', 'campus-program'],
    ['penerimaan', 'Informasi Penerimaan (Demo)', 'campus-admissions'],
    ['direktori', 'Direktori Kampus (Demo)', 'campus-directory'],
    ['laporan', 'Laporan Kampus (Demo)', 'campus-report'],
    ['lebar-penuh', 'Halaman Lebar Penuh (Demo)', 'full-width'],
  ];
  for (const [slug, title, template] of pages) {
    const item = await api('content', 'POST', { type: 'page', slug, title, template, status: 'published', blocks: paragraph('Konten demonstrasi untuk pengujian theme. Ganti dengan informasi resmi institusi sebelum publikasi.') });
    if (slug === 'beranda') homeId = item.id;
  }
  for (const [category, titles] of [
    ['berita', ['Ruang belajar dan kolaborasi (Demo)', 'Kegiatan mahasiswa di kampus (Demo)', 'Diskusi lintas program studi (Demo)', 'Catatan dari perpustakaan (Demo)']],
    ['pengumuman', ['Informasi layanan akademik (Demo)', 'Panduan administrasi mahasiswa (Demo)']],
    ['riset', ['Pertemuan kelompok riset (Demo)', 'Berbagi pengetahuan bersama masyarakat (Demo)']],
    ['agenda', ['Diskusi terbuka kampus (Demo)', 'Pertemuan komunitas akademik (Demo)']],
  ] as const) {
    for (const [i, title] of titles.entries()) await api('content', 'POST', {
      type: 'post', slug: `${category}-${i + 1}`, title, categories: [category], status: 'published',
      excerpt: 'Konten demonstrasi untuk pemeriksaan tata letak. Bukan pengumuman atau kegiatan institusi yang sebenarnya.', blocks: paragraph('Materi uji sintetis, tidak diimpor ke situs pengguna.'),
    });
  }
  const state = await api('v1/themes/zeropress-kampus/settings');
  state.draft.homepage = { mode: 'page', pageId: homeId, postsPageId: '' };
  state.draft.navigationLocations = {};
  state.draft.navigations = {
    primary: [
      { id: 'profile', label: 'Profil', url: '/profil/' },
      { id: 'education', label: 'Pendidikan', url: '/program-studi/', children: [{ id: 'program', label: 'Program studi', url: '/program-studi/' }, { id: 'directory', label: 'Direktori', url: '/direktori/' }] },
      { id: 'research', label: 'Riset', url: '/category/riset/' },
      { id: 'admission', label: 'Penerimaan', url: '/penerimaan/' },
    ],
    utility: [{ id: 'home', label: 'Beranda', url: '/' }],
    services: [{ id: 'programs', label: 'Program studi', url: '/program-studi/' }, { id: 'staff', label: 'Direktori', url: '/direktori/' }, { id: 'reports', label: 'Laporan institusi', url: '/laporan/' }, { id: 'news', label: 'Berita kampus', url: '/category/berita/' }],
    admissions: [{ id: 'apply', label: 'Informasi pendaftaran', url: '/penerimaan/' }],
    footer: [{ id: 'profile', label: 'Profil institusi', url: '/profil/' }, { id: 'report', label: 'Laporan', url: '/laporan/' }],
  };
  const saved = await api('v1/themes/zeropress-kampus/settings', 'PATCH', { revision: state.revision, draft: state.draft });
  for (const job of await api('v1/builds')) if (job.status === 'queued') await api(`v1/builds/${job.id}/cancel`, 'POST', {});
  jobId = (await api('v1/themes/zeropress-kampus/activate', 'POST', { revision: saved.revision, idempotencyKey: crypto.randomUUID() })).jobId;
});
test.afterAll(async () => { await client?.dispose(); });

test('Kampus: production routes, responsive drawer, accessibility, CMS media, variations and empty states', async ({ page, browser }) => {
  await expect.poll(async () => { const job = await api('v1/builds/' + jobId); if (job.status === 'failed') throw new Error(JSON.stringify(job)); return job.status; }, { timeout: 90000 }).toBe('ready');
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.context().addCookies((await client.storageState()).cookies);
  await page.goto('/appearance');
  await expect(page.locator('.theme-entry').filter({ has: page.getByRole('heading', { name: 'Kampus', exact: true }) })).toBeVisible();
  await page.goto('http://localhost:4180/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Universitas Contoh (Demo)');
  await expect(page.locator('[data-zp-block="kp-hero-photo"] img')).toHaveCount(0);
  const evidence: any[] = [];
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`).toBeTruthy();
    await expect(page.locator('main')).toHaveCount(1);
    if (width === 390 || width === 1440) {
      const violations = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations;
      evidence.push({ width, violations });
      expect(violations).toEqual([]);
    }
    await page.screenshot({ path: `.data/kampus-${width}.png`, fullPage: true });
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
  const disclosure = page.locator('[data-zp-block="kp-primary"] summary').filter({ hasText: 'Pendidikan' });
  await disclosure.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('[data-zp-block="kp-primary"]').getByRole('link', { name: 'Direktori', exact: true })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(disclosure).toBeFocused();
  for (const path of ['profil', 'program-studi', 'penerimaan', 'direktori', 'laporan', 'lebar-penuh', 'berita-1', 'category/berita']) {
    expect((await page.goto(`http://localhost:4180/${path}/`))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
  await page.goto('http://localhost:4180/profil/');
  const normalWidth = await page.locator('[data-zp-block="kp-body"]').evaluate(e => e.getBoundingClientRect().width);
  await page.goto('http://localhost:4180/lebar-penuh/');
  expect(await page.locator('[data-zp-block="kp-wide-body"]').evaluate(e => e.getBoundingClientRect().width)).toBeGreaterThan(normalWidth);
  expect((await page.goto('http://localhost:4180/missing-kampus/'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
  await page.goto('http://localhost:4180/');
  await page.locator('[data-zp-block="kp-search"] input').fill('perpustakaan');
  await page.locator('[data-zp-block="kp-search"] button').click();
  await expect(page.locator('[data-zp-search-results]')).toContainText('Catatan dari perpustakaan');
  const staticContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 900 } });
  const staticPage = await staticContext.newPage();
  await staticPage.goto('http://localhost:4180/');
  await staticPage.locator('[data-zp-block="kp-primary"] summary').click();
  await staticPage.locator('[data-zp-block="kp-primary"]').getByRole('link', { name: 'Direktori', exact: true }).click();
  await expect(staticPage.getByRole('heading', { level: 1 })).toHaveText('Direktori Kampus (Demo)');
  await staticContext.close();
  const image = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#cdd9d2' } }).webp().toBuffer();
  const upload = await client.post('/api/media', { headers: { 'x-csrf-token': csrf }, multipart: { file: { name: 'test-fixture-only.webp', mimeType: 'image/webp', buffer: image } } });
  expect(upload.ok()).toBeTruthy();
  const home = await api('content/' + homeId);
  await api('content/' + homeId, 'PUT', { ...home, featuredImage: (await upload.json()).url });
  let state = await api('v1/themes/zeropress-kampus/settings');
  state.draft.variation = 'maroon';
  await api('v1/themes/zeropress-kampus/settings', 'PATCH', { revision: state.revision, draft: state.draft });
  let preview = await api('v1/themes/zeropress-kampus/preview', 'POST', { draft: true });
  await page.goto('http://localhost:5180' + preview.url);
  await expect(page.locator('[data-zp-block="kp-hero-photo"] img')).toHaveAttribute('fetchpriority', 'high');
  expect(await page.locator('[data-zp-block="kp-hero"] > .group').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(102, 44, 61)');
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
  await page.screenshot({ path: '.data/kampus-media-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: '.data/kampus-media-desktop.png', fullPage: true });
  const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const touchPage = await touch.newPage();
  await touchPage.goto('http://localhost:4180/');
  await touchPage.getByRole('button', { name: 'Menu', exact: true }).tap();
  await touchPage.getByRole('dialog').getByRole('button', { name: 'Tutup menu' }).tap();
  await expect(touchPage.getByRole('dialog')).toBeHidden();
  await touch.close();
  state = await api('v1/themes/zeropress-kampus/settings');
  state.draft.templates['front-page'] = structuredClone(kampusTheme.templates['front-page']);
  for (const block of walkBlocks(state.draft.templates['front-page'].blocks)) {
    if (['core/post-list', 'core/post-grid'].includes(block.type)) block.props.category = 'no-records-in-test';
  }
  state.draft.navigations = {};
  await api('v1/themes/zeropress-kampus/settings', 'PATCH', { revision: state.revision, draft: state.draft });
  preview = await api('v1/themes/zeropress-kampus/preview', 'POST', { draft: true });
  await page.goto('http://localhost:5180' + preview.url);
  await expect(page.getByText('Belum ada konten yang diterbitkan.', { exact: true })).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveCount(0);
  await expect(page.locator('[data-zp-block="kp-logo"] img')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  expect(errors).toEqual([]);
  mkdirSync('.data', { recursive: true });
  writeFileSync('.data/kampus-browser-qa.json', JSON.stringify({ evidence, errors, mediaPriority: true, variation: 'maroon', noJavaScriptNavigation: true }, null, 2));
});
