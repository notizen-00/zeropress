import { resolve, relative, isAbsolute } from 'node:path';
export function confinedPath(root: string, ...parts: string[]) {
  const directory = resolve(root),
    target = resolve(directory, ...parts),
    subpath = relative(directory, target);
  if (!subpath || subpath.startsWith('..') || isAbsolute(subpath))
    throw new Error('Filesystem target is outside its storage directory');
  return target;
}
