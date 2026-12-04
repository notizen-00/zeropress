import { eq, and, inArray } from 'drizzle-orm';
import {
  writeFileSync,
  renameSync,
  existsSync,
  readFileSync,
  cpSync,
  mkdirSync,
  symlinkSync,
  rmSync,
  readdirSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { ConflictException, BadRequestException } from '@nestjs/common';
import {
  db,
  dataDir,
  releases,
  outbox,
  contents,
  options,
  datasets,
  datasetVersions,
  navigationMenus,
  users,
  themeOperations,
  themeSettings,
  taxonomies,
  id,
  now,
} from './db';
import { listContent } from './content';
import { listContentTypes } from './content-types';
import {
  isBuiltinType,
  publicFieldValues,
  publicFieldDefinitions,
  contentPath,
  type ContentType,
  type Content,
  type Block,
} from '../../../packages/shared/src/index';
import type { ThemeSnapshot } from '../../../packages/shared/src/theme';
import {
  publishedThemeSnapshot,
  projectDataset,
  datasetWithPolicy,
  confinedPath,
  themeAssetFile,
  exportTheme,
} from './theme-store';
import {
  activeRelease,
  activateRelease,
  nextBuildRevision,
  reconcilePublication,
  assertSiteWritable,
} from './publication';
import { inspectTheme } from '../../../packages/shared/src/theme-routing';
import { publishedRedirects, redirectSettings } from './redirects';
import { routeFingerprints } from './theme-build-plan';
export { activeRelease, activateRelease, reconcilePublication };
function rendererHash() {
  const digest = createHash('sha256');
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const file = join(directory, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile()) digest.update(file).update(readFileSync(file));
    }
  };
  visit(resolve('apps/public/src'));
  visit(resolve('packages/shared/src'));
  visit(resolve('themes/local'));
  visit(resolve('packages/theme-sdk/src'));
  for (const file of [
    'apps/public/svelte.config.js',
    'apps/public/vite.config.ts',
    'package-lock.json',
  ])
    digest.update(readFileSync(resolve(file)));
  return digest.digest('hex');
}

export function allBlocks(blocks: Block[]): Block[] {
  const result: Block[] = [];
  const visit = (items: Block[], depth: number) => {
    if (depth > 24 || result.length + items.length > 5000)
      throw new Error('Expanded block tree exceeds its limits');
    for (const item of items) {
      result.push(item);
      if ('children' in item && item.children) visit(item.children, depth + 1);
    }
  };
  visit(blocks, 0);
  return result;
}
export function blockDatasetIds(blocks: Block[]) {
  return allBlocks(blocks).flatMap((block) =>
    block.binding
      ? [block.binding.datasetId]
      : block.props.source && typeof block.props.source === 'object' && 'id' in block.props.source
        ? [String(block.props.source.id)]
        : typeof block.props.datasetId === 'string'
          ? [block.props.datasetId]
          : [],
  );
}
export function makeSnapshot(candidate?: ThemeSnapshot) {
  const settings = { ...db.select().from(options).where(eq(options.key, 'settings')).get()!.value };
  const types = listContentTypes().filter((type) => type.public);
  const published = listContent().filter(
    (content) =>
      content.status === 'published' &&
      (isBuiltinType(content.type) || types.some((type) => type.id === content.type)),
  );
  const publicIds = new Set(published.map((content) => content.id));
  const content = published.map((content) => ({
    ...content,
    customFields: publicFieldValues(
      types.find((type) => type.id === content.type)?.fields || [],
      content.customFields,
      publicIds,
    ),
  }));
  const theme = candidate || publishedThemeSnapshot();
  settings.theme = theme.manifest.id;
  settings.accent = theme.config.settings.colors.primary;
  const documents = [
    ...Object.values(theme.templates),
    ...Object.values(theme.parts),
    ...Object.values(theme.patterns),
  ];
  const usedDatasets = new Set([
    ...content.flatMap((item) => blockDatasetIds(item.blocks)),
    ...documents.flatMap((document) => blockDatasetIds(document.blocks)),
    ...Object.values(theme.draft.widgets).flatMap((blocks) => blockDatasetIds(blocks)),
  ]);
  return {
    settings,
    theme,
    content,
    redirects: publishedRedirects(content),
    taxonomies: db
      .select()
      .from(taxonomies)
      .all()
      .filter((term) =>
        content.some((item) =>
          (term.kind === 'category' ? item.categories : item.tags).includes(term.name),
        ),
      )
      .map(({ id, kind, name, slug }) => ({ id, kind, name, slug })),
    contentTypes: types.map((type) => ({ ...type, fields: publicFieldDefinitions(type.fields) })),
    datasets: db
      .select()
      .from(datasets)
      .all()
      .filter((dataset) => usedDatasets.has(dataset.id))
      .map((dataset) => {
        const current = datasetWithPolicy(dataset);
        return projectDataset(current, current.publicColumns || []);
      }),
    generatedAt: now(),
  };
}
export function currentSourceHash() {
  const settings = { ...db.select().from(options).where(eq(options.key, 'settings')).get()!.value };
  delete settings.theme;
  delete settings.accent;
  return createHash('sha256')
    .update(
      JSON.stringify({
        settings,
        redirects: redirectSettings(),
        content: db
          .select({ id: contents.id, version: contents.version, status: contents.status })
          .from(contents)
          .all(),
        datasets: db
          .select({
            id: datasetVersions.id,
            version: datasetVersions.version,
            publicColumns: datasetVersions.publicColumns,
            aiColumns: datasetVersions.aiColumns,
          })
          .from(datasetVersions)
          .all(),
        menus: db
          .select({ id: navigationMenus.id, revision: navigationMenus.revision })
          .from(navigationMenus)
          .all(),
        taxonomies: db.select().from(taxonomies).all(),
        authors: db.select({ id: users.id, name: users.name }).from(users).all(),
        types: listContentTypes(),
      }),
    )
    .digest('hex');
}
export function queueRelease(
  reason: string,
  candidate?: { theme: ThemeSnapshot; operationId?: string; kind?: string },
) {
  const releaseId = id();
  db.transaction((tx) => {
    assertSiteWritable();
    const snapshot = makeSnapshot(candidate?.theme);
    const report = inspectTheme(snapshot);
    if (!report.compatible) throw new BadRequestException(report.errors.join('; '));
    tx.insert(releases)
      .values({
        id: releaseId,
        status: 'queued',
        reason,
        snapshot: JSON.stringify(snapshot),
        createdAt: now(),
        buildRevision: nextBuildRevision(),
        kind: candidate?.kind || 'site.build.full',
        operationId: candidate?.operationId || null,
        themeVersionId: `${snapshot.theme.manifest.id}@${snapshot.theme.manifest.version}`,
      })
      .run();
    tx.insert(outbox).values({ id: id(), releaseId, dispatched: false }).run();
  });
  return releaseId;
}
function publishCandidate(releaseId: string) {
  const release = db.select().from(releases).where(eq(releases.id, releaseId)).get()!;
  if (activeRelease() === releaseId) return;
  if (
    release.operationId &&
    db.select().from(themeOperations).where(eq(themeOperations.id, release.operationId)).get()
      ?.status === 'complete'
  )
    return;
  activateRelease(releaseId, true, () => {
    if (!release.operationId) return;
    const operation = db
      .select()
      .from(themeOperations)
      .where(eq(themeOperations.id, release.operationId))
      .get();
    if (
      !operation?.userId ||
      db.select().from(users).where(eq(users.id, operation.userId)).get()?.role !== 'administrator'
    )
      throw new ConflictException('The activation owner no longer has publishing permission');
    const theme = JSON.parse(release.snapshot).theme as ThemeSnapshot;
    const state = db
      .select()
      .from(themeSettings)
      .where(eq(themeSettings.themeId, theme.manifest.id))
      .get();
    if (
      !operation ||
      operation.status === 'failed' ||
      state?.revision !== operation.revision ||
      operation.sourceHash !== currentSourceHash()
    )
      throw new ConflictException(
        'Theme or content changed while the candidate was building. Rebuild from the latest revisions.',
      );
  });
}
export async function buildRelease(releaseId: string) {
  const release = db.select().from(releases).where(eq(releases.id, releaseId)).get();
  if (!release || release.status === 'cancelled') return;
  if (release.status === 'ready') {
    publishCandidate(releaseId);
    return;
  }
  const claimed = db.transaction((tx) => {
    const result = tx
      .update(releases)
      .set({ status: 'building', log: 'Building an immutable public snapshot.\n' })
      .where(and(eq(releases.id, releaseId), inArray(releases.status, ['queued', 'failed'])))
      .run();
    if (result.changes)
      tx.insert(options)
        .values({ key: `build-owner-${releaseId}`, value: process.pid })
        .onConflictDoUpdate({ target: options.key, set: { value: process.pid } })
        .run();
    return result;
  });
  if (!claimed.changes) return;
  if (release.operationId)
    db.update(themeOperations)
      .set({ status: 'building' })
      .where(eq(themeOperations.id, release.operationId))
      .run();
  const snapshot = JSON.parse(release.snapshot),
    snapshotPath = confinedPath(resolve(dataDir, 'snapshots'), `${releaseId}.json`);
  const workspaceRoot = resolve('.data', 'build-workspaces'),
    workspace = confinedPath(workspaceRoot, releaseId),
    releaseDir = confinedPath(resolve(dataDir, 'releases'), releaseId),
    candidateDir = confinedPath(resolve(dataDir, 'releases'), `.candidate-${releaseId}`);
  try {
    const renderer = rendererHash(),
      fingerprints = routeFingerprints(snapshot, renderer);
    const baseId = activeRelease(),
      baseDir = baseId ? confinedPath(resolve(dataDir, 'releases'), baseId) : '';
    let reusable: string[] = [];
    try {
      const previous = JSON.parse(readFileSync(join(baseDir, 'zeropress-build.json'), 'utf8'));
      if (baseDir && previous.renderer === renderer)
        reusable = Object.keys(fingerprints).filter(
          (path) =>
            path !== '/__zeropress-404/' &&
            previous.routes?.[path] === fingerprints[path] &&
            existsSync(confinedPath(baseDir, path.slice(1), 'index.html')),
        );
    } catch {
      reusable = [];
    }
    const dirty = Object.keys(fingerprints).filter((path) => !reusable.includes(path));
    if (existsSync(releaseDir)) {
      const marker = JSON.parse(readFileSync(join(releaseDir, 'zeropress-release.json'), 'utf8'));
      if (
        marker.id !== releaseId ||
        marker.snapshot !== createHash('sha256').update(release.snapshot).digest('hex')
      )
        throw new Error('Existing artifact does not match this immutable snapshot');
      db.update(releases)
        .set({ status: 'ready', completedAt: now() })
        .where(eq(releases.id, releaseId))
        .run();
      publishCandidate(releaseId);
      return;
    }
    if (existsSync(snapshotPath)) {
      if (readFileSync(snapshotPath, 'utf8') !== release.snapshot)
        throw new Error('Snapshot checksum mismatch');
    } else writeFileSync(snapshotPath, release.snapshot, { flag: 'wx' });
    if (existsSync(workspace))
      rmSync(confinedPath(workspaceRoot, releaseId), { recursive: true, force: true });
    cpSync(resolve('apps/public'), workspace, {
      recursive: true,
      filter: (path) =>
        !['node_modules', '.svelte-kit', 'build'].includes(path.split(/[\\/]/).pop() || '') &&
        !path.split(/[\\/]/).pop()?.startsWith('.env'),
    });
    if (existsSync(resolve('apps/public/node_modules')))
      symlinkSync(
        resolve('apps/public/node_modules'),
        join(workspace, 'node_modules'),
        process.platform === 'win32' ? 'junction' : 'dir',
      );
    if (existsSync(candidateDir))
      rmSync(confinedPath(resolve(dataDir, 'releases'), `.candidate-${releaseId}`), {
        recursive: true,
        force: true,
      });
    const assetsDir = join(workspace, 'public-assets');
    if (existsSync(resolve('apps/public/static')))
      cpSync(resolve('apps/public/static'), assetsDir, { recursive: true });
    mkdirSync(join(assetsDir, 'uploads'), { recursive: true });
    const references = new Set<string>(
      (JSON.stringify(snapshot).match(/\/uploads\/[a-zA-Z0-9_.-]+/g) || []).map((path: string) =>
        path.slice(9),
      ),
    );
    for (const filename of references) {
      if (!existsSync(join(dataDir, 'media', filename)))
        throw new Error(`Referenced media is missing: ${filename}`);
      cpSync(join(dataDir, 'media', filename), join(assetsDir, 'uploads', filename));
    }
    if (snapshot.theme) {
      exportTheme(snapshot.theme.manifest.id, snapshot.theme.manifest.version);
      for (const parent of snapshot.theme.lineage || []) exportTheme(parent.id, parent.version);
      const target = join(assetsDir, 'theme-assets', snapshot.theme.checksum);
      for (const filename of snapshot.theme.assets || []) {
        const destination = confinedPath(target, filename);
        mkdirSync(resolve(destination, '..'), { recursive: true });
        cpSync(themeAssetFile(snapshot.theme, filename), destination);
      }
      mkdirSync(target, { recursive: true });
      const fonts = ((snapshot.theme.assets as string[]) || [])
        .filter((name) => name.endsWith('.woff2'))
        .map(
          (name) =>
            `@font-face{font-family:'${name.split('/').pop()!.slice(0, -6)}';src:url('${snapshot.theme.assetBase + name}') format('woff2');font-display:swap}`,
        )
        .join('\n');
      writeFileSync(join(target, 'theme.css'), fonts + '\n' + (snapshot.theme.css || ''));
    }
    await new Promise<void>((done, reject) => {
      const inherited = Object.fromEntries(
        ['PATH', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'COMSPEC', 'PATHEXT'].flatMap((name) =>
          process.env[name] ? [[name, process.env[name]!]] : [],
        ),
      );
      const child = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), 'build'], {
        cwd: workspace,
        env: {
          ...inherited,
          NODE_ENV: 'production',
          SNAPSHOT_PATH: snapshotPath,
          RELEASE_DIR: candidateDir,
          BUILD_ASSETS_DIR: assetsDir,
          ...(reusable.length ? { PRERENDER_ROUTES: JSON.stringify(dirty) } : {}),
        },
        windowsHide: true,
      });
      let output = '';
      const append = (chunk: Buffer) => {
        output = (output + chunk.toString()).slice(-60000);
        db.update(releases).set({ log: output }).where(eq(releases.id, releaseId)).run();
      };
      child.stdout.on('data', append);
      child.stderr.on('data', append);
      child.once('error', reject);
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error('Static build exceeded the five minute time limit'));
      }, 300000);
      const cancellation = setInterval(() => {
        if (
          db.select().from(releases).where(eq(releases.id, releaseId)).get()?.status === 'cancelled'
        )
          child.kill();
      }, 1000);
      child.once('close', (code) => {
        clearTimeout(timer);
        clearInterval(cancellation);
        code === 0
          ? done()
          : reject(new Error(`Static build failed (exit ${code}). See the build log.`));
      });
    });
    for (const path of reusable) {
      const target = confinedPath(candidateDir, path.slice(1), 'index.html');
      mkdirSync(dirname(target), { recursive: true });
      cpSync(confinedPath(baseDir, path.slice(1), 'index.html'), target);
    }
    if (reusable.length && existsSync(join(baseDir, '_app/immutable')))
      cpSync(join(baseDir, '_app/immutable'), join(candidateDir, '_app/immutable'), {
        recursive: true,
        force: false,
      });
    writeFileSync(
      join(candidateDir, 'zeropress-build.json'),
      JSON.stringify({
        renderer,
        routes: fingerprints,
        rendered: dirty.length,
        reused: reusable.length,
      }),
    );
    if (reusable.length)
      db.update(releases)
        .set({
          ...(release.kind === 'site.build.full' ? { kind: 'site.build.incremental' } : {}),
          log:
            (db.select().from(releases).where(eq(releases.id, releaseId)).get()?.log || '') +
            `\nIncremental prerender: ${dirty.length} rendered, ${reusable.length} reused.`,
        })
        .where(eq(releases.id, releaseId))
        .run();
    if (existsSync(join(candidateDir, '__zeropress-404', 'index.html')))
      cpSync(join(candidateDir, '__zeropress-404', 'index.html'), join(candidateDir, '404.html'));
    if (
      !existsSync(join(candidateDir, 'index.html')) ||
      !existsSync(join(candidateDir, 'sitemap.xml')) ||
      !existsSync(join(candidateDir, '404.html')) ||
      snapshot.content.some(
        (content: Content) =>
          !existsSync(
            join(candidateDir, contentPath(content, snapshot.contentTypes).slice(1), 'index.html'),
          ),
      ) ||
      (snapshot.contentTypes || []).some(
        (type: ContentType) =>
          type.hasArchive && !existsSync(join(candidateDir, type.slug, 'index.html')),
      )
    )
      throw new Error('Candidate is missing expected static pages or metadata');
    const verify = (directory: string) => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) verify(path);
        else if (entry.name.endsWith('.html')) {
          const html = readFileSync(path, 'utf8');
          if (html.includes('data-zp-error=') || !html.includes('rel="canonical"'))
            throw new Error('Candidate contains a rendering error or a missing canonical URL');
        }
      }
    };
    verify(candidateDir);
    writeFileSync(join(candidateDir, 'redirects.json'), JSON.stringify(snapshot.redirects || []));
    writeFileSync(
      join(candidateDir, 'zeropress-release.json'),
      JSON.stringify({
        id: releaseId,
        snapshot: createHash('sha256').update(release.snapshot).digest('hex'),
      }),
    );
    if (db.select().from(releases).where(eq(releases.id, releaseId)).get()?.status === 'cancelled')
      return;
    if (existsSync(releaseDir)) throw new Error('A validated release directory is immutable');
    renameSync(candidateDir, releaseDir);
    db.update(releases)
      .set({
        status: 'ready',
        completedAt: now(),
        pageCount:
          snapshot.content.length +
          (snapshot.contentTypes || []).filter((type: ContentType) => type.hasArchive).length +
          1,
      })
      .where(eq(releases.id, releaseId))
      .run();
    publishCandidate(releaseId);
  } catch (error: any) {
    const current = db.select().from(releases).where(eq(releases.id, releaseId)).get();
    if (current?.status !== 'ready' && current?.status !== 'cancelled')
      db.update(releases)
        .set({
          status: 'failed',
          completedAt: now(),
          log: `${current?.log || ''}\n${error.message}`,
        })
        .where(eq(releases.id, releaseId))
        .run();
    if (release.operationId && current?.status !== 'cancelled')
      db.update(themeOperations)
        .set({ status: 'failed', error: error.message, completedAt: now() })
        .where(eq(themeOperations.id, release.operationId))
        .run();
    throw error;
  } finally {
    db.delete(options)
      .where(eq(options.key, `build-owner-${releaseId}`))
      .run();
    rmSync(confinedPath(workspaceRoot, releaseId), { recursive: true, force: true });
    if (existsSync(candidateDir))
      rmSync(confinedPath(resolve(dataDir, 'releases'), `.candidate-${releaseId}`), {
        recursive: true,
        force: true,
      });
  }
}
export function publishScheduled() {
  db.transaction((tx) => {
    const due = tx
      .select()
      .from(contents)
      .where(eq(contents.status, 'scheduled'))
      .all()
      .filter(
        (content) => content.data.scheduledAt && Date.parse(content.data.scheduledAt) <= Date.now(),
      );
    for (const content of due)
      tx.update(contents)
        .set({
          status: 'published',
          data: { ...content.data, status: 'published' },
          publishedAt: now(),
          updatedAt: now(),
          version: content.version + 1,
        })
        .where(eq(contents.id, content.id))
        .run();
    if (due.length) queueRelease(`Scheduled publication: ${due.length} content item(s)`);
  });
}
