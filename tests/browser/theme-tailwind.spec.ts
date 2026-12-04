import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolve, sep } from 'node:path';

test('folder theme compiles Tailwind into static responsive layouts and motion-safe hover', async ({
  page,
}) => {
  const folder = mkdtempSync(resolve('.data/tailwind-browser-'));
  const source = resolve(folder, 'source'),
    output = resolve(folder, 'public');
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/theme-cli.ts', ...args], {
      cwd: resolve('.'),
      windowsHide: true,
      stdio: 'pipe',
    });
  cli('create', 'tailwind-browser', source, '--tailwind');
  const file = resolve(source, 'templates/front-page.json');
  const template = JSON.parse(readFileSync(file, 'utf8'));
  template.blocks = [
    {
      id: 'main',
      type: 'core/container',
      version: 1,
      props: { tag: 'main' },
      className: 'p-6 md:p-12',
      children: [
        {
          id: 'title',
          type: 'core/heading',
          version: 1,
          props: { content: 'Tailwind folder theme', level: 1 },
        },
        {
          id: 'grid',
          type: 'core/grid',
          version: 1,
          props: { columns: 2 },
          className: 'grid grid-cols-1 md:grid-cols-3 gap-4',
          children: [1, 2, 3].map((index) => ({
            id: 'card-' + index,
            type: 'core/group',
            version: 1,
            props: {},
            className:
              'rounded-2xl bg-[var(--zp-color-muted)] p-6 motion-safe:hover:-translate-y-1 transition-transform duration-150',
            children: [
              {
                id: 'label-' + index,
                type: 'core/paragraph',
                version: 1,
                props: { content: 'Card ' + index },
                className: 'font-bold',
              },
            ],
          })),
        },
      ],
    },
  ];
  writeFileSync(file, JSON.stringify(template));
  cli('validate', source);
  cli('pack', source, resolve(folder, 'theme.zip'));
  cli('build', resolve(folder, 'theme.zip'), output);
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const file = resolve(output, '.' + pathname, ...(pathname.endsWith('/') ? ['index.html'] : []));
    if (!file.startsWith(output + sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      res.setHeader(
        'Content-Type',
        file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html',
      );
      res.end(await readFile(file));
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    const grid = page.locator('[data-zp-block="grid"] > .grid');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tailwind folder theme');
    await expect
      .poll(() =>
        grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length),
      )
      .toBe(3);
    const card = page.locator('[data-zp-block="card-1"] > .group');
    await expect(card).toHaveCSS('padding', '24px');
    await expect(page.getByText('Card 1', { exact: true })).toHaveCSS('font-weight', '700');
    await card.hover();
    await expect
      .poll(() => card.evaluate((node) => getComputedStyle(node).translate))
      .toBe('0px -4px');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(card).toHaveCSS('translate', 'none');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() =>
        grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length),
      )
      .toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    await page.screenshot({ path: '.data/qa-tailwind-folder-mobile.png', fullPage: true });
  } finally {
    await new Promise<void>((accept) => server.close(() => accept()));
  }
});
