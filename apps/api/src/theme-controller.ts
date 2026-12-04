import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  UseFilters,
  Catch,
  HttpException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  HttpCode,
  type ExceptionFilter,
  type ArgumentsHost,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { z } from 'zod';
import { eq, and, desc } from 'drizzle-orm';
import { AuthGuard, requireRole, type Request } from './auth';
import {
  db,
  releases,
  outbox,
  themeOperations,
  themeRevisions,
  navigationMenus,
  id,
  now,
  log,
} from './db';
import {
  activeTheme,
  listThemes,
  compatibility,
  themeView,
  themeDesign,
  requestThemeActivation,
  deleteTheme,
  createThemePreview,
  previewPayload,
  previewAsset,
  readThemePreview,
} from './theme-service';
import {
  getThemeState,
  installedVersion,
  themeSnapshot,
  saveThemeDraft,
  installTheme,
  exportTheme,
  validateNavigation,
  publishedThemeSnapshot,
  themeAssetFile,
} from './theme-store';
import { activeRelease, activateRelease, assertSiteWritable } from './publication';
import { queueRelease } from './publishing';
import { importThemeDesign } from './theme-import';
import {
  materialYouDemoStatus,
  importMaterialYouDemo,
  rollbackMaterialYouDemo,
} from './materialyou-demo';
import { writeThemeZip } from './theme-package';
import {
  coreBlockRegistry,
  themeDraftSchema,
  themeOverridesSchema,
  templateSchema,
  navigationItemSchema,
  themeVersionSchema,
  themeIdSchema,
} from '../../../packages/shared/src/theme';

export const success = (data: unknown) => ({ success: true, data });
export function input<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success)
    throw new BadRequestException(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    );
  return result.data;
}
@Catch()
export class ThemeErrors implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : error instanceof z.ZodError
          ? 400
          : [400, 413].includes(error.statusCode)
            ? error.statusCode
            : 500;
    const codes: Record<number, string> = {
      400: 'invalid_schema',
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'revision_conflict',
      413: 'package_too_large',
    };
    const detail = error instanceof HttpException ? error.getResponse() : null;
    host
      .switchToHttp()
      .getResponse<FastifyReply>()
      .status(status)
      .send({
        success: false,
        error: {
          code: codes[status] || 'operation_failed',
          message:
            status === 500
              ? 'The operation failed. Check the server log.'
              : typeof detail === 'object' && detail
                ? (detail as any).message
                : error.message,
        },
      });
    if (status === 500) console.error(error);
  }
}
const revision = z.number().int().positive();
const activation = z
  .object({
    version: themeVersionSchema.optional(),
    revision,
    idempotencyKey: z.string().min(8).max(100),
    overridePolicy: z.enum(['keep', 'reset']).optional(),
  })
  .strict();
const preview = z
  .object({
    version: themeVersionSchema.optional(),
    draft: z.boolean().optional(),
    customization: themeDraftSchema.optional(),
    content: z.unknown().optional(),
    contentId: z.string().max(100).optional(),
    path: z.string().max(2048).optional(),
    templateId: z.string().max(160).optional(),
  })
  .strict();
const docInput = z.object({ revision, document: templateSchema }).strict();
const navInput = z
  .object({
    name: z.string().min(1).max(100),
    items: z.array(navigationItemSchema).max(30),
    revision: revision.optional(),
  })
  .strict();
function collection(req: Request): 'templates' | 'parts' | 'patterns' {
  return req.url.split('?')[0].split('/')[3] === 'template-parts'
    ? 'parts'
    : req.url.split('?')[0].split('/')[3] === 'patterns'
      ? 'patterns'
      : 'templates';
}
function designDocument(req: Request) {
  if (collection(req) === 'patterns') themeView(req.user);
  else themeDesign(req.user);
}
function job(row: typeof releases.$inferSelect) {
  return {
    id: row.id,
    jobId: row.id,
    operation: row.kind,
    status: row.status,
    progress: row.status === 'ready' ? 100 : row.status === 'building' ? 50 : 0,
    reason: row.reason,
    createdAt: row.createdAt,
    completedAt: row.completedAt,
    pageCount: row.pageCount,
    active: activeRelease() === row.id,
    buildRevision: row.buildRevision,
    operationId: row.operationId,
  };
}

@Controller('api/v1')
@UseGuards(AuthGuard)
@UseFilters(ThemeErrors)
export class ThemeController {
  @Get('themes/zeropress-materialyou/demo') demoStatus(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return success(materialYouDemoStatus());
  }
  @Post('themes/zeropress-materialyou/demo') importDemo(@Req() req: Request) {
    return success(importMaterialYouDemo(req.user));
  }
  @Delete('themes/zeropress-materialyou/demo') rollbackDemo(@Req() req: Request) {
    return success(rollbackMaterialYouDemo(req.user));
  }
  @Get('themes') themes(@Req() req: Request) {
    themeView(req.user);
    return success(listThemes());
  }
  @Get('themes/active') active() {
    return success(activeTheme());
  }
  @Get('themes/active/templates') activeTemplates() {
    const theme = publishedThemeSnapshot();
    return success(Object.values(theme.templates).map(({ id, name }) => ({ id, name })));
  }
  @Post('themes/install') async install(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    const file = await req.file();
    if (!file || !file.filename.toLowerCase().endsWith('.zip'))
      throw new BadRequestException('Choose a declarative theme ZIP');
    return success(await installTheme(await file.toBuffer(), req.user.id));
  }
  @Post('themes/import') async importDesign(@Query('id') themeId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    input(themeIdSchema, themeId);
    const file = await req.file();
    if (!file || !/\.(json|zip)$/i.test(file.filename))
      throw new BadRequestException('Choose theme.json or a WordPress block theme ZIP');
    try {
      const result = await importThemeDesign(await file.toBuffer(), file.filename, themeId);
      return success({
        report: result.report,
        manifest: result.manifest,
        config: result.config,
        archive: writeThemeZip(result.files).toString('base64'),
      });
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }
  }
  @Post('themes/:id/update') async update(@Param('id') themeId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    installedVersion(themeId);
    const file = await req.file();
    if (!file || !file.filename.toLowerCase().endsWith('.zip'))
      throw new BadRequestException('Choose a theme ZIP');
    return success(await installTheme(await file.toBuffer(), req.user.id, themeId));
  }
  @Get('themes/:id') detail(@Param('id') themeId: string, @Req() req: Request) {
    themeView(req.user);
    const item = listThemes().find((theme) => theme.id === themeId);
    if (!item) throw new NotFoundException();
    return success(item);
  }
  @Get('themes/:id/versions') versions(@Param('id') themeId: string, @Req() req: Request) {
    themeView(req.user);
    return success(listThemes().find((theme) => theme.id === themeId)?.versions || []);
  }
  @Get('themes/:id/screenshot') screenshot(
    @Param('id') themeId: string,
    @Query('version') version: string,
    @Req() req: Request,
    @Res() reply: FastifyReply,
  ) {
    themeView(req.user);
    const theme = installedVersion(themeId, version),
      path = theme.bundle.manifest.screenshot;
    if (!path || !theme.bundle.assets?.includes(path))
      throw new NotFoundException('Theme has no screenshot');
    const mime: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
    };
    reply
      .header('Cache-Control', 'private, no-store')
      .type(mime[extname(path).toLowerCase()])
      .send(readFileSync(themeAssetFile(theme.bundle, path)));
  }
  @Get('themes/:id/compatibility') report(
    @Param('id') themeId: string,
    @Query('version') version: string,
    @Query('overridePolicy') policy: string,
    @Req() req: Request,
  ) {
    themeView(req.user);
    return success(
      compatibility(themeId, version, true, undefined, policy === 'reset' ? 'reset' : 'keep'),
    );
  }
  @Post('themes/:id/validate') @HttpCode(200) validate(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeView(req.user);
    const value = input(z.object({ version: themeVersionSchema.optional() }).strict(), raw || {});
    return success(compatibility(themeId, value.version));
  }
  @Post('themes/:id/activate') @HttpCode(202) activate(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    const operation = requestThemeActivation(req.user, themeId, input(activation, raw));
    return success({
      ...operation,
      jobId: operation.releaseId,
      operation: 'theme.activate',
      progress: operation.status === 'complete' ? 100 : 0,
    });
  }
  @Post('themes/:id/preview') @HttpCode(200) preview(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    return success(createThemePreview(req.user, req.sessionId, themeId, input(preview, raw)));
  }
  @Get('themes/:id/export') export(
    @Param('id') themeId: string,
    @Query('version') version: string,
    @Req() req: Request,
    @Res() reply: FastifyReply,
  ) {
    themeDesign(req.user);
    const selected = installedVersion(themeId, version);
    reply
      .header(
        'Content-Disposition',
        `attachment; filename="${selected.themeId}-${selected.version}.zip"`,
      )
      .type('application/zip')
      .send(exportTheme(themeId, version));
  }
  @Delete('themes/:id') delete(@Param('id') themeId: string, @Req() req: Request) {
    return success(deleteTheme(themeId, req.user));
  }
  @Get('themes/:id/settings') settings(
    @Param('id') themeId: string,
    @Query('version') version: string,
    @Req() req: Request,
  ) {
    themeView(req.user);
    const state = getThemeState(themeId),
      bundle = installedVersion(themeId, version || state.versionId.split('@')[1]).bundle;
    return success({
      ...state,
      theme: themeSnapshot(themeId, version, true),
      packaged: { templates: bundle.templates, parts: bundle.parts, patterns: bundle.patterns },
    });
  }
  @Patch('themes/:id/settings') saveSettings(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeDesign(req.user);
    const value = input(z.object({ revision, draft: themeDraftSchema }).strict(), raw);
    return success(saveThemeDraft(themeId, value.draft, value.revision, req.user.id));
  }
  @Post('themes/:id/settings/reset') reset(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeDesign(req.user);
    const value = input(z.object({ revision }).strict(), raw);
    return success(
      saveThemeDraft(themeId, themeDraftSchema.parse({}), value.revision, req.user.id),
    );
  }
  @Get('themes/:id/styles') styles(@Param('id') themeId: string, @Req() req: Request) {
    themeView(req.user);
    const theme = themeSnapshot(themeId, undefined, true);
    return success({
      config: theme.config,
      overrides: theme.draft.overrides,
      variations: theme.variations,
      revision: theme.revision,
    });
  }
  @Post('themes/:id/styles/apply') applyStyles(
    @Param('id') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeDesign(req.user);
    const value = input(z.object({ revision, overrides: themeOverridesSchema }).strict(), raw),
      state = getThemeState(themeId);
    return success(
      saveThemeDraft(
        themeId,
        { ...state.draft, overrides: value.overrides },
        value.revision,
        req.user.id,
      ),
    );
  }
  @Get('themes/:id/blocks') blocks(@Param('id') themeId: string, @Req() req: Request) {
    themeView(req.user);
    installedVersion(themeId);
    return success(
      Object.entries(coreBlockRegistry).map(([type, block]) => ({
        type,
        label: block.title,
        category: block.category,
        container: 'container' in block,
        defaults: block.defaults,
        props: z.toJSONSchema(block.props, { target: 'draft-7' }),
      })),
    );
  }
  @Get('themes/:id/patterns') themePatterns(@Param('id') themeId: string, @Req() req: Request) {
    themeView(req.user);
    return success(Object.values(themeSnapshot(themeId, undefined, true).patterns));
  }
  @Get('themes/:id/files') files(@Param('id') themeId: string, @Req() req: Request) {
    themeDesign(req.user);
    const bundle = installedVersion(themeId).bundle;
    return success({
      'manifest.json': bundle.manifest,
      'theme.json': bundle.config,
      ...Object.fromEntries(
        (['templates', 'parts', 'patterns'] as const).flatMap((kind) =>
          Object.entries(bundle[kind]).map(([key, value]) => [`${kind}/${key}.json`, value]),
        ),
      ),
      'assets/css/theme.css': bundle.css || '',
    });
  }
  @Get(['templates', 'template-parts', 'patterns']) documents(
    @Query('theme') themeId: string,
    @Req() req: Request,
  ) {
    themeView(req.user);
    const theme = themeSnapshot(themeId || activeTheme().id, undefined, true);
    return success({
      items: Object.values(theme[collection(req)]),
      themeId: theme.manifest.id,
      revision: theme.revision,
    });
  }
  @Get(['templates/:id', 'template-parts/:id', 'patterns/:id']) document(
    @Param('id') docId: string,
    @Query('theme') themeId: string,
    @Req() req: Request,
  ) {
    themeView(req.user);
    const theme = themeSnapshot(themeId || activeTheme().id, undefined, true),
      doc = theme[collection(req)][docId];
    if (!doc) throw new NotFoundException();
    return success({ document: doc, themeId: theme.manifest.id, revision: theme.revision });
  }
  @Post(['templates', 'template-parts', 'patterns']) createDocument(
    @Query('theme') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    designDocument(req);
    const value = input(docInput, raw),
      selected = themeId || activeTheme().id;
    if (themeSnapshot(selected, undefined, true)[collection(req)][value.document.id])
      throw new ConflictException('Document ID already exists');
    return this.writeDocument(selected, value.document.id, value, req);
  }
  @Patch(['templates/:id', 'template-parts/:id', 'patterns/:id']) editDocument(
    @Param('id') docId: string,
    @Query('theme') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    designDocument(req);
    return this.writeDocument(themeId || activeTheme().id, docId, input(docInput, raw), req);
  }
  private writeDocument(
    themeId: string,
    docId: string,
    value: z.infer<typeof docInput>,
    req: Request,
  ) {
    const kind = collection(req),
      state = getThemeState(themeId);
    if (
      value.document.id !== docId ||
      value.document.type !==
        ({ templates: 'template', parts: 'part', patterns: 'pattern' } as const)[kind]
    )
      throw new BadRequestException('Document ID and type must match its collection');
    return success(
      saveThemeDraft(
        themeId,
        { ...state.draft, [kind]: { ...state.draft[kind], [docId]: value.document } },
        value.revision,
        req.user.id,
      ),
    );
  }
  @Delete(['templates/:id', 'template-parts/:id', 'patterns/:id']) removeDocument(
    @Param('id') docId: string,
    @Query('theme') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    designDocument(req);
    const selected = themeId || activeTheme().id,
      kind = collection(req),
      value = input(z.object({ revision }).strict(), raw),
      state = getThemeState(selected);
    if (installedVersion(selected, state.versionId.split('@')[1]).bundle[kind][docId])
      throw new ConflictException(
        'Packaged documents are immutable. Reset their override instead.',
      );
    const documents = { ...state.draft[kind] };
    delete documents[docId];
    return success(
      saveThemeDraft(selected, { ...state.draft, [kind]: documents }, value.revision, req.user.id),
    );
  }
  @Post(['templates/:id/reset', 'template-parts/:id/reset', 'patterns/:id/reset']) resetDocument(
    @Param('id') docId: string,
    @Query('theme') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    designDocument(req);
    const selected = themeId || activeTheme().id,
      kind = collection(req),
      state = getThemeState(selected),
      value = input(z.object({ revision }).strict(), raw),
      documents = { ...state.draft[kind] };
    delete documents[docId];
    return success(
      saveThemeDraft(selected, { ...state.draft, [kind]: documents }, value.revision, req.user.id),
    );
  }
  @Get(['templates/:id/revisions', 'template-parts/:id/revisions', 'patterns/:id/revisions'])
  revisions(@Param('id') docId: string, @Query('theme') themeId: string, @Req() req: Request) {
    themeView(req.user);
    return success(
      db
        .select()
        .from(themeRevisions)
        .where(eq(themeRevisions.themeId, themeId || activeTheme().id))
        .orderBy(desc(themeRevisions.revision))
        .limit(100)
        .all()
        .filter((row) => row.data[collection(req)][docId])
        .map((row) => ({
          revision: row.revision,
          createdAt: row.createdAt,
          userId: row.userId,
          document: row.data[collection(req)][docId],
        })),
    );
  }
  @Post(['templates/:id/restore', 'template-parts/:id/restore', 'patterns/:id/restore']) restore(
    @Param('id') docId: string,
    @Query('theme') themeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    designDocument(req);
    const value = input(z.object({ revision, restoreRevision: revision }).strict(), raw),
      selected = themeId || activeTheme().id,
      old = db
        .select()
        .from(themeRevisions)
        .where(
          and(
            eq(themeRevisions.themeId, selected),
            eq(themeRevisions.revision, value.restoreRevision),
          ),
        )
        .get();
    const document = old?.data[collection(req)][docId];
    if (!document) throw new NotFoundException('Document revision not found');
    return this.writeDocument(selected, docId, { revision: value.revision, document }, req);
  }
  @Get('navigations') navigations(@Req() req: Request) {
    themeView(req.user);
    return success(db.select().from(navigationMenus).all());
  }
  @Get('navigations/:id') navigation(@Param('id') menuId: string, @Req() req: Request) {
    themeView(req.user);
    const menu = db.select().from(navigationMenus).where(eq(navigationMenus.id, menuId)).get();
    if (!menu) throw new NotFoundException();
    return success(menu);
  }
  @Post('navigations') createNavigation(@Body() raw: unknown, @Req() req: Request) {
    themeDesign(req.user);
    const value = input(navInput, raw);
    validateNavigation(value.items);
    const menuId = id();
    db.transaction((tx) => {
      assertSiteWritable();
      tx.insert(navigationMenus)
        .values({
          id: menuId,
          name: value.name,
          items: value.items,
          published: [],
          revision: 1,
          publishedRevision: 0,
          updatedAt: now(),
        })
        .run();
    });
    log(req.user.id, 'navigation.created', menuId);
    return success({ id: menuId, revision: 1 });
  }
  @Patch('navigations/:id') saveNavigation(
    @Param('id') menuId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeDesign(req.user);
    const value = input(navInput.extend({ revision }), raw);
    validateNavigation(value.items);
    db.transaction((tx) => {
      assertSiteWritable();
      if (
        !tx
          .update(navigationMenus)
          .set({
            name: value.name,
            items: value.items,
            revision: value.revision + 1,
            updatedAt: now(),
          })
          .where(and(eq(navigationMenus.id, menuId), eq(navigationMenus.revision, value.revision)))
          .run().changes
      )
        throw new ConflictException('Menu changed. Reload before saving.');
    });
    log(req.user.id, 'navigation.saved', menuId);
    return success({ id: menuId, revision: value.revision + 1 });
  }
  @Delete('navigations/:id') removeNavigation(
    @Param('id') menuId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    themeDesign(req.user);
    const value = input(z.object({ revision }).strict(), raw);
    if (
      listThemes().some((theme) =>
        [getThemeState(theme.id).draft, getThemeState(theme.id).published].some((draft) =>
          Object.values(draft.navigationLocations).includes(menuId),
        ),
      )
    )
      throw new ConflictException('Unassign this menu from every theme location first');
    db.transaction((tx) => {
      assertSiteWritable();
      if (
        !tx
          .delete(navigationMenus)
          .where(and(eq(navigationMenus.id, menuId), eq(navigationMenus.revision, value.revision)))
          .run().changes
      )
        throw new ConflictException('Menu changed');
    });
    return success({ deleted: true });
  }
  @Get(['builds', 'releases']) builds(@Req() req: Request) {
    themeView(req.user);
    return success(
      db.select().from(releases).orderBy(desc(releases.createdAt)).limit(100).all().map(job),
    );
  }
  @Post('builds') @HttpCode(202) build(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    const releaseId = queueRelease('Manual site build');
    log(req.user.id, 'build.queued', releaseId);
    return success(job(db.select().from(releases).where(eq(releases.id, releaseId)).get()!));
  }
  @Get('builds/:id') buildStatus(@Param('id') releaseId: string, @Req() req: Request) {
    themeView(req.user);
    const row = db.select().from(releases).where(eq(releases.id, releaseId)).get();
    if (!row) throw new NotFoundException();
    const operation = row.operationId
      ? db.select().from(themeOperations).where(eq(themeOperations.id, row.operationId)).get()
      : null;
    return success({ ...job(row), activation: operation });
  }
  @Get('builds/:id/logs') logs(@Param('id') releaseId: string, @Req() req: Request) {
    themeView(req.user);
    const row = db.select().from(releases).where(eq(releases.id, releaseId)).get();
    if (!row) throw new NotFoundException();
    return success({ log: row.log });
  }
  @Get('builds/:id/events') events(
    @Param('id') releaseId: string,
    @Req() req: Request,
    @Res() reply: FastifyReply,
  ) {
    themeView(req.user);
    this.buildStatus(releaseId, req);
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'private, no-store',
      Connection: 'keep-alive',
    });
    let count = 0;
    const emit = () => {
      const data = this.buildStatus(releaseId, req);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
      if (++count >= 10 || ['ready', 'failed', 'cancelled'].includes((data.data as any).status)) {
        clearInterval(timer);
        reply.raw.end();
      }
    };
    const timer = setInterval(emit, 2000);
    emit();
    req.raw.on('close', () => clearInterval(timer));
  }
  @Post('builds/:id/cancel') cancel(@Param('id') releaseId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    if (
      !db
        .update(releases)
        .set({ status: 'cancelled', completedAt: now() })
        .where(and(eq(releases.id, releaseId), eq(releases.status, 'queued')))
        .run().changes &&
      !db
        .update(releases)
        .set({ status: 'cancelled', completedAt: now() })
        .where(and(eq(releases.id, releaseId), eq(releases.status, 'building')))
        .run().changes
    )
      throw new ConflictException('Only queued or building jobs can be cancelled');
    db.update(themeOperations)
      .set({ status: 'cancelled', completedAt: now() })
      .where(eq(themeOperations.releaseId, releaseId))
      .run();
    log(req.user.id, 'build.cancelled', releaseId);
    return success({ cancelled: true });
  }
  @Post('builds/:id/retry') @HttpCode(202) retry(
    @Param('id') releaseId: string,
    @Req() req: Request,
  ) {
    requireRole(req.user, 'administrator');
    const row = db.select().from(releases).where(eq(releases.id, releaseId)).get();
    const operation = row?.operationId
      ? db.select().from(themeOperations).where(eq(themeOperations.id, row.operationId)).get()
      : null;
    if (!row || (!['failed', 'cancelled'].includes(row.status) && operation?.status !== 'failed'))
      throw new ConflictException('Only failed or cancelled builds can be retried');
    const theme = JSON.parse(row.snapshot).theme;
    const jobId = operation
      ? requestThemeActivation(req.user, theme.manifest.id, {
          version: theme.manifest.version,
          revision: getThemeState(theme.manifest.id).revision,
          idempotencyKey: `retry-${id()}`,
          overridePolicy: 'keep',
        }).releaseId!
      : queueRelease(`Retry: ${row.reason}`);
    log(req.user.id, 'build.retried', releaseId);
    return success({ jobId, status: 'queued', progress: 0 });
  }
  @Post(['releases/:id/publish', 'releases/:id/rollback']) async rollback(
    @Param('id') releaseId: string,
    @Req() req: Request,
  ) {
    requireRole(req.user, 'administrator');
    await activateRelease(releaseId);
    log(req.user.id, 'release.rollback', releaseId);
    return success({ id: releaseId, active: true });
  }
}

@Controller('api/v1/previews')
@UseFilters(ThemeErrors)
export class PreviewController {
  @Get(':token') payload(@Param('token') token: string, @Res() reply: FastifyReply) {
    reply
      .header('Cache-Control', 'private, no-store')
      .header('X-Robots-Tag', 'noindex, nofollow')
      .send(success(previewPayload(token)));
  }
  @Get(':token/media') media(
    @Param('token') token: string,
    @Query('file') file: string,
    @Res() reply: FastifyReply,
  ) {
    const asset = previewAsset(token, file, true);
    reply
      .header('Cache-Control', 'private, no-store')
      .header('Access-Control-Allow-Origin', '*')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .type(asset.mime)
      .send(asset.data);
  }
  @Get(':token/assets') asset(
    @Param('token') token: string,
    @Query('path') path: string,
    @Res() reply: FastifyReply,
  ) {
    const asset = previewAsset(token, path);
    reply
      .header('Cache-Control', 'private, no-store')
      .header('Access-Control-Allow-Origin', '*')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .type(asset.mime)
      .send(asset.data);
  }
  @Get(':token/styles.css') css(@Param('token') token: string, @Res() reply: FastifyReply) {
    const { context } = readThemePreview(token);
    const fonts = (context.theme?.assets || [])
      .filter((path) => path.endsWith('.woff2'))
      .map(
        (path) =>
          `@font-face{font-family:'${path.split('/').pop()!.slice(0, -6)}';src:url('/api/v1/previews/${token}/assets?path=${encodeURIComponent(path)}') format('woff2');font-display:swap}`,
      )
      .join('\n');
    reply
      .header('Cache-Control', 'private, no-store')
      .type('text/css')
      .send(fonts + (context.theme?.css || ''));
  }
}
