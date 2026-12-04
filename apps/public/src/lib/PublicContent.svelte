<script lang="ts">
  import BlockRenderer from '@zeropress/shared/BlockRenderer.svelte';
  import CustomFieldValues from '@zeropress/shared/CustomFieldValues.svelte';
  import { contentPath, type Content } from '@zeropress/shared';
  import type { Snapshot } from '$lib/snapshot';
  let { data }: { data: Snapshot & { item: Content } } = $props();
  let definition = $derived(data.contentTypes.find((t) => t.id === data.item.type));
  let canonical = $derived(
    data.settings.url.replace(/\/$/, '') + contentPath(data.item, data.contentTypes),
  );
  let jsonLd = $derived(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': data.item.type === 'post' ? 'Article' : 'WebPage',
      headline: data.item.seoTitle || data.item.title,
      description: data.item.seoDescription || data.item.excerpt || definition?.seoDescription,
      datePublished: data.item.publishedAt,
      dateModified: data.item.updatedAt,
      author: { '@type': 'Person', name: data.item.author },
      url: canonical,
    }).replace(/</g, '\\u003c'),
  );
</script>

<svelte:head>
  <title>{data.item.seoTitle || data.item.title} — {data.settings.title}</title><meta
    name="description"
    content={data.item.seoDescription || data.item.excerpt || definition?.seoDescription || ''}
  /><meta property="og:title" content={data.item.seoTitle || data.item.title} /><meta
    property="og:description"
    content={data.item.seoDescription || data.item.excerpt || definition?.seoDescription || ''}
  /><meta property="og:url" content={canonical} /><meta
    property="og:type"
    content={data.item.type === 'post' ? 'article' : 'website'}
  />{#if data.item.featuredImage}<meta
      property="og:image"
      content={new URL(data.item.featuredImage, data.settings.url).href}
    />{/if}<link
    rel="canonical"
    href={canonical}
  />{@html `<script type="application/ld+json">${jsonLd}</script>`}
  {#if definition && !definition.indexing}<meta name="robots" content="noindex,nofollow" />{/if}
</svelte:head>
<article
  class:landing={definition?.singleTemplate === 'landing'}
  class:default-layout={definition?.singleTemplate === 'default'}
>
  <a class="back" href={definition?.hasArchive ? `/${definition.slug}/` : '/'}>
    {definition?.hasArchive ? `All ${definition.label.toLowerCase()}` : 'All stories'}
  </a>{#if !data.item.blocks.some((b: any) => b.type === 'Hero')}<header>
      <span>
        {data.item.categories.join(' · ') ||
          definition?.singular ||
          (data.item.type === 'page' ? 'A little about us' : 'Journal')}
      </span>
      <h1>{data.item.title}</h1>
      {#if data.item.type === 'post'}<p>
          By {data.item.author} · {new Date(
            data.item.publishedAt || data.item.createdAt,
          ).toLocaleDateString(data.settings.language, {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: data.settings.timezone,
          })}
        </p>{/if}
    </header>{/if}{#if data.item.featuredImage}<img
      class="cover"
      src={data.item.featuredImage}
      alt={data.item.title}
    />{/if}<BlockRenderer blocks={data.item.blocks} datasets={data.datasets} />
  {#if definition}<CustomFieldValues
      fields={definition.fields}
      values={data.item.customFields}
      content={data.content}
      contentTypes={data.contentTypes}
      language={data.settings.language}
    />{/if}
</article>

<style>
  article {
    max-width: 800px;
    margin: auto;
  }
  article.landing {
    max-width: 1100px;
  }
  article.default-layout {
    max-width: 1000px;
  }
  .back {
    font-size: 0.85rem;
    text-decoration: none;
    opacity: 0.6;
  }
  header {
    margin: 3rem 0;
  }
  header > span {
    font-size: 0.8rem;
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }
  h1 {
    font-size: clamp(2.5rem, 6vw, 4.3rem);
    line-height: 1.1;
    letter-spacing: -0.055em;
    margin: 1rem 0 1.5rem;
  }
  header p {
    font-size: 0.85rem;
    opacity: 0.6;
  }
  .cover {
    width: 100%;
    border-radius: 10px;
    margin-bottom: 2rem;
  }
</style>
