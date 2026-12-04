import { snapshot } from '$lib/snapshot';
import { publicRoutes } from '@zeropress/shared/theme-routing';
import { loadPublicRoute, prerenderRoutes } from '$lib/route';
export function entries() {
  return prerenderRoutes()
    .filter((entry) => entry.path.split('/').filter(Boolean).length === 2)
    .map((entry) => ({ collection: entry.path.split('/')[1], slug: entry.path.split('/')[2] }));
}
export function load({ params }: { params: { collection: string; slug: string } }) {
  return loadPublicRoute(`/${params.collection}/${params.slug}/`);
}
