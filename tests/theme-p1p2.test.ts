import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { generateKeyPairSync } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { eq } from 'drizzle-orm';
import Database from 'better-sqlite3';
import { builtinThemes } from '../themes';
import {
  newCoreBlock,
  localizeBlockProps,
  themeText,
  type ThemeRenderContext,
} from '../packages/shared/src/theme';
import { themeFiles, writeThemeZip } from '../apps/api/src/theme-package';
import { signThemeFiles } from '../apps/api/src/theme-signature';
import { routeFingerprints } from '../apps/api/src/theme-build-plan';
import { importThemeDesign } from '../apps/api/src/theme-import';
import { contentSchema } from '../packages/shared/src/index';
import { themeDraftSchema } from '../packages/shared/src/theme';

test('import assistant maps supported design tokens and reports executable/source files without running them', async () => {
  const source = {
    version: 3,
    settings: {
      color: {
        palette: [
          { slug: 'primary', color: '#abc' },
          { slug: 'background', color: '#101010' },
        ],
      },
      layout: { contentSize: '720px', wideSize: '1120px' },
      typography: { fontSizes: [{ slug: 'large', size: '2rem' }] },
    },
    styles: { color: { text: '#eeeeee' } },
  };
  const files = new Map([
    ['theme.json', Buffer.from(JSON.stringify(source))],
    ['functions.php', Buffer.from('<?php file_put_contents("never-run", "bad");')],
    ['templates/index.html', Buffer.from('<script>throw 1</script>')],
  ]);
  const converted = await importThemeDesign(
    writeThemeZip(files),
    'wordpress.zip',
    'imported-journal',
  );
  assert.equal(converted.config.settings.colors.primary, '#aabbcc');
  assert.equal(converted.config.settings.layout.contentWidth, '720px');
  assert.equal(converted.config.settings.typography.fontSize.large, '2rem');
  assert.ok(converted.report.skipped.some((path) => path.startsWith('functions.php:')));
  assert.equal(converted.files.has('functions.php'), false);
  assert.equal(converted.files.has('templates/index.html'), false);
  await assert.rejects(
    importThemeDesign(Buffer.from('{"version":1}'), 'theme.json', 'wrong-format'),
    /WordPress/,
  );
  await assert.rejects(
    importThemeDesign(Buffer.from('{"__proto__":{}}'), 'theme.json', 'unsafe-input'),
    /Unsafe/,
  );
});

test('route dependencies invalidate queries on additions and edits while preserving independent pages', () => {
  const theme = structuredClone(builtinThemes[0]);
  theme.templates.page.blocks = [newCoreBlock('core/post-content', 'content')];
  theme.templates['front-page'].blocks = [
    {
      ...newCoreBlock('core/post-list', 'posts'),
      props: { postType: 'page', limit: 12, offset: 0 },
    },
  ];
  const page = (id: string) => ({
    ...contentSchema.parse({
      type: 'page',
      title: id,
      slug: id,
      status: 'published',
      blocks: [{ ...newCoreBlock('core/paragraph', id + '-text'), props: { content: id } }],
    }),
    id,
    version: 1,
    author: 'Editor',
    authorId: 'editor',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    publishedAt: '2026-01-01',
  });
  const context: ThemeRenderContext = {
    settings: {
      title: 'Journal',
      tagline: '',
      url: 'https://example.test',
      language: 'en',
      timezone: 'UTC',
      postsPerPage: 12,
      theme: theme.manifest.id,
      accent: '#123456',
      description: '',
      indexing: true,
      menus: [],
    },
    theme: {
      ...theme,
      checksum: 'test',
      draft: themeDraftSchema.parse({}),
      revision: 1,
      assetBase: '',
    },
    content: [page('alpha'), page('beta')],
    datasets: [],
    contentTypes: [],
  };
  const before = routeFingerprints(context, 'renderer-v1');
  const changed = structuredClone(context);
  changed.content[0].blocks[0].props.content = 'Changed body';
  changed.content[0].version++;
  const after = routeFingerprints(changed, 'renderer-v1');
  assert.notEqual(after['/alpha/'], before['/alpha/']);
  assert.equal(after['/beta/'], before['/beta/']);
  assert.notEqual(after['/'], before['/']);
  changed.content.push(page('gamma'));
  const added = routeFingerprints(changed, 'renderer-v1');
  assert.notEqual(added['/'], after['/']);
  assert.equal(added['/beta/'], after['/beta/']);
  assert.ok(added['/gamma/']);
  assert.notEqual(routeFingerprints(context, 'renderer-v2')['/beta/'], before['/beta/']);
});

test(
  'local child updates pin parent assets, locks and CSS protect drafts, inline AI requires reviewed selection and destination',
  { timeout: 180000 },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), 'zeropress-p1p2-'));
    process.env.DATA_DIR = directory;
    const { db, sqlite, users, options, themeVersions, themeRevisions, now } = await import(
      '../apps/api/src/db'
    );
    const { installTheme, getThemeState, themeSnapshot, themeAssetFile, saveThemeDraft } =
      await import('../apps/api/src/theme-store');
    const { deleteTheme, requestThemeActivation } = await import('../apps/api/src/theme-service');
    const {
      prepareInlineGeneration,
      queueGeneration,
      generationContext,
      approveGeneration,
      validateGenerationBlocks,
    } = await import('../apps/api/src/ai-service');
    const { setProvider, generatePage } = await import('../apps/api/src/ai');
    const { buildRelease, queueRelease } = await import('../apps/api/src/publishing');
    const { createSiteBackup, restoreSiteBackup } = await import('../apps/api/src/backup');
    const admin = {
      id: 'admin',
      name: 'Admin',
      email: 'p1p2@example.test',
      role: 'administrator' as const,
      createdAt: now(),
    };
    const editor = {
      ...admin,
      id: 'editor',
      email: 'editor@example.test',
      role: 'editor' as const,
    };
    for (const user of [admin, editor])
      db.insert(users)
        .values({ ...user, password: 'test' })
        .run();
    const server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      assert.match(body, /PRIVATE-SELECTED-TEXT/);
      assert.doesNotMatch(body, /PRIVATE-UNSELECTED-TEXT/);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Inline proposal',
                  slug: 'inline-proposal',
                  excerpt: '',
                  blocks: [
                    {
                      id: 'proposal',
                      type: 'core/paragraph',
                      version: 1,
                      props: { content: 'Approved inline text' },
                    },
                  ],
                }),
              },
            },
          ],
          usage: { total_tokens: 100 },
        }),
      );
    });
    try {
      const settings = db.select().from(options).where(eq(options.key, 'settings')).get()!.value;
      db.update(options)
        .set({ value: { ...settings, menus: [{ label: 'Home', url: '/' }] } })
        .where(eq(options.key, 'settings'))
        .run();
      const source = structuredClone(builtinThemes[0]);
      source.manifest.id = 'parent-journal';
      const files = themeFiles(source);
      files.set('assets/fonts/journal.woff2', Buffer.from('wOF2parent-one'));
      files.set(
        'locales/en.json',
        Buffer.from(JSON.stringify({ welcome: 'Welcome', inherited: 'Inherited label' })),
      );
      const parent = await installTheme(writeThemeZip(files), admin.id);
      const childManifest = {
        ...source.manifest,
        id: 'child-journal',
        parent: { id: source.manifest.id, version: '^1.0.0' },
      };
      const childFiles = new Map([
        ['manifest.json', Buffer.from(JSON.stringify(childManifest))],
        ['theme.json', Buffer.from('{}')],
        ['locales/id.json', Buffer.from('{"welcome":"Selamat datang"}')],
      ]);
      const child = await installTheme(writeThemeZip(childFiles), admin.id);
      source.manifest.version = '1.1.0';
      files.set('manifest.json', Buffer.from(JSON.stringify(source.manifest)));
      files.set('assets/fonts/journal.woff2', Buffer.from('wOF2parent-two'));
      await installTheme(writeThemeZip(files), admin.id);
      assert.equal(
        (await installTheme(writeThemeZip(childFiles), admin.id)).checksum,
        child.checksum,
      );
      const snapshot = themeSnapshot('child-journal', undefined, true);
      assert.deepEqual(snapshot.lineage, [
        { id: 'parent-journal', version: '1.0.0', checksum: parent.checksum },
      ]);
      assert.equal(
        readFileSync(themeAssetFile(snapshot, 'assets/fonts/journal.woff2'), 'utf8'),
        'wOF2parent-one',
      );
      assert.throws(() => deleteTheme('parent-journal', admin), /child themes/);
      const context = { settings: { language: 'id' }, theme: snapshot } as ThemeRenderContext;
      assert.equal(themeText(context, 'welcome'), 'Selamat datang');
      assert.equal(themeText(context, 'inherited'), 'Inherited label');
      assert.deepEqual(
        localizeBlockProps({ label: 'i18n:welcome', source: { id: 'i18n:welcome' } }, context),
        { label: 'Selamat datang', source: { id: 'i18n:welcome' } },
      );
      let state = getThemeState('child-journal');
      const document = {
        ...snapshot.templates.page,
        id: 'editable',
        name: 'Editable',
        locked: false,
        blocks: [
          {
            ...newCoreBlock('core/paragraph', 'selected'),
            props: { content: 'PRIVATE-SELECTED-TEXT' },
          },
        ],
      };
      state = saveThemeDraft(
        'child-journal',
        {
          ...state.draft,
          customCss: '.zp-site h2 { color:#123456; }',
          templates: { editable: document },
          patterns: {
            private: {
              ...document,
              id: 'private',
              type: 'pattern',
              blocks: [
                {
                  ...newCoreBlock('core/paragraph', 'private'),
                  props: { content: 'PRIVATE-UNSELECTED-TEXT' },
                },
              ],
            },
          },
        },
        state.revision,
        admin.id,
      );
      assert.match(themeSnapshot('child-journal', undefined, true).css!, /#123456/);
      assert.throws(
        () =>
          saveThemeDraft(
            'child-journal',
            { ...state.draft, customCss: 'body { position:fixed; }' },
            state.revision,
            admin.id,
          ),
        /Scope|Unsafe/,
      );
      state = saveThemeDraft(
        'child-journal',
        { ...state.draft, templates: { editable: { ...document, locked: true } } },
        state.revision,
        admin.id,
      );
      assert.throws(
        () =>
          saveThemeDraft(
            'child-journal',
            {
              ...state.draft,
              templates: { editable: { ...document, name: 'Bypass', locked: false } },
            },
            state.revision,
            admin.id,
          ),
        /Unlock/,
      );
      state = saveThemeDraft(
        'child-journal',
        { ...state.draft, templates: { editable: document } },
        state.revision,
        admin.id,
      );
      assert.ok(
        db
          .select()
          .from(themeRevisions)
          .all()
          .some((row) => row.data.parts.header),
      );
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const endpoint = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
      setProvider({
        provider: 'compatible',
        model: 'local-test',
        endpoint,
        monthlyTokenLimit: 100000,
      });
      const target = {
        themeId: 'child-journal',
        kind: 'templates' as const,
        documentId: 'editable',
        blockId: 'selected',
        revision: state.revision,
      };
      assert.throws(() => prepareInlineGeneration(editor, target), /role/);
      const review = prepareInlineGeneration(admin, target);
      const postContent = newCoreBlock('core/post-content', 'post-body');
      assert.throws(() => validateGenerationBlocks([postContent]), /recursively/);
      assert.doesNotThrow(() =>
        validateGenerationBlocks([postContent], undefined, [], { allowPostContent: true }),
      );
      const grid = newCoreBlock('core/card-grid', 'scoped-grid');
      grid.props = {
        ...grid.props,
        source: { type: 'dataset', id: 'reviewed-data' },
        fieldMapping: { title: 'name' },
      };
      assert.doesNotThrow(() =>
        validateGenerationBlocks([grid], undefined, [], { sources: { 'reviewed-data': ['name'] } }),
      );
      grid.props.fieldMapping.title = 'private';
      assert.throws(
        () =>
          validateGenerationBlocks([grid], undefined, [], {
            sources: { 'reviewed-data': ['name'] },
          }),
        /unapproved/,
      );
      assert.throws(() => validateGenerationBlocks([grid]), /unavailable/);
      const request = {
        prompt: 'Rewrite this selected paragraph concisely',
        target: {
          ...target,
          selectionHash: review.selectionHash,
          destinationId: review.destinationId,
        },
      };
      assert.throws(
        () =>
          queueGeneration(admin, {
            ...request,
            target: { ...request.target, selectionHash: '0'.repeat(64) },
          }),
        /Selection/,
      );
      const job = queueGeneration(admin, request),
        row = db
          .select()
          .from(options)
          .where(eq(options.key, 'generation-' + job.id))
          .get()!;
      const aiContext = generationContext(row.value);
      assert.doesNotMatch(JSON.stringify(aiContext), /PRIVATE-UNSELECTED-TEXT/);
      setProvider({
        provider: 'compatible',
        model: 'changed-model',
        endpoint,
        monthlyTokenLimit: 100000,
      });
      assert.throws(() => generationContext(row.value), /destination/);
      setProvider({
        provider: 'compatible',
        model: 'local-test',
        endpoint,
        monthlyTokenLimit: 100000,
      });
      const result = await generatePage(
        request.prompt,
        undefined,
        undefined,
        generationContext(row.value),
      );
      db.update(options)
        .set({ value: { ...row.value, result, status: 'completed' } })
        .where(eq(options.key, row.key))
        .run();
      const approved = approveGeneration(admin, job.id);
      assert.equal(approved.id, 'editable');
      assert.equal(
        getThemeState('child-journal').draft.templates.editable.blocks[0].id,
        'selected',
      );
      assert.equal(
        getThemeState('child-journal').draft.templates.editable.blocks[0].props.content,
        'Approved inline text',
      );
      assert.equal(approveGeneration(admin, job.id).id, 'editable');
      state = getThemeState('child-journal');
      const activation = requestThemeActivation(admin, 'child-journal', {
        revision: state.revision,
        idempotencyKey: 'activate-pinned-child',
      });
      await buildRelease(activation.releaseId!);
      assert.equal(
        readFileSync(
          join(
            directory,
            'releases',
            activation.releaseId!,
            'theme-assets',
            child.checksum,
            'assets/fonts/journal.woff2',
          ),
          'utf8',
        ),
        'wOF2parent-one',
      );
      const unchanged = queueRelease('Test unchanged incremental prerender');
      await buildRelease(unchanged);
      const buildInfo = JSON.parse(
        readFileSync(join(directory, 'releases', unchanged, 'zeropress-build.json'), 'utf8'),
      );
      assert.ok(buildInfo.reused > 0);
      assert.ok(existsSync(join(directory, 'releases', unchanged, 'index.html')));
      const archive = await createSiteBackup(),
        restored = join(directory, 'restored');
      await restoreSiteBackup(archive, restored);
      const restoredDb = new Database(join(restored, 'zeropress.sqlite'), { readonly: true });
      const restoredChild = restoredDb
        .prepare('SELECT bundle FROM theme_versions WHERE id=?')
        .get('child-journal@1.0.0') as { bundle: string };
      assert.equal(JSON.parse(restoredChild.bundle).lineage[0].version, '1.0.0');
      restoredDb.close();
      const { privateKey, publicKey } = generateKeyPairSync('ed25519');
      source.manifest.id = 'signed-journal';
      source.manifest.version = '1.0.0';
      const signed = writeThemeZip(signThemeFiles(themeFiles(source), privateKey));
      await assert.rejects(installTheme(signed, admin.id), /not trusted/);
      const trust = join(directory, 'trusted.json');
      writeFileSync(
        trust,
        JSON.stringify([publicKey.export({ type: 'spki', format: 'pem' }).toString()]),
      );
      process.env.THEME_TRUSTED_KEYS_FILE = trust;
      process.env.THEME_REQUIRE_SIGNATURES = 'true';
      assert.equal((await installTheme(signed, admin.id)).themeId, 'signed-journal');
      await assert.rejects(
        installTheme(writeThemeZip(themeFiles(source)), admin.id),
        /requires signed/,
      );
    } finally {
      delete process.env.THEME_TRUSTED_KEYS_FILE;
      delete process.env.THEME_REQUIRE_SIGNATURES;
      if (server.listening) await new Promise<void>((done) => server.close(() => done()));
      sqlite.close();
    }
  },
);

test(
  'local CLI scaffolds, validates, signs and previews child themes without Docker',
  { timeout: 90000 },
  () => {
    const directory = mkdtempSync(join(tmpdir(), 'zeropress-cli-'));
    const run = (...args: string[]) =>
      execFileSync(process.execPath, ['--import', 'tsx', 'scripts/theme-cli.ts', ...args], {
        windowsHide: true,
        encoding: 'utf8',
        timeout: 60000,
      });
    const parent = join(directory, 'parent'),
      parentZip = join(directory, 'parent.zip'),
      child = join(directory, 'child');
    run('create', 'cli-parent', parent);
    run('validate', parent);
    run('pack', parent, parentZip);
    run('create', 'cli-child', child, '--parent', parentZip);
    assert.throws(() => run('validate', child), /parent/);
    run('test', child, '--parent', parentZip);
    const keys = join(directory, 'signer');
    run('keygen', keys);
    const zip = join(directory, 'child.zip');
    run('pack', child, zip, '--parent', parentZip, '--key', keys + '.pem');
    assert.match(run('verify', zip, '--public', keys + '.pub.pem'), /Verified key/);
    run('build', child, join(directory, 'site'), '--parent', parentZip);
    assert.ok(existsSync(join(directory, 'site/index.html')));
  },
);
