import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  renameSync,
  rmSync,
  readdirSync,
} from 'node:fs';
import { resolve, relative, isAbsolute, join } from 'node:path';
import { createHash } from 'node:crypto';
import { eq, desc, and } from 'drizzle-orm';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  db,
  dataDir,
  installedThemes,
  themeVersions,
  themeSettings,
  themeRevisions,
  options,
  navigationMenus,
  users,
  datasetVersions,
  datasets,
  releases,
  id,
  now,
  log,
} from './db';
import { builtinThemes } from '../../../themes';
import { compileMaterialColors } from './material-colors';
import {
  themeDraftSchema,
  themeManifestSchema,
  mergeThemeConfig,
  validateThemeReferences,
  navigationItemSchema,
  walkBlocks,
  assertDocumentLocks,
  type ThemeDraft,
  type ThemeSnapshot,
  type ThemeBundle,
  type NavigationItem,
} from '../../../packages/shared/src/theme';
import type { Dataset } from '../../../packages/shared/src/index';
import {
  themeFiles,
  readThemeZip,
  validateThemeFiles,
  validateThemeCss,
  writeThemeZip,
  type ThemeFiles,
} from './theme-package';
import { assertSiteWritable, activeRelease } from './publication';
import { verifyThemeSignature } from './theme-signature';

import { confinedPath } from './fs-path';
export { confinedPath } from './fs-path';
const storage = () => resolve(dataDir, 'themes');
const versionOrder: {
  satisfies: (version: string, range: string) => boolean;
  rcompare: (left: string, right: string) => number;
} = require('semver');
export function resolveParentVersion(
  themeId: string,
  range: string,
  pin?: { version: string; checksum: string },
) {
  const versions = db
    .select()
    .from(themeVersions)
    .where(eq(themeVersions.themeId, themeId))
    .all()
    .filter(
      (row) =>
        versionOrder.satisfies(row.version, range) &&
        (!pin || (row.version === pin.version && row.checksum === pin.checksum)),
    )
    .sort((a, b) => versionOrder.rcompare(a.version, b.version));
  if (!versions[0])
    throw new BadRequestException('A compatible parent version must be installed first');
  return versions[0];
}
export function themeAssetFile(bundle: ThemeBundle, path: string) {
  const owner = bundle.assetSources?.[path];
  if (
    owner &&
    !bundle.lineage?.some(
      (pin) =>
        pin.id === owner.id && pin.version === owner.version && pin.checksum === owner.checksum,
    )
  )
    throw new ConflictException('Asset does not belong to the pinned parent chain');
  if (owner && installedVersion(owner.id, owner.version).checksum !== owner.checksum)
    throw new ConflictException('Parent package checksum changed');
  return confinedPath(
    themeDirectory(owner?.id || bundle.manifest.id, owner?.version || bundle.manifest.version),
    path,
  );
}
export function versionKey(themeId: string, version: string) {
  return `${themeId}@${version}`;
}
export function themeDirectory(themeId: string, version: string) {
  return confinedPath(storage(), themeId, version);
}
function checksum(files: ThemeFiles) {
  const hash = createHash('sha256');
  for (const [name, data] of [...files].sort(([a], [b]) => a.localeCompare(b)))
    hash.update(name).update('\0').update(data).update('\0');
  return hash.digest('hex');
}
function artifactFiles(artifactDirectory: string) {
  const files: ThemeFiles = new Map();
  const visit = (directory: string, prefix: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Theme artifact contains a symbolic link');
      const name = prefix + entry.name,
        target = confinedPath(artifactDirectory, name);
      if (entry.isDirectory()) visit(target, name + '/');
      else if (entry.isFile()) files.set(name, readFileSync(target));
    }
  };
  visit(artifactDirectory, '');
  return files;
}
function registerVersion(bundle: ThemeBundle, digest: string, artifactPath: string) {
  const versionId = versionKey(bundle.manifest.id, bundle.manifest.version);
  const existing = db.select().from(themeVersions).where(eq(themeVersions.id, versionId)).get();
  if (existing) {
    if (existing.checksum !== digest)
      throw new ConflictException(
        'This theme version is already installed with a different checksum',
      );
    return existing;
  }
  db.transaction((tx) => {
    tx.insert(installedThemes)
      .values({
        id: bundle.manifest.id,
        name: bundle.manifest.name,
        author: bundle.manifest.author,
        createdAt: now(),
      })
      .onConflictDoNothing()
      .run();
    tx.insert(themeVersions)
      .values({
        id: versionId,
        themeId: bundle.manifest.id,
        version: bundle.manifest.version,
        checksum: digest,
        bundle,
        artifactPath: `${bundle.manifest.id}/${bundle.manifest.version}`,
        createdAt: now(),
      })
      .run();
    const draft = themeDraftSchema.parse({});
    tx.insert(themeSettings)
      .values({
        themeId: bundle.manifest.id,
        versionId,
        draft,
        published: draft,
        revision: 1,
        publishedRevision: 1,
        updatedAt: now(),
      })
      .onConflictDoNothing()
      .run();
  });
  return db.select().from(themeVersions).where(eq(themeVersions.id, versionId)).get()!;
}
let initialized = false;
export function ensureThemeRegistry() {
  if (initialized) return;
  mkdirSync(storage(), { recursive: true });
  for (const pending of db
    .select()
    .from(options)
    .all()
    .filter((row) => row.key.startsWith('theme-install-'))) {
    const value = pending.value,
      manifest = themeManifestSchema.parse(value.bundle.manifest);
    const directory = themeDirectory(manifest.id, manifest.version);
    const temporary = confinedPath(resolve(dataDir, 'quarantine'), value.temporaryId);
    if (!existsSync(directory) && existsSync(temporary)) {
      mkdirSync(resolve(directory, '..'), { recursive: true });
      renameSync(temporary, directory);
    }
    if (existsSync(directory)) {
      if (checksum(artifactFiles(directory)) !== value.checksum)
        throw new Error('Interrupted theme installation failed its checksum check');
      registerVersion(value.bundle, value.checksum, directory);
    }
    db.delete(options).where(eq(options.key, pending.key)).run();
  }
  for (const original of builtinThemes) {
    if (
      db
        .select()
        .from(themeVersions)
        .where(eq(themeVersions.id, versionKey(original.manifest.id, original.manifest.version)))
        .get()
    )
      continue;
    const bundle = structuredClone(original),
      files = themeFiles(bundle),
      directory = confinedPath(storage(), bundle.manifest.id, bundle.manifest.version);
    themeManifestSchema.parse(bundle.manifest);
    validateThemeReferences(bundle);
    mkdirSync(directory, { recursive: true });
    for (const [name, data] of files) {
      const target = confinedPath(directory, name);
      mkdirSync(resolve(target, '..'), { recursive: true });
      if (existsSync(target)) {
        if (!readFileSync(target).equals(data))
          throw new Error('A built-in artifact was modified outside the theme registry');
      } else writeFileSync(target, data, { flag: 'wx' });
    }
    registerVersion(bundle, checksum(files), directory);
  }
  const settings = db.select().from(options).where(eq(options.key, 'settings')).get()!.value;
  if (!db.select().from(themeSettings).where(eq(themeSettings.themeId, settings.theme)).get()) {
    const fallbackTheme = builtinThemes[0]?.manifest.id;
    if (fallbackTheme) {
      settings.theme = fallbackTheme;
      db.update(options)
        .set({ value: settings })
        .where(eq(options.key, 'settings'))
        .run();
    }
  }
  if (!db.select().from(options).where(eq(options.key, 'theme-engine-migration-v1')).get()) {
    const state = db
        .select()
        .from(themeSettings)
        .where(eq(themeSettings.themeId, settings.theme))
        .get(),
      version =
        state && db.select().from(themeVersions).where(eq(themeVersions.id, state.versionId)).get();
    if (
      state &&
      version &&
      state.revision === 1 &&
      state.publishedRevision === 1 &&
      /^#[a-f0-9]{6}$/i.test(settings.accent) &&
      settings.accent !== version.bundle.config.settings.colors.primary
    ) {
      const migrate = (draft: ThemeDraft) => ({
        ...draft,
        overrides: {
          ...draft.overrides,
          settings: {
            ...draft.overrides.settings,
            colors: { ...draft.overrides.settings?.colors, primary: settings.accent },
          },
        },
      });
      db.update(themeSettings)
        .set({ draft: migrate(state.draft), published: migrate(state.published) })
        .where(eq(themeSettings.themeId, state.themeId))
        .run();
    }
    db.insert(options)
      .values({ key: 'theme-engine-migration-v1', value: 1 })
      .onConflictDoNothing()
      .run();
  }
  for (const [menuId, name, items] of [
    [
      'primary',
      'Primary navigation',
      (settings.menus || []).map((item: any, index: number) => ({
        ...item,
        id: `link-${index + 1}`,
      })),
    ],
    ['footer', 'Footer navigation', []],
  ] as [string, string, NavigationItem[]][])
    db.insert(navigationMenus)
      .values({
        id: menuId,
        name,
        items,
        published: items,
        revision: 1,
        publishedRevision: 1,
        updatedAt: now(),
      })
      .onConflictDoNothing()
      .run();
  for (const dataset of db.select().from(datasets).all())
    if (!latestDatasetVersion(dataset.id)) {
      db.insert(datasetVersions)
        .values({
          id: id(),
          datasetId: dataset.id,
          version: 1,
          data: dataset,
          publicColumns: dataset.columns,
          aiColumns: [],
          createdAt: now(),
        })
        .run();
    }
  initialized = true;
}
export function installedVersion(themeId: string, version?: string) {
  ensureThemeRegistry();
  const row = version
    ? db
        .select()
        .from(themeVersions)
        .where(eq(themeVersions.id, versionKey(themeId, version)))
        .get()
    : db
        .select()
        .from(themeVersions)
        .where(eq(themeVersions.themeId, themeId))
        .orderBy(desc(themeVersions.createdAt))
        .get();
  if (!row) throw new NotFoundException('Theme version not found');
  return row;
}
export function getThemeState(themeId: string) {
  ensureThemeRegistry();
  const state = db.select().from(themeSettings).where(eq(themeSettings.themeId, themeId)).get();
  if (!state) throw new NotFoundException('Theme not found');
  return state;
}
export async function installTheme(archive: Buffer, userId: string, expectedId?: string) {
  ensureThemeRegistry();
  const quarantineRoot = resolve(dataDir, 'quarantine'),
    temporary = confinedPath(quarantineRoot, id());
  mkdirSync(temporary, { recursive: true });
  try {
    const files = readThemeZip(archive);
    const trustedKeys = process.env.THEME_TRUSTED_KEYS_FILE
      ? JSON.parse(readFileSync(process.env.THEME_TRUSTED_KEYS_FILE, 'utf8'))
      : [];
    if (!Array.isArray(trustedKeys) || trustedKeys.some((key) => typeof key !== 'string'))
      throw new Error('Trusted theme keys must be a JSON array of PEM public keys');
    verifyThemeSignature(files, trustedKeys, process.env.THEME_REQUIRE_SIGNATURES === 'true');
    for (const [name, data] of files) {
      const target = confinedPath(temporary, name);
      mkdirSync(resolve(target, '..'), { recursive: true });
      writeFileSync(target, data, { flag: 'wx' });
    }
    const incoming = themeManifestSchema.parse(
      JSON.parse(files.get('manifest.json')?.toString() || 'null'),
    );
    const existingChild = db
      .select()
      .from(themeVersions)
      .where(eq(themeVersions.id, versionKey(incoming.id, incoming.version)))
      .get();
    const { bundle, checksum: digest } = await validateThemeFiles(files, {
      resolveParent: (parentId, range) => {
        const pin = existingChild?.bundle.lineage?.find((item) => item.id === parentId),
          row = resolveParentVersion(parentId, range, pin);
        return { bundle: row.bundle, checksum: row.checksum };
      },
    });
    if (expectedId && bundle.manifest.id !== expectedId)
      throw new BadRequestException('The update package must have the same theme ID');
    const versionId = versionKey(bundle.manifest.id, bundle.manifest.version),
      previous = db.select().from(themeVersions).where(eq(themeVersions.id, versionId)).get();
    if (previous) {
      if (previous.checksum !== digest)
        throw new ConflictException(
          'Immutable version conflict: publish the changed package under a new version',
        );
      return previous;
    }
    const directory = confinedPath(storage(), bundle.manifest.id, bundle.manifest.version);
    if (existsSync(directory))
      throw new ConflictException(
        'An unregistered artifact already exists. Restore it before retrying installation.',
      );
    mkdirSync(resolve(directory, '..'), { recursive: true });
    const intentKey = `theme-install-${versionId}`;
    db.insert(options)
      .values({
        key: intentKey,
        value: { bundle, checksum: digest, temporaryId: relative(quarantineRoot, temporary) },
      })
      .run();
    renameSync(temporary, directory);
    const registered = registerVersion(bundle, digest, directory);
    db.delete(options).where(eq(options.key, intentKey)).run();
    log(userId, 'theme.installed', versionId);
    return registered;
  } catch (error) {
    if (error instanceof ConflictException || error instanceof BadRequestException) throw error;
    throw new BadRequestException(error instanceof Error ? error.message : 'Invalid theme package');
  } finally {
    const checked = confinedPath(quarantineRoot, relative(quarantineRoot, temporary));
    rmSync(checked, { recursive: true, force: true });
  }
}
export function exportTheme(themeId: string, version?: string) {
  const installed = installedVersion(themeId, version);
  const artifactDirectory = themeDirectory(installed.themeId, installed.version);
  const files = artifactFiles(artifactDirectory);
  if (checksum(files) !== installed.checksum)
    throw new ConflictException('Theme artifact checksum no longer matches its installed version');
  return writeThemeZip(files);
}
export function validateNavigation(items: NavigationItem[]) {
  const ids = new Set<string>();
  let count = 0;
  const visit = (nodes: NavigationItem[], depth: number) => {
    if (depth > 8 || count + nodes.length > 100)
      throw new BadRequestException('Menus support at most 8 levels and 100 items');
    for (const item of nodes) {
      navigationItemSchema.parse(item);
      count++;
      if (ids.has(item.id)) throw new BadRequestException('Menu item IDs must be unique');
      ids.add(item.id);
      if (item.children) visit(item.children, depth + 1);
    }
  };
  visit(items, 0);
}
export function themeSnapshot(
  themeId: string,
  version?: string,
  draft = false,
  override?: ThemeDraft,
): ThemeSnapshot {
  const state = getThemeState(themeId),
    selected = installedVersion(themeId, version || state.versionId.split('@')[1]);
  const customization = themeDraftSchema.parse(override || (draft ? state.draft : state.published));
  const bundle = structuredClone(selected.bundle);
  bundle.templates = { ...bundle.templates, ...customization.templates };
  bundle.parts = { ...bundle.parts, ...customization.parts };
  bundle.patterns = { ...bundle.patterns, ...customization.patterns };
  bundle.css = (bundle.css || '') + '\n' + validateThemeCss(customization.customCss);
  validateThemeReferences(bundle);
  for (const [location, menuId] of Object.entries(customization.navigationLocations)) {
    const menu = db.select().from(navigationMenus).where(eq(navigationMenus.id, menuId)).get();
    if (!menu) throw new BadRequestException(`Navigation is missing: ${menuId}`);
    customization.navigations[location] = draft ? menu.items : menu.published;
  }
  const config = compileMaterialColors(
    mergeThemeConfig(
      bundle.config,
      bundle.variations[customization.variation] || {},
      customization.overrides,
    ),
  );
  for (const template of Object.values(bundle.templates)) {
    if (template.styles?.settings?.material)
      template.styles.colorSchemes = compileMaterialColors(
        mergeThemeConfig(config, template.styles),
      ).colorSchemes;
  }
  return {
    ...bundle,
    config,
    draft: customization,
    revision: draft ? state.revision : state.publishedRevision,
    checksum: selected.checksum,
    assetBase: `/theme-assets/${selected.checksum}/`,
  };
}
export function publishedThemeSnapshot(): ThemeSnapshot {
  ensureThemeRegistry();
  try {
    const releaseId = activeRelease();
    const release = releaseId && db.select().from(releases).where(eq(releases.id, releaseId)).get();
    const published = release && (JSON.parse(release.snapshot).theme as ThemeSnapshot | undefined);
    if (published) {
      for (const [location, menuId] of Object.entries(published.draft.navigationLocations)) {
        const menu = db.select().from(navigationMenus).where(eq(navigationMenus.id, menuId)).get();
        if (menu) published.draft.navigations[location] = menu.published;
      }
      return published;
    }
  } catch (error) {
    if (existsSync(join(dataDir, 'current.json'))) throw error;
  }
  const settings = db.select().from(options).where(eq(options.key, 'settings')).get()!.value;
  const state = getThemeState(settings.theme);
  const snapshot = themeSnapshot(settings.theme, state.versionId.split('@')[1]);
  if (!Object.keys(state.published.overrides).length && settings.accent)
    snapshot.config.settings.colors.primary = settings.accent;
  return snapshot;
}
export function saveThemeDraft(themeId: string, raw: unknown, revision: number, userId: string) {
  const state = getThemeState(themeId),
    draft = themeDraftSchema.parse(raw);
  if (state.revision !== revision)
    throw new ConflictException('Theme draft changed. Reload before saving.');
  const before = themeSnapshot(themeId, undefined, true),
    after = themeSnapshot(themeId, undefined, true, draft);
  if (after.config.colorSchemes) draft.overrides.colorSchemes = after.config.colorSchemes;
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  const canUnlock = !!user && ['administrator', 'designer'].includes(user.role);
  try {
    for (const kind of ['templates', 'parts', 'patterns'] as const)
      for (const [key, document] of Object.entries(before[kind]))
        assertDocumentLocks(document, after[kind][key], canUnlock);
    for (const [key, blocks] of Object.entries(state.draft.widgets))
      assertDocumentLocks(
        { id: key, name: key, type: 'part', blocks, locked: false, synced: false },
        {
          id: key,
          name: key,
          type: 'part',
          blocks: draft.widgets[key] || [],
          locked: false,
          synced: false,
        },
        canUnlock,
      );
  } catch (error: any) {
    throw new ConflictException(error.message);
  }
  for (const items of Object.values(draft.navigations)) validateNavigation(items);
  for (const blocks of Object.values(draft.widgets)) walkBlocks(blocks);
  db.transaction((tx) => {
    assertSiteWritable();
    tx.insert(themeRevisions)
      .values({
        id: id(),
        themeId,
        revision: state.revision,
        data: {
          ...state.draft,
          templates: before.templates,
          parts: before.parts,
          patterns: before.patterns,
        },
        createdAt: now(),
        userId,
      })
      .onConflictDoNothing()
      .run();
    const changed = tx
      .update(themeSettings)
      .set({ draft, revision: revision + 1, updatedAt: now() })
      .where(and(eq(themeSettings.themeId, themeId), eq(themeSettings.revision, revision)))
      .run();
    if (!changed.changes) throw new ConflictException('Theme draft changed. Reload before saving.');
  });
  log(userId, 'theme.draft.saved', `${themeId}@${revision + 1}`);
  return getThemeState(themeId);
}
export function latestDatasetVersion(datasetId: string) {
  return db
    .select()
    .from(datasetVersions)
    .where(eq(datasetVersions.datasetId, datasetId))
    .orderBy(desc(datasetVersions.version))
    .get();
}
export function datasetWithPolicy(dataset: Dataset): Dataset {
  const version = latestDatasetVersion(dataset.id);
  return {
    ...dataset,
    version: version?.version || 1,
    publicColumns: version?.publicColumns || [],
    aiColumns: version?.aiColumns || [],
  };
}
export function projectDataset(dataset: Dataset, columns: string[]): Dataset {
  const approved = dataset.columns.filter((column) => columns.includes(column));
  return {
    id: dataset.id,
    name: dataset.name,
    createdAt: dataset.createdAt,
    version: dataset.version,
    columns: approved,
    rows: dataset.rows.map((row) =>
      Object.fromEntries(approved.map((column) => [column, row[column] ?? null])),
    ),
  };
}
