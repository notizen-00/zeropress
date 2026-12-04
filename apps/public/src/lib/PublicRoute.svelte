<script lang="ts">
  import ThemeRenderer from '@zeropress/shared/ThemeRenderer.svelte';
  import { resolveTemplate, type ThemeRenderContext } from '@zeropress/shared/theme';
  import type { PublicRoute } from '@zeropress/shared/theme-routing';
  import type { Snapshot } from './snapshot';
  let { data, entry }: { data: Snapshot; entry: PublicRoute } = $props();
  const context = $derived({
    ...data,
    item: entry.item,
    title: entry.title,
    route: entry.route,
    page: entry.page,
    path: entry.path,
  } satisfies ThemeRenderContext);
  const template = $derived(
    data.theme ? resolveTemplate(data.theme.templates, entry.route) : undefined,
  );
  const canonical = $derived(
    entry.redirect
      ? new URL(entry.redirect.to, data.settings.url).href
      : data.settings.url.replace(/\/$/, '') + entry.path,
  );
  const description = $derived(entry.description || data.settings.description);
  const json = $derived(
    JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': entry.item?.type === 'post' ? 'Article' : 'WebPage',
        headline: entry.title,
        description,
        url: canonical,
        ...(entry.item
          ? {
              datePublished: entry.item.publishedAt,
              dateModified: entry.item.updatedAt,
              author: { '@type': 'Person', name: entry.item.author },
            }
          : {}),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: data.settings.title, item: data.settings.url },
          ...(entry.path === '/'
            ? []
            : [{ '@type': 'ListItem', position: 2, name: entry.title, item: canonical }]),
        ],
      },
    ]).replace(/</g, '\\u003c'),
  );
</script>

<svelte:head>
  <title
    >{entry.path === '/' && !entry.item
      ? `${data.settings.title} | ${data.settings.tagline}`
      : `${entry.title} | ${data.settings.title}`}</title
  >
  <meta name="description" content={description} />
  <meta
    name="robots"
    content={data.settings.indexing && entry.indexing !== false && entry.route.kind !== '404'
      ? 'index,follow'
      : 'noindex,nofollow'}
  />
  <link rel="canonical" href={canonical} />
  <link rel="alternate" type="application/rss+xml" title={data.settings.title} href="/feed.xml" />
  <meta property="og:title" content={entry.title} /><meta
    property="og:description"
    content={description}
  /><meta property="og:url" content={canonical} /><meta
    property="og:type"
    content={entry.item?.type === 'post' ? 'article' : 'website'}
  />
  <meta
    name="twitter:card"
    content={entry.item?.featuredImage ? 'summary_large_image' : 'summary'}
  /><meta name="twitter:title" content={entry.title} /><meta
    name="twitter:description"
    content={description}
  />
  {#if entry.item?.featuredImage}<meta
      property="og:image"
      content={new URL(entry.item.featuredImage, data.settings.url).href}
    /><meta
      name="twitter:image"
      content={new URL(entry.item.featuredImage, data.settings.url).href}
    />{/if}
  {#if data.theme?.draft.identity.favicon}<link
      rel="icon"
      href={data.theme.draft.identity.favicon.startsWith('asset:')
        ? data.theme.assetBase + data.theme.draft.identity.favicon.slice(6)
        : data.theme.draft.identity.favicon}
    />{/if}
  {#if data.theme?.assetBase && data.theme.checksum !== 'development'}<link
      rel="stylesheet"
      href={`${data.theme.assetBase}theme.css`}
    />{/if}
  {@html `<script type="application/ld+json">${json}</script>`}
</svelte:head>
{#if entry.redirect}<main>
    <h1>Page moved</h1>
    <p><a href={entry.redirect.to}>Continue to the current page</a></p>
  </main>{:else if template}<ThemeRenderer {template} {context} />{/if}
