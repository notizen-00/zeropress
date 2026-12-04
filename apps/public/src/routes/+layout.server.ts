import { snapshot } from '$lib/snapshot';
export const prerender = true;
export const csr = false;
export const trailingSlash = 'always';
export function load() {
  return snapshot();
}
