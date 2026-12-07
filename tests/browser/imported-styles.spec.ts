import { test, expect } from '@playwright/test';
import { fromBlocks } from '../../packages/shared/src/builder';
import { useTestServers } from './servers';

useTestServers();

test('imported preset CSS stays editable with visual controls and preserves media queries', async ({ page }) => {
  await expect(await page.request.post('/api/auth/setup', { data: {
    name: 'Editor', email: 'styles@example.test', password: 'import-styles-password', siteTitle: 'Styles', samples: false,
  } })).toBeOK();
  const rules = [
    { selector: '.preset-card', declarations: { 'background-color': '#f2f3f4', padding: '24px' } },
    { selector: '.preset-card .preset-title', declarations: { 'font-size': '22px', color: '#123456' } },
    { selector: '.preset-card .preset-title', declarations: { 'font-size': '18px' }, conditions: [{ type: 'media' as const, query: '(max-width:767px)' }] },
  ];
  const document = fromBlocks([{
    id: 'imported-card', type: 'core/group', version: 1, props: {}, className: 'preset-card',
    appearance: { scope: 'zp-custom-1111111111111111', rules },
    children: [{ id: 'title', type: 'core/heading', version: 1, props: { level: 2, content: 'Imported title' }, className: 'preset-title' }],
  }]);
  await page.goto('/appearance?tab=editor&theme=fkg-unej');
  await page.getByRole('button', { name: 'Modules', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Insert Module Or Row' });
  await dialog.getByRole('button', { name: 'Add From Library' }).click();
  await dialog.getByLabel('Import preset').setInputFiles({
    name: 'styled-card.zplayout', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'zeropress-layout', version: 1, name: 'Styled card', scope: 'preset', document })),
  });
  await expect(dialog).toBeHidden();
  const frame = page.frameLocator('iframe[title="Private theme preview"]');
  const heading = frame.getByRole('heading', { name: 'Imported title' });
  await expect(heading).toHaveCSS('font-size', '22px');
  const inspector = page.getByRole('complementary', { name: 'Settings panel' });
  await inspector.getByRole('button', { name: 'Design', exact: true }).click();
  await inspector.locator('.background-editor summary').click();
  await inspector.getByRole('button', { name: 'Color', exact: true }).click();
  await expect(inspector.getByLabel('Background color value')).toHaveValue('#f2f3f4');
  await inspector.getByLabel('Pick background color').fill('#b1c2d3');
  await expect(frame.locator('.preset-card')).toHaveCSS('background-color', 'rgb(177, 194, 211)');
  await inspector.getByLabel('Style target').selectOption(JSON.stringify([rules[1].selector, []]));
  await inspector.locator('summary').filter({ hasText: /^Text$/ }).click();
  const font = inspector.getByRole('textbox', { name: 'Font size', exact: true });
  await expect(font).toHaveValue('22px');
  await font.fill('42px');
  await font.press('Tab');
  await expect(heading).toHaveCSS('font-size', '42px');
  await expect(inspector.getByLabel('Style target')).toHaveValue(JSON.stringify([rules[1].selector, []]));
  await page.getByRole('button', { name: 'mobile viewport', exact: true }).click();
  await expect(heading).toHaveCSS('font-size', '18px');
  await inspector.getByLabel('Style target').selectOption(JSON.stringify([rules[2].selector, rules[2].conditions]));
  await expect(font).toHaveValue('18px');
  await font.fill('26px');
  await font.press('Tab');
  await expect(heading).toHaveCSS('font-size', '26px');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(async () => JSON.stringify((await (await page.request.get('/api/v1/themes/fkg-unej/settings')).json()).data.draft)).toContain('26px');
  await page.reload();
  await expect(heading).toHaveCSS('font-size', '42px');
  await page.getByRole('button', { name: 'mobile viewport', exact: true }).click();
  await expect(heading).toHaveCSS('font-size', '26px');
  await expect(frame.locator('.preset-card')).toHaveCSS('background-color', 'rgb(177, 194, 211)');
});
