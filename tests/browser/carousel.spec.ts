import { test, expect } from '@playwright/test';
import { useTestServers } from './servers';

useTestServers();

test('carousel controls work in the builder, preview and static publication', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await expect(await page.request.post('/api/auth/setup', { data: {
    name: 'Editor', email: 'carousel@example.test', password: 'carousel-test-password', siteTitle: 'Carousel', samples: false,
  } })).toBeOK();
  const auth = await (await page.request.get('/api/auth/me')).json();
  const api = '/api/v1/themes/fkg-unej';
  const state = (await (await page.request.get(api + '/settings')).json()).data;
  state.draft.templates['front-page'] = { ...state.packaged.templates['front-page'], blocks: [
    { id: 'native', type: 'core/carousel', version: 1, props: { loop: false, height: 'small' }, children: [
      { id: 'slide-one', type: 'core/group', version: 1, props: {}, children: [
        { id: 'title-one', type: 'core/heading', version: 1, props: { level: 2, content: 'First slide' } },
      ] },
      { id: 'slide-two', type: 'core/group', version: 1, props: {}, children: [
        { id: 'title-two', type: 'core/heading', version: 1, props: { level: 2, content: 'Second slide' } },
      ] },
    ] },
    { id: 'legacy', type: 'core/carousel', version: 1, props: {
      autoplay: true, interval: 1000, effect: 'fade', images: [
        { src: '', alt: '' },
        { src: 'asset:assets/images/kampus.webp', alt: 'Campus one' },
        { src: 'asset:assets/images/kampus.webp', alt: 'Campus two' },
      ],
    } },
  ] };
  await expect(await page.request.patch(api + '/settings', { headers: { 'x-csrf-token': auth.csrf }, data: { revision: state.revision, draft: state.draft } })).toBeOK();
  const contentResponse = await page.request.post('/api/content', { headers: { 'x-csrf-token': auth.csrf }, data: {
    type: 'page', title: 'Carousel content', slug: 'carousel-content', status: 'draft',
    blocks: [state.draft.templates['front-page'].blocks[0]],
  } });
  await expect(contentResponse).toBeOK();
  const content = await contentResponse.json();
  await page.goto('/pages/' + content.id);
  const inline = page.locator('.tiptap-host [data-zp-block="native"] > .zp-carousel');
  await inline.getByRole('button', { name: 'Next slide', exact: true }).click();
  await expect(inline.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await page.goto('/appearance?tab=editor&theme=fkg-unej');
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  const native = frame.locator('[data-zp-block="native"] > .zp-carousel');
  await expect(native).toBeVisible();
  await page.getByRole('button', { name: 'Preview page', exact: true }).click();
  await native.getByRole('button', { name: 'Next slide', exact: true }).click();
  await expect(native.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await expect(native.getByRole('button', { name: 'Next slide', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Exit preview', exact: true }).click();
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  await page.locator('.layer-name').filter({ hasText: /^Heading$/ }).first().click();
  await expect(native.locator('.zp-carousel-slide').first()).toHaveAttribute('aria-hidden', 'false');
  const firstHeading = native.locator('[data-zp-block="title-one"] > h2');
  await firstHeading.dblclick();
  await firstHeading.fill('First slide edited');
  await firstHeading.press('Enter');
  await page.locator('.layer-name').filter({ hasText: /^Carousel$/ }).first().click();
  const inspector = page.getByRole('complementary', { name: 'Settings panel' });
  await inspector.locator('summary').filter({ hasText: /^Slides & content$/ }).click();
  await inspector.getByRole('button', { name: 'Add slide content', exact: true }).click();
  await page.getByRole('dialog', { name: 'Insert Module Or Row' }).getByRole('button', { name: 'Heading', exact: true }).click();
  await expect(native.locator('.zp-carousel-slide')).toHaveCount(3);
  await expect(native.locator('.zp-carousel-slide').nth(2)).toHaveAttribute('aria-hidden', 'false');
  const thirdHeading = native.locator('.zp-carousel-slide').nth(2).locator('h2');
  await thirdHeading.dblclick();
  await thirdHeading.fill('Third slide added');
  await thirdHeading.press('Enter');
  await native.getByRole('button', { name: 'Previous slide', exact: true }).click();
  await expect(native.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await page.getByRole('button', { name: 'Preview page', exact: true }).click();
  await native.getByRole('button', { name: 'Go to slide 1', exact: true }).click();
  await native.focus();
  await native.press('End');
  await expect(native.locator('.zp-carousel-slide').nth(2)).toHaveAttribute('aria-hidden', 'false');
  await native.press('Home');
  await expect(native.locator('.zp-carousel-slide').first()).toHaveAttribute('aria-hidden', 'false');
  const legacy = frame.locator('[data-zp-block="legacy"] > .zp-carousel');
  await page.mouse.move(0, 0);
  await expect(legacy.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await legacy.getByRole('button', { name: 'Pause slideshow', exact: true }).click();
  await page.mouse.move(0, 0);
  await native.focus();
  const pausedSlide = await legacy.locator('.zp-carousel-slide.active').getAttribute('aria-label');
  expect(await legacy.evaluate(root => new Promise(resolve => setTimeout(() =>
    resolve(root.querySelector('.zp-carousel-slide.active')?.getAttribute('aria-label')), 1250)))).toBe(pausedSlide);
  await legacy.getByRole('button', { name: 'Play slideshow', exact: true }).click();
  await expect(legacy.locator('.zp-carousel-slide.active')).not.toHaveAttribute('aria-label', pausedSlide!);
  await page.getByRole('button', { name: 'Exit preview', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(async () => JSON.stringify((await (await page.request.get(api + '/settings')).json()).data.draft)).toContain('Third slide added');
  const saved = (await (await page.request.get(api + '/settings')).json()).data;
  await expect(await page.request.post(api + '/activate', { headers: { 'x-csrf-token': auth.csrf }, data: {
    revision: saved.revision, idempotencyKey: crypto.randomUUID(),
  } })).toBeOK();
  const home = 'http://localhost:4180/';
  await expect.poll(async () => (await page.request.get(home)).text(), { timeout: 95000 }).toContain('Third slide added');
  await page.goto(home);
  const published = page.locator('[data-zp-block="native"] > .zp-carousel');
  await published.getByRole('button', { name: 'Next slide', exact: true }).click();
  await expect(published.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await published.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 300 });
  await published.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 1, clientX: 150 });
  await expect(published.locator('.zp-carousel-slide').nth(2)).toHaveAttribute('aria-hidden', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(home);
  const reduced = page.locator('[data-zp-block="legacy"] > .zp-carousel');
  await expect(reduced.getByRole('button', { name: 'Play slideshow', exact: true })).toBeVisible();
  expect(await reduced.evaluate(root => new Promise(resolve => setTimeout(() =>
    resolve(root.querySelector('.zp-carousel-slide.active')?.getAttribute('aria-label')), 1250)))).toBe('1 of 2');
  await published.getByRole('button', { name: 'Next slide', exact: true }).click();
  await expect(published.locator('.zp-carousel-slide').nth(1)).toHaveAttribute('aria-hidden', 'false');
  await page.screenshot({ path: test.info().outputPath('carousel-mobile.png'), fullPage: true });
  expect(errors).toEqual([]);
});
