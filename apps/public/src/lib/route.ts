import { error } from '@sveltejs/kit';
import { publicRoutes } from '@zeropress/shared/theme-routing';
import { snapshot } from './snapshot';
export function loadPublicRoute(path: string) {
  const data = snapshot(),
    entry = publicRoutes(data).find((entry) => entry.path === `${path.replace(/\/+$/, '')}/`);
  if (!entry) error(404, 'Page not found');
  return { ...data, entry };
}
export function prerenderRoutes() {
  const paths: string[] | undefined = process.env.PRERENDER_ROUTES
    ? JSON.parse(process.env.PRERENDER_ROUTES)
    : undefined;
  return publicRoutes(snapshot()).filter((entry) => !paths || paths.includes(entry.path));
}
