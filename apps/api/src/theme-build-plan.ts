import { createHash } from 'node:crypto';
import { resolveTemplate, type ThemeRenderContext } from '../../../packages/shared/src/theme';
import { publicRoutes } from '../../../packages/shared/src/theme-routing';
import { localTheme } from '../../../themes/local/catalog';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// shortcut: query routes hash the full collection; index subscriptions when planning becomes costly.
export function routeFingerprints(context: ThemeRenderContext, renderer: string) {
  const { content, generatedAt, ...global } = context as ThemeRenderContext & {
    generatedAt?: string;
  };
  // A local Svelte component can read any item in the snapshot on any route.
  const globalHash = hash(localTheme(context.theme?.manifest)
    ? { renderer, ...context }
    : { renderer, ...global });
  return Object.fromEntries(
    publicRoutes(context).map((entry) => {
      let collection = false;
      const seen = new Set<string>();
      const visit = (blocks: readonly any[]) => {
        for (const block of blocks) {
          if (
            [
              'core/post-grid',
              'core/post-list',
              'core/query-loop',
              'core/related-posts',
              'core/pagination',
              'core/search',
            ].includes(block.type)
          )
            collection = true;
          if (
            block.type === 'core/post-content' &&
            Object.keys(entry.item?.customFields || {}).length
          )
            collection = true;
          if (block.children) visit(block.children);
          let key = '',
            reference: readonly any[] | undefined;
          if (block.type === 'core/post-content') {
            key = 'content:' + entry.item?.id;
            reference = entry.item?.blocks;
          }
          if (block.type === 'core/template-part') {
            key = 'part:' + block.props.slug;
            reference = context.theme?.parts[block.props.slug]?.blocks;
          }
          if (block.type === 'core/pattern') {
            key = 'pattern:' + block.props.slug;
            reference = context.theme?.patterns[block.props.slug]?.blocks;
          }
          if (block.type === 'core/widget-area') {
            key = 'widget:' + block.props.name;
            reference = context.theme?.draft.widgets[block.props.name];
          }
          if (key && reference && !seen.has(key)) {
            seen.add(key);
            visit(reference);
          }
        }
      };
      if (context.theme) visit(resolveTemplate(context.theme.templates, entry.route).blocks);
      else collection = true;
      return [
        entry.path,
        hash({ globalHash, entry, ...(collection ? { collection: content } : {}) }),
      ];
    }),
  );
}
