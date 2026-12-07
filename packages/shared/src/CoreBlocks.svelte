<script lang="ts">
  import {
    coreBlockRegistry,
    blockStyle,
    type CoreBlock,
    type ThemeRenderContext,
    type NavigationItem,
    themeUrlSchema,
  } from './theme';
  import { contentPath, slugify, type Dataset } from './index';
  import CoreBlocks from './CoreBlocks.svelte';
  import CarouselRenderer from './CarouselRenderer.svelte';
  import BlockRenderer from './BlockRenderer.svelte';
  import CustomFieldValues from './CustomFieldValues.svelte';
  import PublicNavigation from './PublicNavigation.svelte';
  import BackgroundVideo from './BackgroundVideo.svelte';
  import HeroRenderer from './HeroRenderer.svelte';
  import { queryContent, routePageSize } from './theme-routing';
  import { localizeBlockProps, themeText } from './theme';
  import { renderMarkup, renderBlockCss } from './markup';
  let {
    blocks,
    context,
    datasets = [],
    depth = 0,
    scope = 'site',
  }: {
    blocks: CoreBlock[];
    context?: ThemeRenderContext;
    datasets?: Dataset[];
    depth?: number;
    scope?: string;
  } = $props();
  const text = (value: unknown) =>
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  const url = (value: unknown) => {
    const input = String(value || '');
    if (input.startsWith('asset:assets/'))
      return (context?.theme?.assetBase || '') + input.slice(6);
    return /^https?:\/\//i.test(input) ||
      /^\/(?!\/)/.test(input) ||
      /^#[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(input)
      ? input
      : '#';
  };
  const usableUrl = (value: unknown) =>
    typeof value === 'string' && !!value && themeUrlSchema.safeParse(value).success;
  const date = (value: string) =>
    new Date(value).toLocaleDateString(context?.settings.language || 'en', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: context?.settings.timezone || 'UTC',
    });
  function richMenu(items:NavigationItem[]):boolean{
    return items.some(item=>item.mega||item.icon||item.image||item.description||richMenu(item.children||[]));
  }
  function query(props: Record<string, any>, related = false) {
    const limit = props.limit || context?.settings.postsPerPage || 12,
      offset = (props.offset || 0) + ((context?.page || 1) - 1) * limit;
    return (context ? queryContent(context, props, related) : []).slice(offset, offset + limit);
  }
</script>

{#snippet menu(items: NavigationItem[])}
  <ul>
    {#each items as item (item.id)}<li>
        <a href={url(item.url)}
          >{item.label.startsWith('i18n:')
            ? themeText(context, item.label.slice(5))
            : item.label}</a
        >{#if item.children?.length}{@render menu(item.children)}{/if}
      </li>{/each}
  </ul>
{/snippet}
{#snippet renderNodes(nodes: CoreBlock[], level: number, key: string)}
  {#if level > 24}<p data-zp-error="nesting">Theme nesting exceeds its rendering limit.</p>
  {:else}{#each nodes as block (block.id)}
      {@const p = localizeBlockProps(
        { ...coreBlockRegistry[block.type].defaults, ...block.props },
        context,
      )}
      {@const dataset = (context?.datasets || datasets).find(
        (item) => item.id === (p.source?.id || p.datasetId),
      )}
      {@const semanticClass = [
        'core/container',
        'core/group',
        'core/row',
        'core/stack',
        'core/columns',
        'core/grid',
        'core/header',
        'core/footer',
        'core/heading',
        'core/paragraph',
        'core/button',
        'core/card-grid',
        'core/data-grid',
      ].includes(block.type)}
      <div
        class={`zp-node ${block.appearance?.scope || ''} ${semanticClass ? '' : block.className || ''}`}
        data-zp-block={block.id}
        data-zp-reference={['core/template-part','core/pattern','core/widget-area','core/post-content'].includes(block.type) ? '' : undefined}
        data-zp-full-section={block.type === 'core/container' && block.style?.width === 'full' ? '' : undefined}
        data-zp-wide-section={block.type === 'core/container' && block.style?.width === 'wide' ? '' : undefined}
        data-zp-body={block.type === 'core/post-content' ? '' : undefined}
        data-zp-dataset={p.interactive || p.pagination ? p.limit || 12 : undefined}
        style={blockStyle(block.style)}
      >
        {#if block.appearance}{@html `<style>${renderBlockCss(block.appearance)}</style>`}{/if}
        {#if (p.interactive || p.pagination) && dataset}<div class="zp-data-controls" hidden>
            <label
              >{themeText(
                context,
                p.pagination ? 'dataset.searchPage' : 'dataset.search',
                p.pagination ? 'Search this page' : 'Search dataset',
              )}<input type="search" data-zp-row-search /></label
            ><label
              >{themeText(context, 'dataset.sort', 'Sort by')}<select
                data-zp-row-sort
                aria-label={themeText(context, 'dataset.sort', 'Sort by')}
                ><option value="">{themeText(context, 'dataset.original', 'Original order')}</option
                >{#each dataset.columns as column}<option value={column}>{column}</option
                  >{/each}</select
              ></label
            ><label
              >{themeText(context, 'dataset.direction', 'Direction')}<select
                data-zp-row-direction
                aria-label={themeText(context, 'dataset.direction', 'Direction')}
                ><option value="1">{themeText(context, 'dataset.ascending', 'Ascending')}</option
                ><option value="-1">{themeText(context, 'dataset.descending', 'Descending')}</option
                ></select
              ></label
            ><button type="button" class="zp-action" data-zp-row-previous hidden={p.pagination}
              >{themeText(context, 'pagination.previous', 'Previous')}</button
            ><button type="button" class="zp-action" data-zp-row-next hidden={p.pagination}
              >{themeText(context, 'pagination.next', 'Next')}</button
            >
            <p
              aria-live="polite"
              data-zp-row-status
              data-zp-results-label={context?.theme?.config.settings.material
                ? themeText(context, 'search.results', 'results')
                : undefined}
            ></p>
            {#if p.pagination && p.fieldMapping?.category}<label
                >{themeText(context, 'dataset.unitPage', 'Unit on this page')}<select
                  data-zp-page-category
                  aria-label={themeText(context, 'dataset.unitPage', 'Unit on this page')}
                  ><option value=""
                    >{themeText(context, 'dataset.allUnits', 'All units on this page')}</option
                  >{#each [...new Set(dataset.rows
                        .slice(((context?.page || 1) - 1) * p.limit, (context?.page || 1) * p.limit)
                        .map( (row) => text(row[p.fieldMapping.category]), ))] as value}{#if value}<option
                        >{value}</option
                      >{/if}{/each}</select
                ></label
              >{/if}
          </div>{/if}
        {#if block.type === 'core/heading'}<svelte:element
            this={`h${p.level}`}
            class={block.className}>{p.content}</svelte:element
          >
        {:else if block.type === 'core/paragraph'}<p class={block.className}>{p.content}</p>
        {:else if block.type === 'core/list'}<svelte:element this={p.ordered ? 'ol' : 'ul'}
            >{#each p.items as item}<li>{item}</li>{/each}</svelte:element
          >
        {:else if block.type === 'core/quote'}<blockquote>
            {p.content}{#if p.attribution}<cite>{p.attribution}</cite>{/if}
          </blockquote>
        {:else if block.type === 'core/code'}<pre><code>{p.content}</code></pre>
        {:else if block.type === 'core/custom'}{@html renderMarkup(p, dataset?.rows || [])}
        {:else if block.type === 'core/table'}<div class="zp-scroll">
            <table>
              <thead
                ><tr
                  >{#each p.columns as column}<th>{column}</th>{/each}</tr
                ></thead
              ><tbody
                >{#each p.rows as row}<tr
                    >{#each row as cell}<td>{cell}</td>{/each}</tr
                  >{/each}</tbody
              >
            </table>
          </div>
        {:else if block.type === 'core/image'}{#if p.src}<figure>
              <img
                src={url(p.src)}
                alt={p.alt}
                width={p.width}
                height={p.height}
                loading={p.priority ? 'eager' : 'lazy'}
                fetchpriority={p.priority ? 'high' : undefined}
              />{#if p.caption}<figcaption>{p.caption}</figcaption>{/if}
            </figure>{/if}
        {:else if block.type === 'core/carousel'}<CarouselRenderer
            {block}
            depth={level}
            scope={key}
            renderSlide={renderCarouselSlide}
          />
        {:else if block.type === 'core/gallery'}<div
            class="zp-gallery"
            style={`--zp-columns:${p.columns || 3}`}
            role="region"
            aria-label="Image gallery"
          >
            {#each p.images as image}<a
                href={url(image.src)}
                aria-label={`View ${image.alt || 'image'}`}
                ><img
                  src={url(image.src)}
                  alt={image.alt}
                  width="800"
                  height="600"
                  loading="lazy"
                /></a
              >{/each}
          </div>
        {:else if block.type === 'core/video'}{#if p.src}<figure>
              <video
                controls
                width="1280"
                height="720"
                preload="metadata"
                poster={p.poster ? url(p.poster) : undefined}
                aria-label={p.title}><source src={url(p.src)} /><track kind="captions" /></video
              >
              <figcaption>{p.title}</figcaption>
            </figure>{/if}
        {:else if block.type === 'core/audio'}{#if p.src}<figure>
              <audio controls preload="metadata" aria-label={p.title} src={url(p.src)}></audio>
              <figcaption>{p.title}</figcaption>
            </figure>{/if}
        {:else if block.type === 'core/file' || block.type === 'core/embed'}<a href={url(p.href)}
            >{p.label || p.title}</a
          >
        {:else if ['core/container', 'core/group', 'core/row', 'core/stack', 'core/columns', 'core/grid', 'core/header', 'core/footer'].includes(block.type)}
          <svelte:element
            this={block.type === 'core/header'
              ? 'header'
              : block.type === 'core/footer'
                ? 'footer'
                : block.type === 'core/container'
                  ? p.tag
                  : 'div'}
            class={`zp-layout ${block.type.slice(5)} ${block.className || ''}`}
            id={block.type === 'core/container' && p.tag === 'main' ? 'zp-main' : undefined}
            style={`--zp-columns:${p.columns || 2}`}
          >
            {@render renderNodes(block.children || [], level + 1, key)}
            {#if block.type === 'core/footer'}<small
                >© {new Date(context?.generatedAt || Date.now()).getFullYear()}
                {context?.settings.title}</small
              >{/if}
          </svelte:element>
        {:else if block.type === 'core/button'}{#if p.href}<a
              class={`zp-action ${block.className || ''}`}
              href={url(p.href)}>{p.label}</a
            >{:else}<span>{p.label}</span>{/if}
        {:else if block.type === 'core/separator'}<hr />
        {:else if block.type === 'core/spacer'}<div
            style={`height:var(--zp-spacing-${p.size})`}
            aria-hidden="true"
          ></div>
        {:else if block.type === 'core/icon'}<span role="img" aria-label={p.label}
            >{({ arrow: '→', check: '✓', mail: '✉', location: '⌖' } as Record<string, string>)[
              p.symbol
            ]}</span
          >
        {:else if block.type === 'core/site-logo'}{#if context?.theme?.draft.identity.logo}<a
              href="/"
              aria-label={context.settings.title}
              ><img
                class="zp-logo"
                src={url(context.theme.draft.identity.logo)}
                alt={context.settings.title}
                width="160"
                height="64"
              /></a
            >{/if}
        {:else if block.type === 'core/site-title'}{#if p.heading}<h1>
              {context?.settings.title || 'Site title'}
            </h1>{:else}<a href="/" class="zp-site-title"
              >{context?.settings.title || 'Site title'}</a
            >{/if}
        {:else if block.type === 'core/site-tagline'}<svelte:element
            this={p.heading && !context?.item ? 'h1' : 'p'}
            class="zp-tagline">{context?.settings.tagline}</svelte:element
          >
        {:else if block.type === 'core/navigation' && (p.builder || p.items !== undefined || richMenu(context?.theme?.draft.navigations[p.location]||[]) || (p.responsive && context?.theme && context.theme.config.settings.material?.navigation !== 'wrap'))}<PublicNavigation
            items={p.items ?? context?.theme?.draft.navigations[p.location] ?? []}
            settings={{...p,builder:true}}
            {context}
            chevrons={!context?.theme?.config.settings.material}
          />
        {:else if block.type === 'core/navigation'}{#if context?.theme?.draft.navigations[p.location]?.length}<nav
              aria-label={`${p.location} navigation`}
            >
              {@render menu(context?.theme?.draft.navigations[p.location] || [])}
            </nav>{/if}
        {:else if block.type === 'core/template-part' || block.type === 'core/pattern'}
          {@const reference =
            block.type === 'core/template-part'
              ? context?.theme?.parts[p.slug]
              : context?.theme?.patterns[p.slug]}
          {#if reference}{@render renderNodes(
              reference.blocks,
              level + 1,
              `${key}-${p.slug}`,
            )}{:else}<p data-zp-error="reference">Missing {p.slug}</p>{/if}
        {:else if block.type === 'core/widget-area'}{@render renderNodes(
            context?.theme?.draft.widgets[p.name] || [],
            level + 1,
            `${key}-${p.name}`,
          )}
        {:else if block.type === 'core/post-title'}{#if context?.item || (context?.title && context?.route?.kind !== 'front-page')}<svelte:element
              this={`h${p.level || 1}`}
            >
              {context.item?.title || context.title}
            </svelte:element>{/if}
        {:else if block.type === 'core/post-meta'}{#if context?.item?.type === 'post'}<p
              class="zp-meta"
            >
              {context.item.author} · {date(context.item.publishedAt || context.item.createdAt)}
            </p>{/if}
        {:else if block.type === 'core/featured-image'}{#if context?.item?.featuredImage}<img
              class="zp-cover"
              src={url(context.item.featuredImage)}
              alt={context.item.title}
              width="1200"
              height="800"
              fetchpriority={p.priority ? 'high' : undefined}
              loading={p.priority ? 'eager' : 'lazy'}
            />{/if}
        {:else if block.type === 'core/excerpt'}<p>{context?.item?.excerpt}</p>
        {:else if block.type === 'core/post-content'}
          {#if context?.item && level < 24}<BlockRenderer
              blocks={context.item.blocks}
              datasets={context.datasets}
              {context}
              depth={level + 1}
              scope={`${key}-${context.item.id}`}
            />
            {@const definition = context.contentTypes.find(
              (item) => item.id === context.item?.type,
            )}
            {#if definition}<CustomFieldValues
                fields={definition.fields}
                values={context.item.customFields}
                content={context.content}
                contentTypes={context.contentTypes}
                language={context.settings.language}
              />{/if}
          {/if}
        {:else if ['core/post-grid', 'core/post-list', 'core/related-posts', 'core/query-loop'].includes(block.type)}
          {#if !p.hideEmpty || query(p, block.type === 'core/related-posts').length}
            <div class:zp-post-list={block.type === 'core/post-list'} class="zp-posts">
              {#each query({ ...p, limit: block.props.limit || (block.type === 'core/related-posts' ? p.limit : context?.settings.postsPerPage || 12) }, block.type === 'core/related-posts') as item}<article
                >
                  {#if block.type === 'core/query-loop' && block.children?.length}<CoreBlocks
                      blocks={block.children}
                      context={context ? { ...context, item } : undefined}
                      depth={level + 1}
                      scope={`${key}-${block.id}-${item.id}`}
                    />
                  {:else}<a href={contentPath(item, context?.contentTypes || [])}
                      >{#if item.featuredImage}<img
                          src={url(item.featuredImage)}
                          alt={item.title}
                          width="800"
                          height="500"
                          loading="lazy"
                        />{/if}
                      {#if item.type === 'post'}<p class="zp-meta">
                          <time datetime={item.publishedAt || item.createdAt}
                            >{date(item.publishedAt || item.createdAt)}</time
                          >{#if item.categories.length}
                            · {item.categories.join(', ')}{/if}
                        </p>{/if}
                      <h2>{item.title}</h2>
                      <p>{item.excerpt}</p></a
                    >{/if}
                </article>{:else}<p>
                  {themeText(context, 'content.empty', 'No published content yet.')}
                </p>{/each}
            </div>
          {/if}
        {:else if block.type === 'core/pagination'}
          {@const page = context?.page || 1}
          {@const type = context?.route?.postType || 'post'}
          {@const total = context ? queryContent(context, { postType: 'current' }).length : 0}
          {@const base = (context?.path || '/').replace(/page\/\d+\/$/, '')}
          {@const size = context?.route ? routePageSize(context, context.route) : 12}
          <nav aria-label="Page navigation" class="zp-pagination">
            {#if page > 1}<a href={page === 2 ? base : `${base}page/${page - 1}/`}>Previous page</a
              >{/if}{#if total > page * size}<a href={`${base}page/${page + 1}/`}>Next page</a>{/if}
          </nav>
        {:else if block.type === 'core/data-table'}<div class="zp-scroll">
            <table>
              <thead
                ><tr
                  >{#each p.columns.length ? p.columns : dataset?.columns || [] as column}<th
                      >{column}</th
                    >{/each}</tr
                ></thead
              ><tbody
                >{#each dataset?.rows.slice(0, p.interactive ? 10000 : p.limit) || [] as row}<tr
                    data-zp-row
                    data-zp-values={p.interactive ? JSON.stringify(row) : undefined}
                    >{#each p.columns.length ? p.columns : dataset?.columns || [] as column}<td
                        >{text(row[column])}</td
                      >{/each}</tr
                  >{/each}</tbody
              >
            </table>
          </div>
        {:else if block.type === 'core/card-grid' || block.type === 'core/data-grid'}
          {@const offset = p.pagination ? ((context?.page || 1) - 1) * p.limit : 0}
          {#if p.pagination}<p class="zp-meta">
              {dataset?.rows.length || 0}
              {themeText(context, 'dataset.records', 'public records')}
            </p>{/if}
          <div
            id={`${key}-${block.id}`}
            class={`zp-data-grid ${block.className || ''}`}
            style={`--zp-desktop:${p.responsive.desktop};--zp-tablet:${p.responsive.tablet};--zp-mobile:${p.responsive.mobile}`}
          >
            {#each dataset?.rows.slice(offset, p.pagination ? offset + p.limit : p.interactive ? 10000 : p.limit) || [] as row}<article
                data-zp-row
                data-zp-values={p.interactive || p.pagination ? JSON.stringify(row) : undefined}
                data-category={text(row[p.fieldMapping.category])}
                class="zp-data-card"
              >
                {#if usableUrl(row[p.fieldMapping.image])}<img
                    src={url(row[p.fieldMapping.image])}
                    alt={text(row[p.fieldMapping.title])}
                    width="800"
                    height="600"
                    loading="lazy"
                  />{:else if p.variant === 'directory'}<span class="zp-initials" aria-hidden="true"
                    >{text(row[p.fieldMapping.title])
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')}</span
                  >{/if}
                <h3>{text(row[p.fieldMapping.title])}</h3>
                {#if p.fieldMapping.description}<p>{text(row[p.fieldMapping.description])}</p>{/if}
                {#if p.fieldMapping.category}<p>{text(row[p.fieldMapping.category])}</p>{/if}
                {#if p.fieldMapping.price}<strong
                    >{Number.isFinite(Number(row[p.fieldMapping.price]))
                      ? new Intl.NumberFormat(context?.settings.language || 'id', {
                          style: 'currency',
                          currency: p.currency,
                        }).format(Number(row[p.fieldMapping.price]))
                      : text(row[p.fieldMapping.price])}</strong
                  >{/if}
                {#if usableUrl(row[p.fieldMapping.href])}<a href={url(row[p.fieldMapping.href])}
                    >{themeText(context, 'dataset.view', 'View')}
                    {text(row[p.fieldMapping.title])}</a
                  >{/if}
              </article>{:else}<p>
                {themeText(context, 'dataset.empty', 'No public records available.')}
              </p>{/each}
          </div>
          {#if p.pagination}
            {@const page = context?.page || 1}
            {@const base = (context?.path || '/').replace(/page\/\d+\/$/, '')}
            <nav
              class="zp-pagination"
              aria-label={themeText(context, 'pagination.label', 'Page navigation')}
            >
              {#if page > 1}<a href={page === 2 ? base : `${base}page/${page - 1}/`}
                  >{themeText(context, 'pagination.previous', 'Previous page')}</a
                >{/if}
              {#if (dataset?.rows.length || 0) > page * p.limit}<a href={`${base}page/${page + 1}/`}
                  >{themeText(context, 'pagination.next', 'Next page')}</a
                >{/if}
            </nav>
          {/if}
        {:else if block.type === 'core/data-filter'}
          <label class="zp-filter"
            >Filter {p.field}<select data-zp-filter={`${key}-${p.targetBlockId}`}
              ><option value="">All categories</option
              >{#each [...new Set((dataset?.rows || []).map( (row) => text(row[p.field]), ))] as value}<option
                  >{value}</option
                >{/each}</select
            ></label
          >
          <p class="zp-filter-status" aria-live="polite"></p>
        {:else if block.type === 'core/statistics'}{#if p.items.length}<dl class="zp-statistics">
              {#each p.items as item}<div>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>{/each}
            </dl>{/if}
        {:else if block.type === 'core/chart'}
          {@const rows = dataset?.rows.slice(0, p.limit) || []}
          {@const values = rows.map((row) => Number(row[p.valueField])).filter(Number.isFinite)}
          <figure class="zp-chart">
            <figcaption>{p.labelField} / {p.valueField}</figcaption>
            <ol>
              {#each rows as row}<li>
                  <label
                    >{text(row[p.labelField])}<meter
                      min={Math.min(0, ...values)}
                      max={Math.max(1, ...values)}
                      value={Number(row[p.valueField]) || 0}>{text(row[p.valueField])}</meter
                    ></label
                  ><span>{text(row[p.valueField])}</span>
                </li>{/each}
            </ol>
            <details>
              <summary>View chart data</summary>
              <div class="zp-scroll">
                <table>
                  <thead><tr><th>{p.labelField}</th><th>{p.valueField}</th></tr></thead><tbody
                    >{#each rows as row}<tr
                        ><td>{text(row[p.labelField])}</td><td>{text(row[p.valueField])}</td></tr
                      >{/each}</tbody
                  >
                </table>
              </div>
            </details>
          </figure>
        {:else if block.type === 'core/hero'}
          <HeroRenderer props={p} blockId={key+'-'+block.id} {context} width={block.style?.width} alignment={block.style?.textAlign}>
            {@render renderNodes(block.children||[],level+1,key)}
          </HeroRenderer>
        {:else if block.type === 'core/cta'}<section
            class="zp-hero-section"
          >
            <svelte:element this={context?.item ? 'h2' : 'h1'}>{p.title}</svelte:element>
            <p>{p.description}</p>
            {#if p.label}<a class="zp-action" href={url(p.href)}>{p.label}</a>{/if}
          </section>
        {:else if block.type === 'core/testimonials'}<div class="zp-posts">
            {#each p.items as item}<blockquote>
                {item.quote}<cite>{item.author}</cite>
              </blockquote>{/each}
          </div>
        {:else if block.type === 'core/pricing'}<div class="zp-posts">
            {#each p.items as item}<section class="zp-data-card">
                <h3>{item.title}</h3>
                <strong>{item.price}</strong>
                <p>{item.description}</p>
              </section>{/each}
          </div>
        {:else if block.type === 'core/faq'}{#each p.items as item}<details>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>{/each}
        {:else if block.type === 'core/accordion'}
          <div class="zp-accordion" data-allow-multiple={p.allowMultiple ? 'true' : 'false'}>
            {#if block.children?.length}
              {@render renderNodes(block.children, level + 1, p.allowMultiple ? '' : key + '-' + block.id)}
            {:else}
              {#each p.items || [] as item}<details name={!p.allowMultiple ? key + '-' + block.id : undefined}>
                  <summary>{item.title}</summary>
                  <div class="zp-accordion-content"><p>{item.content}</p></div>
                </details>{/each}
            {/if}
          </div>
        {:else if block.type === 'core/accordion-item'}
          <details class="zp-accordion-item" name={key || undefined}>
            <summary>{p.title}</summary>
            <div class="zp-accordion-content">
              {#if block.children?.length}
                {@render renderNodes(block.children, level + 1, key + '-' + block.id)}
              {:else if p.content}
                <p>{p.content}</p>
              {/if}
            </div>
          </details>
        {:else if block.type === 'core/tabs'}<section data-zp-tabs>
            <nav aria-label="Sections">
              {#each p.items as item, index}<a href={`#${key}-${block.id}-${index}`}>{item.title}</a
                >{/each}
            </nav>
            {#each p.items as item, index}<section id={`${key}-${block.id}-${index}`}>
                <h3>{item.title}</h3>
                <p>{item.content}</p>
              </section>{/each}
          </section>
        {:else if block.type === 'core/search'}<form
            class="zp-search"
            action="/search/"
            method="get"
            data-zp-search={p.compact ? undefined : ''}
            role="search"
          >
            <label
              >{themeText(context, 'search', 'Search')}<input
                type="search"
                name="q"
                placeholder={p.placeholder}
              /></label
            ><button class="zp-action">{themeText(context, 'search', 'Search')}</button>
          </form>
          {#if !p.compact}<div
              data-zp-search-results
              aria-live="polite"
              data-zp-results-label={themeText(context, 'search.results', 'results')}
              data-zp-previous-label={themeText(context, 'pagination.previous', 'Previous page')}
              data-zp-next-label={themeText(context, 'pagination.next', 'Next page')}
            >
              {#each (context?.content || []).slice(0, 20) as item}<p>
                  <a href={contentPath(item, context?.contentTypes || [])}>{item.title}</a>
                </p>{/each}
            </div>{/if}
        {/if}
        {#if block.appearance?.backgroundVideo}<BackgroundVideo src={url(block.appearance.backgroundVideo)}/>{/if}
      </div>
    {/each}{/if}
{/snippet}
{#snippet renderCarouselSlide(slide: CoreBlock, level: number, key: string)}
  {@render renderNodes([slide], level, key)}
{/snippet}

{@render renderNodes(blocks, depth, scope)}
