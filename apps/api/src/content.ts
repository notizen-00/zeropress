import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { eq, desc, and } from 'drizzle-orm';
import { db, contents, revisions, users, datasets, id, now, log } from './db';
import {
  canPublish,
  contentSchema,
  type Content,
  type User,
} from '../../../packages/shared/src/index';
import { queueRelease } from './publishing';
import { assertSiteWritable } from './publication';
import { redirectContent } from './redirects';
import { validateContentFields, canAccessContent, listContentTypes } from './content-types';

export function listContent(): Content[] {
  return db
    .select()
    .from(contents)
    .leftJoin(users, eq(contents.authorId, users.id))
    .orderBy(desc(contents.updatedAt))
    .all()
    .map(({ contents: c, users: u }) => ({
      ...c.data,
      customFields: c.data.customFields || {},
      id: c.id,
      authorId: c.authorId,
      author: u?.name || 'Unknown',
      version: c.version,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      publishedAt: c.publishedAt,
    }));
}
export function getContent(contentId: string) {
  const item = listContent().find((c) => c.id === contentId);
  if (!item) throw new NotFoundException('Content not found');
  return item;
}
export function saveContent(user: User, raw: unknown, contentId?: string) {
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success)
    throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
  const input = parsed.data,
    existing = contentId ? getContent(contentId) : undefined;
  if (existing && !canAccessContent(user, existing)) throw new ForbiddenException();
  if (existing && existing.type !== input.type)
    throw new BadRequestException('Content type cannot be changed for an existing item');
  validateContentFields(input, user);
  if (
    ['post', 'page'].includes(input.type) &&
    listContentTypes().some((t) => t.slug === input.slug)
  )
    throw new ConflictException('This permalink is reserved by a content type archive');
  if (input.parentId && input.type !== 'page')
    throw new BadRequestException('Only pages can have a parent page');
  if (!canPublish(user) && ['published', 'scheduled'].includes(input.status))
    throw new ForbiddenException('Contributors must submit content for review');
  if (existing?.status === 'published' && !canPublish(user)) throw new ForbiddenException();
  const datasetIds = new Set(
    db
      .select({ id: datasets.id })
      .from(datasets)
      .all()
      .map((d) => d.id),
  );
  if (input.blocks.some((b) => b.binding && !datasetIds.has(b.binding.datasetId)))
    throw new BadRequestException('A linked dataset is no longer available');
  if (
    input.parentId &&
    (input.parentId === contentId ||
      !listContent().some((c) => c.id === input.parentId && c.type === 'page'))
  )
    throw new BadRequestException('Choose a valid parent page');
  let ancestor = input.parentId;
  const visited = new Set<string>(contentId ? [contentId] : []);
  while (ancestor) {
    if (visited.has(ancestor))
      throw new BadRequestException('Page hierarchy cannot contain cycles');
    visited.add(ancestor);
    ancestor = getContent(ancestor).parentId;
  }
  if (
    input.scheduledAt &&
    input.status === 'scheduled' &&
    Date.parse(input.scheduledAt) <= Date.now()
  )
    throw new BadRequestException('Schedule must be in the future');
  const contentIdValue = contentId || id(),
    date = now(),
    version = (existing?.version || 0) + 1;
  try {
    db.transaction((tx) => {
      assertSiteWritable();
      if (existing) {
        if (input.version !== existing.version)
          throw new ConflictException(
            'This content changed in another session. Reload before saving.',
          );
        const result = tx
          .update(contents)
          .set({
            type: input.type,
            slug: input.slug,
            status: input.status,
            data: input,
            version,
            updatedAt: date,
            publishedAt:
              input.status === 'published' ? existing.publishedAt || date : existing.publishedAt,
          })
          .where(and(eq(contents.id, contentIdValue), eq(contents.version, existing.version)))
          .run();
        if (!result.changes)
          throw new ConflictException(
            'This content changed in another session. Reload before saving.',
          );
      } else
        tx.insert(contents)
          .values({
            id: contentIdValue,
            type: input.type,
            slug: input.slug,
            status: input.status,
            authorId: user.id,
            data: input,
            version,
            createdAt: date,
            updatedAt: date,
            publishedAt: input.status === 'published' ? date : null,
          })
          .run();
      tx.insert(revisions)
        .values({
          id: id(),
          contentId: contentIdValue,
          data: input,
          version,
          createdAt: date,
          autosave: false,
        })
        .run();
      if (existing) redirectContent(existing, { ...existing, ...input }, user.id);
      if (input.status === 'published' || existing?.status === 'published')
        queueRelease(`${input.status === 'published' ? 'Published' : 'Updated'}: ${input.title}`);
      log(user.id, existing ? 'content.updated' : 'content.created', input.title);
    });
  } catch (e: any) {
    if (e.code?.startsWith('SQLITE_CONSTRAINT_UNIQUE'))
      throw new ConflictException('This permalink is already in use');
    throw e;
  }
  return getContent(contentIdValue);
}
