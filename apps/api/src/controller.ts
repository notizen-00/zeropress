import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Req,
  Res,
  UseGuards,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiCookieAuth } from '@nestjs/swagger';
import { eq, desc, and } from 'drizzle-orm';
import { z } from 'zod';
import argon2 from 'argon2';
import sharp, { type Metadata } from 'sharp';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  db,
  sqlite,
  dataDir,
  users,
  sessions,
  contents,
  revisions,
  options,
  media,
  datasets,
  releases,
  audit,
  taxonomies,
  comments,
  navigationMenus,
  id,
  now,
  log,
} from './db';
import { AuthGuard, createSession, safeUser, requireRole, type Request } from './auth';
import { listContent, getContent, saveContent } from './content';
import { queueRelease, activeRelease, activateRelease } from './publishing';
import {
  settingsSchema,
  contentSchema,
  roles,
  slugify,
  contentTypeSchema,
  type Field,
} from '../../../packages/shared/src/index';
import {
  listContentTypes,
  saveContentType,
  deleteContentType,
  canAccessContent,
  validateContentFields,
  hasContentReferences,
} from './content-types';
import { parseDataset } from './dataset';
import { getProvider, setProvider } from './ai';
import { seedContent } from './seed';
import { visibleDatasets, importDataset, removeDataset } from './dataset-service';
import {
  queueGeneration,
  generationInput,
  approveGeneration,
  readableGeneration,
} from './ai-service';

function isPublicRemoteAddress(address: string) {
  if (isIP(address) === 4) {
    const parts = address.split('.').map(Number);
    const [a, b] = parts;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)));
  }
  if (isIP(address) === 6) {
    const value = address.toLowerCase();
    return value.startsWith('2') || value.startsWith('3');
  }
  return false;
}
async function fetchRemoteImage(rawUrl: string) {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new BadRequestException('Invalid image URL'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80')))
    throw new BadRequestException('Only public HTTPS image URLs are supported');
  const host = url.hostname.replace(/^\\[|\\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local'))
    throw new BadRequestException('Local image URLs are not allowed');
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length || addresses.some((entry) => !isPublicRemoteAddress(entry.address)))
    throw new BadRequestException('Image host must resolve to public IP addresses');
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { Accept: 'image/*' } });
  if (!response.ok) throw new BadRequestException(`Could not fetch image (HTTP ${response.status})`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) throw new BadRequestException('URL does not point to an image');
  const declaredSize = Number(response.headers.get('content-length') || 0);
  if (declaredSize > 10000000) throw new BadRequestException('Remote image exceeds 10 MB');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 10000000) throw new BadRequestException('Remote image exceeds 10 MB or is empty');
  return bytes;
}
function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success)
    throw new BadRequestException(result.error.issues.map((i) => i.message).join('; '));
  return result.data;
}
const credentials = z.object({
  email: z
    .email()
    .max(200)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(10).max(200),
});
const attempts = new Map<string, { count: number; until: number }>();
function loginAttempt(ip: string) {
  const time = Date.now();
  if (attempts.size > 1000)
    for (const [key, value] of attempts) if (value.until < time) attempts.delete(key);
  const value = attempts.get(ip);
  if (value && value.until > time && value.count >= 10)
    throw new ForbiddenException('Too many attempts. Try again in 15 minutes.');
  attempts.set(ip, {
    count: value && value.until > time ? value.count + 1 : 1,
    until: value?.until && value.until > time ? value.until : time + 900000,
  });
}

@ApiTags('Authentication')
@Controller('api/auth')
export class AuthController {
  @Get('status') status() {
    return { configured: !!db.select({ id: users.id }).from(users).limit(1).get() };
  }
  @Post('setup') async setup(
    @Body() raw: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() req: FastifyRequest,
  ) {
    loginAttempt(req.ip);
    const input = parse(
      credentials.extend({
        name: z.string().trim().min(1).max(100),
        siteTitle: z.string().trim().min(1).max(100),
        samples: z.boolean().default(true),
      }),
      raw,
    );
    const password = await argon2.hash(input.password, { type: argon2.argon2id });
    const user = db.transaction((tx) => {
      if (tx.select().from(users).limit(1).get())
        throw new ConflictException('This site has already been configured');
      const user = {
        id: id(),
        name: input.name,
        email: input.email,
        password,
        role: 'administrator' as const,
        createdAt: now(),
      };
      tx.insert(users).values(user).run();
      const settings = tx.select().from(options).where(eq(options.key, 'settings')).get()!.value;
      tx.update(options)
        .set({
          value: {
            ...settings,
            title: input.siteTitle,
            ...(!input.samples ? { menus: [{ label: 'Journal', url: '/' }] } : {}),
          },
        })
        .where(eq(options.key, 'settings'))
        .run();
      if (input.samples) seedContent(user.id);
      const links = (input.samples ? settings.menus : [{ label: 'Journal', url: '/' }]).map(
        (item: any, index: number) => ({ ...item, id: `link-${index + 1}` }),
      );
      tx.update(navigationMenus)
        .set({ items: links, published: links, updatedAt: now() })
        .where(eq(navigationMenus.id, 'primary'))
        .run();
      log(user.id, 'site.created', input.siteTitle);
      return user;
    });
    return { user: safeUser(user), csrf: createSession(user.id, reply) };
  }
  @Post('login') async login(
    @Body() raw: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() req: FastifyRequest,
  ) {
    loginAttempt(req.ip);
    const input = parse(credentials, raw),
      user = db.select().from(users).where(eq(users.email, input.email)).get();
    if (!user || !(await argon2.verify(user.password, input.password)))
      throw new UnauthorizedException('Incorrect email or password');
    attempts.delete(req.ip);
    return { user: safeUser(user), csrf: createSession(user.id, reply) };
  }
  @UseGuards(AuthGuard) @Get('me') me(@Req() req: Request) {
    return {
      user: req.user,
      csrf: db.select().from(sessions).where(eq(sessions.id, req.sessionId)).get()!.csrf,
    };
  }
  @UseGuards(AuthGuard) @Post('logout') logout(
    @Req() req: Request,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    db.delete(sessions).where(eq(sessions.id, req.sessionId)).run();
    reply.clearCookie('zp_session', { path: '/' });
    return { ok: true };
  }
}

@ApiTags('CMS')
@ApiCookieAuth('zp_session')
@UseGuards(AuthGuard)
@Controller('api')
export class CmsController {
  @Get('overview') overview(@Req() req: Request) {
    const content = listContent().filter((c) => canAccessContent(req.user, c)),
      releaseList = ['administrator', 'editor'].includes(req.user.role) ? this.releaseList() : [];
    return {
      content,
      settings: this.settings(),
      contentTypes: listContentTypes(req.user),
      releases: releaseList.slice(0, 10),
      activity: db
        .select()
        .from(audit)
        .orderBy(desc(audit.createdAt))
        .limit(50)
        .all()
        .filter(
          (a) => ['administrator', 'editor'].includes(req.user.role) || a.userId === req.user.id,
        )
        .slice(0, 12),
      stats: {
        posts: content.filter((c) => c.type === 'post' && c.status !== 'trash').length,
        pages: content.filter((c) => c.type === 'page' && c.status !== 'trash').length,
        published: content.filter((c) => c.status === 'published').length,
        media: db.select().from(media).all().length,
        datasets: db.select().from(datasets).all().length,
      },
      queue: process.env.REDIS_URL ? 'Redis / BullMQ' : 'Local worker',
    };
  }
  @Get('content') content(@Req() req: Request) {
    return listContent().filter((c) => canAccessContent(req.user, c));
  }
  @Get('content/:id') oneContent(@Param('id') contentId: string, @Req() req: Request) {
    const c = getContent(contentId);
    if (!canAccessContent(req.user, c)) throw new ForbiddenException();
    return c;
  }
  @Post('content') create(@Body() raw: unknown, @Req() req: Request) {
    return saveContent(req.user, raw);
  }
  @Put('content/:id') update(
    @Param('id') contentId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    return saveContent(req.user, raw, contentId);
  }
  @Delete('content/:id') remove(@Param('id') contentId: string, @Req() req: Request) {
    const c = getContent(contentId);
    if (!canAccessContent(req.user, c)) throw new ForbiddenException();
    if (c.status !== 'trash') throw new BadRequestException('Move content to trash first');
    if (hasContentReferences(contentId))
      throw new ConflictException(
        'This entry is linked from other content. Remove its relationships or child pages first.',
      );
    db.delete(contents).where(eq(contents.id, contentId)).run();
    log(req.user.id, 'content.deleted', c.title);
    return { ok: true };
  }
  @Post('content/:id/autosave') autosave(
    @Param('id') contentId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    const c = getContent(contentId);
    if (!canAccessContent(req.user, c)) throw new ForbiddenException();
    const data = validateContentFields({ ...parse(contentSchema, raw), status: 'draft' }, req.user);
    if (data.type !== c.type) throw new BadRequestException('Content type cannot be changed');
    if (data.version !== c.version)
      throw new ConflictException('This document has changed. Reload it before editing.');
    db.transaction((tx) => {
      tx.delete(revisions)
        .where(and(eq(revisions.contentId, contentId), eq(revisions.autosave, true)))
        .run();
      tx.insert(revisions)
        .values({
          id: id(),
          contentId,
          data: { ...data, status: 'draft' },
          version: c.version,
          createdAt: now(),
          autosave: true,
        })
        .run();
    });
    return { savedAt: now() };
  }
  @Get('content/:id/revisions') history(@Param('id') contentId: string, @Req() req: Request) {
    if (!canAccessContent(req.user, getContent(contentId))) throw new ForbiddenException();
    return db
      .select()
      .from(revisions)
      .where(eq(revisions.contentId, contentId))
      .orderBy(desc(revisions.createdAt))
      .limit(50)
      .all();
  }
  @Post('content/:id/revisions/:revisionId/restore') restore(
    @Param('id') contentId: string,
    @Param('revisionId') revisionId: string,
    @Req() req: Request,
  ) {
    const c = getContent(contentId);
    if (!canAccessContent(req.user, c)) throw new ForbiddenException();
    const revision = db
      .select()
      .from(revisions)
      .where(and(eq(revisions.id, revisionId), eq(revisions.contentId, contentId)))
      .get();
    if (!revision) throw new NotFoundException();
    return saveContent(
      req.user,
      { ...revision.data, status: 'draft', version: c.version },
      contentId,
    );
  }
  @Get('content-types') types(@Req() req: Request) {
    return listContentTypes(req.user);
  }
  @Post('content-types') typeCreate(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    return db.transaction(() => {
      const type = saveContentType(raw);
      queueRelease(`Content type created: ${type.label}`);
      log(req.user.id, 'content-type.created', type.label);
      return type;
    });
  }
  @Put('content-types/:id') typeUpdate(
    @Param('id') typeId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    requireRole(req.user, 'administrator');
    return db.transaction(() => {
      const type = saveContentType(raw, typeId);
      queueRelease(`Content type updated: ${type.label}`);
      log(req.user.id, 'content-type.updated', type.label);
      return type;
    });
  }
  @Delete('content-types/:id') typeDelete(@Param('id') typeId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    return db.transaction(() => {
      deleteContentType(typeId);
      queueRelease('Content type removed');
      log(req.user.id, 'content-type.deleted', typeId);
      return { ok: true };
    });
  }
  @Get('settings') settings() {
    return db.select().from(options).where(eq(options.key, 'settings')).get()!.value;
  }
  @Put('settings') updateSettings(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    const value = parse(settingsSchema, raw);
    db.transaction((tx) => {
      tx.update(options).set({ value }).where(eq(options.key, 'settings')).run();
      queueRelease('Site settings updated');
      log(req.user.id, 'settings.updated', value.title);
    });
    return value;
  }
  @Get('media') mediaList() {
    return db
      .select()
      .from(media)
      .orderBy(desc(media.createdAt))
      .all()
      .map((m) => ({ ...m, url: `/uploads/${m.filename}` }));
  }
  @Post('media') async upload(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor', 'author');
    const file = await req.file();
    if (!file) throw new BadRequestException('Choose an image');
    const buffer = await file.toBuffer();
    let output: Buffer, metadata: Metadata;
    try {
      metadata = await sharp(buffer, { limitInputPixels: 40000000 }).metadata();
      if (!['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'].includes(metadata.format || ''))
        throw new Error();
      output = await sharp(buffer, { limitInputPixels: 40000000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .avif({ quality: 55, effort: 4 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Upload a valid JPEG, PNG, WebP, GIF or AVIF image (max 40 megapixels)',
      );
    }
    const mediaId = id(),
      filename = `${mediaId}.avif`;
    writeFileSync(join(dataDir, 'media', filename), output);
    const item = {
      id: mediaId,
      name: file.filename.slice(0, 200),
      filename,
      mime: 'image/avif',
      size: output.length,
      alt: '',
      createdAt: now(),
    };
    db.insert(media).values(item).run();
    log(req.user.id, 'media.uploaded', item.name);
    return { ...item, url: `/uploads/${filename}` };
  }
  @Post('media/import-url') async importMediaUrl(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor', 'author');
    const input = parse(z.object({ url: z.string().url().max(2048), alt: z.string().max(500).default('') }), raw);
    const buffer = await fetchRemoteImage(input.url);
    let output: Buffer, metadata: Metadata;
    try {
      metadata = await sharp(buffer, { limitInputPixels: 40000000 }).metadata();
      if (!['jpeg', 'png', 'webp', 'gif', 'avif'].includes(metadata.format || '')) throw new Error();
      output = await sharp(buffer, { limitInputPixels: 40000000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .avif({ quality: 55, effort: 4 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Remote file is not a supported image or exceeds 40 megapixels');
    }
    const mediaId = id(), filename = `${mediaId}.avif`;
    writeFileSync(join(dataDir, 'media', filename), output);
    const remoteName = new URL(input.url).pathname.split('/').pop() || 'wordpress-image';
    let displayName = remoteName;
    try { displayName = decodeURIComponent(remoteName); } catch {}
    const item = {
      id: mediaId,
      name: (displayName || 'wordpress-image').slice(0, 200),
      filename, mime: 'image/avif', size: output.length, alt: input.alt, createdAt: now(),
    };
    db.insert(media).values(item).run();
    log(req.user.id, 'media.imported', item.name);
    return { ...item, url: `/uploads/${filename}` };
  }
  @Patch('media/:id') alt(@Param('id') mediaId: string, @Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor', 'author');
    const input = parse(z.object({ alt: z.string().max(500) }), raw);
    db.update(media).set(input).where(eq(media.id, mediaId)).run();
    return { ok: true };
  }
  @Delete('media/:id') deleteMedia(@Param('id') mediaId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor');
    const item = db.select().from(media).where(eq(media.id, mediaId)).get();
    if (!item) throw new NotFoundException();
    if (listContent().some((c) => JSON.stringify(c).includes(`/uploads/${item.filename}`)))
      throw new ConflictException('This image is used by content. Remove its references first.');
    db.delete(media).where(eq(media.id, mediaId)).run();
    try {
      unlinkSync(join(dataDir, 'media', item.filename));
    } catch {}
    return { ok: true };
  }
  @Get('datasets') datasetList(@Req() req: Request) {
    return visibleDatasets(req.user);
  }
  @Post('datasets') async datasetUpload(@Req() req: Request) {
    const file = await req.file();
    if (!file) throw new BadRequestException('Choose a dataset');
    return importDataset(await file.toBuffer(), file.filename, req.user);
  }
  @Delete('datasets/:id') deleteDataset(@Param('id') datasetId: string, @Req() req: Request) {
    return removeDataset(datasetId, req.user);
  }
  @Get('releases') releaseList() {
    const active = activeRelease();
    return db
      .select()
      .from(releases)
      .orderBy(desc(releases.createdAt))
      .limit(50)
      .all()
      .map(({ snapshot, ...r }) => ({ ...r, active: r.id === active }));
  }
  @Get('releases/:id') releaseLog(@Param('id') releaseId: string) {
    const item = db.select().from(releases).where(eq(releases.id, releaseId)).get();
    if (!item) throw new NotFoundException();
    const { snapshot, ...safe } = item;
    return safe;
  }
  @Post('releases') build(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor');
    const releaseId = queueRelease('Manual rebuild');
    log(req.user.id, 'build.queued', releaseId);
    return { id: releaseId };
  }
  @Post('releases/:id/activate') async rollback(
    @Param('id') releaseId: string,
    @Req() req: Request,
  ) {
    requireRole(req.user, 'administrator');
    try {
      await activateRelease(releaseId);
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }
    log(req.user.id, 'release.activated', releaseId);
    return { ok: true };
  }
  @Get('taxonomies') taxonomyList() {
    return db.select().from(taxonomies).all();
  }
  @Post('taxonomies') taxonomyCreate(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor');
    const input = parse(
      z.object({
        name: z.string().min(1).max(100),
        kind: z.enum(['category', 'tag']),
        description: z.string().max(1000).default(''),
      }),
      raw,
    );
    const item = { ...input, id: id(), slug: slugify(input.name) };
    try {
      db.insert(taxonomies).values(item).run();
    } catch {
      throw new ConflictException('This taxonomy already exists');
    }
    return item;
  }
  @Delete('taxonomies/:id') taxonomyRemove(@Param('id') taxonomyId: string, @Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor');
    const item = db.select().from(taxonomies).where(eq(taxonomies.id, taxonomyId)).get();
    if (item && listContent().some((c) => [...c.categories, ...c.tags].includes(item.name)))
      throw new ConflictException('Remove this taxonomy from content first');
    db.delete(taxonomies).where(eq(taxonomies.id, taxonomyId)).run();
    return { ok: true };
  }
  @Get('comments') commentList(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'editor');
    return db.select().from(comments).orderBy(desc(comments.createdAt)).all();
  }
  @Patch('comments/:id') commentUpdate(
    @Param('id') commentId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    requireRole(req.user, 'administrator', 'editor');
    const input = parse(
      z.object({ status: z.enum(['pending', 'approved', 'spam', 'trash']) }),
      raw,
    );
    db.update(comments).set(input).where(eq(comments.id, commentId)).run();
    return { ok: true };
  }
  @Get('users') userList(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return db.select().from(users).all().map(safeUser);
  }
  @Post('users') async userCreate(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    const input = parse(
      credentials.extend({ name: z.string().min(1).max(100), role: z.enum(roles) }),
      raw,
    );
    const user = {
      ...input,
      id: id(),
      password: await argon2.hash(input.password, { type: argon2.argon2id }),
      createdAt: now(),
    };
    try {
      db.insert(users).values(user).run();
    } catch {
      throw new ConflictException('Email already in use');
    }
    log(req.user.id, 'user.created', user.email);
    return safeUser(user);
  }
  @Patch('profile') async profile(@Body() raw: unknown, @Req() req: Request) {
    const input = parse(
      z.object({
        name: z.string().min(1).max(100),
        currentPassword: z.string().optional(),
        password: z.string().min(10).max(200).optional(),
      }),
      raw,
    );
    const current = db.select().from(users).where(eq(users.id, req.user.id)).get()!;
    if (
      input.password &&
      (!input.currentPassword || !(await argon2.verify(current.password, input.currentPassword)))
    )
      throw new ForbiddenException('Current password is incorrect');
    db.update(users)
      .set({
        name: input.name,
        ...(input.password
          ? { password: await argon2.hash(input.password, { type: argon2.argon2id }) }
          : {}),
      })
      .where(eq(users.id, req.user.id))
      .run();
    if (input.password) db.delete(sessions).where(eq(sessions.userId, req.user.id)).run();
    return { ok: true };
  }
  @Get('ai/provider') provider(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return getProvider();
  }
  @Put('ai/provider') providerUpdate(@Body() raw: unknown, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    try {
      return setProvider(raw);
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }
  }
  @Post('ai/generate') generate(@Body() raw: unknown, @Req() req: Request) {
    return queueGeneration(req.user, parse(generationInput, raw));
  }
  @Post('ai/generations/:id/approve') approve(
    @Param('id') generationId: string,
    @Req() req: Request,
  ) {
    return approveGeneration(req.user, generationId);
  }
  @Get('ai/generations') generations(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'designer', 'editor', 'author');
    return db
      .select()
      .from(options)
      .all()
      .filter((o) => o.key.startsWith('generation-'))
      .map((o) => o.value)
      .filter((v) => v.userId === req.user.id)
      .map((value) => readableGeneration(value, req.user))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30);
  }
  @Get('ai/usage') usage(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'designer', 'editor', 'author');
    return (
      db
        .select()
        .from(options)
        .where(eq(options.key, `ai-usage-${new Date().toISOString().slice(0, 7)}`))
        .get()?.value || { tokens: 0, generations: 0 }
    );
  }
  @Get('tools/export') export(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return {
      version: 1,
      exportedAt: now(),
      settings: this.settings(),
      content: listContent(),
      datasets: visibleDatasets(req.user),
      taxonomies: this.taxonomyList(),
      contentTypes: listContentTypes(),
    };
  }
  @Post('tools/import') import(@Body() raw: any, @Req() req: Request) {
    requireRole(req.user, 'administrator');
    const input = parse(
      z.object({
        version: z.literal(1),
        content: z.array(contentSchema.safeExtend({ id: z.string().uuid().optional() })).max(1000),
        contentTypes: z.array(contentTypeSchema).max(50).default([]),
      }),
      raw,
    );
    db.transaction(() => {
      const current = listContentTypes();
      for (const type of input.contentTypes) {
        const existing = current.find((t) => t.id === type.id);
        if (existing) {
          if (
            JSON.stringify({ ...existing, version: undefined }) !==
            JSON.stringify({ ...type, version: undefined })
          )
            throw new ConflictException(
              `Content type “${type.label}” has a different schema on this site`,
            );
        } else
          saveContentType(
            type,
            undefined,
            input.contentTypes.map((t) => t.id),
          );
      }
      const sourceIds = input.content.flatMap((c) => (c.id ? [c.id] : []));
      if (new Set(sourceIds).size !== sourceIds.length)
        throw new BadRequestException('Imported content IDs must be unique');
      const created = input.content.map((c) =>
        saveContent(req.user, {
          ...c,
          status: 'draft',
          version: undefined,
          parentId: null,
          customFields: {},
        }),
      );
      const ids = new Map(
        input.content.flatMap((c, i) => (c.id ? [[c.id, created[i].id] as const] : [])),
      );
      function remap(fields: Field[], values: Record<string, unknown>): Record<string, unknown> {
        return Object.fromEntries(
          Object.entries(values).map(([key, value]) => {
            const field = fields.find((f) => f.key === key);
            return [
              key,
              field?.type === 'relationship'
                ? ids.get(String(value)) || value
                : field?.type === 'repeater' && Array.isArray(value)
                  ? value.map((row) => remap(field.fields, row))
                  : value,
            ];
          }),
        );
      }
      const types = listContentTypes();
      input.content.forEach((source, i) => {
        if (Object.keys(source.customFields).length || source.parentId)
          saveContent(
            req.user,
            {
              ...created[i],
              customFields: remap(
                types.find((t) => t.id === source.type)?.fields || [],
                source.customFields,
              ),
              parentId: source.parentId ? ids.get(source.parentId) || source.parentId : null,
            },
            created[i].id,
          );
      });
    });
    log(req.user.id, 'content.imported', `${input.content.length} items`);
    return { count: input.content.length };
  }
  @Get('tools/backup') async backup(@Req() req: Request, @Res() reply: FastifyReply) {
    requireRole(req.user, 'administrator');
    const filename = `backup-${Date.now()}.sqlite`,
      path = join(dataDir, 'backups', filename);
    await sqlite.backup(path);
    log(req.user.id, 'backup.created', filename);
    return reply
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .type('application/octet-stream')
      .send(readFileSync(path));
  }
  @Get('tools/health') health(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return {
      database: sqlite.pragma('quick_check'),
      journal: sqlite.pragma('journal_mode'),
      node: process.version,
      queue: process.env.REDIS_URL ? 'BullMQ / Redis' : 'Local SQLite worker',
      activeRelease: activeRelease(),
      storage: dataDir,
      version: '0.1.0',
    };
  }
}
