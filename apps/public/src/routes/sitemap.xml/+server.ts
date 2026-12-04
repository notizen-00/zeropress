import { snapshot } from '$lib/snapshot';
import { publicRoutes } from '@zeropress/shared/theme-routing';
export const prerender = true;
export const trailingSlash = 'never';
const escape = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export function GET() {
  const s = snapshot(),
    url = s.settings.url.replace(/\/$/, '');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${
      s.settings.indexing
        ? publicRoutes(s)
            .filter(
              (route) =>
                route.indexing !== false &&
                (!route.item ||
                  ['post', 'page'].includes(route.item.type) ||
                  s.contentTypes.find((type) => type.id === route.item!.type)?.indexing),
            )
            .map(
              (route) =>
                `<url><loc>${escape(url + route.path)}</loc>${route.item ? `<lastmod>${escape(route.item.updatedAt)}</lastmod>` : ''}</url>`,
            )
            .join('')
        : ''
    }</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
