import {
  writeFileSync,
  readFileSync,
  renameSync,
  existsSync,
  realpathSync,
  symlinkSync,
} from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { eq, and } from 'drizzle-orm';
import { ConflictException } from '@nestjs/common';
import {
  db,
  dataDir,
  releases,
  options,
  themeOperations,
  themeSettings,
  publishIntents,
  navigationMenus,
  id,
  now,
} from './db';
import type { ThemeSnapshot } from '../../../packages/shared/src/theme';

export function activeRelease(): string | null {
  if (process.platform !== 'win32')
    try {
      const target = realpathSync(join(dataDir, 'releases', 'current'));
      if (
        dirname(target) === realpathSync(join(dataDir, 'releases')) &&
        /^[a-f0-9-]{36}$/.test(basename(target))
      )
        return basename(target);
    } catch {}
  try {
    return JSON.parse(readFileSync(join(dataDir, 'current.json'), 'utf8')).id;
  } catch {
    return null;
  }
}
export function nextBuildRevision() {
  const revision =
    Number(db.select().from(options).where(eq(options.key, 'render-revision')).get()?.value || 0) +
    1;
  db.insert(options)
    .values({ key: 'render-revision', value: revision })
    .onConflictDoUpdate({ target: options.key, set: { value: revision } })
    .run();
  return revision;
}
export function assertSiteWritable() {
  if (db.select().from(options).where(eq(options.key, 'publish-lock')).get())
    throw new ConflictException('A release is being published. Retry this change in a moment.');
}
export function withPublishLock<T>(callback: () => T): T {
  const token = id();
  db.transaction((tx) => {
    const previous = tx.select().from(options).where(eq(options.key, 'publish-lock')).get()?.value;
    if (previous) {
      let alive = true;
      try {
        process.kill(previous.pid, 0);
      } catch (error: any) {
        alive = error.code !== 'ESRCH';
      }
      if (alive)
        throw new ConflictException(
          'Another publish operation is in progress. Retry after it completes.',
        );
    }
    tx.insert(options)
      .values({ key: 'publish-lock', value: { pid: process.pid, token } })
      .onConflictDoUpdate({ target: options.key, set: { value: { pid: process.pid, token } } })
      .run();
  });
  try {
    return callback();
  } finally {
    if (
      db.select().from(options).where(eq(options.key, 'publish-lock')).get()?.value.token === token
    )
      db.delete(options).where(eq(options.key, 'publish-lock')).run();
  }
}
function completeIntent(intentId: string) {
  const intent = db.select().from(publishIntents).where(eq(publishIntents.id, intentId)).get();
  if (!intent || intent.status === 'complete') return;
  const release = db.select().from(releases).where(eq(releases.id, intent.releaseId)).get();
  if (!release) throw new Error('Publish intent references a missing release');
  const snapshot = JSON.parse(release.snapshot),
    theme: ThemeSnapshot | undefined = snapshot.theme;
  db.transaction((tx) => {
    tx.insert(options)
      .values({ key: 'published-fence', value: intent.revision })
      .onConflictDoUpdate({ target: options.key, set: { value: intent.revision } })
      .run();
    if (release.operationId && theme) {
      const operation = tx
        .select()
        .from(themeOperations)
        .where(eq(themeOperations.id, release.operationId))
        .get();
      if (operation?.status === 'publishing') {
        const state = tx
          .select()
          .from(themeSettings)
          .where(eq(themeSettings.themeId, theme.manifest.id))
          .get();
        if (state) {
          const storedDraft = { ...theme.draft, navigations: state.draft.navigations };
          const changedBase =
            state.versionId !== `${theme.manifest.id}@${theme.manifest.version}` ||
            JSON.stringify(state.draft) !== JSON.stringify(storedDraft);
          tx.update(themeSettings)
            .set({
              versionId: `${theme.manifest.id}@${theme.manifest.version}`,
              published: storedDraft,
              publishedRevision: theme.revision,
              ...(changedBase ? { draft: storedDraft, revision: state.revision + 1 } : {}),
              updatedAt: now(),
            })
            .where(eq(themeSettings.themeId, theme.manifest.id))
            .run();
        }
        const settings = tx.select().from(options).where(eq(options.key, 'settings')).get()!.value;
        tx.update(options)
          .set({
            value: {
              ...settings,
              theme: theme.manifest.id,
              accent: theme.config.settings.colors.primary,
            },
          })
          .where(eq(options.key, 'settings'))
          .run();
        for (const [location, menuId] of Object.entries(theme.draft.navigationLocations)) {
          const items = theme.draft.navigations[location];
          if (items)
            tx.update(navigationMenus)
              .set({
                published: items,
                publishedRevision:
                  tx.select().from(navigationMenus).where(eq(navigationMenus.id, menuId)).get()
                    ?.revision || 1,
              })
              .where(eq(navigationMenus.id, menuId))
              .run();
        }
        tx.update(themeOperations)
          .set({ status: 'complete', completedAt: now() })
          .where(eq(themeOperations.id, operation.id))
          .run();
      }
    }
    tx.update(publishIntents)
      .set({ status: 'complete', completedAt: now() })
      .where(eq(publishIntents.id, intentId))
      .run();
  });
}
function pointerRecord(releaseId: string, revision: number) {
  const temporary = join(dataDir, `current-${id()}.json`);
  writeFileSync(temporary, JSON.stringify({ id: releaseId, revision }), { flag: 'wx' });
  renameSync(temporary, join(dataDir, 'current.json'));
}
function swapPointer(releaseId: string, revision: number) {
  if (process.platform !== 'win32') {
    const temporary = join(dataDir, 'releases', `current-${id()}`);
    symlinkSync(releaseId, temporary, 'dir');
    renameSync(temporary, join(dataDir, 'releases', 'current'));
  }
  pointerRecord(releaseId, revision);
}
export function reconcilePublication() {
  withPublishLock(() => {
    if (process.platform !== 'win32' && !existsSync(join(dataDir, 'releases', 'current'))) {
      try {
        const pointer = JSON.parse(readFileSync(join(dataDir, 'current.json'), 'utf8'));
        if (
          db.select().from(releases).where(eq(releases.id, pointer.id)).get()?.status === 'ready' &&
          existsSync(join(dataDir, 'releases', pointer.id, 'index.html'))
        )
          swapPointer(pointer.id, pointer.revision || 0);
      } catch (error) {
        if (existsSync(join(dataDir, 'current.json'))) throw error;
      }
    }
    for (const intent of db
      .select()
      .from(publishIntents)
      .where(eq(publishIntents.status, 'pending'))
      .all()) {
      const pointer = (() => {
        try {
          return JSON.parse(readFileSync(join(dataDir, 'current.json'), 'utf8'));
        } catch {
          return null;
        }
      })();
      if (
        activeRelease() === intent.releaseId &&
        (process.platform !== 'win32' || pointer?.revision === intent.revision)
      ) {
        if (process.platform !== 'win32') pointerRecord(intent.releaseId, intent.revision);
        completeIntent(intent.id);
      } else {
        db.update(publishIntents)
          .set({ status: 'aborted', completedAt: now() })
          .where(eq(publishIntents.id, intent.id))
          .run();
        const release = db.select().from(releases).where(eq(releases.id, intent.releaseId)).get();
        if (release?.operationId)
          db.update(themeOperations)
            .set({
              status: 'failed',
              error: 'Publication was interrupted before the release switch. Retry the operation.',
              completedAt: now(),
            })
            .where(eq(themeOperations.id, release.operationId))
            .run();
      }
    }
  });
}
export function activateRelease(releaseId: string, automatic = false, validate?: () => void) {
  const release = db.select().from(releases).where(eq(releases.id, releaseId)).get();
  if (
    !release ||
    release.status !== 'ready' ||
    !existsSync(join(dataDir, 'releases', releaseId, 'index.html'))
  )
    throw new Error('Release is not ready');
  return withPublishLock(() => {
    const fence = Number(
      db.select().from(options).where(eq(options.key, 'published-fence')).get()?.value || 0,
    );
    if (automatic && release.buildRevision < fence) {
      if (
        release.operationId &&
        db.select().from(themeOperations).where(eq(themeOperations.id, release.operationId)).get()
          ?.status !== 'complete'
      )
        db.update(themeOperations)
          .set({
            status: 'failed',
            error: 'A newer release was published. Rebuild this theme from the latest content.',
            completedAt: now(),
          })
          .where(eq(themeOperations.id, release.operationId))
          .run();
      return false;
    }
    validate?.();
    const revision = automatic ? release.buildRevision : db.transaction(() => nextBuildRevision());
    const intentId = id();
    db.transaction((tx) => {
      tx.insert(publishIntents)
        .values({ id: intentId, releaseId, revision, status: 'pending', createdAt: now() })
        .run();
      if (release.operationId && automatic)
        tx.update(themeOperations)
          .set({ status: 'publishing' })
          .where(eq(themeOperations.id, release.operationId))
          .run();
    });
    swapPointer(releaseId, revision);
    completeIntent(intentId);
    return true;
  });
}
