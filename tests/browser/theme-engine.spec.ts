import { test, expect } from '@playwright/test';
import { useTestServers } from './servers';
import { builtinThemes } from '../../themes';
import { themeFiles, writeThemeZip } from '../../apps/api/src/theme-package';
import { compileMarkup } from '../../apps/api/src/ai-markup';
useTestServers();

test('install, sandbox preview, nested visual editing, styles, publish and rollback', async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.request.post('/api/auth/setup', {
    data: {
      name: 'Theme Editor',
      email: 'theme@example.test',
      password: 'a-strong-theme-password',
      siteTitle: 'The Paper Room',
      samples: false,
    },
  });
  const auth = await (await page.request.get('/api/auth/me')).json(),
    headers = { 'x-csrf-token': auth.csrf };
  await page.goto('/appearance');
  await page.getByRole('button', { name: 'Import design', exact: true }).click();
  await page.getByLabel('New theme ID', { exact: true }).fill('imported-browser');
  await page.getByLabel('WordPress theme.json or ZIP', { exact: true }).setInputFiles({
    name: 'theme.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 3,
        settings: { color: { palette: [{ slug: 'primary', color: '#334455' }] } },
      }),
    ),
  });
  await page.getByRole('button', { name: 'Convert and review', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'Theme import assistant' })
      .getByText('settings.color.palette.0', { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-theme-import-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.getByRole('button', { name: 'Install converted theme', exact: true }).click();
  await expect(
    page
      .locator('.theme-entry')
      .filter({ has: page.getByRole('heading', { name: 'imported browser', exact: true }) }),
  ).toBeVisible();
  const uploaded = await page.request.post('/api/v1/datasets/upload', {
    headers,
    multipart: {
      file: {
        name: 'staff.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
          JSON.stringify(
            Array.from({ length: 35 }, (_, index) => ({
              name: `Person ${index}`,
              department: index % 2 ? 'Editorial' : null,
              age: index,
            })),
          ),
        ),
      },
    },
  });
  expect(uploaded.ok(), await uploaded.text()).toBeTruthy();
  const staff = (await uploaded.json()).data;
  expect(
    (
      await page.request.patch(`/api/v1/datasets/${staff.id}/policy`, {
        headers,
        data: { version: 1, publicColumns: staff.columns, aiColumns: staff.columns },
      })
    ).ok(),
  ).toBeTruthy();
  const custom = await compileMarkup(
    {
      sourceCode:
        '<section><h2>Staff custom layout</h2>{#each rows as person}<p>{person.name}</p>{/each}</section>',
      css: 'section { padding:var(--zp-spacing-md); } p { transition:transform 160ms ease; } p:hover { transform:translateX(3px); } @media(max-width:600px){section{padding:8px}}',
    },
    { id: staff.id, columns: staff.columns },
  );
  const cardStyle = await compileMarkup({
    sourceCode: '<div></div>',
    css: '.zp-data-card{transition:transform 160ms ease}.zp-data-card:hover{transform:translateY(-4px)}',
  });
  const created = await page.request.post('/api/content', {
    headers,
    data: {
      type: 'page',
      title: 'Our work',
      slug: 'our-work',
      status: 'published',
      seoTitle: 'Original page title',
      blocks: [
        {
          id: 'intro',
          type: 'core/paragraph',
          version: 1,
          props: { content: 'A page independent of its theme.' },
        },
        {
          id: 'tabs',
          type: 'core/tabs',
          version: 1,
          props: {
            items: [
              { title: 'First tab', content: 'First panel' },
              { title: 'Second tab', content: 'Second panel' },
            ],
          },
        },
        {
          id: 'staff-grid',
          type: 'core/card-grid',
          version: 1,
          appearance: { scope: cardStyle.scope, rules: cardStyle.rules },
          props: {
            source: { type: 'dataset', id: staff.id },
            fieldMapping: { title: 'name', category: 'department' },
            responsive: { desktop: 3, tablet: 2, mobile: 1 },
            limit: 10,
            interactive: true,
          },
        },
        { id: 'custom-staff', type: 'core/custom', version: 1, props: custom },
      ],
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const active = async () => (await (await page.request.get('/api/v1/themes/active')).json()).data;
  await expect.poll(async () => (await active()).releaseId, { timeout: 90000 }).toBeTruthy();
  const original = await active();
  await page.goto('/appearance');
  const bundle = structuredClone(builtinThemes[0]);
  bundle.manifest.id = 'paper-room-browser';
  bundle.manifest.name = 'Paper Room Browser';
  bundle.css = '.zp-site .zp-site-title{font-weight:700}';
  await page.locator('input[type=file]').setInputFiles({
    name: 'paper-room.zip',
    mimeType: 'application/zip',
    buffer: writeThemeZip(themeFiles(bundle)),
  });
  const card = page
    .locator('.theme-entry')
    .filter({ has: page.getByRole('heading', { name: 'Paper Room Browser', exact: true }) });
  await expect(card).toBeVisible();
  expect((await active()).id).toBe(original.id);
  await card.getByRole('button', { name: 'Details & activate', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compatible', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Preview selected version', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Live theme preview' })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  await expect(
    frame.getByRole('link', { name: 'The Paper Room', exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');
  const child = page.frames().find((frame) => frame.parentFrame());
  expect(
    await child!.evaluate(() => {
      try {
        return parent.document.cookie;
      } catch {
        return 'isolated';
      }
    }),
  ).toBe('isolated');
  await page.getByRole('button', { name: 'Close preview', exact: true }).click();
  await page.getByRole('button', { name: 'Close details', exact: true }).click();
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Document collection', { exact: true }).selectOption('parts');
  await page.getByLabel('Document', { exact: true }).selectOption('header');
  await page.getByLabel('Search blocks', { exact: true }).fill('Paragraph');
  await page
    .locator('.inserter')
    .getByRole('button', { name: /^Paragraph/ })
    .click();
  await page
    .getByRole('complementary', { name: 'Block properties' })
    .getByLabel('Content', { exact: true })
    .fill('Header from the visual editor');
  const paragraph = page.locator('.tree-node').filter({ hasText: 'Paragraph' });
  await paragraph.dragTo(page.getByRole('button', { name: 'Drop inside header', exact: true }));
  const draft = async () =>
    (await (await page.request.get('/api/v1/themes/paper-room-browser/settings')).json()).data;
  await expect
    .poll(
      async () =>
        (await draft()).draft.parts.header?.blocks[0].children.some(
          (block: any) => block.type === 'core/paragraph',
        ),
      { timeout: 15000 },
    )
    .toBe(true);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(frame.getByText('Header from the visual editor', { exact: true })).toBeVisible();
  expect((await active()).id).toBe(original.id);
  await page.getByLabel('Preview device', { exact: true }).selectOption('tablet');
  await expect(page.locator('iframe')).toHaveCSS('width', '768px');
  await page.screenshot({ path: '.data/qa-theme-editor-tablet.png', fullPage: true });
  await page.getByLabel('Preview device', { exact: true }).selectOption('mobile');
  await expect(page.locator('iframe')).toHaveCSS('width', '390px');
  await page.screenshot({ path: '.data/qa-theme-editor-mobile.png', fullPage: true });
  await page.getByLabel('Preview device', { exact: true }).selectOption('desktop');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lock block', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unlock block', exact: true })).toBeEnabled();
  await expect(
    page
      .getByRole('complementary', { name: 'Block properties' })
      .getByLabel('Content', { exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Unlock block', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lock block', exact: true })).toBeEnabled();
  await page.getByText('Document settings', { exact: true }).click();
  await page.getByLabel('Lock document', { exact: true }).check();
  await expect(
    page
      .getByRole('complementary', { name: 'Block properties' })
      .getByLabel('Content', { exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Lock document', { exact: true }).uncheck();
  await expect(
    page
      .getByRole('complementary', { name: 'Block properties' })
      .getByLabel('Content', { exact: true }),
  ).toBeEnabled();
  await page
    .getByRole('complementary', { name: 'Block properties' })
    .getByLabel('Content', { exact: true })
    .fill('Temporary revision edit');
  await page.keyboard.press('Control+s');
  await expect(page.getByText('Draft saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Revisions', exact: true }).click();
  await expect(page.getByLabel('Saved revision', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore to draft', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Document revisions' })).toHaveCount(0);
  await expect(frame.getByText('Header from the visual editor', { exact: true })).toBeVisible();
  expect(
    (
      await page.request.put('/api/ai/provider', {
        headers,
        data: {
          provider: 'compatible',
          model: 'test-model',
          endpoint: 'http://127.0.0.1:4101/v1',
          monthlyTokenLimit: 100000,
        },
      })
    ).ok(),
  ).toBeTruthy();
  await page.getByRole('button', { name: 'AI edit', exact: true }).click();
  await page
    .getByLabel('Requested change', { exact: true })
    .fill('Make this selected paragraph shorter.');
  await page.getByRole('button', { name: 'Review selection and destination', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'AI inline editing' })
      .getByText('127.0.0.1:4101', { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-theme-ai-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.getByRole('button', { name: 'Generate and send selection', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Apply proposal to draft', exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.goto('/ai');
  await page.getByRole('button', { name: 'Generations', exact: true }).click();
  await page.getByRole('link', { name: 'Review theme edit', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Apply proposal to draft', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Apply proposal to draft', exact: true }).click();
  await expect(frame.getByText('AI changed the selected paragraph', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close AI edit', exact: true }).click();
  await page
    .getByRole('complementary', { name: 'Block properties' })
    .getByLabel('Content', { exact: true })
    .fill('Header from the visual editor');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish theme', exact: true }).click();
  await expect.poll(async () => (await active()).id, { timeout: 90000 }).toBe('paper-room-browser');
  await expect(page.locator('.publication-status strong')).toHaveText('Publication: complete');
  const html = await (await page.request.get('http://localhost:4180/our-work/')).text();
  expect(html).toContain('Header from the visual editor');
  expect(html).toContain('Original page title');
  expect(html).toContain('/our-work/');
  const publicPage = await page.context().newPage();
  await publicPage.goto('http://localhost:4180/our-work/');
  await publicPage.getByRole('tab', { name: 'Second tab', exact: true }).click();
  await expect(publicPage.getByText('Second panel', { exact: true })).toBeVisible();
  const grid = publicPage.locator('[data-zp-dataset]').first();
  await expect(grid.locator('.zp-data-card:visible')).toHaveCount(10);
  await grid.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(grid.locator('[data-zp-row-status]')).toHaveText('35 results · Page 2 of 4');
  await grid.getByRole('searchbox').fill('Person 34');
  await expect(grid.locator('.zp-data-card:visible')).toHaveCount(1);
  await grid.getByRole('searchbox').fill('');
  await grid.getByLabel('Sort by', { exact: true }).selectOption('age');
  await grid.getByLabel('Direction', { exact: true }).selectOption('-1');
  await expect(grid.locator('.zp-data-card:visible h3').first()).toHaveText('Person 34');
  const cardHover = grid.locator('.zp-data-card:visible').first();
  await cardHover.hover();
  await expect
    .poll(() => cardHover.evaluate((node) => getComputedStyle(node).transform))
    .toBe('matrix(1, 0, 0, 1, 0, -4)');
  const customView = publicPage.locator('[data-zp-dataset]').last();
  await customView.getByRole('searchbox').fill('Person 34');
  await expect(customView.locator('[data-zp-row]:visible')).toHaveCount(1);
  await expect(customView.locator('[data-zp-row]:visible')).toHaveText('Person 34');
  await expect(customView.locator('[data-zp-row-status]')).toHaveText('1 result · Page 1 of 1');
  await expect(customView.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  const hoverRow = customView.locator('[data-zp-row]:visible p');
  await hoverRow.hover();
  await expect
    .poll(() => hoverRow.evaluate((node) => getComputedStyle(node).transform))
    .toBe('matrix(1, 0, 0, 1, 3, 0)');
  await publicPage.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hoverRow).toHaveCSS('transform', 'none');
  await publicPage.emulateMedia({ reducedMotion: 'no-preference' });
  await publicPage.screenshot({ path: '.data/qa-ai-dataset-desktop.png', fullPage: true });
  await publicPage.setViewportSize({ width: 390, height: 844 });
  expect(
    await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await publicPage.screenshot({ path: '.data/qa-ai-dataset-mobile.png', fullPage: true });
  await publicPage.close();
  await page.screenshot({ path: '.data/qa-theme-editor-desktop.png', fullPage: true });
  await page.getByLabel('Preview page', { exact: true }).selectOption((await created.json()).id);
  await expect(frame.getByRole('tab', { name: 'Second tab', exact: true })).toBeVisible();
  await expect(page.locator('.preview-shell')).toHaveAttribute('aria-busy', 'false');
  await page.locator('iframe').scrollIntoViewIfNeeded();
  await frame.getByRole('tab', { name: 'First tab', exact: true }).press('ArrowRight');
  await expect(frame.getByText('Second panel', { exact: true })).toBeVisible();
  await frame.getByRole('tab', { name: 'Second tab', exact: true }).press('ArrowLeft');
  await expect(frame.getByText('First panel', { exact: true })).toBeVisible();
  await frame.getByRole('link', { name: 'The Paper Room', exact: true }).first().press('Enter');
  await expect(frame.getByRole('tab', { name: 'First tab', exact: true })).toHaveCount(0);
  await expect(
    frame.getByRole('link', { name: 'The Paper Room', exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await page.screenshot({ path: '.data/qa-theme-editor-dark.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Website preview', exact: true }).click();
  await page.getByRole('button', { name: 'Editor tools', exact: true }).click();
  await page.getByLabel('Preview device', { exact: true }).selectOption('mobile');
  await page.getByRole('button', { name: 'Editor tools', exact: true }).click();
  await expect(page.locator('.preview-shell')).toHaveAttribute('aria-busy', 'false');
  await page.locator('iframe').scrollIntoViewIfNeeded();
  await expect(
    frame.getByRole('link', { name: 'The Paper Room', exact: true }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-theme-editor-narrow-dark.png', fullPage: true });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await page.goto('/appearance?tab=styles&theme=paper-room-browser');
  await page.getByLabel('Primary', { exact: true }).fill('#445544');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('status').last()).toContainText('Theme draft saved');
  expect((await draft()).draft.overrides.settings.colors.primary).toBe('#445544');
  const rollback = await page.request.post(`/api/v1/releases/${original.releaseId}/rollback`, {
    headers,
    data: {},
  });
  expect(rollback.ok()).toBeTruthy();
  expect((await active()).releaseId).toBe(original.releaseId);
  expect((await draft()).draft.overrides.settings.colors.primary).toBe('#445544');
  const missing = await page.request.get('http://localhost:4180/does-not-exist/');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Page not found');
  const createdEditor = await page.request.post('/api/users', {
    headers,
    data: {
      name: 'Pattern Editor',
      email: 'pattern@example.test',
      password: 'a-strong-pattern-password',
      role: 'editor',
    },
  });
  expect(createdEditor.ok(), await createdEditor.text()).toBeTruthy();
  const editorContext = await browser.newContext({ baseURL: 'http://localhost:5180' });
  try {
    const login = await editorContext.request.post('/api/auth/login', {
      data: { email: 'pattern@example.test', password: 'a-strong-pattern-password' },
    });
    expect(login.ok()).toBeTruthy();
    const editorPage = await editorContext.newPage();
    editorPage.on('pageerror', (error) => errors.push(error.message));
    await editorPage.goto('/appearance?tab=patterns&theme=paper-room-browser');
    await expect(
      editorPage.getByRole('button', { name: 'Publish theme', exact: true }),
    ).toHaveCount(0);
    const patternId = await editorPage.getByLabel('Document', { exact: true }).inputValue();
    await editorPage.getByLabel('Search blocks', { exact: true }).fill('Paragraph');
    await editorPage
      .locator('.inserter')
      .getByRole('button', { name: /^Paragraph/ })
      .click();
    await editorPage
      .getByRole('complementary', { name: 'Block properties' })
      .getByLabel('Content', { exact: true })
      .fill('A pattern managed by an editor');
    await expect(
      editorPage
        .frameLocator('iframe')
        .getByText('A pattern managed by an editor', { exact: true }),
    ).toBeVisible();
    await editorPage.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(editorPage.getByText('Draft saved', { exact: true })).toBeVisible();
    await editorPage.reload();
    await expect(
      editorPage
        .frameLocator('iframe')
        .getByText('A pattern managed by an editor', { exact: true }),
    ).toBeVisible();
    await editorPage.getByText('Document settings', { exact: true }).click();
    await editorPage
      .getByRole('button', { name: 'Reset to packaged version', exact: true })
      .click();
    await expect(
      editorPage.locator('.tree-node').filter({ hasText: 'A pattern managed by an editor' }),
    ).toHaveCount(0);
    await editorPage.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(editorPage.getByText('Draft saved', { exact: true })).toBeVisible();
    expect((await draft()).draft.patterns[patternId]).toBeUndefined();
    await editorPage.getByRole('button', { name: 'New', exact: true }).click();
    await editorPage
      .locator('.create-form')
      .getByLabel('Name', { exact: true })
      .fill('Editor pattern');
    await editorPage
      .locator('.create-form')
      .getByLabel('ID', { exact: true })
      .fill('editor-pattern');
    await editorPage.getByRole('button', { name: 'Create draft', exact: true }).click();
    await editorPage.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(editorPage.getByText('Draft saved', { exact: true })).toBeVisible();
    expect((await draft()).draft.patterns['editor-pattern']).toBeTruthy();
    await editorPage.getByRole('button', { name: 'Delete custom document', exact: true }).click();
    await editorPage.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(editorPage.getByText('Draft saved', { exact: true })).toBeVisible();
    expect((await draft()).draft.patterns['editor-pattern']).toBeUndefined();
    const editorAuth = await (await editorContext.request.get('/api/auth/me')).json();
    expect(
      (
        await editorContext.request.patch('/api/v1/themes/paper-room-browser/settings', {
          headers: { 'x-csrf-token': editorAuth.csrf },
          data: { revision: (await draft()).revision, draft: (await draft()).draft },
        })
      ).status(),
    ).toBe(403);
  } finally {
    await editorContext.close();
  }
  await page.goto('/appearance?tab=styles&theme=paper-room-browser');
  await page.getByText('Custom CSS', { exact: true }).click();
  await page.getByLabel('Scoped CSS', { exact: true }).fill('body { position:fixed; }');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.locator('.notice.error')).toBeVisible();
  await page.getByLabel('Scoped CSS', { exact: true }).fill('.zp-site h2 { color:#334455; }');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(async () => (await draft()).draft.customCss).toContain('#334455');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-theme-p1-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
