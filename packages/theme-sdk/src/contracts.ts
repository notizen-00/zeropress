import { z } from 'zod';
import { advancedSchema } from '../../shared/src/builder-advanced';
import { validRichText } from '../../shared/src/rich-text';
import {backgroundMaskSchema,gradientSchema} from '../../shared/src/background';
import {
  markupPropsSchema,
  markupRulesSchema,
  markupKeyframesSchema,
} from '../../shared/src/markup';
import type { Content, ContentType, Dataset, Settings } from '../../shared/src/index';

export const themeApiVersion = '1';
export const engineVersion = '0.1.0';
export const themeIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,79}$/)
  .refine((value) => !['constructor', 'prototype'].includes(value), 'Reserved identifier');
export const themeVersionSchema = z
  .string()
  .regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/);
export const themePathSchema = z
  .string()
  .max(200)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_./-]*$/)
  .refine(
    (p) => !p.split('/').some((s) => !s || s === '.' || s === '..'),
    'Use a safe relative file path',
  );
export const themeUrlSchema = z
  .string()
  .max(2048)
  .regex(
    /^(?:$|#[a-zA-Z][a-zA-Z0-9_.:-]{0,159}|[hH][tT][tT][pP][sS]?:\/\/[^\s\\<>"']+|\/(?!\/)[^\s\\<>"']*|asset:assets\/(?:images|fonts)\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|woff2))$/,
    'Use an HTTP(S) URL, local path, section anchor, or a packaged asset',
  )
  .refine(
    (value) => !/^\/(?:api|preview)(?:\/|$)/i.test(value),
    'Private API and preview paths cannot be used by public themes',
  );
export const heroFields = {
  subtitle: z.string().max(500).optional(),
  secondaryLabel: z.string().max(500).optional(),
  secondaryHref: themeUrlSchema.optional(),
  logo: themeUrlSchema.optional(),
  logoAlt: z.string().max(500).optional(),
  image: themeUrlSchema.optional(),
  imageAlt: z.string().max(500).optional(),
  body: z.object({type:z.literal('doc'),content:z.array(z.unknown()).optional()}).refine(validRichText,'Invalid hero rich text').optional(),
  showScrollIcon: z.boolean().optional(),
  scrollTarget: themeUrlSchema.optional(),
};
const color = z.string().regex(/^#[a-f\d]{6}$/i);
const length = z.string().regex(/^(?:0|(?:\d{1,4}(?:\.\d{1,2})?)(?:px|rem|em|%|vh|vw))$/);
const font = z
  .string()
  .min(1)
  .max(150)
  .regex(/^[a-zA-Z0-9 ,"'_-]+$/);
export const templateIdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,159}$/)
  .refine((value) => !['constructor', 'prototype'].includes(value), 'Reserved identifier');
const fontSizeSchema = z
  .object({ small: length, body: length, large: length, h1: length, h2: length, h3: length })
  .strict();
const colorsSchema = z
  .object({
    primary: color,
    secondary: color,
    background: color,
    foreground: color,
    muted: color,
    border: color,
  })
  .strict();
const spacingSchema = z
  .object({ xs: length, sm: length, md: length, lg: length, xl: length })
  .strict();
const radiusSchema = z.object({ small: length, medium: length, large: length }).strict();
const layoutSchema = z.object({ contentWidth: length, wideWidth: length }).strict();
const typographySchema = z
  .object({
    fontFamily: z.object({ body: font, heading: font }).strict(),
    fontSize: fontSizeSchema,
  })
  .strict();
const componentStyle = z
  .object({
    borderRadius: z.enum(['small', 'medium', 'large']),
    background: z.enum(['primary', 'secondary', 'background', 'muted']),
  })
  .strict();
export const materialSettingsSchema = z
  .object({
    seed: color,
    mode: z.enum(['system', 'light', 'dark']),
    density: z.enum(['comfortable', 'compact']),
    corners: z.enum(['expressive', 'rounded', 'square']),
    navigation: z.enum(['drawer', 'wrap']),
    motion: z.boolean(),
  })
  .strict();
export const materialRoles = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'secondary',
  'onSecondary',
  'secondaryContainer',
  'onSecondaryContainer',
  'tertiary',
  'onTertiary',
  'tertiaryContainer',
  'onTertiaryContainer',
  'error',
  'onError',
  'errorContainer',
  'onErrorContainer',
  'surface',
  'onSurface',
  'onSurfaceVariant',
  'surfaceContainerLowest',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'inverseOnSurface',
  'inversePrimary',
  'surfaceTint',
  'shadow',
  'scrim',
] as const;
const materialPaletteSchema = z
  .object(
    Object.fromEntries(materialRoles.map((role) => [role, color])) as Record<
      (typeof materialRoles)[number],
      typeof color
    >,
  )
  .strict();
export const materialSchemesSchema = z
  .object({
    seed: color,
    light: materialPaletteSchema,
    dark: materialPaletteSchema,
  })
  .strict();
export const themeConfigSchema = z
  .object({
    version: z.literal(1),
    settings: z
      .object({
        layout: layoutSchema,
        colors: colorsSchema,
        typography: typographySchema,
        spacing: spacingSchema,
        radius: radiusSchema,
        material: materialSettingsSchema.optional(),
      })
      .strict(),
    styles: z.object({ button: componentStyle, card: componentStyle }).strict(),
    colorSchemes: materialSchemesSchema.optional(),
  })
  .strict();
export const themeOverridesSchema = z
  .object({
    settings: z
      .object({
        layout: layoutSchema.partial().optional(),
        colors: colorsSchema.partial().optional(),
        typography: z
          .object({
            fontFamily: typographySchema.shape.fontFamily.partial().optional(),
            fontSize: fontSizeSchema.partial().optional(),
          })
          .strict()
          .optional(),
        spacing: spacingSchema.partial().optional(),
        radius: radiusSchema.partial().optional(),
        material: materialSettingsSchema.partial().optional(),
      })
      .strict()
      .optional(),
    styles: z
      .object({
        button: componentStyle.partial().optional(),
        card: componentStyle.partial().optional(),
      })
      .strict()
      .optional(),
    colorSchemes: materialSchemesSchema.optional(),
  })
  .strict();
export type ThemeConfig = z.infer<typeof themeConfigSchema>;
export type ThemeOverrides = z.infer<typeof themeOverridesSchema>;
export const coreThemeConfig: ThemeConfig = {
  version: 1,
  settings: {
    layout: { contentWidth: '800px', wideWidth: '1200px' },
    colors: {
      primary: '#b5482c',
      secondary: '#686b61',
      background: '#fdfcf9',
      foreground: '#272b27',
      muted: '#f1efe8',
      border: '#deddd3',
    },
    typography: {
      fontFamily: { body: 'system-ui, sans-serif', heading: 'Georgia, serif' },
      fontSize: { small: '14px', body: '16px', large: '20px', h1: '48px', h2: '36px', h3: '24px' },
    },
    spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '48px' },
    radius: { small: '4px', medium: '8px', large: '14px' },
  },
  styles: {
    button: { borderRadius: 'medium', background: 'primary' },
    card: { borderRadius: 'large', background: 'background' },
  },
};
export function mergeThemeConfig(...layers: unknown[]): ThemeConfig {
  const merge = (base: any, layer: any): any => {
    const result = { ...base };
    for (const [key, value] of Object.entries(layer || {})) {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw new Error('Unsafe configuration key');
      result[key] =
        value && typeof value === 'object' && !Array.isArray(value)
          ? merge(result[key], value)
          : value;
    }
    return result;
  };
  return themeConfigSchema.parse(
    layers.reduce((config, layer) => merge(config, layer), coreThemeConfig),
  );
}
export function themeVariables(config: ThemeConfig): string {
  const { colors, typography, spacing, radius, layout } = themeConfigSchema.parse(config).settings;
  const material = !!config.settings.material && !!config.colorSchemes;
  const roles: Record<string, string> = {
    primary: 'primary',
    secondary: 'secondary',
    background: 'surface',
    foreground: 'on-surface',
    muted: 'surface-container',
    border: 'outline-variant',
  };
  const declarations = [
    ...Object.entries(colors).map(
      ([key, value]) => `--zp-color-${key}:${material ? `var(--zp-${roles[key]})` : value}`,
    ),
    ...Object.entries(colors)
      .filter(([key]) => !material || !['primary', 'secondary'].includes(key))
      .map(
        ([key, value]) =>
          `--zp-on-${key}:${material ? 'var(--zp-on-surface)' : contrastForeground(value)}`,
      ),
    `--zp-button-background:var(--zp-color-${config.styles.button.background})`,
    `--zp-button-text:var(--zp-on-${config.styles.button.background})`,
    `--zp-button-radius:var(--zp-radius-${config.styles.button.borderRadius})`,
    `--zp-card-background:var(--zp-color-${config.styles.card.background})`,
    `--zp-card-text:${material ? `var(--zp-${['primary', 'secondary'].includes(config.styles.card.background) ? `on-${config.styles.card.background}` : 'on-surface'})` : config.styles.card.background === 'background' || config.styles.card.background === 'muted' ? colors.foreground : contrastForeground(colors[config.styles.card.background])}`,
    `--zp-card-radius:var(--zp-radius-${config.styles.card.borderRadius})`,
    ...Object.entries(typography.fontFamily).map(([key, value]) => `--zp-font-${key}:${value}`),
    ...Object.entries(typography.fontSize).map(([key, value]) => `--zp-font-size-${key}:${value}`),
    ...Object.entries(spacing).map(([key, value]) => `--zp-spacing-${key}:${value}`),
    ...Object.entries(radius).map(([key, value]) => `--zp-radius-${key}:${value}`),
    `--zp-radius-md:${radius.medium}`,
    `--zp-radius-lg:${radius.large}`,
    `--zp-content-width:${layout.contentWidth}`,
    `--zp-wide-width:${layout.wideWidth}`,
    `--accent:${material ? 'var(--zp-primary)' : colors.primary}`,
    `--surface:${material ? 'var(--zp-surface-container)' : colors.muted}`,
    `--ink:${material ? 'var(--zp-on-surface)' : colors.foreground}`,
    `font-family:${typography.fontFamily.body}`,
    `font-size:${typography.fontSize.body}`,
    `background:${material ? 'var(--zp-surface)' : colors.background}`,
    `color:${material ? 'var(--zp-on-surface)' : colors.foreground}`,
  ];
  return declarations.join(';');
}
export function contrastForeground(background: string) {
  const channels = background
    .slice(1)
    .match(/.{2}/g)!
    .map((hex) => parseInt(hex, 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
}

export const themeManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: themeIdSchema,
    name: z.string().min(1).max(100),
    version: themeVersionSchema,
    description: z.string().max(1000).default(''),
    author: z.string().min(1).max(100),
    license: z.string().min(1).max(100),
    requires: z
      .object({ zeropress: z.string().min(1).max(100), themeApi: z.literal('1') })
      .strict(),
    type: z.literal('block'),
    parent: z
      .object({ id: themeIdSchema, version: z.string().min(1).max(100) })
      .strict()
      .optional(),
    screenshot: themePathSchema.optional(),
    supports: z
      .object({
        customLogo: z.boolean().default(true),
        customColors: z.boolean().default(true),
        customTypography: z.boolean().default(true),
        customTemplates: z.boolean().default(true),
        siteEditor: z.boolean().default(true),
        styleVariations: z.boolean().default(true),
        childTheme: z.boolean().default(false),
        aiPageBuilder: z.boolean().default(true),
        staticExport: z.boolean().default(true),
      })
      .strict(),
    permissions: z.array(z.never()).max(0).default([]),
    navigationLocations: z.array(themeIdSchema).min(1).max(12),
  })
  .strict();
export type ThemeManifest = z.infer<typeof themeManifestSchema>;
export const themeManifestJsonSchema = z.toJSONSchema(themeManifestSchema, { target: 'draft-7' });

const text = z.string().max(20000);
const short = z.string().max(500);
const empty = z.object({}).strict();
const sourceSchema = z
  .object({ type: z.literal('dataset'), id: z.string().min(1).max(100) })
  .strict();
const mappingSchema = z
  .object({
    title: short.optional(),
    description: short.optional(),
    image: short.optional(),
    price: short.optional(),
    category: short.optional(),
    href: short.optional(),
  })
  .strict();
const responsiveSchema = z
  .object({
    desktop: z.number().int().min(1).max(6),
    tablet: z.number().int().min(1).max(4),
    mobile: z.number().int().min(1).max(2),
  })
  .strict();
const querySchema = z
  .object({
    postType: z.string().max(40).default('post'),
    limit: z.number().int().min(1).max(100).default(12),
    offset: z.number().int().min(0).max(100000).default(0),
    category: short.optional(),
    tag: short.optional(),
    hideEmpty: z.boolean().optional(),
    template: templateIdSchema.optional(),
  })
  .strict();
export type NavigationItem = {
  id: string;
  label: string;
  url: string;
  children?: NavigationItem[];
  icon?: string;
  image?: string;
  mega?: boolean;
  columns?: number;
  description?: string;
};
export const navigationItemSchema: z.ZodType<NavigationItem> = z.lazy(() =>
  z
    .object({
      id: z.string().min(1).max(100),
      label: z.string().min(1).max(100),
      url: themeUrlSchema,
      children: z.array(navigationItemSchema).max(30).optional(),
      icon: z.string().max(12).optional(),
      image: themeUrlSchema.optional(),
      mega: z.boolean().optional(),
      columns: z.number().int().min(2).max(6).optional(),
      description: z.string().max(200).optional(),
    })
    .strict(),
);
export const coreBlockRegistry = {
  'core/heading': {
    title: 'Heading',
    category: 'Text',
    props: z.object({ content: text, level: z.number().int().min(1).max(6).default(2) }).strict(),
    defaults: { content: 'Heading', level: 2 },
  },
  'core/paragraph': {
    title: 'Paragraph',
    category: 'Text',
    props: z.object({ content: text }).strict(),
    defaults: { content: 'Write your text.' },
  },
  'core/list': {
    title: 'List',
    category: 'Text',
    props: z
      .object({ items: z.array(short).max(100), ordered: z.boolean().default(false) })
      .strict(),
    defaults: { items: ['First item'], ordered: false },
  },
  'core/quote': {
    title: 'Quote',
    category: 'Text',
    props: z.object({ content: text, attribution: short.default('') }).strict(),
    defaults: { content: 'Add a quotation.', attribution: '' },
  },
  'core/code': {
    title: 'Code',
    category: 'Text',
    props: z.object({ content: text }).strict(),
    defaults: { content: '' },
  },
  'core/custom': {
    title: 'Custom markup',
    category: 'Design',
    props: markupPropsSchema,
    defaults: {
      language: 'html',
      sourceCode: '',
      css: '',
      scope: 'zp-custom-0000000000000000',
      fields: [],
      limit: 24,
      nodes: [],
      rules: [],
    },
  },
  'core/table': {
    title: 'Table',
    category: 'Text',
    props: z
      .object({ columns: z.array(short).max(30), rows: z.array(z.array(short).max(30)).max(100) })
      .strict(),
    defaults: { columns: ['Column'], rows: [['Value']] },
  },
  'core/image': {
    title: 'Image',
    category: 'Media',
    props: z
      .object({
        src: themeUrlSchema,
        alt: short,
        width: z.number().int().positive().max(20000).default(1200),
        height: z.number().int().positive().max(20000).default(800),
        caption: short.default(''),
        priority: z.boolean().optional(),
      })
      .strict(),
    defaults: { src: '', alt: '', width: 1200, height: 800, caption: '' },
  },
  'core/gallery': {
    title: 'Gallery',
    category: 'Media',
    props: z
      .object({
        images: z.array(z.object({ src: themeUrlSchema, alt: short }).strict()).max(40),
        columns: z.number().int().min(1).max(6).default(3),
      })
      .strict(),
    defaults: { images: [], columns: 3 },
  },
  'core/video': {
    title: 'Video',
    category: 'Media',
    props: z
      .object({ src: themeUrlSchema, title: short, poster: themeUrlSchema.default('') })
      .strict(),
    defaults: { src: '', title: 'Video', poster: '' },
  },
  'core/audio': {
    title: 'Audio',
    category: 'Media',
    props: z.object({ src: themeUrlSchema, title: short }).strict(),
    defaults: { src: '', title: 'Audio' },
  },
  'core/file': {
    title: 'File',
    category: 'Media',
    props: z.object({ href: themeUrlSchema, label: short }).strict(),
    defaults: { href: '', label: 'Download file' },
  },
  'core/embed': {
    title: 'Embed link',
    category: 'Media',
    props: z.object({ href: themeUrlSchema, title: short }).strict(),
    defaults: { href: '', title: 'Open media' },
  },
  'core/container': {
    title: 'Container',
    category: 'Layout',
    props: z
      .object({ tag: z.enum(['section', 'main', 'article', 'div']).default('section') })
      .strict(),
    defaults: { tag: 'section' },
    container: true,
  },
  'core/group': { title: 'Group', category: 'Layout', props: empty, defaults: {}, container: true },
  'core/row': { title: 'Row', category: 'Layout', props: empty, defaults: {}, container: true },
  'core/stack': { title: 'Stack', category: 'Layout', props: empty, defaults: {}, container: true },
  'core/columns': {
    title: 'Columns',
    category: 'Layout',
    props: z.object({ columns: z.number().int().min(1).max(6).default(2) }).strict(),
    defaults: { columns: 2 },
    container: true,
  },
  'core/grid': {
    title: 'Grid',
    category: 'Layout',
    props: z.object({ columns: z.number().int().min(1).max(6).default(3) }).strict(),
    defaults: { columns: 3 },
    container: true,
  },
  'core/button': {
    title: 'Button',
    category: 'Design',
    props: z.object({ label: short, href: themeUrlSchema }).strict(),
    defaults: { label: 'Contact us', href: '/contact/' },
  },
  'core/separator': { title: 'Separator', category: 'Design', props: empty, defaults: {} },
  'core/spacer': {
    title: 'Spacer',
    category: 'Design',
    props: z.object({ size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).default('lg') }).strict(),
    defaults: { size: 'lg' },
  },
  'core/icon': {
    title: 'Icon',
    category: 'Design',
    props: z
      .object({ symbol: z.enum(['arrow', 'check', 'mail', 'location']), label: short })
      .strict(),
    defaults: { symbol: 'arrow', label: 'Continue' },
  },
  'core/site-logo': { title: 'Site logo', category: 'Theme', props: empty, defaults: {} },
  'core/site-title': {
    title: 'Site title',
    category: 'Theme',
    props: z.object({ heading: z.boolean().optional() }).strict(),
    defaults: {},
  },
  'core/site-tagline': {
    title: 'Site tagline',
    category: 'Theme',
    props: z.object({ heading: z.boolean().default(false) }).strict(),
    defaults: { heading: false },
  },
  'core/navigation': {
    title: 'Navigation',
    category: 'Theme',
    props: z
      .object({
        location: themeIdSchema.default('primary'), responsive: z.boolean().optional(),
        builder: z.boolean().optional(),
        items: z.lazy(() => z.array(navigationItemSchema).max(30)).optional(),
        logo: themeUrlSchema.optional(), brand: short.optional(), logoUrl: themeUrlSchema.optional(),
        logoWidth: z.number().min(24).max(500).optional(),
        layout: z.enum(['left','center','right']).optional(),
        floating: z.enum(['none','sticky','floating']).optional(),
        floatTop: z.number().min(0).max(200).optional(),
        floatInset: z.number().min(0).max(120).optional(),
        surfaceColor: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
        shadow: z.enum(['none','soft','strong']).optional(),
        radius: z.number().min(0).max(48).optional(),
        linkStyle: z.enum(['plain','underline','underline-hover','pill','outline']).optional(),
        textColor: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
        activeColor: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
        dropdownColor: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
        dropdownBackground: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
        fontSize: z.number().min(10).max(48).optional(),
        gap: z.number().min(0).max(100).optional(),
      })
      .strict(),
    defaults: { location: 'primary' },
  },
  'core/template-part': {
    title: 'Template part',
    category: 'Theme',
    props: z.object({ slug: themeIdSchema }).strict(),
    defaults: { slug: 'header' },
  },
  'core/header': {
    title: 'Header',
    category: 'Theme',
    props: empty,
    defaults: {},
    container: true,
  },
  'core/footer': {
    title: 'Footer',
    category: 'Theme',
    props: empty,
    defaults: {},
    container: true,
  },
  'core/widget-area': {
    title: 'Widget area',
    category: 'Theme',
    props: z.object({ name: themeIdSchema }).strict(),
    defaults: { name: 'sidebar' },
  },
  'core/post-title': {
    title: 'Post title',
    category: 'Content',
    props: z.object({ level: z.number().int().min(1).max(6).optional() }).strict(),
    defaults: {},
  },
  'core/post-meta': { title: 'Post metadata', category: 'Content', props: empty, defaults: {} },
  'core/post-content': { title: 'Post content', category: 'Content', props: empty, defaults: {} },
  'core/excerpt': { title: 'Excerpt', category: 'Content', props: empty, defaults: {} },
  'core/featured-image': {
    title: 'Featured image',
    category: 'Content',
    props: z.object({ priority: z.boolean().optional() }).strict(),
    defaults: { priority: true },
  },
  'core/related-posts': {
    title: 'Related posts',
    category: 'Content',
    props: querySchema,
    defaults: { postType: 'post', limit: 3, offset: 0 },
  },
  'core/post-grid': {
    title: 'Post grid',
    category: 'Query',
    props: querySchema,
    defaults: { postType: 'post', limit: 12, offset: 0 },
  },
  'core/post-list': {
    title: 'Post list',
    category: 'Query',
    props: querySchema,
    defaults: { postType: 'post', limit: 12, offset: 0 },
  },
  'core/query-loop': {
    title: 'Query loop',
    category: 'Query',
    props: querySchema,
    defaults: { postType: 'post', limit: 12, offset: 0 },
    container: true,
  },
  'core/pagination': { title: 'Pagination', category: 'Query', props: empty, defaults: {} },
  'core/data-table': {
    title: 'Data table',
    category: 'Data',
    props: z
      .object({
        source: sourceSchema,
        interactive: z.boolean().optional(),
        columns: z.array(short).max(100),
        limit: z.number().int().min(1).max(100).default(12),
      })
      .strict(),
    defaults: { source: { type: 'dataset', id: '' }, columns: [], limit: 12 },
  },
  'core/data-grid': {
    title: 'Data grid',
    category: 'Data',
    props: z
      .object({
        source: sourceSchema,
        interactive: z.boolean().optional(),
        pagination: z.boolean().optional(),
        fieldMapping: mappingSchema,
        responsive: responsiveSchema,
        variant: z.enum(['default', 'compact', 'featured', 'directory']).default('default'),
        limit: z.number().int().min(1).max(100).default(12),
        currency: z
          .string()
          .regex(/^[A-Z]{3}$/)
          .default('IDR'),
      })
      .strict(),
    defaults: {
      source: { type: 'dataset', id: '' },
      fieldMapping: {},
      responsive: { desktop: 3, tablet: 2, mobile: 1 },
      variant: 'default',
      limit: 12,
      currency: 'IDR',
    },
  },
  'core/card-grid': {
    title: 'Card grid',
    category: 'Data',
    props: z
      .object({
        source: sourceSchema,
        interactive: z.boolean().optional(),
        pagination: z.boolean().optional(),
        fieldMapping: mappingSchema,
        responsive: responsiveSchema,
        variant: z.enum(['default', 'compact', 'featured', 'directory']).default('default'),
        limit: z.number().int().min(1).max(100).default(12),
        currency: z
          .string()
          .regex(/^[A-Z]{3}$/)
          .default('IDR'),
      })
      .strict(),
    defaults: {
      source: { type: 'dataset', id: '' },
      fieldMapping: {},
      responsive: { desktop: 3, tablet: 2, mobile: 1 },
      variant: 'default',
      limit: 12,
      currency: 'IDR',
    },
  },
  'core/data-filter': {
    title: 'Data filter',
    category: 'Data',
    props: z
      .object({
        datasetId: z.string().min(1).max(100),
        targetBlockId: z.string().min(1).max(100),
        field: short,
      })
      .strict(),
    defaults: { datasetId: '', targetBlockId: '', field: '' },
  },
  'core/statistics': {
    title: 'Statistics',
    category: 'Data',
    props: z
      .object({ items: z.array(z.object({ label: short, value: short }).strict()).max(12) })
      .strict(),
    defaults: { items: [] },
  },
  'core/chart': {
    title: 'Chart',
    category: 'Data',
    props: z
      .object({
        source: sourceSchema,
        labelField: short,
        valueField: short,
        limit: z.number().int().min(1).max(40).default(12),
      })
      .strict(),
    defaults: { source: { type: 'dataset', id: '' }, labelField: '', valueField: '', limit: 12 },
  },
  'core/hero': {
    title: 'Hero',
    category: 'Marketing',
    props: z
      .object({
        ...heroFields,
        title: short,
        description: text.default(''),
        label: short.default(''),
        href: themeUrlSchema.default(''),
      })
      .strict(),
    defaults: {
      title: 'Introduce your work',
      description: 'Describe what you do and who you work with.',
      label: '',
      href: '',
    },
    container: true,
  },
  'core/cta': {
    title: 'Call to action',
    category: 'Marketing',
    props: z
      .object({ title: short, description: text.default(''), label: short, href: themeUrlSchema })
      .strict(),
    defaults: { title: 'Contact us', description: '', label: 'Contact us', href: '/contact/' },
  },
  'core/testimonials': {
    title: 'Testimonials',
    category: 'Marketing',
    props: z
      .object({ items: z.array(z.object({ quote: text, author: short }).strict()).max(20) })
      .strict(),
    defaults: { items: [] },
  },
  'core/pricing': {
    title: 'Pricing',
    category: 'Marketing',
    props: z
      .object({
        items: z
          .array(z.object({ title: short, price: short, description: text }).strict())
          .max(12),
      })
      .strict(),
    defaults: { items: [] },
  },
  'core/faq': {
    title: 'FAQ',
    category: 'Marketing',
    props: z
      .object({ items: z.array(z.object({ question: short, answer: text }).strict()).max(30) })
      .strict(),
    defaults: { items: [] },
  },
  'core/accordion': {
    title: 'Accordion',
    category: 'Interactive',
    props: z
      .object({
        allowMultiple: z.boolean().default(false),
        items: z.array(z.object({ title: short, content: text }).strict()).max(30),
      })
      .strict(),
    defaults: { allowMultiple: false, items: [] },
    container: true,
  },
  'core/accordion-item': {
    title: 'Accordion Item',
    category: 'Interactive',
    props: z.object({ title: short, content: text }).strict(),
    defaults: { title: 'Accordion item', content: '' },
    container: true,
  },
  'core/tabs': {
    title: 'Tabs',
    category: 'Interactive',
    props: z
      .object({ items: z.array(z.object({ title: short, content: text }).strict()).max(12) })
      .strict(),
    defaults: { items: [] },
  },
  'core/search': {
    title: 'Search',
    category: 'Interactive',
    props: z
      .object({ placeholder: short.default('Search this site'), compact: z.boolean().optional() })
      .strict(),
    defaults: { placeholder: 'Search this site' },
  },
  'core/carousel': {
    title: 'Carousel',
    category: 'Interactive',
    props: z
      .object({
        autoplay: z.boolean().default(false),
        interval: z.number().int().min(1000).max(15000).default(5000),
        loop: z.boolean().default(true),
        showArrows: z.boolean().default(true),
        showIndicators: z.boolean().default(true),
        pauseOnHover: z.boolean().default(true),
        height: z.enum(['auto', 'small', 'medium', 'large', 'full']).default('auto'),
        effect: z.enum(['slide', 'fade']).default('slide'),
        images: z.array(z.object({ src: themeUrlSchema, alt: short }).strict()).max(20).optional(),
      })
      .strict(),
    defaults: {
      autoplay: false,
      interval: 5000,
      loop: true,
      showArrows: true,
      showIndicators: true,
      pauseOnHover: true,
      height: 'auto',
      effect: 'slide',
    },
    container: true,
  },
  'core/pattern': {
    title: 'Synced pattern',
    category: 'Theme',
    props: z.object({ slug: themeIdSchema }).strict(),
    defaults: { slug: '' },
  },
} as const;
export type CoreBlockType = keyof typeof coreBlockRegistry;
export const coreBlockTypes = Object.keys(coreBlockRegistry) as [CoreBlockType, ...CoreBlockType[]];
export const blockStyleSchema = z
  .object({
    color: z.enum(['primary', 'secondary', 'foreground', 'background']).optional(),
    background: z.enum(['primary', 'secondary', 'background', 'muted']).optional(),
    padding: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    gap: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    borderRadius: z.enum(['small', 'medium', 'large']).optional(),
    textAlign: z.enum(['left', 'center', 'right']).optional(),
    fontSize: z.enum(['small', 'body', 'large', 'h1', 'h2', 'h3']).optional(),
    width: z.union([
      z.enum(['content', 'wide', 'full']),
      z.string().min(1).max(64).regex(/^(?:auto|min-content|max-content|fit-content(?:\([^)]{1,32}\))?|\d+(?:\.\d+)?(?:px|%|vw|vh|vmin|vmax|dvw|dvh|svw|svh|lvw|lvh|rem|em|ch|ex|cm|mm|in|pt|pc))$/),
    ]).optional(),
  })
  .strict();
export const blockAppearanceSchema = z
  .object({
    scope: z.string().regex(/^zp-custom-[a-f0-9]{16}$/),
    advanced: advancedSchema.optional(),
    backgroundVideo: themeUrlSchema.refine(value => !value || /\.(mp4|webm)(?:[?#]|$)/i.test(value), 'Use an MP4 or WebM video URL').optional(),
    rules: markupRulesSchema.element.extend({
      backgroundMedia: z.string().max(200).regex(/^\/uploads\/[\w-]+\.(?:webp|png|jpe?g|gif|avif|svg)$/i).optional(),
      backgroundMask: backgroundMaskSchema.nullable().optional(),
      gradient: gradientSchema.optional(),
    }).array().max(200),
    keyframes: markupKeyframesSchema.optional(),
  })
  .strict();
export type CoreBlock = {
  id: string;
  type: CoreBlockType;
  version: 1;
  props: Record<string, any>;
  children?: CoreBlock[];
  style?: z.infer<typeof blockStyleSchema>;
  appearance?: z.infer<typeof blockAppearanceSchema>;
  className?: string;
  locked?: boolean;
  binding?: never;
};
export const coreBlockSchema: z.ZodType<CoreBlock> = z.lazy(() =>
  z
    .object({
      id: z.string().min(1).max(100),
      type: z.enum(coreBlockTypes),
      version: z.literal(1).default(1),
      props: z.record(z.string(), z.unknown()).default({}),
      children: z.array(coreBlockSchema).max(100).optional(),
      style: blockStyleSchema.optional(),
      appearance: blockAppearanceSchema.optional(),
      className: z
        .string()
        .max(2048)
        .regex(/^[^\u0000-\u001f\u007f<>]*$/)
        .optional(),
      locked: z.boolean().optional(),
    })
    .strict()
    .superRefine((block, ctx) => {
      const contract = coreBlockRegistry[block.type];
      const props = contract.props.safeParse(block.props);
      if (!props.success)
        for (const issue of props.error.issues)
          ctx.addIssue({ code: 'custom', path: ['props', ...issue.path], message: issue.message });
      if (block.children?.length && !('container' in contract))
        ctx.addIssue({ code: 'custom', message: `${block.type} does not accept child blocks` });
    }),
);
export const coreBlockJsonSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  $ref: '#/definitions/block',
  definitions: {
    appearance: z.toJSONSchema(blockAppearanceSchema, { target: 'draft-7' }),
    block: {
      oneOf: Object.entries(coreBlockRegistry).map(([type, contract]) => ({
        type: 'object',
        additionalProperties: false,
        required: ['id', 'type', ...(!contract.props.safeParse({}).success ? ['props'] : [])],
        properties: {
          id: { type: 'string', minLength: 1, maxLength: 100 },
          type: { const: type },
          version: { const: 1, default: 1 },
          props: {
            $id: `https://schemas.zeropress.local/blocks/${type}/props`,
            ...z.toJSONSchema(contract.props, { target: 'draft-7' }),
          },
          children: {
            type: 'array',
            maxItems: 'container' in contract ? 100 : 0,
            items: { $ref: '#/definitions/block' },
          },
          style: z.toJSONSchema(blockStyleSchema, { target: 'draft-7' }),
          appearance: { $ref: '#/definitions/appearance' },
          className: { type: 'string', maxLength: 2048, pattern: '^[^\\u0000-\\u001f\\u007f<>]*$' },
          locked: { type: 'boolean' },
        },
      })),
    },
  },
};
export function walkBlocks<T extends { id: string; children?: T[] }>(blocks: T[]): T[] {
  const result: T[] = [];
  const visit = (items: T[], depth: number) => {
    if (depth > 12 || result.length + items.length > 500)
      throw new Error('Block tree exceeds 12 levels or 500 blocks');
    for (const block of items) {
      result.push(block);
      if (block.children) visit(block.children, depth + 1);
    }
  };
  visit(blocks, 0);
  return result;
}
export function validateBlockTree(blocks: CoreBlock[]) {
  const nodes = walkBlocks(blocks),
    ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.id)) throw new Error(`Duplicate block ID: ${node.id}`);
    ids.add(node.id);
    coreBlockSchema.parse(node);
  }
  for (const node of nodes)
    if (node.type === 'core/data-filter') {
      const target = nodes.find((b) => b.id === node.props.targetBlockId);
      if (
        !target ||
        !['core/card-grid', 'core/data-grid'].includes(target.type) ||
        target.props.source?.id !== node.props.datasetId ||
        target.props.fieldMapping?.category !== node.props.field
      )
        throw new Error('Data filter must target a grid using the same dataset and category field');
    }
  return blocks;
}
export function newCoreBlock(type: CoreBlockType, id: string): CoreBlock {
  const contract = coreBlockRegistry[type];
  return {
    id,
    type,
    version: 1,
    props: structuredClone(contract.defaults),
    ...('container' in contract ? { children: [] } : {}),
  };
}
export function cloneBlockTree(
  blocks: CoreBlock[],
  createId = () => crypto.randomUUID(),
): CoreBlock[] {
  const copy = structuredClone(blocks),
    ids = new Map(walkBlocks(copy).map((block) => [block.id, createId()]));
  for (const block of walkBlocks(copy)) {
    block.id = ids.get(block.id)!;
    if (block.type === 'core/data-filter' && ids.has(block.props.targetBlockId))
      block.props.targetBlockId = ids.get(block.props.targetBlockId);
  }
  return copy;
}
export function moveBlockTree(
  blocks: CoreBlock[],
  sourceId: string,
  parentId: string | null,
  index: number,
): CoreBlock[] {
  const copy = structuredClone(blocks);
  const locate = (nodes: CoreBlock[]): { nodes: CoreBlock[]; index: number } | undefined => {
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].id === sourceId) return { nodes, index: i };
      const child = nodes[i].children && locate(nodes[i].children!);
      if (child) return child;
    }
  };
  const source = locate(copy);
  if (!source) throw new Error('Block to move was not found');
  if (parentId && walkBlocks([source.nodes[source.index]]).some((node) => node.id === parentId))
    throw new Error('A block cannot be moved into itself');
  const parent = parentId ? walkBlocks(copy).find((node) => node.id === parentId) : undefined;
  if (parentId && (!parent || !('container' in coreBlockRegistry[parent.type])))
    throw new Error('Choose a container for nested blocks');
  const target = parent ? (parent.children ||= []) : copy,
    [node] = source.nodes.splice(source.index, 1);
  target.splice(
    Math.max(
      0,
      Math.min(index - (source.nodes === target && source.index < index ? 1 : 0), target.length),
    ),
    0,
    node,
  );
  validateBlockTree(copy);
  return copy;
}
export const templateSchema = z
  .object({
    id: templateIdSchema,
    name: z.string().min(1).max(100),
    type: z.enum(['template', 'part', 'pattern']),
    blocks: z.array(coreBlockSchema).max(100),
    styles: themeOverridesSchema.optional(),
    synced: z.boolean().default(false),
    locked: z.boolean().default(false),
  })
  .strict();
export type ThemeTemplate = z.infer<typeof templateSchema>;
export function assertDocumentLocks(
  previous: ThemeTemplate,
  next: ThemeTemplate | undefined,
  canUnlock = true,
) {
  const withoutLock = (value: any) => {
    const { locked, ...rest } = value;
    return rest;
  };
  const equal = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
  if (
    previous.locked &&
    (!next || !equal(withoutLock(previous), withoutLock(next)) || (!next.locked && !canUnlock))
  )
    throw new Error(`Unlock ${previous.name} before changing it`);
  const positions = (
    items: CoreBlock[],
    parent = '',
  ): { node: CoreBlock; parent: string; index: number }[] =>
    items.flatMap((node, index) => [
      { node, parent, index },
      ...positions(node.children || [], node.id),
    ]);
  const after = positions(next?.blocks || []);
  for (const before of positions(previous.blocks)) {
    if (!before.node.locked) continue;
    const current = after.find((item) => item.node.id === before.node.id);
    if (
      !current ||
      current.parent !== before.parent ||
      current.index !== before.index ||
      !equal(withoutLock(before.node), withoutLock(current.node)) ||
      (!current.node.locked && !canUnlock)
    )
      throw new Error(`Unlock block ${before.node.id} before editing, moving or removing it`);
  }
}
export type ThemeBundle = {
  lineage?: { id: string; version: string; checksum: string }[];
  assetSources?: Record<string, { id: string; version: string; checksum: string }>;
  manifest: ThemeManifest;
  config: ThemeConfig;
  templates: Record<string, ThemeTemplate>;
  parts: Record<string, ThemeTemplate>;
  patterns: Record<string, ThemeTemplate>;
  variations: Record<string, ThemeOverrides>;
  css?: string;
  assets?: string[];
  locales?: Record<string, Record<string, string>>;
};
export function themeText(context: ThemeRenderContext | undefined, key: string, fallback = key) {
  const language = (context?.settings.language || 'en').toLowerCase();
  const locales = context?.theme?.locales;
  return (
    locales?.[language]?.[key] ??
    locales?.[language.split('-')[0]]?.[key] ??
    locales?.en?.[key] ??
    fallback
  );
}
export function localizeBlockProps(props: Record<string, any>, context?: ThemeRenderContext) {
  const textKeys = new Set([
    'content',
    'title',
    'label',
    'placeholder',
    'attribution',
    'caption',
    'alt',
    'description',
  ]);
  const visit = (value: Record<string, any>): Record<string, any> =>
    Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        textKeys.has(key) && typeof item === 'string' && item.startsWith('i18n:')
          ? themeText(context, item.slice(5), item.slice(5))
          : key === 'items' && Array.isArray(item)
            ? item.map((entry) => (typeof entry === 'object' && entry ? visit(entry) : entry))
            : item,
      ]),
    );
  return visit(props);
}
export const themeIdentitySchema = z
  .object({
    logo: themeUrlSchema.default(''),
    favicon: themeUrlSchema.default(''),
    backgroundImage: themeUrlSchema.default(''),
  })
  .strict();
export const themeDraftSchema = z
  .object({
    overrides: themeOverridesSchema.default({}),
    variation: themeIdSchema.or(z.literal('')).default(''),
    customCss: z.string().max(500000).default(''),
    identity: themeIdentitySchema.default({ logo: '', favicon: '', backgroundImage: '' }),
    templates: z.record(templateIdSchema, templateSchema).default({}),
    parts: z.record(templateIdSchema, templateSchema).default({}),
    patterns: z.record(templateIdSchema, templateSchema).default({}),
    navigations: z.record(themeIdSchema, z.array(navigationItemSchema).max(30)).default({}),
    navigationLocations: z
      .record(themeIdSchema, z.string().min(1).max(100))
      .default({ primary: 'primary', footer: 'footer', mobile: 'primary' }),
    widgets: z.record(themeIdSchema, z.array(coreBlockSchema).max(50)).default({}),
    homepage: z
      .object({
        mode: z.enum(['latest', 'page']).default('latest'),
        pageId: z.string().max(100).default(''),
        postsPageId: z.string().max(100).default(''),
      })
      .strict()
      .default({ mode: 'latest', pageId: '', postsPageId: '' }),
  })
  .strict()
  .superRefine((draft, ctx) => {
    for (const kind of ['templates', 'parts', 'patterns', 'widgets'] as const)
      if (Object.keys(draft[kind]).length > (kind === 'widgets' ? 20 : 100))
        ctx.addIssue({
          code: 'custom',
          path: [kind],
          message: 'Theme draft has too many documents',
        });
    for (const kind of ['templates', 'parts', 'patterns'] as const)
      for (const [key, doc] of Object.entries(draft[kind])) {
        if (
          doc.id !== key ||
          doc.type !==
            ({ templates: 'template', parts: 'part', patterns: 'pattern' } as const)[kind]
        )
          ctx.addIssue({
            code: 'custom',
            path: [kind, key],
            message: 'Document ID and type must match its collection',
          });
      }
    try {
      for (const nodes of Object.values(draft.widgets)) validateBlockTree(nodes);
    } catch (error) {
      ctx.addIssue({ code: 'custom', path: ['widgets'], message: String(error) });
    }
  });
export type ThemeDraft = z.infer<typeof themeDraftSchema>;
export type ThemeSnapshot = ThemeBundle & {
  checksum: string;
  config: ThemeConfig;
  draft: ThemeDraft;
  revision: number;
  assetBase: string;
};
export type ThemeRenderContext = {
  redirects?: { from: string; to: string; status: 301 | 302 }[];
  settings: Settings;
  content: Content[];
  contentTypes: ContentType[];
  datasets: Dataset[];
  generatedAt: string;
  theme?: ThemeSnapshot;
  item?: Content | null;
  title?: string;
  route?: RouteContext;
  page?: number;
  path?: string;
  taxonomies?: { id: string; kind: string; slug: string; name: string }[];
};
export type RouteContext = {
  kind:
    | 'front-page'
    | 'home'
    | 'page'
    | 'single'
    | 'archive'
    | 'category'
    | 'tag'
    | 'author'
    | 'search'
    | '404';
  slug?: string;
  id?: string;
  postType?: string;
  template?: string;
};
export function resolveTemplate(
  templates: Record<string, ThemeTemplate>,
  route: RouteContext,
): ThemeTemplate {
  const { kind, slug, id, postType, template } = route;
  const candidates: Record<RouteContext['kind'], (string | undefined)[]> = {
    'front-page': [
      'front-page',
      ...(postType === 'page'
        ? [template || undefined, slug && `page-${slug}`, id && `page-${id}`, 'page', 'singular']
        : ['home']),
      'index',
    ],
    home: ['home', 'index'],
    page: [
      template || undefined,
      slug && `page-${slug}`,
      id && `page-${id}`,
      'page',
      'singular',
      'index',
    ],
    single: [
      template || undefined,
      slug && postType && `single-${postType}-${slug}`,
      postType && `single-${postType}`,
      'single',
      'singular',
      'index',
    ],
    archive: [postType && `archive-${postType}`, 'archive', 'index'],
    category: [slug && `category-${slug}`, id && `category-${id}`, 'category', 'archive', 'index'],
    tag: [slug && `tag-${slug}`, id && `tag-${id}`, 'tag', 'archive', 'index'],
    author: [slug && `author-${slug}`, id && `author-${id}`, 'author', 'archive', 'index'],
    search: ['search', 'index'],
    '404': ['404', 'index'],
  };
  const selected = candidates[kind].find((key) => key && templates[key]);
  if (!selected) throw new Error('Theme has no index template');
  return templates[selected];
}
export function validateThemeReferences(bundle: ThemeBundle) {
  if (!bundle.templates.index) throw new Error('templates/index.json is required');
  const heights = new Map<string, number>();
  const visit = (doc: ThemeTemplate, ancestors: string[]): number => {
    const key = `${doc.type}/${doc.id}`;
    if (ancestors.includes(key) || ancestors.length > 12)
      throw new Error(`Circular or excessively nested theme reference: ${key}`);
    if (heights.has(key)) return heights.get(key)!;
    let height = 1;
    validateBlockTree(doc.blocks);
    for (const block of walkBlocks(doc.blocks)) {
      const collection =
        block.type === 'core/template-part'
          ? bundle.parts
          : block.type === 'core/pattern'
            ? bundle.patterns
            : undefined;
      if (!collection) continue;
      const next = collection[block.props.slug];
      if (!next) throw new Error(`Missing ${block.type}: ${block.props.slug}`);
      height = Math.max(height, 1 + visit(next, [...ancestors, key]));
    }
    if (height > 12) throw new Error(`Excessively nested theme reference: ${key}`);
    heights.set(key, height);
    return height;
  };
  for (const doc of [
    ...Object.values(bundle.templates),
    ...Object.values(bundle.parts),
    ...Object.values(bundle.patterns),
  ])
    visit(doc, []);
}
export function blockStyle(style?: CoreBlock['style']) {
  if (!style) return '';
  const result: string[] = [];
  if (style.color) result.push(`color:var(--zp-color-${style.color})`);
  if (style.background)
    result.push(
      `background:var(--zp-color-${style.background})`,
      ...(style.color ? [] : [`color:var(--zp-on-${style.background})`]),
    );
  if (style.padding) result.push(`padding:var(--zp-spacing-${style.padding})`);
  if (style.gap) result.push(`gap:var(--zp-spacing-${style.gap})`);
  if (style.borderRadius) result.push(`border-radius:var(--zp-radius-${style.borderRadius})`);
  if (style.textAlign) result.push(`text-align:${style.textAlign}`);
  if (style.fontSize)
    result.push(
      `--zp-block-font-size:var(--zp-font-size-${style.fontSize});font-size:var(--zp-font-size-${style.fontSize})`,
    );
  if (style.width === 'full')
    result.push('width:100%;max-width:none;margin-inline:0');
  else if (style.width === 'content' || style.width === 'wide')
    result.push(`--zp-block-width:var(--zp-${style.width}-width);max-width:var(--zp-block-width);width:100%;margin-inline:auto`);
  else if (style.width)
    result.push(`width:${style.width};max-width:100%;margin-inline:auto`);
  return result.join(';');
}
