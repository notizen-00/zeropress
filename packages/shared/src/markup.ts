import { z } from 'zod';
import { advancedCss,type Advanced } from './builder-advanced';
import {maskCss,type BackgroundMask,type BackgroundGradient} from './background';
export const markupTags = [
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'nav',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'span',
  'strong',
  'em',
  'small',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'br',
  'hr',
  'details',
  'summary',
  'button',
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'g',
  'title',
] as const;
export const markupAttributes = [
  'class',
  'id',
  'title',
  'alt',
  'href',
  'src',
  'width',
  'height',
  'loading',
  'role',
  'aria-label',
  'aria-hidden',
  'aria-describedby',
  'aria-expanded',
  'tabindex',
  'type',
  'viewBox',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'points',
  'xmlns',
  'target',
  'rel',
] as const;
const field = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => !['__proto__', 'constructor', 'prototype'].includes(value));
const fieldValue = z.object({ field, fallback: z.string().max(2000).optional() }).strict();
const value = z.union([
  z.string().max(20000),
  fieldValue,
  z
    .object({
      parts: z
        .array(z.union([z.string().max(2000), fieldValue]))
        .min(1)
        .max(12),
    })
    .strict(),
]);
type MarkupValue = z.infer<typeof value>;
export type MarkupNode = {
  kind: 'text' | 'element' | 'each' | 'if';
  value?: MarkupValue;
  tag?: (typeof markupTags)[number];
  attributes?: Record<string, MarkupValue>;
  children?: MarkupNode[];
  otherwise?: MarkupNode[];
  field?: string;
};
export const markupNodeSchema: z.ZodType<MarkupNode> = z.lazy(() =>
  z
    .object({
      kind: z.enum(['text', 'element', 'each', 'if']),
      value: value.optional(),
      tag: z.enum(markupTags).optional(),
      attributes: z.partialRecord(z.enum(markupAttributes), value).optional(),
      children: z.array(markupNodeSchema).max(100).optional(),
      otherwise: z.array(markupNodeSchema).max(100).optional(),
      field: field.optional(),
    })
    .strict(),
);
const cssProperties = [
  'display',
  'grid-template-columns',
  'grid-template-rows',
  'align-items',
  'justify-content',
  'flex-wrap',
  'flex-direction',
  'gap',
  'padding',
  'padding-inline',
  'padding-block',
  'margin',
  'margin-inline',
  'margin-block',
  'width',
  'height',
  'max-width',
  'min-width',
  'min-height',
  'max-height',
  'color',
  'background',
  'background-color',
  'background-image',
  'background-size',
  'background-position',
  'background-repeat',
  'background-attachment',
  'background-blend-mode',
  'border',
  'border-color',
  'border-radius',
  'font-size',
  'font-weight',
  'font-family',
  'line-height',
  'text-align',
  'text-decoration',
  'object-fit',
  'aspect-ratio',
  'overflow',
  'overflow-x',
  'overflow-y',
  'grid-column',
  'grid-row',
  'grid-auto-flow',
  'grid-auto-rows',
  'align-self',
  'align-content',
  'justify-items',
  'justify-self',
  'place-items',
  'place-content',
  'flex',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'order',
  'row-gap',
  'column-gap',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'border-width',
  'border-style',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-style',
  'border-right-style',
  'border-bottom-style',
  'border-left-style',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'box-shadow',
  'box-sizing',
  'font-style',
  'font-variant-numeric',
  'letter-spacing',
  'text-transform',
  'text-overflow',
  'text-wrap',
  'overflow-wrap',
  'word-break',
  'white-space',
  'text-decoration-color',
  'text-decoration-thickness',
  'text-underline-offset',
  'object-position',
  'vertical-align',
  'list-style',
  'list-style-type',
  'list-style-position',
  'outline',
  'outline-color',
  'outline-width',
  'outline-style',
  'outline-offset',
  'opacity',
  'transform',
  'transform-origin',
  'translate',
  'rotate',
  'scale',
  'transition',
  'transition-property',
  'transition-duration',
  'transition-delay',
  'transition-timing-function',
  'animation',
  'animation-name',
  'animation-duration',
  'animation-delay',
  'animation-timing-function',
  'animation-iteration-count',
  'animation-direction',
  'animation-fill-mode',
  'animation-play-state',
  'position',
  'inset',
  'top',
  'right',
  'bottom',
  'left',
  'isolation',
  'contain',
  'cursor',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'content',
  'text-shadow',
  'filter',
  'backdrop-filter',
];
export const markupDeclarationsSchema = z
  .record(
    z.string().refine((key) => cssProperties.includes(key) || /^--[a-z][a-z0-9-]{0,60}$/.test(key)),
    z
      .string()
      .max(500)
      .regex(/^[a-zA-Z0-9#.,%() +*/_!"'\u0080-\uFFFF-]+$/)
      .refine(
        (value) =>
          !/(?:url|expression|image-set|attr|paint)\s*\(|(?:https?|data|javascript):|infinite/i.test(
            value,
          ),
      ),
  )
  .superRefine((declarations, ctx) => {
    if (
      declarations.position &&
      !['relative', 'absolute', 'static'].includes(declarations.position)
    )
      ctx.addIssue({ code: 'custom', message: 'Use block-local relative or absolute positioning' });
  });
export const markupRulesSchema = z
  .array(
    z
      .object({
        selector: z
          .string()
          .max(300)
          .regex(/^[a-zA-Z0-9_.# :>,+~*()\[\]="'|^$-]+$/)
          .refine((selector) => !/:global|:root|::(?:backdrop|view-transition)/i.test(selector)),
        declarations: markupDeclarationsSchema,
        conditions: z
          .array(
            z
              .object({
                type: z.enum(['media', 'supports']),
                query: z
                  .string()
                  .min(1)
                  .max(200)
                  .regex(/^[a-zA-Z0-9_():.,% /-]+$/)
                  .refine((query) => !/(?:url|image-set|expression)\s*\(/i.test(query)),
              })
              .strict(),
          )
          .max(4)
          .optional(),
      })
      .strict(),
  )
  .max(200);
export const markupKeyframesSchema = z
  .array(
    z
      .object({
        name: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/),
        steps: z
          .array(
            z
              .object({
                selector: z.string().regex(/^(?:(?:from|to|(?:100|\d{1,2})(?:\.\d+)?%)\s*,?\s*)+$/),
                declarations: markupDeclarationsSchema,
              })
              .strict(),
          )
          .max(30),
      })
      .strict(),
  )
  .max(12);
export const markupPropsSchema = z
  .object({
    language: z.enum(['html', 'svelte']),
    sourceCode: z.string().max(100000),
    css: z.string().max(50000),
    scope: z.string().regex(/^zp-custom-[a-f0-9]{16}$/),
    source: z
      .object({ type: z.literal('dataset'), id: z.string().min(1).max(100) })
      .strict()
      .optional(),
    fields: z.array(field).max(100),
    limit: z.number().int().min(1).max(1000).default(1000),
    nodes: z.array(markupNodeSchema).max(100),
    rules: markupRulesSchema,
    keyframes: markupKeyframesSchema.optional(),
  })
  .strict()
  .superRefine((props, ctx) => {
    let count = 0;
    const fields = new Set<string>();
    const walk = (nodes: MarkupNode[], depth: number, insideLoop = false) => {
      if (depth > 12 || count + nodes.length > 500)
        throw new Error('Markup exceeds its tree limit');
      for (const node of nodes) {
        count++;
        if (node.kind === 'each' && insideLoop)
          throw new Error('Nested dataset loops are not supported');
        if (node.kind === 'each' && !props.source)
          throw new Error('Dataset loops must bind approved fields');
        if (node.kind === 'element' && !node.tag) throw new Error('Missing HTML tag');
        if (node.kind === 'if' && !node.field) throw new Error('Missing condition field');
        if (node.field) fields.add(node.field);
        for (const v of [node.value, ...Object.values(node.attributes || {})]) {
          if (v && typeof v === 'object') {
            if ('field' in v) fields.add(v.field);
            else for (const part of v.parts) if (typeof part === 'object') fields.add(part.field);
          }
        }
        walk(node.children || [], depth + 1, insideLoop || node.kind === 'each');
        walk(node.otherwise || [], depth + 1, insideLoop);
      }
    };
    try {
      walk(props.nodes, 0);
      if (fields.size && !props.source) throw new Error('Dataset fields require a source');
      if (
        [...fields].some((name) => !props.fields.includes(name)) ||
        props.fields.some((name) => !fields.has(name))
      )
        throw new Error('Markup field declarations do not match its bindings');
    } catch (error) {
      ctx.addIssue({ code: 'custom', message: (error as Error).message });
    }
  });
const escape = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
export function renderMarkup(input: unknown, rows: Record<string, unknown>[] = []) {
  const props = markupPropsSchema.parse(input);
  let budget = 50000,
    characters = 5_000_000;
  const read = (value: MarkupNode['value'], row: Record<string, unknown>): unknown =>
    typeof value === 'object' && value
      ? 'parts' in value
        ? value.parts.map((part) => String(read(part, row) ?? '')).join('')
        : ((Object.hasOwn(row, value.field) ? row[value.field] : null) ?? value.fallback ?? null)
      : value;
  const render = (nodes: MarkupNode[], row: Record<string, unknown>): string =>
    nodes
      .map((node) => {
        if (--budget < 0) throw new Error('Custom markup render budget exceeded');
        let html = '';
        if (node.kind === 'text') html = escape(read(node.value, row));
        else if (node.kind === 'each')
          html = rows
            .slice(0, props.limit)
            .map(
              (item) =>
                `<div class="zp-custom-row" data-zp-row data-zp-values="${escape(JSON.stringify(Object.fromEntries(props.fields.map((field) => [field, item[field] ?? null]))))}">${render(node.children || [], item)}</div>`,
            )
            .join('');
        else if (node.kind === 'if')
          html = render(
            read({ field: node.field! }, row) ? node.children || [] : node.otherwise || [],
            row,
          );
        else {
          let tag = node.tag;
          const destination = String(
            read(node.attributes?.[tag === 'img' ? 'src' : 'href'], row) || '',
          );
          const validUrl =
            /^(?:https?:\/\/|\/(?!\/)|#)/i.test(destination) &&
            !/[\\\u0000-\u0020]/.test(destination) &&
            !/^\/(?:api|preview)(?:\/|$)/i.test(destination);
          if (
            tag === 'img' &&
            (!validUrl ||
              (typeof node.attributes?.src === 'string' &&
                !/^\/(?:uploads|theme-assets)\//.test(destination)))
          )
            return '';
          if (tag === 'a' && !validUrl) tag = 'span';
          const attributes = Object.entries(node.attributes || {})
            .map(([name, value]) => {
              if (tag === 'span' && ['href', 'target', 'rel'].includes(name)) return '';
              let content = read(value, row);
              if (name === 'tabindex' && !['0', '-1'].includes(String(content))) return '';
              if (['href', 'src'].includes(name)) {
                const url = String(content || '');
                if (
                  !/^(?:https?:\/\/|\/(?!\/)|#)/i.test(url) ||
                  /[\\\u0000-\u0020]/.test(url) ||
                  /^\/(?:api|preview)(?:\/|$)/i.test(url) ||
                  (name === 'src' &&
                    typeof value === 'string' &&
                    !/^\/(?:uploads|theme-assets)\//.test(url))
                )
                  content = '';
              }
              if (['fill', 'stroke'].includes(name) && /url\s*\(|[<>&\\]/i.test(String(content)))
                content = 'none';
              if (name === 'target')
                content = ['_blank', '_self'].includes(String(content)) ? content : '_self';
              if (name === 'rel') content = 'noopener noreferrer';
              if (name === 'type' && tag === 'button') content = 'button';
              return ` ${name}="${escape(content)}"`;
            })
            .join('');
          html =
            `<${tag}${attributes}${tag === 'a' && !node.attributes?.rel ? ' rel="noopener noreferrer"' : ''}>` +
            (['img', 'br', 'hr'].includes(tag!)
              ? ''
              : render(node.children || [], row) + `</${tag}>`);
        }
        characters -= html.length;
        if (characters < 0) throw new Error('Custom markup output exceeds its size limit');
        return html;
      })
      .join('');
  const css = renderMarkupCss(props);
  const controls = props.source
    ? `<div class="zp-data-controls"><label>Search dataset<input type="search" data-zp-row-search></label><label>Sort by<select aria-label="Sort by" data-zp-row-sort><option value="">Original order</option>${props.fields.map((field) => `<option value="${escape(field)}">${escape(field)}</option>`).join('')}</select></label><label>Direction<select aria-label="Direction" data-zp-row-direction><option value="1">Ascending</option><option value="-1">Descending</option></select></label><button type="button" class="zp-action" data-zp-row-previous>Previous</button><button type="button" class="zp-action" data-zp-row-next>Next</button><p aria-live="polite" data-zp-row-status></p></div>`
    : '';
  return `<style>${css}</style><div class="${props.scope}"${props.source ? ' data-zp-dataset="24"' : ''}>${controls}${render(props.nodes, {})}</div>`;
}

type ScopedStyles = {
  backgroundVideo?: string;
  advanced?: Advanced;
  scope: string;
  rules: (z.infer<typeof markupRulesSchema>[number] & { backgroundMedia?: string; backgroundMask?:BackgroundMask|null; gradient?:BackgroundGradient })[];
  keyframes?: z.infer<typeof markupKeyframesSchema>;
};
export function renderBlockCss(appearance: ScopedStyles) {
  return renderMarkupCss(appearance, '.zp-node') +
    (appearance.backgroundVideo ? '.zp-node.'+appearance.scope+'{position:relative;isolation:isolate}.zp-node.'+appearance.scope+' > :not(style):not(.zp-background-video){background-color:transparent!important;background-image:none!important}' : '') +
    (appearance.advanced ? advancedCss('.zp-node.'+appearance.scope,appearance.advanced) : '');
}
export function renderMarkupCss(props: ScopedStyles, wrapper = '') {
  const names = new Map(
    (props.keyframes || []).map((frame) => [frame.name, `${props.scope}-${frame.name}`]),
  );
  const backgroundProperties = new Set([
    'background', 'background-color', 'background-image', 'background-size',
    'background-position', 'background-repeat', 'background-attachment', 'background-blend-mode',
  ]);
  const declarations = (values: Record<string, string>) =>
    Object.entries(values)
      .map(([key, value]) => {
        const resolved = key.startsWith('animation')
          ? value.replace(/[a-zA-Z][\\w-]*/g, (word) => names.get(word) || word)
          : value;
        return key + ':' + resolved + (backgroundProperties.has(key) ? '!important' : '');
      })
      .join(';');
  // Block styles must also work inside custom theme Layout components, which do not
  // necessarily render the default .zp-site wrapper.
  const root = wrapper ? `${wrapper}.${props.scope}` : `.zp-site .${props.scope}`;
  const rules = props.rules
    .map((rule) => {
      const selectors = rule.selector
        .split(/,(?![^()]*\))/)
        .flatMap((selector) => {
          const trimmed = selector.trim();
          return trimmed
            ? [
                `${root} ${trimmed}`,
                ...(/^[.#:[\]]/.test(trimmed) ? [`${root}${trimmed}`] : []),
              ]
            : [root];
        })
        .join(',');
      const values={...rule.declarations};
      if(rule.backgroundMedia) {
        const image=`url("${rule.backgroundMedia}")`,gradient=values['background-image'];
        values['background-image']=gradient&&gradient!=='none'?(rule.gradient?.aboveImage===false?image+', '+gradient:gradient+', '+image):image;
        values['background-size']||='cover';values['background-position']||='center';
      }
      return (rule.conditions || []).reduceRight(
        (css, condition) => `@${condition.type} ${condition.query}{${css}}`,
        `${selectors}{${declarations(values)}}${rule.backgroundMask!==undefined?maskCss(selectors,rule.backgroundMask):''}`,
      );
    })
    .join('');
  const keyframes = (props.keyframes || [])
    .map(
      (frame) =>
        `@keyframes ${names.get(frame.name)}{${frame.steps.map((step) => `${step.selector}{${declarations(step.declarations)}}`).join('')}}`,
    )
    .join('');
  const scope = root;
  return `${scope}{position:relative;isolation:isolate;contain:style}${keyframes}${rules}@media(prefers-reduced-motion:reduce){html:not([data-zpb-editing]) ${scope},html:not([data-zpb-editing]) ${scope} *{animation:none!important;transition:none!important;transform:none!important;translate:none!important;scale:none!important;opacity:1!important;scroll-behavior:auto!important}}`;
}
