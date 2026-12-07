import { expect, test } from '@playwright/test';
import { useTestServers } from './servers';

useTestServers();

test('FKG hero can be edited and published with its campus photo and responsive menu', async ({ page }) => {
  await expect(await page.request.post('/api/auth/setup', { data: {
    name: 'Editor', email: 'fkg@example.test', password: 'faculty-test-password', siteTitle: 'FKG', samples: false,
  } })).toBeOK();
  await page.goto('/appearance?tab=editor&theme=fkg-unej');
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  await page.setViewportSize({ width: 1910, height: 960 });
  await page.getByRole('button', { name: 'Preview page' }).click();
  await frame.locator('summary').filter({ hasText: 'ZIWBK-WBBM' }).click();
  await expect(frame.locator('[data-zp-block="headline"] h1')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(frame.locator('nav details[open] > ul')).toHaveCSS('background-color', 'rgb(16, 25, 44)');
  await page.locator('iframe[title="Private theme preview"]').screenshot({ path: test.info().outputPath('desktop.png') });
  await page.getByRole('button', { name: 'Exit preview' }).click();
  const heading = frame.locator('[data-zp-block="headline"] h1');
  await heading.dblclick();
  await heading.fill('Pendidikan kedokteran gigi');
  await heading.press('Enter');
  await heading.click();
  const inspector = page.getByRole('complementary', { name: 'Settings panel' });
  await inspector.getByRole('button', { name: 'Design', exact: true }).click();
  await inspector.locator('.background-editor summary').click();
  await inspector.getByRole('button', { name: 'Video', exact: true }).click();
  await inspector.getByLabel('Background Video URL').fill('https://example.test/builder-background.webm');
  await inspector.getByLabel('Background Video URL').press('Tab');
  await expect(frame.locator('.zp-background-video video')).toHaveAttribute('src', 'https://example.test/builder-background.webm');
  await page.getByRole('button', { name: 'Save draft' }).click();
  const api = '/api/v1/themes/fkg-unej';
  await expect.poll(async () => JSON.stringify((await (await page.request.get(api + '/settings')).json()).data.draft.templates)).toContain('Pendidikan kedokteran gigi');
  const state = (await (await page.request.get(api + '/settings')).json()).data;
  const auth = await (await page.request.get('/api/auth/me')).json();
  await expect(await page.request.post('/api/content', { headers: { 'x-csrf-token': auth.csrf }, data: {
    type: 'page', title: 'Roadmap Penelitian', slug: 'roadmap-penelitian', status: 'published',
    blocks: [{ id: 'research', type: 'core/heading', version: 1, props: { level: 2, content: 'Roadmap penelitian fakultas' } }],
  } })).toBeOK();
  await expect(await page.request.post(api + '/activate', { headers: { 'x-csrf-token': auth.csrf },
    data: { revision: state.revision, idempotencyKey: crypto.randomUUID() } })).toBeOK();
  const home = 'http://localhost:4180/';
  await expect.poll(async () => (await page.request.get(home)).text(), { timeout: 95000 }).toContain('data-theme-layout="fkg-unej"');
  await page.goto(home);
  const videoBytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const done = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
    recorder.start();
    const timer = setInterval(() => canvas.getContext('2d')!.fillRect(0, 0, 64, 64), 50);
    await new Promise(resolve => setTimeout(resolve, 500));
    recorder.stop();
    await done;
    clearInterval(timer);
    stream.getTracks().forEach(track => track.stop());
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  await page.route('https://example.test/builder-background.webm', route => route.fulfill({ contentType: 'video/webm', body: Buffer.from(videoBytes) }));
  await page.reload();
  const video = page.locator('.zp-background-video video');
  await expect.poll(() => video.evaluate(el => (el as HTMLVideoElement).paused)).toBe(false);
  await page.getByRole('button', { name: 'Pause background video' }).click();
  await expect.poll(() => video.evaluate(el => (el as HTMLVideoElement).paused)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Pendidikan kedokteran gigi' })).toBeVisible();
  for (const block of ['identity', 'campus-photo']) {
    await expect.poll(() => page.locator(`[data-zp-block="${block}"] img`).evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  const integrity = page.locator('summary').filter({ hasText: 'ZIWBK-WBBM' });
  await integrity.click();
  await expect(page.getByRole('link', { name: 'Survei ZIWBK-WBBM' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('mobile.png') });
  await page.locator('[data-zp-drawer-open]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.goto(home + 'roadmap-penelitian/');
  await expect(page.locator('[data-zp-block="page-title"] h1')).toHaveText('Roadmap Penelitian');
  await expect(page.locator('[data-zp-block="breadcrumb-current"] h2')).toHaveText('Roadmap Penelitian');
  await expect(page.getByRole('heading', { name: 'Roadmap penelitian fakultas' })).toBeVisible();
  await expect.poll(() => page.locator('[data-zp-block="page-photo"] img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: test.info().outputPath('page-mobile.png') });
  await page.setViewportSize({ width: 1910, height: 960 });
  await expect(page.locator('.header')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: test.info().outputPath('page-desktop.png') });
});
