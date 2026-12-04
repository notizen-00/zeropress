import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { db, options, log } from './db';
import { contentPath, type Content } from '../../../packages/shared/src/index';
import { themeUrlSchema } from '../../../packages/shared/src/theme';
import { listContentTypes } from './content-types';
export const redirectRule = z
  .object({
    from: z.string().regex(/^\/(?!\/)[a-z0-9][a-z0-9/_-]*\/$/),
    to: themeUrlSchema.refine((value) => !!value),
    status: z.union([z.literal(301), z.literal(302)]),
  })
  .strict();
export type RedirectRule = z.infer<typeof redirectRule>;
export function redirectSettings(): { revision: number; items: RedirectRule[] } {
  return (
    db.select().from(options).where(eq(options.key, 'redirects')).get()?.value || {
      revision: 1,
      items: [],
    }
  );
}
export function saveRedirects(raw: unknown, revision: number, userId: string) {
  const items = z.array(redirectRule).max(500).parse(raw),
    current = redirectSettings();
  if (current.revision !== revision)
    throw new ConflictException('Redirects changed. Reload before saving.');
  const paths = new Set<string>();
  for (const item of items) {
    if (paths.has(item.from) || item.from === item.to)
      throw new BadRequestException('Redirect paths must be unique and cannot target themselves');
    paths.add(item.from);
    let next = item.to;
    const visited = new Set([item.from]);
    while (next.startsWith('/') && items.some((item) => item.from === next)) {
      if (visited.has(next)) throw new BadRequestException('Redirects cannot contain loops');
      visited.add(next);
      next = items.find((item) => item.from === next)!.to;
    }
  }
  const value = { revision: revision + 1, items };
  db.insert(options)
    .values({ key: 'redirects', value })
    .onConflictDoUpdate({ target: options.key, set: { value } })
    .run();
  log(userId, 'redirects.saved', String(items.length));
  return value;
}
export function publishedRedirects(content: Content[]) {
  const types = listContentTypes(),
    paths = new Set([
      '/',
      ...content.map((item) => contentPath(item, types)),
      ...types.filter((type) => type.public && type.hasArchive).map((type) => `/${type.slug}/`),
      '/search/',
    ]);
  const items = redirectSettings().items.filter((item) => !paths.has(item.from));
  return items.filter((item) => {
    let next = item.to;
    const visited = new Set([item.from]);
    while (next.startsWith('/') && !paths.has(next)) {
      if (visited.has(next)) return false;
      visited.add(next);
      const target = items.find((item) => item.from === next);
      if (!target) return false;
      next = target.to;
    }
    return true;
  });
}
export function redirectContent(previous: Content, next: Content, userId: string) {
  if (previous.slug === next.slug || previous.status !== 'published' || next.status !== 'published')
    return;
  const types = listContentTypes(),
    from = contentPath(previous, types),
    to = contentPath(next, types),
    state = redirectSettings();
  saveRedirects(
    [
      ...state.items.filter((item) => item.from !== from && item.from !== to),
      { from, to, status: 301 },
    ],
    state.revision,
    userId,
  );
}
