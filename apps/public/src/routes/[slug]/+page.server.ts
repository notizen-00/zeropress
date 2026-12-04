import { snapshot } from '$lib/snapshot';
import { publicRoutes } from '@zeropress/shared/theme-routing';
import { loadPublicRoute, prerenderRoutes } from '$lib/route';
export function entries() {
  return prerenderRoutes()
    .filter((entry) => entry.path.split('/').filter(Boolean).length === 1)
    .map((entry) => ({ slug: entry.path.split('/')[1] }));
}
export function load({ params }: { params: { slug: string } }) {
  return loadPublicRoute(`/${params.slug}/`);
}
