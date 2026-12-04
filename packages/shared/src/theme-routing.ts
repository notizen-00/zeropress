import { contentPath, slugify, isBuiltinType, type Content, type Block } from './index';
import {
  resolveTemplate,
  validateThemeReferences,
  walkBlocks,
  coreBlockRegistry,
  themeText,
  type ThemeRenderContext,
  type RouteContext,
  type CoreBlock,
} from './theme';

export type PublicRoute = {
  path: string;
  route: RouteContext;
  item?: Content;
  title: string;
  description: string;
  page?: number;
  indexing?: boolean;
  redirect?: { to: string; status: 301 | 302 };
};
export function queryContent(
  context: ThemeRenderContext,
  props: Record<string, any> = {},
  related = false,
) {
  const type =
    props.postType === 'current' ? context.route?.postType || 'post' : props.postType || 'post';
  let items = context.content.filter((item) => item.type === type);
  if (props.template) items = items.filter((item) => item.template === props.template);
  for (const kind of ['category', 'tag'] as const) {
    const value =
      props[kind] || (context.route?.kind === kind ? context.route.id || context.route.slug : '');
    if (!value) continue;
    const term = context.taxonomies?.find(
      (term) => term.kind === kind && (term.id === value || term.slug === value),
    );
    const slug = slugify(term?.name || value);
    items = items.filter((item) =>
      (kind === 'category' ? item.categories : item.tags).some((name) => slugify(name) === slug),
    );
  }
  if (context.route?.kind === 'author')
    items = items.filter((item) => item.authorId === context.route?.id);
  return related ? items.filter((item) => item.id !== context.item?.id) : items;
}
export function assertRenderBudget(context: ThemeRenderContext, blocks: CoreBlock[]) {
  let remaining = 10000,
    characters = 10_000_000;
  const datasetSizes = new Map<string, number>();
  const visit = (nodes: readonly Block[], item: Content | null | undefined, depth: number) => {
    if (depth > 24) throw new Error('Theme render nesting exceeds 24 levels');
    for (const block of nodes) {
      if (--remaining < 0) throw new Error('Theme render exceeds 10,000 expanded blocks');
      const props = {
        ...(block.type in coreBlockRegistry
          ? coreBlockRegistry[block.type as CoreBlock['type']].defaults
          : {}),
        ...block.props,
      } as Record<string, any>;
      characters -= JSON.stringify(props).length;
      if (block.type === 'core/post-content')
        characters -= JSON.stringify(item?.customFields || {}).length;
      const datasetId =
        ('binding' in block ? block.binding?.datasetId : undefined) ||
        props.source?.id ||
        props.datasetId;
      if (datasetId) {
        if (!datasetSizes.has(datasetId))
          datasetSizes.set(
            datasetId,
            JSON.stringify(context.datasets.find((dataset) => dataset.id === datasetId)?.rows || [])
              .length,
          );
        characters -= datasetSizes.get(datasetId)!;
      }
      if (characters < 0)
        throw new Error('Theme render exceeds its 10 million character data budget');
      const children = 'children' in block ? block.children || [] : [];
      if (block.type === 'core/query-loop' && children.length) {
        const limit = block.props.limit || context.settings.postsPerPage,
          offset = (props.offset || 0) + ((context.page || 1) - 1) * limit;
        for (const entry of queryContent({ ...context, item }, props).slice(offset, offset + limit))
          visit(children, entry, depth + 1);
      } else if (block.type === 'core/post-content') visit(item?.blocks || [], item, depth + 1);
      else if (block.type === 'core/template-part')
        visit(context.theme?.parts[props.slug]?.blocks || [], item, depth + 1);
      else if (block.type === 'core/pattern')
        visit(context.theme?.patterns[props.slug]?.blocks || [], item, depth + 1);
      else if (block.type === 'core/widget-area')
        visit(context.theme?.draft.widgets[props.name] || [], item, depth + 1);
      else if (children.length) visit(children, item, depth + 1);
    }
  };
  visit(blocks, context.item, 0);
}
export function routePageSize(context: ThemeRenderContext, route: RouteContext) {
  const theme = context.theme;
  if (!theme) return context.settings.postsPerPage;
  const find = (nodes: CoreBlock[], depth = 0): number | undefined => {
    if (depth > 24) return undefined;
    for (const node of nodes) {
      if (['core/post-grid', 'core/post-list', 'core/query-loop'].includes(node.type))
        return node.props.limit || context.settings.postsPerPage;
      if (['core/header', 'core/footer'].includes(node.type)) continue;
      const children =
        node.type === 'core/template-part'
          ? theme.parts[node.props.slug]?.blocks
          : node.type === 'core/pattern'
            ? theme.patterns[node.props.slug]?.blocks
            : node.children;
      const size = children && find(children, depth + 1);
      if (size) return size;
    }
  };
  return find(resolveTemplate(theme.templates, route).blocks) || context.settings.postsPerPage;
}
export function publicRoutes(context: ThemeRenderContext): PublicRoute[] {
  const routes: PublicRoute[] = [],
    paths = new Set<string>();
  const add = (entry: PublicRoute) => {
    if (!paths.has(entry.path)) {
      paths.add(entry.path);
      routes.push(entry);
    }
  };
  const home = context.theme?.draft.homepage;
  const homepage =
    home?.mode === 'page'
      ? context.content.find((item) => item.id === home.pageId && item.type === 'page')
      : undefined;
  add({
    path: '/',
    route: {
      kind: 'front-page',
      ...(homepage
        ? { id: homepage.id, slug: homepage.slug, postType: 'page', template: homepage.template }
        : {}),
    },
    item: homepage,
    title: homepage?.seoTitle || homepage?.title || context.settings.title,
    description: homepage?.seoDescription || homepage?.excerpt || context.settings.description,
  });
  for (const item of context.content)
    add({
      path: contentPath(item, context.contentTypes),
      route: {
        kind: item.type === 'page' ? 'page' : 'single',
        id: item.id,
        slug: item.slug,
        postType: item.type,
        template: item.template,
      },
      item,
      title: item.seoTitle || item.title,
      description: item.seoDescription || item.excerpt,
    });
  for (const item of context.content) {
    const blocks = walkBlocks(
      item.blocks.filter((block) => block.type.startsWith('core/')) as CoreBlock[],
    );
    const grids = blocks.filter(
      (block) =>
        ['core/card-grid', 'core/data-grid'].includes(block.type) && block.props.pagination,
    );
    const pages = Math.max(
      1,
      ...grids.map((block) =>
        Math.ceil(
          (context.datasets.find((dataset) => dataset.id === block.props.source?.id)?.rows.length ||
            0) / (block.props.limit || 12),
        ),
      ),
    );
    const entry = routes.find((route) => route.item?.id === item.id)!;
    for (let page = 2; page <= pages; page++)
      add({
        ...entry,
        path: `${entry.path}page/${page}/`,
        page,
        title: `${entry.title} · ${page}`,
      });
  }
  for (const type of context.contentTypes.filter((type) => type.hasArchive))
    add({
      path: `/${type.slug}/`,
      route: { kind: 'archive', slug: type.slug, postType: type.id },
      title: type.seoTitle || type.label,
      description: type.seoDescription || type.description,
      indexing: type.indexing,
    });
  const postsPage = home?.postsPageId
    ? context.content.find((item) => item.id === home.postsPageId && item.type === 'page')
    : undefined;
  if (postsPage) {
    const index = routes.findIndex((route) => route.item?.id === postsPage.id);
    if (index >= 0)
      routes[index] = {
        path: contentPath(postsPage, context.contentTypes),
        route: { kind: 'home' },
        title: postsPage.title,
        description: postsPage.excerpt,
      };
  }
  for (const kind of ['category', 'tag'] as const) {
    const names = new Set(
      context.content.flatMap((item) => (kind === 'category' ? item.categories : item.tags)),
    );
    for (const name of names) {
      const term = context.taxonomies?.find((term) => term.kind === kind && term.name === name),
        slug = term?.slug || slugify(name);
      add({
        path: `/${kind}/${slug}/`,
        route: { kind, slug, id: term?.id || slug, postType: 'post' },
        title: name,
        description: '',
      });
    }
  }
  const authors = new Map(context.content.map((item) => [item.authorId, item.author]));
  const authorSlugs = new Map<string, string>();
  for (const [id, name] of authors) {
    let slug = slugify(name);
    if (authorSlugs.has(slug)) slug += `-${slugify(id).slice(0, 8)}`;
    authorSlugs.set(slug, id);
    add({
      path: `/author/${slug}/`,
      route: { kind: 'author', id, slug, postType: 'post' },
      title: name,
      description: '',
    });
  }
  const archiveRoutes = routes.filter(
    (entry) =>
      ['archive', 'home', 'category', 'tag', 'author'].includes(entry.route.kind) ||
      (entry.path === '/' &&
        !homepage &&
        !!context.theme &&
        walkBlocks(resolveTemplate(context.theme.templates, entry.route).blocks).some(
          (block) => block.type === 'core/pagination',
        )),
  );
  for (const archive of archiveRoutes) {
    const count = queryContent(
        { ...context, route: archive.route },
        { postType: 'current' },
      ).length,
      size = routePageSize(context, archive.route);
    for (let page = 2; page <= Math.ceil(count / size); page++)
      add({
        ...archive,
        path: `${archive.path}page/${page}/`,
        page,
        title: `${archive.title} · ${page}`,
      });
  }
  add({
    path: '/search/',
    route: { kind: 'search' },
    title: themeText(context, 'search.title', 'Search'),
    description: context.settings.description,
    indexing: false,
  });
  add({
    path: '/__zeropress-404/',
    route: { kind: '404' },
    title: themeText(context, 'missing.title', 'Page not found'),
    description: '',
    indexing: false,
  });
  for (const rule of context.redirects || [])
    add({
      path: rule.from,
      route: { kind: 'page' },
      title: 'Page moved',
      description: '',
      indexing: false,
      redirect: { to: rule.to, status: rule.status },
    });
  return routes;
}
export function inspectTheme(context: ThemeRenderContext) {
  const errors: string[] = [],
    warnings: string[] = [],
    fallbacks: { path: string; template: string }[] = [];
  const theme = context.theme;
  if (!theme)
    return { compatible: false, errors: ['Theme snapshot is missing'], warnings, fallbacks };
  try {
    validateThemeReferences(theme);
  } catch (error: any) {
    errors.push(error.message);
  }
  if (!theme.manifest.supports.staticExport)
    errors.push('This theme does not support static export');
  if (
    theme.draft.homepage.mode === 'page' &&
    !context.content.some((item) => item.id === theme.draft.homepage.pageId && item.type === 'page')
  )
    errors.push('The selected homepage must be a published page');
  if (
    theme.draft.homepage.postsPageId &&
    !context.content.some(
      (item) => item.id === theme.draft.homepage.postsPageId && item.type === 'page',
    )
  )
    errors.push('The selected posts page must be a published page');
  if (
    theme.draft.homepage.pageId &&
    theme.draft.homepage.pageId === theme.draft.homepage.postsPageId
  )
    errors.push('Homepage and posts page must be different');
  const legacy = new Set([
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
  ]);
  const expanded = (
    blocks: any[],
    ancestors: string[] = [],
    depth = 0,
    count = { value: 0 },
  ): any[] => {
    if (depth > 24) throw new Error('Expanded templates exceed 24 levels');
    const result: any[] = [];
    for (const block of blocks) {
      if (++count.value > 2000) throw new Error('Expanded template exceeds 2,000 blocks');
      if (!legacy.has(block.type) && !Object.hasOwn(coreBlockRegistry, block.type))
        throw new Error(`Unsupported block: ${block.type}`);
      result.push(block);
      if (block.children) result.push(...expanded(block.children, ancestors, depth + 1, count));
      let reference: CoreBlock[] | undefined,
        key = '';
      if (block.type === 'core/template-part') {
        key = `part:${block.props.slug}`;
        reference = theme.parts[block.props.slug]?.blocks;
      }
      if (block.type === 'core/pattern') {
        key = `pattern:${block.props.slug}`;
        reference = theme.patterns[block.props.slug]?.blocks;
      }
      if (block.type === 'core/widget-area') {
        key = `widget:${block.props.name}`;
        reference = theme.draft.widgets[block.props.name] || [];
      }
      if (key) {
        if (!reference || ancestors.includes(key))
          throw new Error(`Circular or missing reference: ${key}`);
        result.push(...expanded(reference, [...ancestors, key], depth + 1, count));
      }
    }
    return result;
  };
  const checkData = (blocks: any[]) => {
    for (const block of blocks) {
      const datasetId = block.binding?.datasetId || block.props.source?.id || block.props.datasetId;
      if (!datasetId) continue;
      const dataset = context.datasets.find((dataset) => dataset.id === datasetId);
      if (!dataset || !dataset.columns.length) {
        errors.push(`Block ${block.id}: dataset has no approved public columns`);
        continue;
      }
      const fields = [
        ...(block.type === 'core/custom' ? block.props.fields || [] : []),
        ...Object.values(block.props.fieldMapping || {}),
        ...(block.props.columns || []),
        ...['field', 'labelField', 'valueField'].flatMap((key) =>
          block.props[key] ? [block.props[key]] : [],
        ),
      ];
      if (fields.filter(Boolean).some((field) => !dataset.columns.includes(String(field))))
        errors.push(`Block ${block.id}: a mapped field is not approved for publication`);
    }
  };
  try {
    const routes = publicRoutes(context);
    const paths = new Set(routes.map((route) => route.path));
    const checkMenu = (items: import('./theme').NavigationItem[]) => {
      for (const item of items) {
        if (item.url.startsWith('/') && !/^\/(?:uploads|theme-assets)\//.test(item.url)) {
          const pathname =
            new URL(item.url, context.settings.url).pathname.replace(/\/+$/, '') + '/';
          if (!paths.has(pathname)) {
            const message = `Menu destination ${pathname} is not generated by ZeroPress. Publish its page, choose an existing destination, or serve this path separately.`;
            if (!warnings.includes(message)) warnings.push(message);
          }
        }
        if (item.children) checkMenu(item.children);
      }
    };
    for (const items of Object.values(theme.draft.navigations)) checkMenu(items);
    for (const route of routes) {
      if (route.redirect) continue;
      const template = resolveTemplate(theme.templates, route.route),
        blocks = expanded(template.blocks);
      fallbacks.push({ path: route.path, template: template.id });
      if (route.item && !blocks.some((block) => block.type === 'core/post-content'))
        errors.push(`${route.path}: template ${template.id} has no post-content block`);
      checkData(blocks);
    }
    for (const item of context.content) {
      const blocks = expanded(item.blocks);
      if (blocks.some((block) => block.type === 'core/post-content'))
        errors.push(`${item.slug}: content cannot recursively include post-content`);
      checkData(blocks);
    }
  } catch (error: any) {
    errors.push(error.message);
  }
  for (const [location, menu] of Object.entries(theme.draft.navigations))
    if (menu.length && !theme.manifest.navigationLocations.includes(location))
      warnings.push(`Menu location ${location} is not declared by this theme`);
  return {
    compatible: !errors.length,
    errors: [...new Set(errors)],
    warnings,
    fallbacks,
    themeApi: '1',
    preservesContent: true,
    preservesUrls: true,
    coreOwnsSeo: true,
  };
}
