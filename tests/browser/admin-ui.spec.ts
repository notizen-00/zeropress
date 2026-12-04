import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { useTestServers } from './servers';
useTestServers();

test('ZeroPress editorial interface and mixed block editing remain functional', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    page.getByRole('button', { name: 'Switch to light mode', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: '.data/qa-admin-login-dark.png', fullPage: true });
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByLabel('Your name').fill('Admin Editor');
  await page.getByLabel('Email address').fill('editor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a-strong-admin-password');
  await page.getByRole('button', { name: 'Install ZeroPress' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await page.screenshot({ path: '.data/qa-admin-dashboard.png', fullPage: true });
  await expect(page.locator('.workspace-header')).toHaveCSS('height', '72px');
  await expect(page.locator('.sidebar')).toHaveCSS('width', '248px');
  for (const height of [768, 720]) {
    await page.setViewportSize({ width: 1366, height });
    expect(
      await page.locator('.sidebar > nav').evaluate((nav) => nav.scrollHeight <= nav.clientHeight),
    ).toBeTruthy();
    await expect(page.locator('.sidebar > nav')).toHaveCSS('scrollbar-width', 'none');
  }
  const postsLink = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Posts', exact: true });
  await postsLink.focus();
  await expect(page.getByRole('link', { name: 'Categories', exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'All Posts', exact: true })).toBeFocused();
  await page.screenshot({ path: '.data/qa-admin-sidebar-compact.png', fullPage: true });
  await page.setViewportSize({ width: 1366, height: 480 });
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Settings', exact: true })
    .focus();
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Settings', exact: true }),
  ).toBeInViewport();
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.getByRole('button', { name: 'Collapse menu', exact: true }).click();
  await expect(page.locator('.sidebar')).toHaveCSS('width', '76px');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Posts', exact: true })
    .hover();
  await expect(page.getByRole('link', { name: 'Categories', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Expand menu', exact: true }).click();
  await page.getByRole('button', { name: 'Screen Options', exact: true }).click();
  await page.getByLabel('At a Glance', { exact: true }).uncheck();
  await expect(page.locator('.glance-links')).toBeHidden();
  await page.getByLabel('At a Glance', { exact: true }).check();

  const auth = await (await page.request.get('/api/auth/me')).json();
  const headers = { 'x-csrf-token': auth.csrf, origin: 'http://localhost:5180' };
  const created = await page.request.post('/api/content', {
    headers,
    data: {
      title: 'Mixed editor document',
      slug: 'mixed-editor-document',
      type: 'post',
      blocks: [
        {
          id: 'intro',
          type: 'RichText',
          version: 1,
          props: {
            doc: {
              type: 'doc',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Introduction text' }] },
              ],
            },
          },
        },
        {
          id: 'hero',
          type: 'Hero',
          version: 1,
          props: { title: 'A real section', description: 'Existing content is preserved.' },
        },
        {
          id: 'closing',
          type: 'RichText',
          version: 1,
          props: {
            doc: {
              type: 'doc',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Closing words' }] }],
            },
          },
        },
      ],
    },
  });
  expect(created.ok()).toBeTruthy();
  const item = await created.json();
  await page.goto(`/posts/${item.id}`);
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Closing words');
  await expect(page.locator('.workspace-header')).toBeHidden();
  await expect(page.locator('.edit-header')).toHaveCSS('height', '72px');
  await expect(page.getByRole('complementary', { name: 'Editor settings' })).toHaveCSS(
    'width',
    '300px',
  );
  await page.getByRole('button', { name: 'Document Overview' }).click();
  await expect(page.locator('.list-view button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Outline', exact: true }).click();
  await expect(page.locator('.document-outline')).toContainText('Words');
  await page.getByRole('button', { name: 'List View', exact: true }).click();
  await page.locator('.list-view button').last().click();
  await page.getByRole('button', { name: 'Move block up', exact: true }).click();
  await expect(page.locator('.list-view button').nth(1)).toContainText('Closing words');
  await page.getByRole('button', { name: 'Move block down', exact: true }).click();
  await page.getByRole('button', { name: 'Duplicate block', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(4);
  await page.locator('.list-view button').last().click();
  await page.getByRole('button', { name: 'Remove block', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('.list-view button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Close sidebar', exact: true }).click();
  await page.getByRole('button', { name: 'Edit block', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Edited section');
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Edited section');
  await page.getByRole('button', { name: 'Duplicate block', exact: true }).click();
  await expect(page.locator('.zp-embed')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove block', exact: true }).click();
  await expect(page.locator('.zp-embed')).toHaveCount(1);
  await page.keyboard.press('Control+s');
  await expect(page.getByRole('status').last()).toContainText('Your draft is saved.');
  const persisted = await (await page.request.get(`/api/content/${item.id}`)).json();
  expect(persisted.blocks.find((block: any) => block.type === 'Hero').id).toBe('hero');
  expect(persisted.blocks.find((block: any) => block.id === 'closing')).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Introduction text');
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Edited section');
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Closing words');
  await page.screenshot({ path: '.data/qa-admin-editor.png', fullPage: true });

  await page.getByRole('button', { name: 'Toggle block inserter', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search blocks', exact: true }).fill('separator');
  await expect(page.locator('.block-grid button')).toHaveText(['Separator', 'Separator (core)']);
  await page.getByRole('button', { name: 'Close sidebar', exact: true }).click();
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('button', { name: 'Code editor', exact: true }).click();
  await expect(page.getByLabel('HTML content', { exact: true })).toHaveValue(/Closing words/);
  await page.getByRole('button', { name: 'Exit code editor', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('status').last()).toContainText('Your draft is saved.');
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Command search');
  await page.keyboard.press('Escape');
  let mediaUnavailable = true;
  await page.route('**/api/media', async (route) => {
    if (mediaUnavailable)
      await route.fulfill({ status: 503, json: { message: 'Media service unavailable.' } });
    else await route.continue();
  });
  await page.getByRole('button', { name: 'Set featured image', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Featured image', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Media could not be loaded');
  await expect(page.getByText('No images yet', { exact: true })).toBeHidden();
  await page.screenshot({ path: '.data/qa-admin-media-error.png', fullPage: true });
  mediaUnavailable = false;
  await page.getByRole('button', { name: 'Reload library', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No images yet', exact: true })).toBeVisible();
  await page.unroute('**/api/media');
  await page.getByRole('button', { name: 'Insert from URL', exact: true }).click();
  await page.getByLabel('Image URL', { exact: true }).fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Set featured image', exact: true }).last().click();
  await expect(page.getByRole('alert')).toContainText('HTTP(S)');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Revisions/ }).click();
  await expect(page.getByRole('dialog', { name: 'Revisions', exact: true })).toContainText(
    'Version',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('body'),
  ).toContainText('Closing words');
  await page.keyboard.press('Escape');

  await page.goto('/posts');
  await page.getByRole('searchbox', { name: 'Search posts', exact: true }).fill('Mixed editor');
  await page.getByRole('button', { name: 'Search Posts', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name: 'Mixed editor document', exact: true }).hover();
  await page.getByRole('button', { name: 'Quick Edit', exact: true }).click();
  await expect(page.locator('.inline-edit')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('Title', { exact: true }).fill('Updated from Quick Edit');
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search posts', exact: true }).fill('');
  await page.getByRole('button', { name: 'Search Posts', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Updated from Quick Edit', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: '.data/qa-admin-posts.png', fullPage: true });
  await page.getByRole('button', { name: 'Screen Options', exact: true }).click();
  await page.getByLabel('Author', { exact: true }).uncheck();
  await page.reload();
  await expect(page.getByRole('columnheader', { name: 'Author', exact: true })).toHaveCount(0);
  await page.goto('/categories');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('Name', { exact: true }).fill('QA Category');
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await expect(page.locator('tbody')).toContainText('QA Category');
  await page.screenshot({ path: '.data/qa-admin-categories.png', fullPage: true });
  await page.goto('/media?upload=1');
  const image = await sharp({
    create: { width: 24, height: 24, channels: 3, background: '#2271b1' },
  })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: image });
  await expect(page.locator('.media-attachment')).toHaveCount(1);
  await expect(page.locator('.media-attachment img')).toHaveJSProperty('naturalWidth', 24);
  await page.locator('.media-attachment').click();
  await page.getByLabel('Alternative Text', { exact: true }).fill('Blue test square');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('status').last()).toContainText('Attachment updated.');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: '.data/qa-admin-media.png', fullPage: true });

  let releasesUnavailable = true;
  await page.route('**/api/releases', async (route) => {
    if (releasesUnavailable)
      await route.fulfill({ status: 503, json: { message: 'Release service unavailable.' } });
    else await route.continue();
  });
  await page.goto('/publishing');
  await expect(page.getByRole('alert')).toContainText('Could not refresh releases');
  await expect(
    page.getByRole('heading', { name: 'Release status unavailable', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No releases yet', exact: true })).toBeHidden();
  await page.screenshot({ path: '.data/qa-admin-publishing-error.png', fullPage: true });
  releasesUnavailable = false;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Release status unavailable', exact: true }),
  ).toBeHidden();
  await page.unroute('**/api/releases');
  await page.screenshot({ path: '.data/qa-admin-publishing.png', fullPage: true });

  for (const section of [
    'settings',
    'appearance',
    'plugins',
    'users',
    'tools',
    'seo',
    'datasets',
    'ai',
  ]) {
    await page.goto(`/${section}`);
    await expect(page.locator('#main-content h1').first()).toBeVisible();
    await expect(page.locator('.loading-panel')).toHaveCount(0);
    await page.screenshot({ path: `.data/qa-admin-${section}.png`, fullPage: true });
  }
  const siteSettings = await (await page.request.get('/api/settings')).json();
  await page.goto('/appearance');
  await page.getByRole('button', { name: 'Live preview', exact: true }).first().click();
  await expect(
    page
      .frameLocator('iframe[title="Private theme preview"]')
      .getByRole('link', { name: siteSettings.title, exact: true })
      .first(),
  ).toBeVisible();
  await page.screenshot({ path: '.data/qa-admin-theme-preview.png', fullPage: true });
  await page.getByRole('button', { name: 'Close preview', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await (await page.request.get('/api/settings')).json()).toEqual(siteSettings);

  const themeColors = await page.locator('.theme-sample').evaluateAll((previews) =>
    previews.map((preview) => ({
      text: getComputedStyle(preview).color,
      background: getComputedStyle(preview).backgroundColor,
      heading: getComputedStyle(preview.querySelector('.sample-site')!).color,
    })),
  );
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(
    await page.locator('.theme-sample').evaluateAll((previews) =>
      previews.map((preview) => ({
        text: getComputedStyle(preview).color,
        background: getComputedStyle(preview).backgroundColor,
        heading: getComputedStyle(preview.querySelector('.sample-site')!).color,
      })),
    ),
  ).toEqual(themeColors);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const section of [
    '',
    'posts',
    'media',
    'appearance',
    'settings',
    'plugins',
    'users',
    'tools',
    'seo',
    'datasets',
    'ai',
    'content-types',
  ]) {
    await page.goto(`/${section}`);
    await expect(page.locator('#main-content h1').first()).toBeVisible();
    await expect(page.locator('.loading-panel')).toHaveCount(0);
    await expect(page.locator('.workspace-header')).toHaveCSS(
      'background-color',
      'rgb(34, 40, 36)',
    );
    await page.screenshot({
      path: `.data/qa-admin-dark-${section || 'dashboard'}.png`,
      fullPage: true,
    });
  }
  await page.getByRole('button', { name: 'Collapse menu', exact: true }).click();
  await page.goto(`/posts/${item.id}`);
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Closing words');
  await expect(page.locator('.visual-editor')).toHaveCSS('background-color', 'rgb(34, 40, 36)');
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: '.data/qa-admin-dark-editor.png', fullPage: true });
  await page.getByRole('button', { name: 'Set featured image', exact: true }).click();
  const darkPicker = page.getByRole('dialog', { name: 'Featured image', exact: true });
  await darkPicker.getByRole('button', { name: 'Select fixture.png', exact: true }).click();
  await expect(darkPicker.locator('.picker-grid img')).toHaveJSProperty('naturalWidth', 24);
  await page.screenshot({ path: '.data/qa-admin-dark-media-picker.png', fullPage: true });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('.zp-site h1').first(),
  ).toHaveCSS('color', themeColors[0].text);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/posts/${item.id}`);
  await expect(page.getByRole('textbox', { name: 'Post body' })).toContainText('Closing words');
  await expect(page.getByRole('complementary', { name: 'Editor settings' })).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Editor settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Set featured image', exact: true }).click();
  const mobilePicker = page.getByRole('dialog', { name: 'Featured image', exact: true });
  await mobilePicker.getByRole('button', { name: 'Select fixture.png', exact: true }).click();
  await expect(mobilePicker.locator('.picker-grid img')).toHaveJSProperty('naturalWidth', 24);
  await expect(mobilePicker.locator('.attachment-details img')).toHaveJSProperty(
    'naturalWidth',
    24,
  );
  await expect(mobilePicker.getByLabel('Alternative Text', { exact: true })).toHaveValue(
    'Blue test square',
  );
  await expect(
    mobilePicker.getByRole('button', { name: 'Set featured image', exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-admin-media-picker-mobile.png', fullPage: true });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.screenshot({ path: '.data/qa-admin-editor-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(
    page
      .frameLocator('iframe[title="Private theme preview"]')
      .getByText('Closing words', { exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/settings?tab=reading');
  await expect(page.getByRole('heading', { name: 'Reading Settings', exact: true })).toBeVisible();
  await page.goto('/media?upload=1');
  await expect(page.getByRole('button', { name: 'Select Files', exact: true })).toBeVisible();
  for (const section of [
    '',
    'posts',
    'pages',
    'media',
    'categories',
    'tags',
    'users',
    'profile',
    'settings',
    'appearance',
    'plugins',
    'tools',
    'ai',
    'datasets',
    'publishing',
    'seo',
    'content-types',
  ]) {
    await page.goto(`/${section}`);
    await expect(page.locator('#main-content h1').first()).toBeVisible();
    await expect(page.locator('.loading-panel')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `Mobile overflow: /${section}`,
    ).toBeTruthy();
    if (['ai', 'appearance', 'publishing'].includes(section)) {
      await page.screenshot({ path: `.data/qa-admin-${section}-mobile.png`, fullPage: true });
    }
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await expect(page.locator('.sidebar > nav')).toHaveCSS('scrollbar-width', 'none');
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Posts', exact: true }),
  ).toHaveCSS('min-height', '44px');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Settings', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'General Settings', exact: true })).toBeVisible();
  await page.screenshot({ path: '.data/qa-admin-dark-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});
