import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { eq } from 'drizzle-orm';
import { builtinThemes } from '../themes';
import { themeFiles, writeThemeZip, readThemeZip } from '../apps/api/src/theme-package';
import {
  newCoreBlock,
  cloneBlockTree,
  moveBlockTree,
  validateBlockTree,
  themeDraftSchema,
} from '../packages/shared/src/theme';

test('nested editing keeps IDs, references, token styles and ordering intact', () => {
  const group = newCoreBlock('core/group', 'group'),
    text = newCoreBlock('core/paragraph', 'text'),
    image = newCoreBlock('core/image', 'image');
  group.children = [text];
  const nodes = [group, image];
  const moved = moveBlockTree(nodes, 'image', 'group', 1);
  assert.deepEqual(
    moved[0].children!.map((node) => node.id),
    ['text', 'image'],
  );
  assert.deepEqual(
    nodes.map((node) => node.id),
    ['group', 'image'],
  );
  assert.throws(() => moveBlockTree(nodes, 'group', 'group', 0), /itself/);
  assert.throws(() => moveBlockTree(nodes, 'group', 'text', 0), /itself|container/);
  let counter = 0;
  const copy = cloneBlockTree(nodes, () => `copy-${++counter}`);
  assert.equal(copy[0].children![0].id, 'copy-2');
  assert.notEqual(copy[0].id, group.id);
  assert.equal(
    themeDraftSchema.safeParse({
      templates: { wrong: { ...builtinThemes[0].templates.page, id: 'page' } },
    }).success,
    false,
  );
});

test(
  'theme lifecycle preserves content, fences publication, recovers journals, protects data and restores a complete backup',
  { timeout: 180000 },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), 'zeropress-theme-'));
    process.env.DATA_DIR = directory;
    const {
      db,
      sqlite,
      users,
      sessions,
      themeSettings,
      themeOperations,
      publishIntents,
      releases,
      options,
      datasetVersions,
      navigationMenus,
      now,
    } = await import('../apps/api/src/db');
    const {
      installTheme,
      ensureThemeRegistry,
      getThemeState,
      themeSnapshot,
      publishedThemeSnapshot,
      saveThemeDraft,
      exportTheme,
    } = await import('../apps/api/src/theme-store');
    const {
      activeTheme,
      compatibility,
      requestThemeActivation,
      deleteTheme,
      createThemePreview,
      readThemePreview,
      themeDesign,
    } = await import('../apps/api/src/theme-service');
    const { importDataset, setDatasetPolicy, visibleDatasets } = await import(
      '../apps/api/src/dataset-service'
    );
    const { queueGeneration } = await import('../apps/api/src/ai-service');
    const { saveContent, getContent } = await import('../apps/api/src/content');
    const { buildRelease, makeSnapshot, activeRelease, activateRelease } = await import(
      '../apps/api/src/publishing'
    );
    const { reconcilePublication } = await import('../apps/api/src/publication');
    const { createSiteBackup, restoreSiteBackup } = await import('../apps/api/src/backup');
    const { saveRedirects } = await import('../apps/api/src/redirects');
    const admin = {
      id: 'admin',
      name: 'Admin',
      email: 'admin@example.test',
      role: 'administrator' as const,
      createdAt: now(),
    };
    const designer = {
      ...admin,
      id: 'designer',
      email: 'design@example.test',
      role: 'designer' as const,
    };
    const author = {
      ...admin,
      id: 'author',
      email: 'author@example.test',
      role: 'author' as const,
    };
    for (const user of [admin, designer, author])
      db.insert(users)
        .values({ ...user, password: 'test-only' })
        .run();
    try {
      ensureThemeRegistry();
      db.update(navigationMenus)
        .set({
          items: [{ id: 'home', label: 'Journal', url: '/' }],
          published: [{ id: 'home', label: 'Journal', url: '/' }],
        })
        .where(eq(navigationMenus.id, 'primary'))
        .run();
      const dataset = await importDataset(
        Buffer.from('name,secret\nNotebook,PRIVATE-CUSTOMER-EMAIL'),
        'catalogue.csv',
        admin,
      );
      assert.deepEqual(dataset.publicColumns, []);
      assert.deepEqual(dataset.aiColumns, []);
      assert.deepEqual(visibleDatasets(author)[0].columns, []);
      assert.throws(
        () =>
          queueGeneration(author, {
            prompt: 'Make a catalogue from my data',
            datasetId: dataset.id,
            columns: ['secret'],
          }),
        /approved/,
      );
      const approved = setDatasetPolicy(dataset.id, admin, 1, ['name'], ['name', 'secret']);
      assert.equal(approved.version, 2);
      assert.throws(() => setDatasetPolicy(dataset.id, admin, 1, [], []), /changed/);
      assert.deepEqual(visibleDatasets(author)[0].columns, ['name']);
      for (const actor of [admin, author])
        assert.throws(
          () =>
            queueGeneration(actor, {
              prompt: 'Copy the hidden field into the page',
              datasetId: dataset.id,
              columns: ['secret'],
            }),
          /approved/,
        );
      const grid = newCoreBlock('core/card-grid', 'catalogue');
      grid.props.source = { type: 'dataset', id: dataset.id };
      grid.props.fieldMapping = { title: 'name' };
      saveRedirects([{ from: '/old-work/', to: '/our-work/', status: 301 }], 1, admin.id);
      assert.throws(
        () =>
          saveRedirects(
            [
              { from: '/a/', to: '/b/', status: 301 },
              { from: '/b/', to: '/a/', status: 302 },
            ],
            2,
            admin.id,
          ),
        /loops/,
      );
      let page = saveContent(admin, {
        type: 'page',
        title: 'Our work',
        slug: 'our-work',
        status: 'published',
        seoTitle: 'Our original SEO title',
        seoDescription: 'An original description',
        blocks: [
          {
            id: 'paragraph',
            type: 'core/paragraph',
            version: 1,
            props: { content: 'Content that survives a theme switch.' },
          },
          grid,
        ],
      });
      const original = db.select().from(releases).get()!;
      await buildRelease(original.id);
      assert.equal(activeRelease(), original.id);
      const oldHtml = readFileSync(
        join(directory, 'releases', original.id, 'our-work', 'index.html'),
        'utf8',
      );
      assert.match(oldHtml, /Our original SEO title/);
      assert.doesNotMatch(oldHtml, /PRIVATE-CUSTOMER-EMAIL|\/api\//);
      assert.doesNotMatch(oldHtml, /data-zp-interactions/);
      const refreshed = await importDataset(
        Buffer.from('name,secret\nPencil,PRIVATE-V2'),
        'catalogue.csv',
        admin,
        dataset.id,
        2,
      );
      assert.equal(refreshed.version, 3);
      const refreshSnapshot = db
        .select()
        .from(releases)
        .all()
        .find((release) => release.reason.startsWith('Dataset refreshed:'))!;
      assert.ok(refreshSnapshot);
      assert.deepEqual(JSON.parse(refreshSnapshot.snapshot).datasets[0].columns, ['name']);
      assert.equal(JSON.parse(refreshSnapshot.snapshot).datasets[0].rows[0].name, 'Pencil');
      const bundle = structuredClone(builtinThemes[0]);
      bundle.manifest.id = 'print-room';
      bundle.manifest.name = 'Print Room';
      bundle.parts.header.blocks[0].children!.push({
        id: 'notice',
        type: 'core/paragraph',
        version: 1,
        props: { content: 'The Print Room header' },
      });
      const archive = writeThemeZip(themeFiles(bundle));
      const installed = await installTheme(archive, admin.id);
      assert.equal(installed.version, '1.0.0');
      assert.notEqual(activeTheme().id, 'print-room');
      assert.equal((await installTheme(archive, admin.id)).checksum, installed.checksum);
      bundle.manifest.description = 'Changed without a new version';
      await assert.rejects(installTheme(writeThemeZip(themeFiles(bundle)), admin.id), /Immutable/);
      const invalid = themeFiles(bundle);
      invalid.set('hooks/index.js', Buffer.from('throw new Error()'));
      await assert.rejects(installTheme(writeThemeZip(invalid), admin.id), /scripts/);
      assert.equal(compatibility('print-room').compatible, true);
      assert.throws(() => themeDesign(author));
      assert.throws(() =>
        requestThemeActivation(designer, 'print-room', {
          revision: 1,
          idempotencyKey: 'designer-denied',
        }),
      );
      const draft = getThemeState('print-room');
      const customized = {
        ...draft.draft,
        overrides: { settings: { colors: { primary: '#334455' } } },
      };
      const saved = saveThemeDraft('print-room', customized, draft.revision, designer.id);
      assert.equal(saved.revision, 2);
      assert.equal(
        themeSnapshot('print-room', undefined, true).config.settings.colors.primary,
        '#334455',
      );
      assert.throws(() => saveThemeDraft('print-room', customized, 1, designer.id), /changed/);
      assert.notEqual(activeTheme().id, 'print-room');
      db.insert(sessions)
        .values({
          id: 'preview-session',
          userId: admin.id,
          csrf: 'test',
          expiresAt: Date.now() + 60000,
        })
        .run();
      const preview = createThemePreview(admin, 'preview-session', 'print-room', { draft: true });
      assert.equal(readThemePreview(preview.token).context.theme.manifest.id, 'print-room');
      db.delete(sessions).where(eq(sessions.id, 'preview-session')).run();
      assert.throws(() => readThemePreview(preview.token), /expired/);
      const stale = requestThemeActivation(admin, 'print-room', {
        revision: 2,
        idempotencyKey: 'first-activation',
      });
      assert.equal(
        requestThemeActivation(admin, 'print-room', {
          revision: 2,
          idempotencyKey: 'first-activation',
        }).id,
        stale.id,
      );
      assert.throws(
        () =>
          requestThemeActivation(admin, 'print-room', {
            revision: 2,
            idempotencyKey: 'concurrent-activation',
          }),
        /in progress/,
      );
      const building = buildRelease(stale.releaseId!);
      page = saveContent(
        admin,
        { ...page, excerpt: 'An edit made while the candidate was building' },
        page.id,
      );
      await assert.rejects(building, /changed while/);
      assert.equal(activeRelease(), original.id);
      const candidate = requestThemeActivation(admin, 'print-room', {
        revision: 2,
        idempotencyKey: 'fresh-activation',
      });
      await buildRelease(candidate.releaseId!);
      assert.equal(activeTheme().id, 'print-room');
      assert.equal(activeRelease(), candidate.releaseId);
      const html = readFileSync(
        join(directory, 'releases', candidate.releaseId!, 'our-work', 'index.html'),
        'utf8',
      );
      assert.match(html, /The Print Room header/);
      assert.match(html, /Content that survives/);
      assert.match(html, /Our original SEO title/);
      assert.match(html, /Pencil/);
      assert.doesNotMatch(html, /PRIVATE-V2/);
      assert.doesNotMatch(html, /PRIVATE-CUSTOMER-EMAIL|type="module"/);
      assert.deepEqual(getContent(page.id).blocks, page.blocks);
      assert.equal(getContent(page.id).slug, 'our-work');
      assert.throws(() => deleteTheme('print-room', admin), /active/);
      const beforeUpdate = getThemeState('print-room');
      saveThemeDraft(
        'print-room',
        {
          ...beforeUpdate.draft,
          parts: {
            ...beforeUpdate.draft.parts,
            footer: {
              ...bundle.parts.footer,
              blocks: [
                {
                  id: 'local-footer',
                  type: 'core/paragraph',
                  version: 1,
                  props: { content: 'Local footer override' },
                },
              ],
            },
          },
          templates: {
            ...beforeUpdate.draft.templates,
            'custom-page': { ...bundle.templates.page, id: 'custom-page', name: 'Custom page' },
          },
        },
        beforeUpdate.revision,
        designer.id,
      );
      const updated = structuredClone(bundle);
      updated.manifest.version = '1.1.0';
      updated.parts.footer.blocks.push({
        id: 'new-footer',
        type: 'core/paragraph',
        version: 1,
        props: { content: 'Updated footer' },
      });
      await installTheme(writeThemeZip(themeFiles(updated)), admin.id, 'print-room');
      assert.equal(activeTheme().version, '1.0.0');
      assert.deepEqual(compatibility('print-room', '1.1.0').overrideConflicts, ['parts/footer']);
      assert.equal(compatibility('print-room', '1.1.0', true, undefined, 'reset').compatible, true);
      assert.throws(
        () =>
          requestThemeActivation(admin, 'print-room', {
            version: '1.1.0',
            revision: getThemeState('print-room').revision,
            idempotencyKey: 'missing-conflict-choice',
          }),
        /keep or reset/,
      );
      const state = getThemeState('print-room'),
        update = requestThemeActivation(admin, 'print-room', {
          version: '1.1.0',
          revision: state.revision,
          idempotencyKey: 'update-activation',
          overridePolicy: 'reset',
        });
      await buildRelease(update.releaseId!);
      assert.equal(activeTheme().version, '1.1.0');
      assert.equal(getThemeState('print-room').draft.parts.footer, undefined);
      assert.equal(getThemeState('print-room').draft.templates['custom-page'].name, 'Custom page');
      assert.equal(
        (getThemeState('print-room').draft.overrides as any).settings.colors.primary,
        '#334455',
      );
      assert.match(
        readFileSync(
          join(directory, 'releases', update.releaseId!, 'our-work', 'index.html'),
          'utf8',
        ),
        /Updated footer/,
      );
      assert.equal(
        readThemeZip(exportTheme('print-room', '1.0.0'))
          .get('manifest.json')!
          .toString()
          .includes('1.0.0'),
        true,
      );
      const pointer = JSON.parse(readFileSync(join(directory, 'current.json'), 'utf8'));
      db.update(themeOperations)
        .set({ status: 'publishing' })
        .where(eq(themeOperations.id, update.id))
        .run();
      db.insert(publishIntents)
        .values({
          id: 'recover-committed-pointer',
          releaseId: update.releaseId!,
          revision: pointer.revision,
          status: 'pending',
          createdAt: now(),
        })
        .run();
      db.insert(options)
        .values({ key: 'publish-lock', value: { pid: 2147483647, token: 'dead-worker' } })
        .run();
      reconcilePublication();
      assert.equal(
        db
          .select()
          .from(publishIntents)
          .where(eq(publishIntents.id, 'recover-committed-pointer'))
          .get()!.status,
        'complete',
      );
      assert.equal(
        db.select().from(themeOperations).where(eq(themeOperations.id, update.id)).get()!.status,
        'complete',
      );
      const beforeRollback = getThemeState('print-room').draft;
      activateRelease(original.id);
      assert.equal(activeRelease(), original.id);
      assert.equal(activeTheme().id, 'zeropress-studio');
      assert.deepEqual(getThemeState('print-room').draft, beforeRollback);
      assert.equal(activateRelease(update.releaseId!, true), false);
      assert.equal(activeRelease(), original.id);
      assert.throws(() => deleteTheme('print-room', admin), /Retained releases/);
      const excessive = structuredClone(builtinThemes[0]);
      excessive.manifest.id = 'bounded-render';
      excessive.patterns['heavy-text'] = {
        id: 'heavy-text',
        name: 'Heavy text',
        type: 'pattern',
        synced: true,
        locked: false,
        blocks: [
          { id: 'text', type: 'core/paragraph', version: 1, props: { content: 'a'.repeat(20000) } },
        ],
      };
      excessive.patterns['repeat-text'] = {
        id: 'repeat-text',
        name: 'Repeated text',
        type: 'pattern',
        synced: true,
        locked: false,
        blocks: Array.from({ length: 100 }, (_, index) => ({
          id: `reference-${index}`,
          type: 'core/pattern',
          version: 1,
          props: { slug: 'heavy-text' },
        })),
      };
      excessive.parts.header.blocks = Array.from({ length: 6 }, (_, index) => ({
        id: `expanded-${index}`,
        type: 'core/pattern',
        version: 1,
        props: { slug: 'repeat-text' },
      }));
      await installTheme(writeThemeZip(themeFiles(excessive)), admin.id);
      const bounded = requestThemeActivation(admin, excessive.manifest.id, {
        revision: 1,
        idempotencyKey: 'bounded-render',
      });
      await assert.rejects(buildRelease(bounded.releaseId!), /Static build/);
      assert.equal(activeRelease(), original.id);
      assert.match(
        db.select().from(releases).where(eq(releases.id, bounded.releaseId!)).get()!.log,
        /data budget/,
      );
      const backup = await createSiteBackup(),
        restored = join(directory, 'restored');
      await restoreSiteBackup(backup, restored);
      assert.ok(existsSync(join(restored, 'releases', original.id, 'our-work', 'index.html')));
      assert.ok(
        existsSync(join(restored, 'themes', 'print-room', '1.1.0', 'templates', 'index.json')),
      );
      const restoredDb = new Database(join(restored, 'zeropress.sqlite'), { readonly: true });
      assert.equal(
        restoredDb.prepare('SELECT slug FROM contents WHERE id=?').get(page.id)!.slug,
        'our-work',
      );
      assert.equal(restoredDb.prepare('SELECT COUNT(*) AS total FROM sessions').get()!.total, 0);
      restoredDb.close();
      writeFileSync(join(directory, 'site-backup.zip'), backup);
      execFileSync(
        process.execPath,
        [
          '--import',
          'tsx',
          'scripts/restore.ts',
          join(directory, 'site-backup.zip'),
          join(directory, 'cli-restored'),
        ],
        { windowsHide: true, stdio: 'pipe' },
      );
      assert.ok(existsSync(join(directory, 'cli-restored', 'current.json')));
      const host = spawn(process.execPath, ['scripts/serve-public.mjs'], {
        env: {
          DATA_DIR: restored,
          PUBLIC_PORT: '0',
          PUBLIC_HOST: '127.0.0.1',
          SystemRoot: process.env.SystemRoot,
        },
        windowsHide: true,
        stdio: 'pipe',
      });
      let address = '';
      host.stdout.on('data', (chunk) => (address += chunk.toString()));
      try {
        for (let index = 0; index < 100 && !/localhost:\d+/.test(address); index++)
          await new Promise((resolve) => setTimeout(resolve, 50));
        const port = address.match(/localhost:(\d+)/)?.[1];
        assert.ok(port);
        assert.equal((await fetch(`http://127.0.0.1:${port}/our-work/`)).status, 200);
        const redirect = await fetch(`http://127.0.0.1:${port}/old-work/`, { redirect: 'manual' });
        assert.equal(redirect.status, 301);
        assert.equal(redirect.headers.get('location'), '/our-work/');
        assert.equal((await fetch(`http://127.0.0.1:${port}/missing/`)).status, 404);
      } finally {
        host.kill();
        await once(host, 'exit');
      }
      await assert.rejects(restoreSiteBackup(backup, restored), /nonexistent/);
      const damaged = readThemeZip(backup, {
        maxArchive: 250000000,
        maxExpanded: 250000000,
        maxFile: 100000000,
        maxFiles: 20000,
        stripRoot: false,
      });
      damaged.set('ai.key', Buffer.from('bad'));
      await assert.rejects(
        restoreSiteBackup(writeThemeZip(damaged), join(directory, 'damaged-restore')),
        /manifest|checksum/,
      );
    } finally {
      sqlite.close();
    }
  },
);
