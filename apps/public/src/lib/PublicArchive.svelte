<script lang="ts">
  import { contentPath, type ContentType } from '@zeropress/shared';
  import type { Snapshot } from './snapshot';
  let { data }: { data: Snapshot & { archive: ContentType } } = $props();
  let items = $derived(data.content.filter((c) => c.type === data.archive.id));
  let canonical = $derived(`${data.settings.url.replace(/\/$/, '')}/${data.archive.slug}/`);
</script>

<svelte:head>
  <title>{data.archive.seoTitle || data.archive.label} — {data.settings.title}</title><meta
    name="description"
    content={data.archive.seoDescription || data.archive.description}
  /><meta property="og:title" content={data.archive.seoTitle || data.archive.label} /><meta
    property="og:description"
    content={data.archive.seoDescription || data.archive.description}
  /><link rel="canonical" href={canonical} />{#if !data.archive.indexing}<meta
      name="robots"
      content="noindex,nofollow"
    />{/if}
</svelte:head>
<header>
  <span>THE COLLECTION</span>
  <h1>{data.archive.label}</h1>
  <p>{data.archive.description}</p>
</header>
<div class="collection" class:list={data.archive.archiveTemplate === 'list'}>
  {#each items as item}<article>
      <a href={contentPath(item, data.contentTypes)}>
        {#if item.featuredImage}<img
            src={item.featuredImage}
            alt={item.title}
            loading="lazy"
          />{:else}<div class="cover-placeholder">{item.title.slice(0, 1)}</div>{/if}
        <div>
          <h2>{item.title}</h2>
          <p>{item.excerpt}</p>
          <span>View {data.archive.singular.toLowerCase()}</span>
        </div>
      </a>
    </article>{:else}<section class="empty">
      <h2>A little more is on the way.</h2>
      <p>Our collection is coming together. Come back soon.</p>
    </section>{/each}
</div>

<style>
  header {
    padding: 2rem 0 3rem;
    max-width: 750px;
  }
  header > span {
    color: var(--accent);
    font-size: 0.75rem;
    letter-spacing: 0.15em;
  }
  h1 {
    font-size: clamp(2.5rem, 7vw, 4.5rem);
    line-height: 1.15;
    letter-spacing: -0.055em;
    margin: 1rem 0;
  }
  p {
    line-height: 1.8;
    opacity: 0.7;
  }
  .collection {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 2.5rem;
  }
  article {
    min-width: 0;
  }
  article a {
    display: block;
    color: inherit;
    text-decoration: none;
  }
  img,
  .cover-placeholder {
    width: 100%;
    aspect-ratio: 1.5;
    object-fit: cover;
    border-radius: 9px;
    background: var(--surface);
  }
  .cover-placeholder {
    display: grid;
    place-items: center;
    font-size: 4rem;
    color: var(--accent);
  }
  h2 {
    font-size: 1.5rem;
    letter-spacing: -0.03em;
    margin: 1.25rem 0 0.6rem;
  }
  article span {
    display: inline-block;
    margin-top: 0.5rem;
    font-size: 0.875rem;
    color: var(--accent);
    border-bottom: 1px solid currentColor;
  }
  .list {
    grid-template-columns: 1fr;
  }
  .list article a {
    display: grid;
    grid-template-columns: 240px 1fr;
    gap: 2rem;
    align-items: center;
  }
  .list h2 {
    margin-top: 0;
  }
  .empty {
    padding: 3rem;
    background: var(--surface);
    border-radius: 10px;
    grid-column: 1/-1;
  }
  @media (max-width: 600px) {
    .collection {
      grid-template-columns: 1fr;
    }
    .list article a {
      grid-template-columns: 1fr;
      gap: 0.5rem;
    }
  }
</style>
