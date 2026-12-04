import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { builtinThemes } from '../../themes';
import { themeFiles, writeThemeZip } from '../../apps/api/src/theme-package';
import { useTestServers } from './servers';

useTestServers();

test('editor preview loads real images and keeps its workspace scrollable', async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.request.post('/api/auth/setup', {
    data: {
      name: 'Preview Editor',
      email: 'preview@example.test',
      password: 'a-strong-preview-password',
      siteTitle: 'Preview Test',
      samples: false,
    },
  });
  const auth = await (await page.request.get('/api/auth/me')).json(),
    headers = { 'x-csrf-token': auth.csrf };
  const picture = await sharp({
    create: { width: 600, height: 400, channels: 3, background: '#b5482c' },
  })
    .png()
    .toBuffer();
  const upload = await page.request.post('/api/media', {
    headers,
    multipart: { file: { name: 'preview.png', mimeType: 'image/png', buffer: picture } },
  });
  expect(upload.ok(), await upload.text()).toBeTruthy();
  const image = await upload.json();
  const created = await page.request.post('/api/content', {
    headers,
    data: {
      type: 'page',
      title: 'Image preview',
      slug: 'image-preview',
      status: 'published',
      blocks: [
        {
          id: 'core-photo',
          type: 'core/image',
          version: 1,
          props: { src: image.url, alt: 'Core photo', width: 600, height: 400, caption: '' },
        },
        {
          id: 'legacy-photo',
          type: 'Image',
          version: 1,
          props: { src: image.url, alt: 'Legacy photo' },
        },
        {
          id: 'rich-photo',
          type: 'RichText',
          version: 1,
          props: {
            doc: {
              type: 'doc',
              content: [{ type: 'image', attrs: { src: image.url, alt: 'Rich text photo' } }],
            },
          },
        },
        ...Array.from({ length: 60 }, (_, index) => ({
          id: 'paragraph-' + index,
          type: 'Paragraph',
          version: 1,
          props: { text: 'Preview paragraph ' + index },
        })),
      ],
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const content = await created.json();
  const theme = structuredClone(builtinThemes[0]);
  theme.manifest.id = 'preview-fixture';
  theme.manifest.name = 'Preview fixture';
  theme.parts.header.blocks.push({
    id: 'theme-photo',
    type: 'core/image',
    version: 1,
    props: {
      src: 'asset:assets/images/cover.png',
      alt: 'Packaged photo',
      width: 600,
      height: 400,
      caption: '',
    },
  });
  const files = themeFiles(theme);
  files.set('assets/images/cover.png', picture);
  const installed = await page.request.post('/api/v1/themes/install', {
    headers,
    multipart: {
      file: {
        name: 'preview-fixture.zip',
        mimeType: 'application/zip',
        buffer: writeThemeZip(files),
      },
    },
  });
  expect(installed.ok(), await installed.text()).toBeTruthy();
  await page.goto('/appearance?tab=editor&theme=preview-fixture');
  await page.getByLabel('Document', { exact: true }).selectOption('page');
  await page.getByLabel('Preview page', { exact: true }).selectOption(content.id);
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  const loaded = async (alt: string) => {
    const photo = frame.getByRole('img', { name: alt, exact: true });
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(async () =>
        photo.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0),
      )
      .toBeTruthy();
  };
  await loaded('Core photo');
  await loaded('Legacy photo');
  await loaded('Rich text photo');
  await loaded('Packaged photo');
  const mediaUrl = await frame
    .getByRole('img', { name: 'Core photo', exact: true })
    .getAttribute('src');
  expect((await page.request.get(mediaUrl!)).headers()['cross-origin-resource-policy']).toBe(
    'cross-origin',
  );
  const anonymous = await browser.newContext({ baseURL: 'http://localhost:5180' });
  try {
    expect((await anonymous.request.get(image.url)).status()).toBe(401);
    const forbidden = new URL(mediaUrl!, 'http://localhost:5180');
    forbidden.searchParams.set('file', 'unreferenced.webp');
    expect((await anonymous.request.get(forbidden.href)).status()).toBe(403);
  } finally {
    await anonymous.close();
  }
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  const workspace = page.getByRole('dialog', { name: 'Site editor', exact: true });
  await expect(workspace).toBeVisible();
  const rect = await workspace.boundingBox();
  expect(rect?.x).toBe(0);
  expect(rect?.y).toBe(0);
  expect(rect?.width).toBe(1440);
  expect(rect?.height).toBe(1100);
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  const outline = workspace.getByRole('complementary', { name: 'Block list', exact: true });
  await outline.hover();
  await page.mouse.wheel(0, 1500);
  const dimensions = await outline.evaluate((node) => ({
    height: node.clientHeight,
    scrollHeight: node.scrollHeight,
    overflow: getComputedStyle(node).overflow,
    element: document.elementFromPoint(
      node.getBoundingClientRect().x + node.clientWidth / 2,
      node.getBoundingClientRect().y + node.clientHeight / 2,
    )?.tagName,
  }));
  await expect
    .poll(() => outline.evaluate((node) => node.scrollTop), { message: JSON.stringify(dimensions) })
    .toBeGreaterThan(0);
  await page.screenshot({ path: '.data/qa-editor-fullscreen-dark.png', fullPage: true });
  await workspace.getByLabel('Search blocks', { exact: true }).fill('Paragraph');
  await workspace
    .locator('.inserter')
    .getByRole('button', { name: /^Paragraph/ })
    .click();
  const field = workspace
    .getByRole('complementary', { name: 'Block properties', exact: true })
    .getByLabel('Content', { exact: true });
  await frame.locator('body').evaluate(() => window.scrollTo(0, 800));
  await expect
    .poll(() => frame.locator('body').evaluate(() => window.scrollY))
    .toBeGreaterThan(750);
  await field.fill('Edited while preview is scrolled');
  await expect(frame.getByText('Edited while preview is scrolled', { exact: true })).toHaveCount(1);
  await expect
    .poll(() => frame.locator('body').evaluate(() => window.scrollY))
    .toBeGreaterThan(750);
  await frame.locator('body').press('Escape');
  await expect(workspace).toHaveCount(0);
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.getByLabel('Document', { exact: true })).toHaveValue('page');
  await expect(
    page
      .getByRole('complementary', { name: 'Block properties', exact: true })
      .getByLabel('Content', { exact: true }),
  ).toHaveValue('Edited while preview is scrolled');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Website preview', exact: true }).click();
  await page.getByRole('button', { name: 'Editor tools', exact: true }).click();
  await page.getByLabel('Preview device', { exact: true }).selectOption('mobile');
  await page.getByRole('button', { name: 'Editor tools', exact: true }).click();
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  await expect(page.locator('.editor-canvas')).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Block list', exact: true })).toBeHidden();
  await loaded('Core photo');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.getByRole('button', { name: 'Block properties', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(
    frame.getByRole('link', { name: 'Preview Test', exact: true }).first(),
  ).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Block properties', exact: true })).toBeFocused();
  await frame.locator('a[href]').last().focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Document collection', { exact: true })).toBeFocused();
  await page.screenshot({ path: '.data/qa-editor-fullscreen-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Block list', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Block list', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Block properties', exact: true }).click();
  await expect(
    page.getByRole('complementary', { name: 'Block properties', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Exit full screen', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved', { exact: true })).toBeVisible();

  const state = (await (await page.request.get('/api/v1/themes/preview-fixture/settings')).json())
    .data;
  const activation = await page.request.post('/api/v1/themes/preview-fixture/activate', {
    headers,
    data: { revision: state.revision, idempotencyKey: crypto.randomUUID() },
  });
  expect(activation.ok(), await activation.text()).toBeTruthy();
  const job = (await activation.json()).data;
  await expect
    .poll(
      async () =>
        (await (await page.request.get('/api/v1/builds/' + job.jobId)).json()).data.status,
      { timeout: 90000 },
    )
    .toBe('ready');
  const published = await page.context().newPage();
  await published.goto('http://localhost:4180/image-preview/');
  for (const alt of ['Core photo', 'Legacy photo', 'Rich text photo', 'Packaged photo']) {
    const photo = published.getByRole('img', { name: alt, exact: true });
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => photo.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBe(600);
  }
  await published.close();
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/pages/' + content.id);
  await page.getByRole('button', { name: 'Exit full screen', exact: true }).click();
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  const contentCanvas = page.locator('.editor-shell .editor-canvas');
  const parentScroll = await page.evaluate(() => window.scrollY);
  await contentCanvas.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(() => contentCanvas.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(parentScroll);
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const contentPreview = page.getByRole('dialog', { name: 'Content preview', exact: true });
  await expect(contentPreview).toBeVisible();
  await loaded('Core photo');
  await loaded('Rich text photo');
  await frame.locator('body').press('Escape');
  await expect(contentPreview).toHaveCount(0);
  expect(errors).toEqual([]);
});
