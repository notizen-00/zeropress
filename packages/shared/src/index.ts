import { z } from 'zod';
import {
  coreBlockSchema,
  blockAppearanceSchema,
  walkBlocks,
  validateBlockTree,
  templateIdSchema,
  type CoreBlock,
} from './theme';
export * from './theme';

export const roles = ['administrator', 'designer', 'editor', 'author', 'contributor'] as const;
export const statuses = ['draft', 'pending', 'published', 'scheduled', 'trash'] as const;
export const components = [
  'RichText',
  'Hero',
  'Heading',
  'Paragraph',
  'Image',
  'Quote',
  'Button',
  'Divider',
  'Spacer',
  'ProductGrid',
  'DataTable',
  'Statistics',
  'FAQ',
] as const;
export const safeUrl = z
  .string()
  .max(2048)
  .refine(
    (v) =>
      v === '' ||
      /^https?:\/\//i.test(v) ||
      /^\/(?!\/)/.test(v) ||
      /^#[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(v),
    'Use an http(s) URL, local path or section anchor',
  );
export const legacyBlockProps = {
      RichText: z.object({
        doc: z.object({ type: z.literal('doc'), content: z.array(z.unknown()).optional() }),
      }),
      Hero: z.object({
        title: z.string().max(200),
        description: z.string().max(2000).optional(),
        label: z.string().max(100).optional(),
        url: safeUrl.optional(),
      }),
      Heading: z.object({
        text: z.string().max(1000),
        level: z.number().int().min(1).max(6).default(2),
      }),
      Paragraph: z.object({ text: z.string().max(20000) }),
      Image: z.object({ src: safeUrl, alt: z.string().max(500) }),
      Quote: z.object({ text: z.string().max(5000), author: z.string().max(200).optional() }),
      Button: z.object({ label: z.string().max(100), url: safeUrl }),
      Divider: z.object({}),
      Spacer: z.object({}),
      ProductGrid: z.object({ title: z.string().max(200).optional() }),
      DataTable: z.object({ title: z.string().max(200).optional() }),
      Statistics: z.object({
        items: z
          .array(z.object({ label: z.string().max(100), value: z.string().max(100) }))
          .max(12),
      }),
      FAQ: z.object({
        items: z
          .array(z.object({ question: z.string().max(500), answer: z.string().max(3000) }))
          .max(30),
      }),
};
export const legacyBlockSchema = z
  .object({
    id: z.string().min(1).max(100),
    type: z.enum(components),
    version: z.literal(1),
    props: z.record(z.string(), z.unknown()).default({}),
    appearance: blockAppearanceSchema.optional(),
    binding: z
      .object({ datasetId: z.string(), limit: z.number().int().min(1).max(100).default(12) })
      .optional(),
  })
  .superRefine((block, ctx) => {
    const result = legacyBlockProps[block.type].strict().safeParse(block.props);
    if (!result.success)
      ctx.addIssue({
        code: 'custom',
        message: `Invalid ${block.type} props: ${result.error.issues.map((i) => i.message).join(', ')}`,
      });
    if (block.type === 'RichText' && !validRichText(block.props.doc))
      ctx.addIssue({ code: 'custom', message: 'Invalid rich text document' });
    if (['ProductGrid', 'DataTable'].includes(block.type) && !block.binding)
      ctx.addIssue({ code: 'custom', message: 'Choose a dataset for this block' });
  });
export const blockSchema = z.union([legacyBlockSchema, coreBlockSchema]);
export type LegacyBlock = z.infer<typeof legacyBlockSchema>;

export function validRichText(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object' || depth > 20) return false;
  const node = value as Record<string, any>;
  if (
    ![
      'doc',
      'text',
      'paragraph',
      'heading',
      'bulletList',
      'orderedList',
      'listItem',
      'blockquote',
      'codeBlock',
      'horizontalRule',
      'hardBreak',
      'image',
    ].includes(node.type)
  )
    return false;
  if (node.text !== undefined && (typeof node.text !== 'string' || node.text.length > 100000))
    return false;
  if (node.type === 'heading' && ![1, 2, 3, 4, 5, 6].includes(node.attrs?.level)) return false;
  if (
    node.type === 'image' &&
    (!safeUrl.safeParse(node.attrs?.src).success || typeof node.attrs?.alt !== 'string')
  )
    return false;
  if (
    node.marks &&
    (!Array.isArray(node.marks) ||
      node.marks.some(
        (m: any) =>
          !m ||
          typeof m !== 'object' ||
          !['bold', 'italic', 'strike', 'code', 'link', 'underline'].includes(m.type) ||
          (m.type === 'link' && !safeUrl.safeParse(m.attrs?.href).success),
      ))
  )
    return false;
  return (
    node.content === undefined ||
    (Array.isArray(node.content) &&
      node.content.length <= 5000 &&
      node.content.every((n: unknown) => validRichText(n, depth + 1)))
  );
}

export const contentSchema = z
  .object({
    type: z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,39}$/)
      .default('post'),
    title: z.string().trim().min(1).max(200),
    slug: z
      .string()
      .min(1)
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
    status: z.enum(statuses).default('draft'),
    excerpt: z.string().max(1000).default(''),
    blocks: z.array(blockSchema).max(200).default([]),
    customFields: z.record(z.string(), z.unknown()).default({}),
    featuredImage: safeUrl.default(''),
    template: templateIdSchema.or(z.literal('')).default(''),
    categories: z.array(z.string().max(100)).max(20).default([]),
    tags: z.array(z.string().max(100)).max(50).default([]),
    seoTitle: z.string().max(120).default(''),
    seoDescription: z.string().max(320).default(''),
    parentId: z.string().nullable().default(null),
    scheduledAt: z.string().datetime().nullable().default(null),
    version: z.number().int().positive().optional(),
  })
  .superRefine((content, ctx) => {
    try {
      const ids = new Set<string>();
      for (const block of walkBlocks(content.blocks as CoreBlock[])) {
        if (ids.has(block.id)) throw new Error('Block IDs must be unique');
        ids.add(block.id);
      }
      validateBlockTree(
        content.blocks.filter((block) => block.type.startsWith('core/')) as CoreBlock[],
      );
    } catch (error) {
      ctx.addIssue({ code: 'custom', path: ['blocks'], message: String(error) });
    }
  })
  .refine((v) => v.status !== 'scheduled' || !!v.scheduledAt, {
    message: 'Choose a publication date',
    path: ['scheduledAt'],
  });
export const settingsSchema = z.object({
  title: z.string().trim().min(1).max(100),
  tagline: z.string().max(250),
  url: z.url().refine((v) => /^https?:/.test(v), 'Use an HTTP(S) URL'),
  language: z.enum(['en', 'id']),
  timezone: z
    .string()
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Choose a valid timezone'),
  postsPerPage: z.number().int().min(1).max(100),
  theme: z.string().regex(/^[a-z][a-z0-9-]{0,79}$/),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  description: z.string().max(320),
  indexing: z.boolean(),
  menus: z.array(z.object({ label: z.string().min(1).max(50), url: safeUrl })).max(20),
});
export const pageDefinitionSchema = z.object({
  title: z.string().min(1).max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  excerpt: z.string().max(1000),
  blocks: z.array(blockSchema).min(1).max(40),
});
export type Block = z.infer<typeof blockSchema>;
export type ContentInput = z.infer<typeof contentSchema>;
export type Content = ContentInput & {
  id: string;
  authorId: string;
  author: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};
export type Settings = z.infer<typeof settingsSchema>;
export type User = {
  id: string;
  name: string;
  email: string;
  role: (typeof roles)[number];
  createdAt: string;
};
export type Dataset = {
  id: string;
  name: string;
  columns: string[];
  rows: Record<string, unknown>[];
  createdAt: string;
  version?: number;
  publicColumns?: string[];
  aiColumns?: string[];
};
export type Release = {
  id: string;
  status: string;
  reason: string;
  log: string;
  createdAt: string;
  completedAt: string | null;
  active: boolean;
  pageCount: number;
  snapshot: string;
};
export const themes = [
  {
    id: 'zeropress-default',
    name: 'Evergreen',
    description: 'A fresh start for your next big idea.',
    color: '#0e7663',
    background: '#e7f0ec',
    font: 'sans-serif',
  },
  {
    id: 'zeropress-editorial',
    name: 'The Editorial',
    description: 'Thoughtful typography. Stories that stay.',
    color: '#885936',
    background: '#f0e9df',
    font: 'serif',
  },
  {
    id: 'zeropress-midnight',
    name: 'After Hours',
    description: 'A bold canvas for creative people.',
    color: '#9d9af8',
    background: '#242537',
    font: 'sans-serif',
  },
] as const;
export function themeStyles(settings?: Pick<Settings, 'theme' | 'accent'> | null) {
  const theme = themes.find((t) => t.id === settings?.theme) || themes[0];
  return `--accent:${settings?.accent || theme.color};--surface:${theme.background};font-family:${theme.font};background:${theme.id === 'zeropress-midnight' ? '#191b25' : '#fcfcfa'};color:${theme.id === 'zeropress-midnight' ? '#eeeff5' : '#263930'}`;
}
export function slugify(value: string) {
  return (
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 160) || 'untitled'
  );
}
export function canEdit(user: Pick<User, 'id' | 'role'>, content: Pick<Content, 'authorId'>) {
  return (
    ['administrator', 'designer', 'editor'].includes(user.role) || user.id === content.authorId
  );
}
export function canPublish(user: Pick<User, 'role'>) {
  return user.role !== 'contributor';
}

export const fieldTypes = [
  'text',
  'richtext',
  'number',
  'currency',
  'date',
  'boolean',
  'select',
  'multiselect',
  'media',
  'url',
  'repeater',
  'relationship',
  'json',
] as const;
export type Field = {
  key: string;
  label: string;
  type: (typeof fieldTypes)[number];
  required: boolean;
  public: boolean;
  description: string;
  options: string[];
  relatedType: string;
  fields: Field[];
};
function fieldDefinition(depth: number): z.ZodType<Field> {
  return z
    .object({
      key: z
        .string()
        .regex(/^[a-z][a-z0-9_]{0,39}$/, 'Use a lowercase field key')
        .refine(
          (v) => !['constructor', 'prototype', '__proto__'].includes(v),
          'Reserved field key',
        ),
      label: z.string().trim().min(1).max(100),
      type: z.enum(fieldTypes),
      required: z.boolean().default(false),
      public: z.boolean().default(true),
      description: z.string().max(500).default(''),
      options: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
      relatedType: z.string().max(40).default(''),
      fields:
        depth < 2
          ? z
              .array(fieldDefinition(depth + 1))
              .max(20)
              .default([])
          : z.array(z.never()).max(0).default([]),
    })
    .superRefine((field, ctx) => {
      if (
        ['select', 'multiselect'].includes(field.type) &&
        (!field.options.length || new Set(field.options).size !== field.options.length)
      )
        ctx.addIssue({ code: 'custom', message: 'Choices must be nonempty and unique' });
      if (field.type === 'relationship' && !/^[a-z][a-z0-9-]{0,39}$/.test(field.relatedType))
        ctx.addIssue({ code: 'custom', message: 'Choose the related content type' });
      if (field.type === 'repeater' && !field.fields.length)
        ctx.addIssue({
          code: 'custom',
          message: 'A repeater needs at least one subfield (up to two nested levels)',
        });
      if (new Set(field.fields.map((f) => f.key)).size !== field.fields.length)
        ctx.addIssue({ code: 'custom', message: 'Subfield keys must be unique' });
    });
}
export const fieldDefinitionSchema = fieldDefinition(0);
export const contentTypeSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,39}$/)
      .refine((v) => !['post', 'page'].includes(v), 'Built-in content types cannot be replaced'),
    label: z.string().trim().min(1).max(60),
    singular: z.string().trim().min(1).max(60),
    description: z.string().max(1000).default(''),
    slug: z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,59}$/)
      .refine(
        (v) => !['api', 'uploads', '_app', 'robots', 'sitemap'].includes(v),
        'Reserved route prefix',
      ),
    fields: z.array(fieldDefinitionSchema).max(40).default([]),
    roles: z
      .array(z.enum(roles))
      .min(1)
      .default([...roles]),
    public: z.boolean().default(true),
    hasArchive: z.boolean().default(true),
    archiveTemplate: z.enum(['grid', 'list']).default('grid'),
    singleTemplate: z.enum(['default', 'article', 'landing']).default('article'),
    seoTitle: z.string().max(120).default(''),
    seoDescription: z.string().max(320).default(''),
    indexing: z.boolean().default(true),
    version: z.number().int().positive().optional(),
  })
  .refine(
    (v) => new Set(v.fields.map((f) => f.key)).size === v.fields.length,
    'Field keys must be unique',
  );
export type ContentType = z.infer<typeof contentTypeSchema>;
export function fieldValuesSchema(
  fields: Field[],
  required = true,
): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    let value: z.ZodType;
    switch (field.type) {
      case 'text':
        value = z.string().max(20000);
        break;
      case 'richtext':
        value = z.unknown().refine(validRichText, 'Use a valid rich text document');
        break;
      case 'number':
        value = z.number().finite();
        break;
      case 'currency':
        value = z.object({
          amount: z.number().finite(),
          currency: z.string().regex(/^[A-Z]{3}$/, 'Use a three-letter currency code'),
        });
        break;
      case 'date':
        value = z.iso.date();
        break;
      case 'boolean':
        value = z.boolean();
        break;
      case 'select':
        value = z.enum(field.options as [string, ...string[]]);
        break;
      case 'multiselect':
        value = z
          .array(z.enum(field.options as [string, ...string[]]))
          .max(100)
          .refine((v) => new Set(v).size === v.length, 'Choose each option once');
        break;
      case 'media':
      case 'url':
        value = safeUrl.refine((v) => !!v, 'Choose a URL');
        break;
      case 'relationship':
        value = z.string().min(1).max(100);
        break;
      case 'repeater':
        value = z.array(fieldValuesSchema(field.fields, required)).max(50);
        break;
      case 'json':
        value = z
          .json()
          .refine((v) => JSON.stringify(v).length <= 100000, 'JSON must be smaller than 100 KB');
        break;
    }
    if (required && field.required)
      value = z
        .custom(
          (v) => v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0),
          `${field.label} is required`,
        )
        .pipe(value);
    else value = value.optional();
    shape[field.key] = z.preprocess(
      (v) => (v === '' || (v === null && field.type !== 'json') ? undefined : v),
      value,
    );
  }
  return z.object(shape).strict();
}
export function publicFieldValues(
  fields: Field[],
  values: Record<string, unknown>,
  publicIds?: Set<string>,
): Record<string, unknown> {
  return Object.fromEntries(
    fields
      .filter(
        (f) =>
          f.public &&
          values[f.key] !== undefined &&
          (f.type !== 'relationship' || !publicIds || publicIds.has(String(values[f.key]))),
      )
      .map((f) => [
        f.key,
        f.type === 'repeater' && Array.isArray(values[f.key])
          ? (values[f.key] as Record<string, unknown>[]).map((row) =>
              publicFieldValues(f.fields, row, publicIds),
            )
          : values[f.key],
      ]),
  );
}
export function publicFieldDefinitions(fields: Field[]): Field[] {
  return fields
    .filter((f) => f.public)
    .map((f) => ({ ...f, fields: publicFieldDefinitions(f.fields) }));
}
export const isBuiltinType = (type: string) => type === 'post' || type === 'page';
export const contentAdminBase = (type: string) =>
  type === 'post' ? '/posts' : type === 'page' ? '/pages' : `/content/${type}`;
export const contentAdminPath = (content: Pick<Content, 'type' | 'id'>) =>
  `${contentAdminBase(content.type)}/${content.id}`;
export function contentPath(content: Pick<Content, 'type' | 'slug'>, types: ContentType[] = []) {
  const type = types.find((t) => t.id === content.type);
  return type ? `/${type.slug}/${content.slug}/` : `/${content.slug}/`;
}
