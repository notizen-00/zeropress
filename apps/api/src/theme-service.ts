import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, join, extname } from 'node:path';
import { eq, and, gt, lt, desc } from 'drizzle-orm';
import {
  db,
  dataDir,
  installedThemes,
  themeVersions,
  themeSettings,
  themeRevisions,
  themeOperations,
  themePreviews,
  sessions,
  users,
  releases,
  navigationMenus,
  options,
  id,
  now,
  log,
} from './db';
import { requireRole } from './auth';
import { getContent, listContent } from './content';
import { canAccessContent, validateContentFields } from './content-types';
import { makeSnapshot, queueRelease, currentSourceHash } from './publishing';
import { activeRelease, assertSiteWritable } from './publication';
import {
  ensureThemeRegistry,
  installedVersion,
  getThemeState,
  themeSnapshot,
  publishedThemeSnapshot,
  versionKey,
  saveThemeDraft,
  confinedPath,
  themeAssetFile,
} from './theme-store';
import {
  contentSchema,
  publicFieldValues,
  type User,
  type Content,
} from '../../../packages/shared/src/index';
import {
  themeDraftSchema,
  type ThemeDraft,
  type ThemeSnapshot,
  type ThemeRenderContext,
} from '../../../packages/shared/src/theme';
import { blockDatasetIds } from './publishing';
import { datasetItem } from './dataset-service';
import { projectDataset } from './theme-store';
import { inspectTheme, publicRoutes } from '../../../packages/shared/src/theme-routing';

export function themeView(user: User) {
  requireRole(user, 'administrator', 'designer', 'editor');
}
export function themeDesign(user: User) {
  requireRole(user, 'administrator', 'designer');
}
export function activeTheme() {
  const releaseId = activeRelease(),
    version = publishedThemeSnapshot();
  return {
    id: version.manifest.id,
    version: version.manifest.version,
    checksum: version.checksum,
    releaseId,
    revision: version.revision,
    manifest: version.manifest,
  };
}
export function listThemes() {
  ensureThemeRegistry();
  const active = activeTheme();
  return db
    .select()
    .from(installedThemes)
    .all()
    .map((theme) => {
      const versions = db
        .select()
        .from(themeVersions)
        .where(eq(themeVersions.themeId, theme.id))
        .orderBy(desc(themeVersions.createdAt))
        .all();
      const latest = versions[0],
        state = getThemeState(theme.id);
      return {
        ...theme,
        manifest: latest.bundle.manifest,
        config: latest.bundle.config,
        active: theme.id === active.id,
        activeVersion: theme.id === active.id ? active.version : null,
        version: latest.version,
        versions: versions.map((version) => ({
          version: version.version,
          checksum: version.checksum,
          parents: version.bundle.lineage || [],
          createdAt: version.createdAt,
        })),
        revision: state.revision,
        hasDraft: JSON.stringify(state.draft) !== JSON.stringify(state.published),
        updateAvailable: theme.id === active.id && latest.version !== active.version,
      };
    });
}
export function compatibility(
  themeId: string,
  version?: string,
  draft = true,
  override?: ThemeDraft,
  policy?: 'keep' | 'reset',
) {
  const state = getThemeState(themeId),
    base = db.select().from(themeVersions).where(eq(themeVersions.id, state.versionId)).get();
  const conflicts: string[] = [];
  const target = installedVersion(themeId, version || state.versionId.split('@')[1]);
  if (base && base.version !== target.version)
    for (const kind of ['templates', 'parts', 'patterns'] as const)
      for (const key of Object.keys(state.draft[kind]))
        if (JSON.stringify(base.bundle[kind][key]) !== JSON.stringify(target.bundle[kind][key]))
          conflicts.push(`${kind}/${key}`);
  let report: ReturnType<typeof inspectTheme>;
  try {
    const candidate = themeSnapshot(
      themeId,
      target.version,
      draft,
      policy === 'reset' ? resetConflicts(override || state.draft, conflicts) : override,
    );
    report = inspectTheme(makeSnapshot(candidate));
  } catch (error) {
    report = {
      compatible: false,
      errors: [error instanceof Error ? error.message : 'Invalid theme references'],
      warnings: [],
      fallbacks: [],
    };
  }
  return {
    ...report,
    overrideConflicts: conflicts,
    warnings: [
      ...report.warnings,
      ...conflicts.map(
        (key) => `${key} changed in the new version; explicitly keep or reset its override`,
      ),
    ],
  };
}
function resetConflicts(draft: ThemeDraft, conflicts: string[]) {
  const copy = structuredClone(draft);
  for (const conflict of conflicts) {
    const [kind, key] = conflict.split('/') as ['templates' | 'parts' | 'patterns', string];
    delete copy[kind][key];
  }
  return copy;
}
export function requestThemeActivation(
  user: User,
  themeId: string,
  input: {
    version?: string;
    revision: number;
    idempotencyKey: string;
    overridePolicy?: 'keep' | 'reset';
  },
) {
  requireRole(user, 'administrator');
  const state = getThemeState(themeId),
    selected = installedVersion(themeId, input.version),
    key = `${user.id}:${input.idempotencyKey}`;
  const existing = db.select().from(themeOperations).where(eq(themeOperations.key, key)).get();
  if (existing) {
    if (existing.themeVersionId !== selected.id || existing.revision !== input.revision)
      throw new ConflictException('This idempotency key belongs to a different operation');
    return existing;
  }
  if (state.revision !== input.revision)
    throw new ConflictException('Theme draft changed. Reload before publishing.');
  if (
    db
      .select()
      .from(themeOperations)
      .all()
      .some((operation) => ['queued', 'building', 'publishing'].includes(operation.status))
  )
    throw new ConflictException('Another theme activation is in progress');
  const report = compatibility(themeId, selected.version, true, undefined, input.overridePolicy);
  if (report.overrideConflicts.length && !input.overridePolicy)
    throw new ConflictException(
      'Choose whether to keep or reset conflicting overrides before updating',
    );
  if (!report.compatible) throw new BadRequestException(report.errors.join('; '));
  const candidateDraft =
    input.overridePolicy === 'reset'
      ? resetConflicts(state.draft, report.overrideConflicts)
      : state.draft;
  const candidate = themeSnapshot(themeId, selected.version, true, candidateDraft),
    operationId = id();
  db.transaction(
    (tx) => {
      assertSiteWritable();
      if (
        tx
          .select()
          .from(themeOperations)
          .all()
          .some((operation) => ['queued', 'building', 'publishing'].includes(operation.status))
      )
        throw new ConflictException('Another theme activation is in progress');
      if (getThemeState(themeId).revision !== input.revision)
        throw new ConflictException('Theme draft changed. Reload before publishing.');
      tx.insert(themeOperations)
        .values({
          id: operationId,
          themeVersionId: selected.id,
          userId: user.id,
          status: 'queued',
          revision: input.revision,
          key,
          sourceHash: currentSourceHash(),
          createdAt: now(),
        })
        .run();
      const releaseId = queueRelease(
        `Activate ${selected.bundle.manifest.name} ${selected.version}`,
        { theme: candidate, operationId, kind: 'theme.activate' },
      );
      tx.update(themeOperations)
        .set({ releaseId })
        .where(eq(themeOperations.id, operationId))
        .run();
      log(user.id, 'theme.activation.queued', `${selected.id}:${operationId}`);
    },
    { behavior: 'immediate' },
  );
  return db.select().from(themeOperations).where(eq(themeOperations.id, operationId)).get()!;
}
export function deleteTheme(themeId: string, user: User) {
  requireRole(user, 'administrator');
  const active = activeTheme();
  if (active.id === themeId) throw new ConflictException('The active theme cannot be deleted');
  const versions = db.select().from(themeVersions).where(eq(themeVersions.themeId, themeId)).all();
  if (!versions.length) throw new NotFoundException('Theme not found');
  if (
    db
      .select()
      .from(themeVersions)
      .all()
      .some(
        (version) =>
          version.themeId !== themeId &&
          version.bundle.lineage?.some((parent) => parent.id === themeId),
      )
  )
    throw new ConflictException('Installed child themes reference this parent');
  const referenced = db
    .select()
    .from(releases)
    .all()
    .some(
      (release) =>
        release.themeVersionId && versions.some((version) => version.id === release.themeVersionId),
    );
  if (
    referenced ||
    db
      .select()
      .from(themeOperations)
      .all()
      .some((operation) => versions.some((version) => version.id === operation.themeVersionId))
  )
    throw new ConflictException(
      'Retained releases or operations reference this theme. Export it or retain its immutable versions.',
    );
  if (themeId.startsWith('zeropress-'))
    throw new ConflictException('Built-in fallback themes are retained by the core');
  db.transaction((tx) => {
    assertSiteWritable();
    tx.delete(themeSettings).where(eq(themeSettings.themeId, themeId)).run();
    tx.delete(themeRevisions).where(eq(themeRevisions.themeId, themeId)).run();
    tx.delete(themeVersions).where(eq(themeVersions.themeId, themeId)).run();
    tx.delete(installedThemes).where(eq(installedThemes.id, themeId)).run();
  });
  rmSync(confinedPath(resolve(dataDir, 'themes'), themeId), { recursive: true, force: true });
  log(user.id, 'theme.deleted', themeId);
  return { deleted: true };
}
export function createThemePreview(
  user: User,
  sessionId: string,
  themeId: string,
  input: {
    version?: string;
    draft?: boolean;
    customization?: ThemeDraft;
    content?: unknown;
    contentId?: string;
    path?: string;
    templateId?: string;
  },
) {
  if (!['administrator', 'designer', 'editor'].includes(user.role) && themeId !== activeTheme().id)
    throw new ForbiddenException();
  if (input.draft || input.customization) themeDesign(user);
  else if (!input.content && !input.contentId) themeView(user);
  const published = publishedThemeSnapshot();
  let theme =
    !input.draft &&
    !input.customization &&
    themeId === published.manifest.id &&
    (!input.version || input.version === published.manifest.version)
      ? published
      : themeSnapshot(themeId, input.version, !!input.draft, input.customization);
  const context = makeSnapshot(theme);
  let item: Content | undefined;
  if (input.contentId) {
    const current = getContent(input.contentId);
    if (!canAccessContent(user, current)) throw new ForbiddenException();
    item = current;
  }
  if (input.content) {
    const parsed = contentSchema.parse(input.content);
    validateContentFields(parsed, user);
    item = {
      ...parsed,
      id: item?.id || 'preview-content',
      author: item?.author || user.name,
      authorId: item?.authorId || user.id,
      version: item?.version || 1,
      createdAt: item?.createdAt || now(),
      updatedAt: now(),
      publishedAt: item?.publishedAt || null,
    };
  }
  if (item) {
    const definition = context.contentTypes.find((type) => type.id === item!.type);
    item = {
      ...item,
      customFields: publicFieldValues(
        definition?.fields || [],
        item.customFields,
        new Set(context.content.map((content) => content.id)),
      ),
    };
    context.content = [...context.content.filter((content) => content.id !== item!.id), item];
    for (const datasetId of blockDatasetIds(item.blocks)) {
      const data = datasetItem(datasetId);
      if (!context.datasets.some((item) => item.id === datasetId))
        context.datasets.push(projectDataset(data, data.publicColumns || []));
    }
  }
  let entry = item
    ? {
        path: `/${item.slug}/`,
        route: {
          kind: item.type === 'page' ? ('page' as const) : ('single' as const),
          postType: item.type,
          id: item.id,
          slug: item.slug,
          template: item.template,
        },
        title: item.title,
        description: item.excerpt,
        item,
      }
    : publicRoutes(context).find((route) => route.path === (input.path || '/')) ||
      publicRoutes(context)[0];
  if (input.path !== undefined) {
    const routes = publicRoutes(context);
    entry =
      routes.find((route) => route.path === input.path) ||
      routes.find((route) => route.route.kind === '404')!;
  }
  if (input.templateId) {
    if (!theme.templates[input.templateId])
      throw new BadRequestException('Preview template not found');
    entry.route = { ...entry.route, kind: 'page', template: input.templateId };
  }
  const token = randomBytes(32).toString('base64url'),
    tokenHash = createHash('sha256').update(token).digest('hex');
  db.delete(themePreviews).where(lt(themePreviews.expiresAt, Date.now())).run();
  const previous = db
    .select()
    .from(themePreviews)
    .where(eq(themePreviews.userId, user.id))
    .orderBy(desc(themePreviews.expiresAt))
    .all();
  for (const old of previous.slice(4))
    db.delete(themePreviews).where(eq(themePreviews.token, old.token)).run();
  db.insert(themePreviews)
    .values({
      token: tokenHash,
      sessionId,
      userId: user.id,
      snapshot: JSON.stringify({
        context,
        entry,
        scope: input.draft || input.customization ? 'design' : item ? 'content' : 'themes',
        access: item ? { type: item.type, authorId: item.authorId } : null,
        contentId: item?.id,
      }),
      expiresAt: Date.now() + 300000,
    })
    .run();
  return {
    token,
    url: `/preview/${token}`,
    expiresAt: new Date(Date.now() + 300000).toISOString(),
  };
}
export function readThemePreview(token: string) {
  if (!/^[a-zA-Z0-9_-]{43}$/.test(token)) throw new UnauthorizedException('Preview is unavailable');
  const row = db
    .select()
    .from(themePreviews)
    .where(
      and(
        eq(themePreviews.token, createHash('sha256').update(token).digest('hex')),
        gt(themePreviews.expiresAt, Date.now()),
      ),
    )
    .get();
  const session =
    row &&
    db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, row.sessionId), gt(sessions.expiresAt, Date.now())))
      .get();
  const user = session && db.select().from(users).where(eq(users.id, row!.userId)).get();
  if (!row || !session || !user)
    throw new UnauthorizedException('Preview expired or its session ended');
  const payload = JSON.parse(row.snapshot);
  if (payload.scope === 'design') themeDesign(user);
  else if (payload.scope === 'themes') themeView(user);
  else if (
    !(payload.access || payload.entry.item) ||
    !canAccessContent(user, payload.access || payload.entry.item)
  )
    throw new ForbiddenException();
  return payload as {
    context: ReturnType<typeof makeSnapshot>;
    entry: ReturnType<typeof publicRoutes>[number];
  };
}
export function previewPayload(token: string) {
  const payload = readThemePreview(token),
    prefix = `/api/v1/previews/${token}/`;
  const transformed = JSON.parse(JSON.stringify(payload), (_key, value) =>
    typeof value === 'string' && /^\/uploads\/[a-zA-Z0-9_.-]+$/.test(value)
      ? `${prefix}media?file=${value.slice(9)}`
      : value,
  );
  transformed.context.theme.assetBase = `${prefix}assets?path=`;
  return transformed;
}
export function previewAsset(token: string, path: string, media = false) {
  const { context } = readThemePreview(token);
  if (!context.theme) throw new NotFoundException();
  let file: string;
  if (media) {
    if (
      !/^[a-zA-Z0-9_.-]+$/.test(path) ||
      !new Set(JSON.stringify(context).match(/\/uploads\/[a-zA-Z0-9_.-]+/g) || []).has(
        `/uploads/${path}`,
      )
    )
      throw new ForbiddenException();
    file = confinedPath(resolve(dataDir, 'media'), path);
  } else {
    if (!context.theme.assets?.includes(path))
      throw new ForbiddenException('Asset is not part of this preview');
    file = themeAssetFile(context.theme, path);
  }
  const mime = (
    {
      '.webp': 'image/webp',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.avif': 'image/avif',
      '.svg': 'image/svg+xml',
      '.woff2': 'font/woff2',
    } as Record<string, string>
  )[extname(file).toLowerCase()];
  if (!mime || !existsSync(file)) throw new NotFoundException('Preview asset is unavailable');
  return { data: readFileSync(file), mime };
}
