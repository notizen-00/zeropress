import { test, expect } from '@playwright/test';
import { newCoreBlock } from '../../packages/shared/src/theme';
import { useTestServers } from './servers';

useTestServers();

test('builder stacks lists on phones, imports library presets and edits generated CSS', async ({ page }) => {
  await expect(await page.request.post('/api/auth/setup', { data: {
    name: 'Editor', email: 'layouts@example.test', password: 'layout-test-password', siteTitle: 'Layouts', samples: false,
  } })).toBeOK();
  const auth = await (await page.request.get('/api/auth/me')).json();
  const headers = { 'x-csrf-token': auth.csrf };
  const dataset = (await (await page.request.post('/api/v1/datasets/upload', { headers, multipart: {
    file: { name: 'cards.csv', mimeType: 'text/csv', buffer: Buffer.from('title\nOne\nTwo\nThree') },
  } })).json()).data;
  await expect(await page.request.patch('/api/v1/datasets/' + dataset.id + '/policy', { headers, data: {
    version: dataset.version, publicColumns: ['title'], aiColumns: [],
  } })).toBeOK();
  for (const title of ['First post', 'Second post']) {
    await expect(await page.request.post('/api/content', { headers, data: {
      type: 'post', title, slug: title.toLowerCase().replaceAll(' ', '-'), status: 'published', blocks: [],
    } })).toBeOK();
  }
  const state = (await (await page.request.get('/api/v1/themes/fkg-unej/settings')).json()).data;
  const create = (type: Parameters<typeof newCoreBlock>[0], id: string) => newCoreBlock(type, id);
  const main = create('core/container', 'list-section');
  const columns = create('core/columns', 'columns');
  columns.children = [create('core/paragraph', 'one'), create('core/paragraph', 'two')];
  const grid = create('core/grid', 'grid');
  grid.props.columns = 4;
  grid.children = [create('core/paragraph', 'three'), create('core/paragraph', 'four')];
  const row = create('core/row', 'row');
  row.children = [create('core/paragraph', 'five'), create('core/paragraph', 'six')];
  const cards = create('core/card-grid', 'cards');
  cards.props.source.id = dataset.id;
  cards.props.fieldMapping.title = 'title';
  cards.props.responsive.mobile = 2;
  main.children = [create('core/query-loop', 'query'), cards, create('core/gallery', 'gallery'), columns, grid, row];
  state.draft.templates['front-page'] = { ...state.packaged.templates['front-page'], blocks: [main] };
  await expect(await page.request.patch('/api/v1/themes/fkg-unej/settings', { headers, data: { revision: state.revision, draft: state.draft } })).toBeOK();
  await page.goto('/appearance?tab=editor&theme=fkg-unej');
  await expect(page.getByLabel('Document', { exact: true }).locator('option')).toHaveText(['Homepage', 'Single content', 'Single page', 'Search', 'Page not found']);
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  await expect(frame.locator('.columns')).toBeVisible();
  await expect(frame.locator('.zp-posts > article')).toHaveCount(2);
  expect(await frame.locator('.grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(4);
  for (const width of [767, 600, 390]) {
    await page.getByLabel('Canvas width in pixels').fill(String(width));
    await page.getByLabel('Canvas width in pixels').press('Tab');
    await expect.poll(() => frame.locator('.zp-posts, .zp-data-grid, .zp-gallery, .columns, .grid').evaluateAll(elements =>
      elements.every(el => getComputedStyle(el).gridTemplateColumns.split(' ').length === 1))).toBe(true);
    await expect(frame.locator('.row')).toHaveCSS('flex-direction', 'column');
  }
  await page.getByRole('button', { name: 'desktop viewport', exact: true }).click();
  await page.getByRole('button', { name: 'Modules', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Insert Module Or Row' });
  await dialog.getByRole('button', { name: 'New Row', exact: true }).click();
  await expect(dialog.locator('input[type=file]')).toHaveCount(0);
  const downloadEvent = page.waitForEvent('download');
  await dialog.locator('.export-preset').first().click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/\.zplayout$/);
  await dialog.getByRole('button', { name: 'Add From Library', exact: true }).click();
  await dialog.getByLabel('Import preset').setInputFiles((await download.path())!);
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', { name: 'Modules', exact: true }).click();
  await dialog.getByRole('button', { name: 'Add From Library', exact: true }).click();
  await expect(dialog.locator('.saved')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Close insert dialog' }).click();
  await page.route('**/api/ai/generate', route => route.fulfill({ json: { id: 'test-job' } }));
  await page.route('**/api/ai/generations', route => route.fulfill({ json: [{
    id: 'test-job', status: 'completed', result: { blocks: [{
      ...create('core/heading', 'generated'), props: { level: 2, content: 'Generated heading' },
      appearance: { scope: 'zp-custom-1111111111111111', rules: [{ selector: '.zp-node', declarations: { color: '#135724' } }] },
    }] },
  }] }));
  await page.getByRole('button', { name: 'Modules', exact: true }).click();
  await dialog.getByRole('button', { name: 'AI Generator' }).click();
  await dialog.getByLabel('Describe your block').fill('Create an editable heading');
  await dialog.getByRole('button', { name: 'Generate block', exact: true }).click();
  await expect(frame.getByRole('heading', { name: 'Generated heading' })).toBeVisible();
  const inspector = page.getByRole('complementary', { name: 'Settings panel' });
  await inspector.getByRole('button', { name: 'Advanced', exact: true }).click();
  await inspector.locator('summary').filter({ hasText: /^Custom CSS$/ }).click();
  await expect(inspector.getByLabel('Block CSS')).toHaveValue(/#135724/);
  await inspector.getByLabel('Block CSS').fill('h2 { color: #864321; }');
  await inspector.getByRole('button', { name: 'Apply CSS', exact: true }).click();
  await expect(frame.getByRole('heading', { name: 'Generated heading' })).toHaveCSS('color', 'rgb(134, 67, 33)');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(async () => JSON.stringify((await (await page.request.get('/api/v1/themes/fkg-unej/settings')).json()).data.draft)).toContain('#864321');
  const saved = (await (await page.request.get('/api/v1/themes/fkg-unej/settings')).json()).data;
  await expect(await page.request.post('/api/v1/themes/fkg-unej/activate', { headers, data: {
    revision: saved.revision, idempotencyKey: crypto.randomUUID(),
  } })).toBeOK();
  const home = 'http://localhost:4180/';
  await expect.poll(async () => (await page.request.get(home)).text(), { timeout: 95000 }).toContain('Generated heading');
  await page.goto(home);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Generated heading' })).toHaveCSS('color', 'rgb(134, 67, 33)');
  const first = await page.locator('.zp-posts > article').first().boundingBox();
  const second = await page.locator('.zp-posts > article').nth(1).boundingBox();
  expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: test.info().outputPath('mobile-lists.png'), fullPage: true });
});
