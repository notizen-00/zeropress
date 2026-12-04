import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { materialYouTheme } from '../themes';
import {
  mergeThemeConfig,
  themeDraftSchema,
  walkBlocks,
  localizeBlockProps,
} from '../packages/shared/src/theme';
import { materialThemeCss } from '../packages/shared/src/material-theme';
import { compileMaterialColors } from '../apps/api/src/material-colors';
import {
  themeFiles,
  validateThemeFiles,
  writeThemeZip,
  readThemeZip,
} from '../apps/api/src/theme-package';
import { publicRoutes, inspectTheme } from '../packages/shared/src/theme-routing';

const luminance = (hex: string) =>
  hex
    .slice(1)
    .match(/../g)!
    .map((value) => {
      const channel = parseInt(value, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    })
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
const contrast = (a: string, b: string) =>
  (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

test('MaterialYou packages through the real declarative contract and has complete bilingual labels', async () => {
  const files = readThemeZip(writeThemeZip(themeFiles(materialYouTheme)));
  const { bundle } = await validateThemeFiles(files);
  assert.equal(bundle.manifest.name, 'MaterialYou Theme');
  assert.ok(bundle.templates['university-directory']);
  assert.deepEqual(Object.keys(bundle.locales!.id).sort(), Object.keys(bundle.locales!.en).sort());
  for (const document of [
    ...Object.values(bundle.templates),
    ...Object.values(bundle.parts),
    ...Object.values(bundle.patterns),
  ]) {
    for (const block of walkBlocks(document.blocks)) {
      for (const value of Object.values(block.props)) {
        if (typeof value === 'string' && value.startsWith('i18n:'))
          assert.ok(bundle.locales!.id[value.slice(5)], value);
      }
    }
  }
  assert.ok(![...files.keys()].some((file) => /\.(svelte|js|html|svg)$/.test(file)));
  assert.equal(bundle.assets?.length, 0);
});

test('server-generated HCT roles retain AA text contrast for light/dark and extreme seeds', () => {
  for (const seed of ['#6750a4', '#006a60', '#ff0000', '#ffff00', '#000000', '#ffffff']) {
    const config = compileMaterialColors(
      mergeThemeConfig(materialYouTheme.config, { settings: { material: { seed } } }),
    );
    for (const scheme of [config.colorSchemes!.light, config.colorSchemes!.dark]) {
      for (const [foreground, background] of [
        ['onPrimary', 'primary'],
        ['onPrimaryContainer', 'primaryContainer'],
        ['onSecondaryContainer', 'secondaryContainer'],
        ['onTertiaryContainer', 'tertiaryContainer'],
        ['onSurface', 'surface'],
        ['onSurfaceVariant', 'surfaceContainerHigh'],
        ['onError', 'error'],
      ] as const)
        assert.ok(
          contrast(scheme[foreground], scheme[background]) >= 4.5,
          `${seed}: ${foreground}/${background}`,
        );
      assert.ok(contrast(scheme.outline, scheme.surface) >= 3);
    }
    assert.equal(config.colorSchemes!.seed, seed);
    assert.match(materialThemeCss(config), /prefers-color-scheme:dark/);
  }
  assert.throws(() =>
    mergeThemeConfig(materialYouTheme.config, { settings: { material: { seed: 'url(evil)' } } }),
  );
  const dark = mergeThemeConfig(materialYouTheme.config, {
    settings: { material: { mode: 'dark' } },
  });
  assert.ok(!materialThemeCss(dark).includes('@media'));
});

test('demo import is atomic, idempotent, draft-only and protects edited or referenced content', async () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'zeropress-materialyou-'));
  const { db, sqlite, users, contents, datasets, options, navigationMenus, now } = await import(
    '../apps/api/src/db'
  );
  const { ensureThemeRegistry, getThemeState, saveThemeDraft, themeSnapshot } = await import(
    '../apps/api/src/theme-store'
  );
  const { importMaterialYouDemo, rollbackMaterialYouDemo } = await import(
    '../apps/api/src/materialyou-demo'
  );
  const { listContent, getContent, saveContent } = await import('../apps/api/src/content');
  const { aiThemeContext } = await import('../apps/api/src/ai-service');
  const user = {
    id: 'material-admin',
    name: 'Admin',
    email: 'material@example.test',
    role: 'administrator' as const,
    createdAt: now(),
  };
  db.insert(users)
    .values({ ...user, password: 'test-only' })
    .run();
  try {
    ensureThemeRegistry();
    const previousSettings = db.select().from(options).where(eq(options.key, 'settings')).get()!
      .value;
    const originalState = getThemeState('zeropress-materialyou');
    const seedDraft = themeDraftSchema.parse({
      overrides: { settings: { material: { seed: '#006a60' } } },
    });
    const saved = saveThemeDraft(
      'zeropress-materialyou',
      seedDraft,
      originalState.revision,
      user.id,
    );
    assert.equal(saved.draft.overrides.colorSchemes!.seed, '#006a60');
    const resolved = themeSnapshot('zeropress-materialyou', undefined, true);
    assert.ok(aiThemeContext(resolved).restrictions.some((rule) => rule.includes('Never invent')));
    assert.throws(() => importMaterialYouDemo({ ...user, role: 'editor' }), /role/);
    const demo = importMaterialYouDemo(user);
    assert.deepEqual(importMaterialYouDemo(user), demo);
    assert.equal(listContent().length, 12);
    assert.ok(listContent().every((item) => item.status === 'draft'));
    assert.deepEqual(
      db.select().from(options).where(eq(options.key, 'settings')).get()!.value,
      previousSettings,
    );
    assert.deepEqual(
      getThemeState('zeropress-materialyou').draft.homepage,
      originalState.draft.homepage,
    );
    assert.equal(
      db
        .select()
        .from(navigationMenus)
        .all()
        .filter((menu) => demo.menuIds!.includes(menu.id)).length,
      5,
    );
    const directory = listContent().find((item) => item.template === 'university-directory')!;
    const dataset = db.select().from(datasets).where(eq(datasets.id, demo.datasetId!)).get()!;
    const context = {
      settings: previousSettings,
      theme: resolved,
      content: listContent(),
      datasets: [dataset],
      contentTypes: [],
      generatedAt: now(),
    };
    context.theme.draft.navigations.primary = [{ id: 'missing-sdm', label: 'SDM', url: '/sdm' }];
    assert.ok(inspectTheme(context).warnings.some((message) => message.includes('/sdm/')));
    assert.equal(inspectTheme(context).compatible, true);
    const routes = publicRoutes(context);
    assert.ok(routes.some((route) => route.path === `/${directory.slug}/page/2/`));
    assert.ok(!routes.some((route) => route.path === '/page/2/'));
    assert.equal(rollbackMaterialYouDemo(user).removed, true);
    assert.equal(listContent().length, 0);
    assert.equal(db.select().from(datasets).all().length, 0);
    const collision = saveContent(user, {
      title: 'Existing content',
      slug: 'materialyou-demo-profil',
      status: 'draft',
    });
    assert.throws(() => importMaterialYouDemo(user), /permalink/);
    assert.equal(db.select().from(datasets).all().length, 0);
    assert.equal(listContent().length, 1);
    db.delete(contents).where(eq(contents.id, collision.id)).run();
    const again = importMaterialYouDemo(user);
    const item = getContent(again.content[0].id);
    saveContent(user, { ...item, title: 'Editor changed the demo' }, item.id);
    assert.throws(() => rollbackMaterialYouDemo(user), /edited/);
    assert.equal(listContent().length, 12);
  } finally {
    sqlite.close();
  }
});
