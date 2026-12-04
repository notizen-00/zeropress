import { builtinThemes } from '../../../themes';
import {
  mergeThemeConfig,
  themeIdSchema,
  themeOverridesSchema,
} from '../../../packages/shared/src/theme';
import { parseThemeJson, readThemeZip, themeFiles, validateThemeFiles } from './theme-package';

export async function importThemeDesign(input: Buffer, filename: string, id: string) {
  themeIdSchema.parse(id);
  let archive = filename.toLowerCase().endsWith('.zip')
    ? readThemeZip(input, {
        maxArchive: 10000000,
        maxExpanded: 20000000,
        maxFile: 2000000,
        maxFiles: 256,
        stripRoot: false,
      })
    : new Map([['theme.json', input]]);
  if (!archive.has('theme.json')) {
    const roots = [...archive.keys()].filter((path) => /^[^/]+\/theme\.json$/.test(path));
    if (
      roots.length === 1 &&
      [...archive.keys()].every((path) => path.startsWith(roots[0].split('/')[0] + '/'))
    ) {
      const prefix = roots[0].split('/')[0] + '/';
      archive = new Map([...archive].map(([path, data]) => [path.slice(prefix.length), data]));
    }
  }
  const source = archive.get('theme.json');
  if (!source) throw new Error('Choose a WordPress block theme ZIP or its theme.json');
  const original = parseThemeJson(source, 'theme.json');
  if (
    ![2, 3].includes(original?.version) ||
    !original.settings ||
    typeof original.settings !== 'object' ||
    Array.isArray(original.settings)
  )
    throw new Error('Expected a WordPress theme.json version 2 or 3');
  const theme = structuredClone(builtinThemes[0]);
  theme.manifest = {
    ...theme.manifest,
    id,
    name: id.split('-').join(' '),
    version: '1.0.0',
    author: 'Local import',
    license: 'User-supplied design',
    description: 'Design tokens imported from WordPress theme.json; ZeroPress starter templates.',
  };
  const mapped: string[] = [],
    skipped: string[] = [],
    handled = new Set<string>();
  let config = theme.config;
  const assign = (path: string, section: string, key: string, value: unknown) => {
    const candidate = { settings: { [section]: { [key]: value } } };
    const parsed = themeOverridesSchema.safeParse(candidate);
    if (!parsed.success) {
      skipped.push(path + ': unsupported token value');
      return;
    }
    config = mergeThemeConfig(config, parsed.data);
    handled.add(path);
    mapped.push(path);
  };
  const palettes: Record<string, string> = {
    primary: 'primary',
    accent: 'primary',
    secondary: 'secondary',
    background: 'background',
    base: 'background',
    foreground: 'foreground',
    contrast: 'foreground',
    text: 'foreground',
    muted: 'muted',
    border: 'border',
  };
  if (Array.isArray(original.settings.color?.palette))
    for (const [index, color] of original.settings.color.palette.entries()) {
      const path = `settings.color.palette.${index}`;
      if (!palettes[color?.slug]) {
        skipped.push(path + ': no matching ZeroPress color token');
        continue;
      }
      const value =
        typeof color.color === 'string' && /^#[a-f\d]{3}$/i.test(color.color)
          ? '#' +
            color.color
              .slice(1)
              .split('')
              .map((part: string) => part + part)
              .join('')
          : color.color;
      assign(path, 'colors', palettes[color.slug], value);
    }
  for (const [key, value] of Object.entries({
    contentWidth: original.settings.layout?.contentSize,
    wideWidth: original.settings.layout?.wideSize,
  }))
    if (value !== undefined)
      assign(
        'settings.layout.' + (key === 'contentWidth' ? 'contentSize' : 'wideSize'),
        'layout',
        key,
        value,
      );
  for (const [key, value] of Object.entries(original.styles?.color || {}))
    if (['background', 'text'].includes(key))
      assign('styles.color.' + key, 'colors', key === 'text' ? 'foreground' : 'background', value);
  const sizes: Record<string, string> = {
    small: 'small',
    normal: 'body',
    medium: 'body',
    large: 'large',
    h1: 'h1',
    h2: 'h2',
    h3: 'h3',
  };
  if (Array.isArray(original.settings.typography?.fontSizes))
    for (const [index, size] of original.settings.typography.fontSizes.entries()) {
      const path = 'settings.typography.fontSizes.' + index;
      if (!sizes[size?.slug]) {
        skipped.push(path + ': no matching font-size token');
        continue;
      }
      const candidate = themeOverridesSchema.safeParse({
        settings: { typography: { fontSize: { [sizes[size.slug]]: size.size } } },
      });
      if (!candidate.success) skipped.push(path + ': unsupported size');
      else {
        config = mergeThemeConfig(config, candidate.data);
        handled.add(path);
        mapped.push(path);
      }
    }
  const leaves = (value: any, path = '') => {
    if (handled.has(path)) return;
    if (value && typeof value === 'object')
      for (const [key, item] of Object.entries(value)) leaves(item, path ? path + '.' + key : key);
    else if (
      path &&
      !['version', '$schema'].includes(path) &&
      !skipped.some((item) => item.startsWith(path + ':'))
    )
      skipped.push(path + ': not imported');
  };
  leaves(original);
  for (const path of archive.keys())
    if (path !== 'theme.json') skipped.push(path + ': source file not imported');
  theme.config = config;
  const files = themeFiles(theme);
  const report = {
    format: 'wordpress-theme-json',
    mapped: [...new Set(mapped)],
    skipped: [...new Set(skipped)].slice(0, 200),
    skippedCount: skipped.length,
    templates:
      'ZeroPress starter templates; source templates, PHP, JavaScript, fonts and media are not imported.',
  };
  files.set(
    'README.md',
    Buffer.from(
      `Local design import\n\n${report.templates}\n\nMapped: ${report.mapped.join(', ') || 'none'}\nReview the import report and source license before distribution.\n`,
    ),
  );
  await validateThemeFiles(files);
  return { files, report, manifest: theme.manifest, config: theme.config };
}
