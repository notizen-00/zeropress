import { snapshot } from '$lib/snapshot';
import { publicRoutes } from '@zeropress/shared/theme-routing';
import { loadPublicRoute, prerenderRoutes } from '$lib/route';
export function entries() {
  return prerenderRoutes()
    .filter((entry) => entry.path.split('/').filter(Boolean).length > 2)
    .map((entry) => ({ path: entry.path.slice(1, -1) }));
}
export function load({ params }: { params: { path: string } }) {
  return loadPublicRoute(`/${params.path}/`);
}
