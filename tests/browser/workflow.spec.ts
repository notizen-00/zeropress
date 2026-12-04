import { test, expect, type Page } from '@playwright/test';
import { useTestServers } from './servers';
useTestServers();

async function previewContent(page: Page) {
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
}
async function publishContent(page: Page) {
  await page.locator('.edit-header').getByRole('button', { name: 'Publish', exact: true }).click();
  await page
    .getByRole('complementary', { name: 'Pre-publish checks' })
    .getByRole('button', { name: 'Publish', exact: true })
    .click();
}

test('onboarding, editing, datasets, releases, static HTML, responsive UI and all navigation', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Set Up Your Site' })).toBeVisible({
    timeout: 30000,
  });
  await page.getByLabel('Your name').fill('Alex Morgan');
  await page.getByLabel('Email address').fill('alex@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a-very-good-password');
  await page.getByRole('button', { name: 'Install ZeroPress' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(page.getByText('A slower approach to making things', { exact: true })).toBeVisible();
  await page.screenshot({ path: '.data/qa-dashboard.png', fullPage: true });
  await page.getByRole('button', { name: 'Search anything...' }).click();
  await page.getByPlaceholder('Search your workspace…').fill('slower');
  await expect(page.getByRole('dialog')).toContainText('A slower approach');
  await page.keyboard.press('Escape');
  await page.goto('/posts/new');
  await page.getByLabel('Title', { exact: true }).fill('A thoughtful first story');
  await page
    .getByRole('textbox', { name: 'Post body' })
    .fill('Hello from a static-first publishing workflow.');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(/\/posts\/[a-f0-9-]+$/);
  await previewContent(page);
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('body'),
  ).toContainText('Hello from a static-first');
  await page.getByRole('button', { name: 'mobile preview' }).click();
  await page.getByRole('button', { name: 'Close preview' }).click();
  await publishContent(page);
  await expect(page.getByRole('status').last()).toContainText('Published.');
  await page.goto('/publishing');
  await expect(page.getByRole('heading', { name: 'Your site is live', exact: true })).toBeVisible({
    timeout: 90000,
  });
  const publicPage = await request.get('http://localhost:4180/a-thoughtful-first-story/');
  expect(publicPage.status()).toBe(200);
  const html = await publicPage.text();
  expect(html).toContain('Hello from a static-first');
  expect(html).toContain('rel="canonical"');
  expect(html).not.toContain('/api/');
  expect(html).not.toContain('type="module"');
  await page.goto('/datasets');
  await page.locator('input[type=file]').setInputFiles({
    name: 'products.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'name,description,price\nJournal,A thoughtful notebook,12\nPencil,A good start,3',
    ),
  });
  await expect(page.getByText('products.csv', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Explore data' }).click();
  await expect(page.getByRole('dialog')).toContainText('A thoughtful notebook');
  for (const column of ['name', 'description', 'price']) {
    await page.getByLabel(`Publish ${column}`, { exact: true }).check();
    await page.getByLabel(`Send ${column} to AI`, { exact: true }).check();
  }
  await page.getByRole('button', { name: 'Save column approvals' }).click();
  await expect(page.getByRole('status').last()).toContainText('Dataset approvals saved');
  await page.getByRole('button', { name: 'Create with this dataset' }).click();
  await expect(page).toHaveURL(/\/ai\?dataset=/);
  await expect(page.getByLabel('Optional dataset')).not.toHaveValue('');
  await page.getByRole('button', { name: 'Providers', exact: true }).click();
  await page.getByLabel('Provider', { exact: true }).selectOption('compatible');
  await page.getByLabel('Model', { exact: true }).fill('local-test-model');
  await page.getByLabel('API base URL').fill('http://127.0.0.1:4101/v1');
  await page.getByRole('button', { name: 'Save provider' }).click();
  await expect(page.getByRole('status').last()).toContainText('Provider settings saved.');
  await page.getByRole('button', { name: 'Page builder', exact: true }).click();
  await page
    .getByLabel('Describe your page')
    .fill('Create a welcoming home page for a creative studio.');
  await page.getByRole('button', { name: 'Generate page', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'A new creative chapter', exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect(
    page
      .frameLocator('iframe[title="Private theme preview"]')
      .getByText('Good things start here.', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: '.data/qa-ai-studio.png', fullPage: true });
  await page.getByRole('button', { name: 'Approve & save draft' }).click();
  await expect(page).toHaveURL(/\/pages\/[a-f0-9-]+$/);
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('A new creative chapter');
  await page
    .getByRole('button', { name: 'Edit block', exact: true })
    .filter({ hasText: 'Edit Hero' })
    .click();
  await page
    .getByRole('dialog')
    .getByLabel('Title', { exact: true })
    .fill('A slightly different idea.');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('status').last()).toContainText('Your draft is saved.');
  await previewContent(page);
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('body'),
  ).toContainText('A slightly different idea.');
  await page.getByRole('button', { name: 'Close preview' }).click();
  for (const [path, title] of [
    ['/posts', 'Posts'],
    ['/pages', 'Pages'],
    ['/media', 'Media Library'],
    ['/comments', 'Comments'],
    ['/appearance', 'Themes'],
    ['/plugins', 'Plugins'],
    ['/ai', 'AI Studio'],
    ['/seo', 'SEO'],
    ['/users', 'Users'],
    ['/tools', 'Tools'],
    ['/settings', 'General Settings'],
    ['/categories', 'Categories'],
    ['/tags', 'Tags'],
    ['/profile', 'Profile'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  await page.goto('/posts/missing-document');
  await expect(page.getByRole('alert')).toContainText('Content not found');
  await page.goto('/content-types');
  await page.getByRole('button', { name: 'Create content type', exact: true }).click();
  await page.getByLabel('Plural name', { exact: true }).fill('Products');
  await page.getByLabel('Singular name', { exact: true }).fill('Product');
  await page.getByLabel('Content type key', { exact: false }).fill('product');
  await page.getByRole('button', { name: 'Fields', exact: false }).click();
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByLabel('Field label', { exact: true }).last().fill('Price');
  await page.getByLabel('Field type', { exact: true }).last().selectOption('currency');
  await page.getByLabel('Required to publish', { exact: true }).last().check();
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByLabel('Field label', { exact: true }).last().fill('Internal reference');
  await page.getByLabel('Show on public pages', { exact: true }).last().uncheck();
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByLabel('Field label', { exact: true }).last().fill('Specifications');
  await page.getByLabel('Field type', { exact: true }).last().selectOption('repeater');
  await page.getByRole('button', { name: 'Add subfield', exact: true }).click();
  await page.getByLabel('Field label', { exact: true }).last().fill('Feature');
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await page.getByLabel('Field label', { exact: true }).last().fill('Metadata');
  await page.getByLabel('Field type', { exact: true }).last().selectOption('json');
  await page.screenshot({
    path: '.data/qa-content-type-builder.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Save content type', exact: true }).click();
  await expect(page.getByRole('status').last()).toContainText('Content type saved.');
  await page.getByRole('link', { name: 'Manage entries', exact: true }).click();
  await page.getByRole('link', { name: 'Add product', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Everyday notebook');
  await page.getByRole('textbox', { name: 'Post body' }).fill('A place for your everyday ideas.');
  await publishContent(page);
  await expect(page.getByRole('status').last()).toContainText('price');
  await page.getByLabel('Price', { exact: true }).fill('12000');
  await page.getByLabel('Internal reference', { exact: true }).fill('KEEP-THIS-REFERENCE-PRIVATE');
  await page.getByRole('button', { name: 'Add specifications row', exact: true }).click();
  await page.getByLabel('Feature', { exact: true }).fill('Recycled paper');
  await page.getByLabel('Metadata', { exact: true }).fill('{"edition":');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL('/content/product/new');
  expect(
    await page
      .getByLabel('Metadata', { exact: true })
      .evaluate((element: HTMLTextAreaElement) => element.checkValidity()),
  ).toBe(false);
  await page.getByLabel('Metadata', { exact: true }).fill('{"edition":2}');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(/\/content\/product\/[a-f0-9-]+$/);
  await previewContent(page);
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('body'),
  ).toContainText('Recycled paper');
  await expect(
    page.frameLocator('iframe[title="Private theme preview"]').locator('body'),
  ).not.toContainText('KEEP-THIS-REFERENCE-PRIVATE');
  await page.screenshot({
    path: '.data/qa-custom-content-preview.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Close preview' }).click();
  await publishContent(page);
  await expect
    .poll(
      async () => (await request.get('http://localhost:4180/products/everyday-notebook/')).status(),
      { timeout: 90000 },
    )
    .toBe(200);
  const productHtml = await (
    await request.get('http://localhost:4180/products/everyday-notebook/')
  ).text();
  expect(productHtml).toContain('Recycled paper');
  expect(productHtml).not.toContain('KEEP-THIS-REFERENCE-PRIVATE');
  expect(productHtml).toContain('/products/everyday-notebook/');
  const archiveHtml = await (await request.get('http://localhost:4180/products/')).text();
  expect(archiveHtml).toContain('/products/everyday-notebook/');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: /^Posts/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Posts', exact: true })).toBeVisible();
  await expect(page.locator('.sidebar')).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
