import { snapshot } from '$lib/snapshot';
import { contentPath } from '@zeropress/shared';
export const prerender = true;
export const trailingSlash = 'never';
export function GET() {
  const data = snapshot(),
    xml = (value: string) =>
      value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
  const base = data.settings.url.replace(/\/$/, '');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${xml(data.settings.title)}</title><link>${xml(base)}</link><description>${xml(data.settings.description)}</description>${data.content
      .filter((item) => item.type === 'post')
      .map(
        (item) =>
          `<item><title>${xml(item.title)}</title><link>${xml(base + contentPath(item, data.contentTypes))}</link><guid>${xml(base + contentPath(item, data.contentTypes))}</guid><description>${xml(item.excerpt)}</description><pubDate>${new Date(item.publishedAt || item.createdAt).toUTCString()}</pubDate></item>`,
      )
      .join('')}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
}
