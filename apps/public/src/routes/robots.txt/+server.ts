import { snapshot } from '$lib/snapshot';
export const prerender = true;
export const trailingSlash = 'never';
export function GET() {
  const s = snapshot();
  return new Response(
    `User-agent: *\n${s.settings.indexing ? 'Allow: /' : 'Disallow: /'}\nSitemap: ${s.settings.url.replace(/\/$/, '')}/sitemap.xml\n`,
    { headers: { 'Content-Type': 'text/plain' } },
  );
}
