import { test } from 'node:test';
import assert from 'node:assert/strict';
import Ajv from 'ajv';
import { builtinThemes } from '../themes';
import { contentSchema } from '../packages/shared/src/index';
import {
  publicRoutes,
  queryContent,
  assertRenderBudget,
  inspectTheme,
} from '../packages/shared/src/theme-routing';
import {
  coreThemeConfig,
  mergeThemeConfig,
  themeVariables,
  resolveTemplate,
  coreBlockSchema,
  coreBlockJsonSchema,
  validateThemeReferences,
  validateBlockTree,
  themeDraftSchema,
  newCoreBlock,
  type ThemeRenderContext,
} from '../packages/shared/src/theme';
import {
  themeFiles,
  writeThemeZip,
  readThemeZip,
  validateThemeFiles,
  validateThemeCss,
} from '../apps/api/src/theme-package';

test('public routing follows reading settings and taxonomy IDs; expanded render work is bounded', () => {
  const context: ThemeRenderContext = {
    settings: {
      title: 'Journal',
      tagline: '',
      url: 'https://example.test',
      language: 'en',
      timezone: 'UTC',
      postsPerPage: 2,
      theme: 'zeropress-studio',
      accent: '#b5482c',
      description: '',
      indexing: true,
      menus: [],
    },
    content: Array.from({ length: 5 }, (_, index) => ({
      ...contentSchema.parse({
        title: `Story ${index}`,
        slug: `story-${index}`,
        status: 'published',
        categories: ['Field notes'],
      }),
      id: `post-${index}`,
      version: 1,
      authorId: 'editor',
      author: 'Editor',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      publishedAt: '2026-01-01T00:00:00Z',
    })),
    datasets: [],
    contentTypes: [],
    taxonomies: [{ id: 'term-id', kind: 'category', name: 'Field notes', slug: 'field-notes' }],
    theme: {
      ...structuredClone(builtinThemes[0]),
      checksum: 'test',
      draft: themeDraftSchema.parse({}),
      revision: 1,
      assetBase: '',
    },
  };
  const routes = publicRoutes(context);
  for (const path of ['/page/3/', '/category/field-notes/page/3/', '/author/editor/page/3/'])
    assert.ok(
      routes.some((route) => route.path === path),
      path,
    );
  assert.equal(
    routes.some((route) => route.path === '/page/4/'),
    false,
  );
  assert.equal(queryContent({ ...context, route: { kind: 'category', id: 'term-id' } }).length, 5);
  assertRenderBudget(context, context.theme!.templates.index.blocks);
  for (let index = 0; index < 9; index++)
    context.theme!.patterns[`repeat-${index}`] = {
      id: `repeat-${index}`,
      name: 'Repeated pattern',
      type: 'pattern',
      synced: true,
      locked: false,
      blocks: Array.from({ length: 3 }, (_, child) => ({
        id: `ref-${child}`,
        type: index === 8 ? 'core/paragraph' : 'core/pattern',
        version: 1,
        props: index === 8 ? { content: 'A bounded leaf' } : { slug: `repeat-${index + 1}` },
      })),
    };
  validateThemeReferences(context.theme!);
  assert.throws(
    () =>
      assertRenderBudget(context, [
        { id: 'expanded', type: 'core/pattern', version: 1, props: { slug: 'repeat-0' } },
      ]),
    /expanded blocks/,
  );
  let nested = newCoreBlock('core/paragraph', 'leaf');
  for (let index = 0; index < 6; index++)
    nested = {
      ...newCoreBlock('core/query-loop', `query-${index}`),
      props: { postType: 'post', limit: 100 },
      children: [nested],
    };
  assert.throws(() => assertRenderBudget(context, [nested]), /expanded blocks/);
  const data = {
    id: 'large',
    name: 'Large dataset',
    columns: ['name'],
    rows: [{ name: 'a'.repeat(1_000_000) }],
    createdAt: '2026-01-01T00:00:00Z',
  };
  const cards = Array.from({ length: 11 }, (_, index) => ({
    ...newCoreBlock('core/card-grid', `grid-${index}`),
    props: { source: { type: 'dataset', id: data.id }, fieldMapping: { title: 'name' } },
  }));
  assert.throws(() => assertRenderBudget({ ...context, datasets: [data] }, cards), /data budget/);
  assert.throws(
    () =>
      assertRenderBudget(
        {
          ...context,
          item: { ...context.content[0], customFields: { description: data.rows[0].name } },
        },
        Array.from({ length: 11 }, (_, index) =>
          newCoreBlock('core/post-content', `body-${index}`),
        ),
      ),
    /data budget/,
  );
  const custom = newCoreBlock('core/custom', 'private-binding');
  custom.props = {
    ...custom.props,
    source: { type: 'dataset', id: data.id },
    fields: ['secret'],
    nodes: [{ kind: 'each', children: [{ kind: 'text', value: { field: 'secret' } }] }],
  };
  const report = inspectTheme({
    ...context,
    datasets: [data],
    content: context.content.map((entry, index) =>
      index === 0 ? { ...entry, blocks: [custom] } : entry,
    ),
  });
  assert.ok(report.errors.some((error) => error.includes('not approved for publication')));
});

test('theme tokens, hierarchy, strict block contracts, references, ZIP checksums and CSS boundaries', async () => {
  const bundle = structuredClone(builtinThemes[0]);
  validateThemeReferences(bundle);
  const merged = mergeThemeConfig(
    bundle.config,
    { settings: { colors: { primary: '#224466' } } },
    { settings: { spacing: { md: '24px' } } },
  );
  assert.equal(merged.settings.colors.primary, '#224466');
  assert.equal(merged.settings.spacing.md, '24px');
  assert.equal(
    merged.settings.typography.fontSize.body,
    coreThemeConfig.settings.typography.fontSize.body,
  );
  assert.match(themeVariables(merged), /--zp-spacing-md:24px/);
  assert.equal(resolveTemplate(bundle.templates, { kind: 'page', slug: 'about' }).id, 'page');
  assert.equal(
    resolveTemplate(bundle.templates, { kind: 'page', template: 'blank-page' }).id,
    'blank-page',
  );
  assert.equal(
    resolveTemplate(bundle.templates, { kind: 'single', postType: 'product' }).id,
    'single',
  );
  assert.equal(resolveTemplate(bundle.templates, { kind: '404' }).id, '404');
  assert.equal(
    coreBlockSchema.safeParse({
      id: 'bad',
      type: 'core/paragraph',
      props: { content: 'Text', onclick: 'bad()' },
    }).success,
    false,
  );
  assert.equal(
    coreBlockSchema.safeParse({
      id: 'bad',
      type: 'core/image',
      props: { src: 'javascript:alert(1)', alt: '' },
    }).success,
    false,
  );
  const jsonBlock = new Ajv({ strict: false }).compile(coreBlockJsonSchema);
  assert.equal(
    jsonBlock({ id: 'paragraph', type: 'core/paragraph', props: { content: 'Valid' } }),
    true,
  );
  assert.equal(
    jsonBlock({
      id: 'paragraph',
      type: 'core/paragraph',
      props: { content: 'Text', onclick: 'bad()' },
    }),
    false,
  );
  assert.equal(
    jsonBlock({ id: 'image', type: 'core/image', props: { src: 'javascript:alert(1)', alt: '' } }),
    false,
  );
  assert.throws(
    () =>
      validateBlockTree([
        { id: 'same', type: 'core/separator', version: 1, props: {} },
        { id: 'same', type: 'core/separator', version: 1, props: {} },
      ]),
    /Duplicate/,
  );
  bundle.parts.header.blocks = [
    { id: 'loop', type: 'core/template-part', version: 1, props: { slug: 'header' } },
  ];
  assert.throws(() => validateThemeReferences(bundle), /Circular/);
  const files = themeFiles(builtinThemes[0]);
  const archive = writeThemeZip(files),
    unpacked = readThemeZip(archive);
  assert.equal(unpacked.get('manifest.json')!.toString(), files.get('manifest.json')!.toString());
  const installed = await validateThemeFiles(unpacked);
  assert.equal(installed.bundle.manifest.id, 'zeropress-studio');
  assert.equal(installed.checksum.length, 64);
  const corrupted = Buffer.from(archive);
  corrupted[70] ^= 1;
  assert.throws(() => readThemeZip(corrupted), /ZIP|checksum/i);
  assert.throws(
    () => readThemeZip(writeThemeZip(new Map([['../escape.json', Buffer.from('{}')]]))),
    /Unsafe/,
  );
  assert.throws(
    () =>
      readThemeZip(
        writeThemeZip(
          new Map(
            Array.from({ length: 257 }, (_, index) => [`files/${index}.json`, Buffer.from('{}')]),
          ),
        ),
      ),
    /file count|entries|files/i,
  );
  const oversized = Buffer.from(archive),
    central = oversized.readUInt32LE(oversized.length - 6);
  oversized.writeUInt32LE(20_000_001, central + 24);
  assert.throws(() => readThemeZip(oversized), /size|limit|large/i);
  const symlink = Buffer.from(archive);
  symlink.writeUInt32LE((0o120777 << 16) >>> 0, central + 38);
  assert.throws(() => readThemeZip(symlink), /symlink|special|regular/i);
  files.set('hooks/index.ts', Buffer.from('process.exit(0)'));
  await assert.rejects(validateThemeFiles(files), /cannot contain scripts/);
  assert.throws(() => validateThemeCss('body{color:red}'), /Scope/);
  assert.throws(
    () => validateThemeCss('.zp-site{background:url(https://example.test/x)}'),
    /external/,
  );
  assert.match(validateThemeCss('.zp-site .card { padding: var(--zp-spacing-md); }'), /padding/);
});
