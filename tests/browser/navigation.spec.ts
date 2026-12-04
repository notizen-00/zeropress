import { test, expect } from '@playwright/test';
import { useTestServers } from './servers';

useTestServers();

test('navigation menus load, switch and preserve saved nested links', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const setup = await page.request.post('/api/auth/setup', {
    data: {
      name: 'Menu Editor',
      email: 'menus@example.test',
      password: 'a-strong-menu-password',
      siteTitle: 'Menu Test',
      samples: false,
    },
  });
  expect(setup.ok()).toBeTruthy();
  await page.goto('/appearance?tab=menus');
  const editor = page.locator('.navigation-editor');
  await expect(editor.getByLabel('Menu name', { exact: true })).toHaveValue('Primary navigation');
  await expect(editor.getByRole('alert')).toHaveCount(0);
  const selection = editor.getByRole('combobox');
  const labels = editor.getByLabel('Label', { exact: true });
  const urls = editor.getByLabel('URL', { exact: true });
  const originalLabel = await labels.first().inputValue();
  await labels.first().fill('Unsaved edit');
  await selection.selectOption('footer');
  await expect(editor.getByLabel('Menu name', { exact: true })).toHaveValue('Footer navigation');
  await selection.selectOption('primary');
  await expect(labels.first()).toHaveValue(originalLabel);

  await editor.getByRole('button', { name: 'Create menu', exact: true }).click();
  await editor.getByLabel('Menu name', { exact: true }).fill('Header navigation');
  await editor.getByRole('button', { name: 'Add link', exact: true }).click();
  await labels.nth(0).fill('Home');
  await urls.nth(0).fill('/');
  await editor.getByRole('button', { name: 'Add child', exact: true }).click();
  await labels.nth(1).fill('Guides');
  await urls.nth(1).fill('/guides/');
  await editor.getByRole('button', { name: 'Add link', exact: true }).click();
  await labels.nth(2).fill('Contact');
  await urls.nth(2).fill('/contact/');
  await editor.getByRole('button', { name: 'Move Contact up', exact: true }).click();
  await expect(labels.nth(0)).toHaveValue('Contact');
  await editor.getByRole('button', { name: 'Indent', exact: true }).click();
  const grandchild = editor.locator('.menu-tree .menu-tree .menu-tree .menu-row');
  await expect(grandchild.getByLabel('Label', { exact: true })).toHaveValue('Guides');

  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/navigations') && response.request().method() === 'POST',
  );
  await editor.getByRole('button', { name: 'Save menu draft', exact: true }).click();
  const response = await created;
  expect(response.ok()).toBeTruthy();
  const menuId = (await response.json()).data.id;
  await expect(editor.getByRole('button', { name: 'Save menu draft', exact: true })).toBeEnabled();
  await expect(editor.getByRole('alert')).toHaveCount(0);
  await selection.selectOption('primary');
  await expect(labels.first()).toHaveValue(originalLabel);
  await selection.selectOption(menuId);
  await expect(grandchild.getByLabel('URL', { exact: true })).toHaveValue('/guides/');

  await grandchild.getByLabel('URL', { exact: true }).fill('javascript:alert(1)');
  await editor.getByRole('button', { name: 'Save menu draft', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('Use an HTTP(S) URL');
  await grandchild.getByLabel('URL', { exact: true }).fill('/guides/');
  const updated = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/navigations/' + menuId) &&
      response.request().method() === 'PATCH',
  );
  await editor.getByRole('button', { name: 'Save menu draft', exact: true }).click();
  expect((await updated).ok()).toBeTruthy();
  await expect(editor.getByRole('button', { name: 'Save menu draft', exact: true })).toBeEnabled();
  const saved = (await (await page.request.get('/api/v1/navigations/' + menuId)).json()).data;
  expect(saved.items[0].children[0].children[0].url).toBe('/guides/');
  expect(saved.published).toEqual([]);

  await page.reload();
  await selection.selectOption(menuId);
  await expect(grandchild.getByLabel('Label', { exact: true })).toHaveValue('Guides');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: '.data/qa-navigation-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await grandchild.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(grandchild).toHaveCount(0);
  const removed = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/navigations/' + menuId) &&
      response.request().method() === 'DELETE',
  );
  await editor.getByRole('button', { name: 'Delete menu', exact: true }).click();
  expect((await removed).ok()).toBeTruthy();
  await expect(
    selection.getByRole('option', { name: 'Header navigation', exact: true }),
  ).toHaveCount(0);
  await expect(editor.getByLabel('Menu name', { exact: true })).toHaveValue('Primary navigation');
  await editor.getByRole('button', { name: 'Delete menu', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('Unassign this menu');
  await selection.selectOption('footer');
  await expect(editor.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
