import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import postcss from 'postcss';
import { scopeThemeCss } from '../apps/api/src/theme-css';
import { confinedPath } from '../apps/api/src/fs-path';
import type { ThemeFiles } from '../apps/api/src/theme-package';

export async function compileThemeSource(
  directory: string,
  files: ThemeFiles,
): Promise<ThemeFiles> {
  const source = files.get('src/theme.css');
  if (!source) return files;
  const input = source.toString('utf8');
  const sheet = postcss.parse(input);
  sheet.walkAtRules((rule) => {
    if (
      ![
        'import',
        'theme',
        'utility',
        'custom-variant',
        'variant',
        'apply',
        'layer',
        'media',
        'supports',
        'container',
        'keyframes',
        'property',
        'starting-style',
        'font-face',
      ].includes(rule.name)
    )
      throw new Error('Theme CSS builds cannot load plugins, config code or external sources');
    if (
      rule.name === 'import' &&
      !/^["']tailwindcss["'](?:\s+(?:source\(none\)|important))*$/.test(rule.params)
    )
      throw new Error('Only @import "tailwindcss" is allowed in theme source');
  });
  const candidates = new Set<string>();
  const texts = [...files]
    .filter(([name]) => /\.json$/.test(name) && !name.startsWith('compiled/'))
    .map(([, bytes]) => bytes.toString('utf8'));
  for (const text of texts) {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      continue;
    }
    const scan = (value: unknown) => {
      if (typeof value === 'string') {
        for (const word of value.split(/[\s"'<>`]+/)) if (word.length <= 300) candidates.add(word);
      } else if (Array.isArray(value)) value.forEach(scan);
      else if (value && typeof value === 'object')
        for (const [key, entry] of Object.entries(value)) {
          if (['class', 'className'].includes(key) && typeof entry === 'string')
            entry.split(/\s+/).forEach((token) => candidates.add(token));
          else scan(entry);
        }
    };
    scan(json);
  }
  const output = new Map(files);
  // Resolve only the engine's installed Tailwind; theme directories cannot supply executable modules.
  const result = await compile(
    input.replace(
      /@import\s+(["'])tailwindcss\1(?:\s+(?:source\(none\)|important))*\s*;/g,
      '@import "tailwindcss" source(none) important;',
    ),
    { base: resolve(__dirname, '..'), onDependency: () => {} },
  );
  output.set(
    'assets/css/tailwind.css',
    Buffer.from(scopeThemeCss(optimize(result.build([...candidates]), { minify: false }).code)),
  );
  for (const name of output.keys())
    if (name.startsWith('src/') || name.startsWith('compiled/')) output.delete(name);
  return output;
}

export function readThemeDirectory(directory: string): ThemeFiles {
  const root = resolve(directory),
    files: ThemeFiles = new Map();
  if (lstatSync(root).isSymbolicLink()) throw new Error('Symbolic links are not theme packages');
  let expanded = 0;
  const visit = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (['compiled', 'node_modules', '.git'].includes(entry.name)) continue;
      if (/\.md$/i.test(entry.name) && entry.name !== 'README.md') continue;
      const file = confinedPath(root, relative(root, resolve(path, entry.name)));
      if (entry.isSymbolicLink()) throw new Error('Symbolic links are not allowed in themes');
      if (entry.isDirectory()) visit(file);
      else {
        const size = lstatSync(file).size;
        expanded += size;
        if (!entry.isFile() || files.size >= 256 || size > 2_000_000 || expanded > 20_000_000)
          throw new Error('Theme directory exceeds package limits');
        files.set(relative(root, file).replaceAll('\\', '/'), readFileSync(file));
      }
    }
  };
  visit(root);
  return files;
}
