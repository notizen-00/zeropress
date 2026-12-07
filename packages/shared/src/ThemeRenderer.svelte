<script lang="ts">
  import CoreBlocks from './CoreBlocks.svelte';
  import type { Component, Snippet } from 'svelte';
  import type { CoreBlock } from './theme';
  import { localTheme } from '../../../themes/local/catalog';
  import {
    mergeThemeConfig,
    themeVariables,
    walkBlocks,
    themeText,
    type ThemeRenderContext,
    type ThemeTemplate,
  } from './theme';
  import { contentPath } from './index';
  import { queryContent, assertRenderBudget } from './theme-routing';
  import { themeInteractions } from './theme-interactions';
  import { materialThemeCss, materialInteractions } from './material-theme';
  const layouts = import.meta.glob<Component<{
    context: ThemeRenderContext;
    template: ThemeTemplate;
    blocks: Snippet<[CoreBlock[]]>;
    variables: string;
  }>>('../../../themes/local/*/Theme.svelte', { eager: true, import: 'default' });
  let {
    template,
    context,
    scripts = true,
  }: { template: ThemeTemplate; context: ThemeRenderContext; scripts?: boolean } = $props();
  const boundedTemplate = $derived.by(() => {
    assertRenderBudget(context, template.blocks);
    return template;
  });
  const config = $derived(
    context.theme ? mergeThemeConfig(context.theme.config, template.styles || {}) : undefined,
  );
  function needsScripts(
    nodes: any[],
    seen = new Set<string>(),
    types = ['core/data-filter', 'core/search', 'core/tabs', 'core/carousel'],
    item = context.item,
  ): boolean {
    return nodes.some((block) => {
      if (
        types.includes('core/data-filter') &&
        (block.props.interactive ||
          block.props.pagination ||
          (block.type === 'core/custom' && block.props.source))
      )
        return true;
      if (types.includes(block.type) && !(block.type === 'core/search' && block.props.compact))
        return true;
      if (block.type === 'core/query-loop' && block.children?.length) {
        const limit = block.props.limit || context.settings.postsPerPage,
          offset = (block.props.offset || 0) + ((context.page || 1) - 1) * limit;
        return queryContent(context, block.props)
          .slice(offset, offset + limit)
          .some((entry) => needsScripts(block.children, new Set(seen), types, entry));
      }
      if (block.children && needsScripts(block.children, seen, types, item)) return true;
      if (block.type === 'core/post-content') {
        const key = `content:${item?.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return needsScripts(item?.blocks || [], seen, types, item);
      }
      const key = `${block.type}/${block.props.slug || block.props.name || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      if (block.type === 'core/template-part')
        return needsScripts(
          context.theme?.parts[block.props.slug]?.blocks || [],
          seen,
          types,
          item,
        );
      if (block.type === 'core/pattern')
        return needsScripts(
          context.theme?.patterns[block.props.slug]?.blocks || [],
          seen,
          types,
          item,
        );
      if (block.type === 'core/widget-area')
        return needsScripts(
          context.theme?.draft.widgets[block.props.name] || [],
          seen,
          types,
          item,
        );
      return false;
    });
  }
  const interactive = $derived(needsScripts(boundedTemplate.blocks));
  const Layout = $derived.by(() => {
    const local = localTheme(context.theme?.manifest);
    if (!local) return;
    const layout = layouts[`../../../themes/local/${local.id}/Theme.svelte`];
    if (!layout) throw new Error(`Tema ${local.id} memerlukan themes/local/${local.id}/Theme.svelte`);
    return layout;
  });
  const navigation = $derived(needsScripts(boundedTemplate.blocks, new Set(), ['core/navigation']));
  const search = $derived(needsScripts(boundedTemplate.blocks, new Set(), ['core/search']));
  const index = $derived(
    JSON.stringify(
      context.content.map((item) => ({
        title: item.title,
        excerpt: item.excerpt,
        url: contentPath(item, context.contentTypes),
      })),
    ).replace(/</g, '\\u003c'),
  );
</script>

{#if config?.settings.material && config.colorSchemes}{@html `<style data-zp-material-tokens>${materialThemeCss(config)}</style>`}{/if}
{#snippet renderBlocks(nodes: CoreBlock[])}<CoreBlocks blocks={nodes} {context}/>{/snippet}
{#if Layout}
  <Layout {context} template={boundedTemplate} blocks={renderBlocks} variables={config ? themeVariables(config) : ''}/>
{:else}
<div
  class="zp-site"
  data-zp-material={config?.settings.material ? config.settings.material.mode : undefined}
  data-zp-motion={config?.settings.material?.motion ? 'enabled' : undefined}
  style={config ? themeVariables(config) : ''}
>
  {#if config?.settings.material || navigation}<a class="zp-skip" href="#zp-main"
      >{themeText(context, 'skip', 'Skip to content')}</a
    >{/if}
  {#if context.theme?.draft.identity.backgroundImage}<img
      class="zp-background"
      src={context.theme.draft.identity.backgroundImage.startsWith('asset:')
        ? context.theme.assetBase + context.theme.draft.identity.backgroundImage.slice(6)
        : context.theme.draft.identity.backgroundImage}
      alt=""
      width="1600"
      height="600"
    />{/if}
  <CoreBlocks blocks={boundedTemplate.blocks} {context} />
</div>
{/if}
{#if scripts && (config?.settings.material || navigation)}{@html `<script data-zp-material-interactions>${materialInteractions}</script>`}{/if}
{#if scripts && interactive}
  {@html `${search ? `<script type="application/json" data-zp-search-index>${index}</script>` : ''}<script data-zp-interactions>${themeInteractions}</script>`}
{/if}

<style>
  @media (max-width: 767px) {
    :global(html .zp-site .zp-node .zp-posts),
    :global(html .zp-site .zp-node .zp-data-grid),
    :global(html .zp-site .zp-node .zp-gallery),
    :global(html .zp-site .zp-node .grid),
    :global(html .zp-site .zp-node .columns),
    :global(html .zp-site .zp-node .zp-statistics),
    :global(html .zp-site .zp-blocks .zp-grid),
    :global(html .zp-site .zp-blocks .zp-stats) {
      display: grid !important;
      grid-template-columns: minmax(0, 1fr) !important;
    }
    :global(html .zp-site .zp-node .row:not(.header *):not(nav *)) {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
    }
    :global(html .zp-site .zp-node .row:not(.header *):not(nav *) > .zp-node) {
      flex: 0 0 auto !important;
      width: 100% !important;
    }
    :global(html .zp-site .zp-node .grid > *),
    :global(html .zp-site .zp-node .columns > *) {
      grid-column: auto !important;
      grid-row: auto !important;
      min-width: 0;
    }
  }
  .zp-site .zp-skip {
    position: absolute;
    top: -100px;
    left: 16px;
    z-index: 20;
    padding: 16px 24px;
    background: var(--zp-primary);
    color: var(--zp-on-primary);
    border-radius: 24px;
  }
  .zp-skip:focus {
    top: 16px;
  }
  .zp-site {
    min-height: 100vh;
    line-height: 1.65;
    overflow-wrap: anywhere;
  }
  .zp-site :global(.zp-data-controls) {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--zp-spacing-sm);
    margin-block: var(--zp-spacing-md);
  }
  .zp-site :global(.zp-data-controls[hidden]) {
    display: none;
  }
  .zp-site :global(.zp-data-controls label) {
    display: grid;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
  }
  .zp-site :global(.zp-data-controls select),
  .zp-site :global(.zp-data-controls input) {
    min-width: 0;
    max-width: 100%;
  }
  .zp-site :global([data-zp-row][hidden]) {
    display: none !important;
  }
  .zp-site :global(.zp-custom-row) {
    display: contents;
  }
  .zp-site :global(*) {
    box-sizing: border-box;
  }
  .zp-site :global(.zp-node) {
    min-width: 0;
  }
  .zp-site :global([data-zp-body] .zp-blocks > [data-zp-full-section]) {
    width: 100vw !important;
    max-width: none !important;
    margin-inline: calc(50% - 50vw) !important;
  }
  .zp-site :global([data-zp-full-section] > .container) {
    max-width: none;
    width: 100%;
  }
  .zp-site :global([data-zp-body] .zp-blocks > [data-zp-wide-section]) {
    width: min(100vw, var(--zp-wide-width)) !important;
    max-width: none !important;
    margin-inline: calc((100% - min(100vw, var(--zp-wide-width))) / 2) !important;
  }
  .zp-site :global(h1),
  .zp-site :global(h2),
  .zp-site :global(h3),
  .zp-site :global(h4) {
    color: inherit;
    font-family: var(--zp-font-heading);
    line-height: 1.2;
    letter-spacing: -0.025em;
    margin: 0 0 var(--zp-spacing-md);
  }
  .zp-site :global(h1) {
    font-size: var(--zp-block-font-size, var(--zp-font-size-h1));
  }
  .zp-site :global(h2) {
    font-size: var(--zp-block-font-size, var(--zp-font-size-h2));
  }
  .zp-site :global(h3) {
    font-size: var(--zp-block-font-size, var(--zp-font-size-h3));
  }
  .zp-site :global(p) {
    color: inherit;
    line-height: 1.7;
    margin: 0 0 var(--zp-spacing-md);
  }
  .zp-site :global(a) {
    color: var(--zp-color-primary);
    text-underline-offset: 0.18em;
  }
  .zp-site :global(a:hover) {
    text-decoration-thickness: 2px;
  }
  .zp-site :global(:focus-visible) {
    outline: 2px solid var(--zp-color-primary);
    outline-offset: 4px;
  }
  .zp-site :global(img),
  .zp-site :global(video) {
    max-width: 100%;
    height: auto;
    display: block;
    border-radius: var(--zp-radius-medium);
  }
  .zp-site :global(audio) {
    width: 100%;
  }
  .zp-site :global(.zp-chart ol) {
    list-style: none;
    padding: 0;
  }
  .zp-site :global(.zp-chart li) {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 16px;
    margin: 10px 0;
  }
  .zp-site :global(.zp-chart label) {
    display: grid;
    gap: 4px;
  }
  .zp-site :global(meter) {
    width: 100%;
    height: 24px;
    accent-color: var(--zp-color-primary);
  }
  .zp-site :global(.zp-logo) {
    max-width: 160px;
    max-height: 64px;
    object-fit: contain;
  }
  .zp-background {
    width: 100%;
    max-height: 420px;
    object-fit: cover;
  }
  .zp-site :global(figure) {
    margin: 0 0 var(--zp-spacing-lg);
  }
  .zp-site :global(figcaption),
  .zp-site :global(.zp-meta) {
    font-size: var(--zp-font-size-small);
    color: var(--zp-color-secondary);
  }
  .zp-site :global(.zp-layout) {
    gap: var(--zp-spacing-lg);
  }
  .zp-site :global(.container) {
    max-width: var(--zp-block-width, var(--zp-content-width));
    margin: auto;
    padding: var(--zp-spacing-xl) var(--zp-spacing-lg);
  }
  .zp-site :global(.group),
  .zp-site :global(.stack) {
    display: flex;
    flex-direction: column;
  }
  .zp-site :global(.row) {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
  }
  .zp-site :global(.row > .zp-node) {
    flex: 1 1 0;
    min-width: 0;
  }
  .zp-site :global(.grid),
  .zp-site :global(.columns) {
    display: grid;
    grid-template-columns: repeat(var(--zp-columns), minmax(0, 1fr));
  }
  .zp-site :global(.header),
  .zp-site :global(.footer) {
    max-width: var(--zp-wide-width);
    margin: auto;
    padding: var(--zp-spacing-lg);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--zp-spacing-lg);
  }
  .zp-site :global(.header) {
    border-bottom: 1px solid var(--zp-color-border);
  }
  .zp-site :global(.footer) {
    border-top: 1px solid var(--zp-color-border);
    margin-top: var(--zp-spacing-xl);
  }
  .zp-site :global(.footer small) {
    font-size: var(--zp-font-size-small);
  }
  .zp-site :global(.zp-site-title) {
    color: inherit;
    font-size: var(--zp-font-size-large);
    font-weight: 700;
    text-decoration: none;
  }
  .zp-site :global(h1.zp-tagline) {
    font-family: var(--zp-font-heading);
    font-size: var(--zp-font-size-h1);
    line-height: 1.25;
  }
  .zp-site :global(nav ul) {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: var(--zp-spacing-md);
  }
  .zp-site :global(nav li) {
    position: relative;
  }
  .zp-site :global(nav a) {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
  }
  .zp-site :global(nav ul ul) {
    display: none;
    position: absolute;
    min-width: 180px;
    padding: var(--zp-spacing-md);
    background: var(--zp-color-background);
    border: 1px solid var(--zp-color-border);
    border-radius: var(--zp-radius-medium);
    z-index: 2;
  }
  .zp-site :global(nav li:hover > ul),
  .zp-site :global(nav li:focus-within > ul) {
    display: block;
  }
  .zp-site :global(.zp-action:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .zp-site :global(.zp-action:hover:not(:disabled)) {
    filter: brightness(0.94);
  }
  .zp-site :global(.zp-action) {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    padding: var(--zp-spacing-sm) var(--zp-spacing-lg);
    color: var(--zp-button-text);
    background: var(--zp-button-background);
    border: 0;
    border-radius: var(--zp-button-radius);
    text-decoration: none;
    font: inherit;
    cursor: pointer;
  }
  .zp-site :global(.zp-posts) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--zp-spacing-xl) var(--zp-spacing-lg);
  }
  .zp-site :global(.zp-posts a) {
    color: inherit;
    text-decoration: none;
  }
  .zp-site :global(.zp-posts h2) {
    font-size: var(--zp-font-size-h3);
    margin-top: var(--zp-spacing-md);
  }
  .zp-site :global(.zp-posts img) {
    width: 100%;
    aspect-ratio: 1.6;
    object-fit: cover;
  }
  .zp-site :global(.zp-post-list) {
    grid-template-columns: 1fr;
  }
  .zp-site :global(.zp-data-grid) {
    display: grid;
    grid-template-columns: repeat(var(--zp-desktop), minmax(0, 1fr));
    gap: var(--zp-spacing-lg);
  }
  .zp-site :global(.zp-data-card) {
    background: var(--zp-card-background);
    color: var(--zp-card-text);
    border: 1px solid var(--zp-color-border);
    border-radius: var(--zp-card-radius);
    padding: var(--zp-spacing-lg);
  }
  .zp-site :global(.zp-data-card[hidden]) {
    display: none;
  }
  .zp-site :global(.zp-data-card img) {
    width: 100%;
    aspect-ratio: 4/3;
    object-fit: cover;
    margin-bottom: var(--zp-spacing-md);
  }
  .zp-site :global(.zp-gallery) {
    display: grid;
    grid-template-columns: repeat(var(--zp-columns), minmax(0, 1fr));
    gap: var(--zp-spacing-md);
  }
  .zp-site :global(.zp-carousel img) {
    width: 100%;
    object-fit: cover;
  }
  .zp-site :global(.zp-scroll) {
    overflow: auto;
  }
  .zp-site :global(table) {
    width: 100%;
    border-collapse: collapse;
    background: var(--zp-color-background);
    font-size: var(--zp-font-size-body);
  }
  .zp-site :global(th),
  .zp-site :global(td) {
    padding: var(--zp-spacing-sm);
    border-bottom: 1px solid var(--zp-color-border);
    text-align: left;
    color: inherit;
    background: transparent;
  }
  .zp-site :global(tbody tr) {
    background: transparent;
  }
  .zp-site :global(pre) {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--zp-color-muted);
    padding: var(--zp-spacing-md);
  }
  .zp-site :global(blockquote) {
    margin: var(--zp-spacing-lg) 0;
    padding-left: var(--zp-spacing-lg);
    border-left: 3px solid var(--zp-color-primary);
  }
  .zp-site :global(cite) {
    display: block;
    font-size: var(--zp-font-size-small);
  }
  .zp-site :global(hr) {
    border: 0;
    border-top: 1px solid var(--zp-color-border);
  }
  .zp-site :global(.zp-hero-section:not(.zp-dynamic-hero)) {
    max-width: var(--zp-wide-width);
    margin: auto;
    padding: var(--zp-spacing-xl) var(--zp-spacing-lg);
    background: var(--zp-color-muted);
  }
  .zp-site :global(.zp-statistics) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--zp-spacing-xl);
  }
  .zp-site :global(.zp-statistics dd) {
    font-size: var(--zp-font-size-h2);
    margin: 0;
  }
  .zp-site :global(details) {
    border-bottom: 1px solid var(--zp-color-border);
    padding: var(--zp-spacing-md) 0;
  }
  .zp-site :global(summary) {
    cursor: pointer;
    min-height: 44px;
  }
  .zp-site :global(.zp-accordion) {
    display: grid;
    gap: 12px;
    width: 100%;
  }
  .zp-site :global(.zp-accordion-item),
  .zp-site :global(.zp-accordion > details) {
    min-width: 0;
    overflow: clip;
    padding: 0;
    border: 1px solid var(--zp-color-border);
    border-radius: 12px;
    background: var(--zp-color-background);
    transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
  }
  .zp-site :global(.zp-accordion-item:hover),
  .zp-site :global(.zp-accordion > details:hover) {
    border-color: var(--zp-color-primary);
  }
  .zp-site :global(.zp-accordion-item[open]),
  .zp-site :global(.zp-accordion > details[open]) {
    border-color: var(--zp-color-primary);
    box-shadow: 0 8px 24px color-mix(in srgb, var(--zp-color-foreground) 8%, transparent);
  }
  .zp-site :global(.zp-accordion summary) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    min-height: 60px;
    padding: 16px 20px;
    color: var(--zp-color-foreground);
    font-size: var(--zp-font-size-body);
    font-weight: 650;
    line-height: 1.45;
    list-style: none;
    transition: color 180ms ease, background 180ms ease;
  }
  .zp-site :global(.zp-accordion summary::-webkit-details-marker) { display: none; }
  .zp-site :global(.zp-accordion summary::after) {
    content: '';
    display: block;
    flex: 0 0 28px;
    width: 28px;
    height: 28px;
    border: 1px solid var(--zp-color-border);
    border-radius: 50%;
    background-color: transparent;
    background-image: linear-gradient(var(--zp-color-foreground), var(--zp-color-foreground)), linear-gradient(var(--zp-color-foreground), var(--zp-color-foreground));
    background-position: center;
    background-repeat: no-repeat;
    background-size: 10px 1.5px, 1.5px 10px;
    transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease;
  }
  .zp-site :global(.zp-accordion details[open] > summary) {
    color: var(--zp-color-primary);
    background: color-mix(in srgb, var(--zp-color-primary) 6%, var(--zp-color-background));
  }
  .zp-site :global(.zp-accordion details[open] > summary::after) {
    border-color: var(--zp-color-primary);
    background-color: var(--zp-color-primary);
    background-image: linear-gradient(var(--zp-color-background), var(--zp-color-background)), linear-gradient(var(--zp-color-background), var(--zp-color-background));
    transform: rotate(45deg);
  }
  .zp-site :global(.zp-accordion summary:focus-visible) {
    outline: 2px solid var(--zp-color-primary);
    outline-offset: -3px;
    border-radius: 10px;
  }
  .zp-site :global(.zp-accordion-content) {
    padding: 4px 20px 20px;
    color: var(--zp-color-foreground);
    line-height: 1.7;
    animation: zp-accordion-reveal 180ms ease both;
  }
  .zp-site :global(.zp-accordion-content > :first-child) { margin-top: 0; }
  .zp-site :global(.zp-accordion-content > :last-child) { margin-bottom: 0; }
  .zp-site :global(.zp-accordion-content .zp-node + .zp-node) { margin-top: var(--zp-spacing-md); }
  @keyframes zp-accordion-reveal {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @media (prefers-reduced-motion: reduce) {
    .zp-site :global(.zp-accordion-item),
    .zp-site :global(.zp-accordion > details),
    .zp-site :global(.zp-accordion summary),
    .zp-site :global(.zp-accordion summary::after),
    .zp-site :global(.zp-accordion-content) {
      animation: none;
      transition: none;
    }
  }
  .zp-site :global(label) {
    display: flex;
    flex-direction: column;
    gap: var(--zp-spacing-sm);
    font-size: var(--zp-font-size-body);
    color: inherit;
  }
  .zp-site :global(input),
  .zp-site :global(select) {
    font: inherit;
    min-height: 44px;
    color: var(--zp-color-foreground);
    background: var(--zp-color-background);
    border: 1px solid var(--zp-color-secondary);
    border-radius: var(--zp-radius-small);
    padding: var(--zp-spacing-sm);
    width: 100%;
  }
  .zp-site :global(.zp-search),
  .zp-site :global(.zp-pagination),
  .zp-site :global([data-zp-tabs] > nav) {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: var(--zp-spacing-md);
    margin-bottom: var(--zp-spacing-lg);
  }
  .zp-site :global([role='tab'][aria-selected='true']) {
    font-weight: 700;
    text-decoration-thickness: 3px;
  }
  @media (max-width: 900px) {
    .zp-site :global(.zp-data-grid) {
      grid-template-columns: repeat(var(--zp-tablet), minmax(0, 1fr));
    }
  }
  @media (max-width: 600px) {
    .zp-site :global(h1) {
      font-size: min(var(--zp-font-size-h1), 36px);
    }
    .zp-site :global(.zp-data-grid) {
      grid-template-columns: repeat(var(--zp-mobile), minmax(0, 1fr));
    }
    .zp-site :global(.grid),
    .zp-site :global(.columns),
    .zp-site :global(.zp-posts),
    .zp-site :global(.zp-gallery) {
      grid-template-columns: 1fr;
    }
    .zp-site :global(.header),
    .zp-site :global(.footer) {
      align-items: flex-start;
      flex-direction: column;
    }
    .zp-site :global(nav ul ul) {
      position: static;
      display: block;
      border: 0;
      padding: 0 0 0 var(--zp-spacing-md);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .zp-site :global(*) {
      scroll-behavior: auto;
      scroll-snap-type: none;
    }
  }
</style>
