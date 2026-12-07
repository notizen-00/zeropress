<script lang="ts">
  import type { Block, Dataset } from './index';
  import type { CoreBlock, ThemeRenderContext } from './theme';
  import CoreBlocks from './CoreBlocks.svelte';
  import { renderBlockCss } from './markup';
  import BackgroundVideo from './BackgroundVideo.svelte';
  import HeroRenderer from './HeroRenderer.svelte';
  let {
    blocks,
    datasets = [],
    context,
    depth = 0,
    scope,
    embedded = false,
  }: {
    blocks: Block[];
    datasets?: Dataset[];
    context?: ThemeRenderContext;
    depth?: number;
    scope?: string;
    embedded?: boolean;
  } = $props();
  const text = (value: unknown) =>
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  const safe = (url: unknown) =>
    typeof url === 'string' &&
    (/^https?:\/\//i.test(url) ||
      /^\/(?!\/)/.test(url) ||
      /^#[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(url))
      ? url
      : '#';
</script>

{#snippet rich(node: any, blockId?:string)}
  {#if node.type === 'text'}
    <span
      class:bold={node.marks?.some((m: any) => m.type === 'bold')}
      class:italic={node.marks?.some((m: any) => m.type === 'italic')}
      class:strike={node.marks?.some((m: any) => m.type === 'strike')}
      class:code={node.marks?.some((m: any) => m.type === 'code')}
    >
      {#if node.marks?.some((m: any) => m.type === 'link')}<a
          href={safe(node.marks.find((m: any) => m.type === 'link').attrs?.href)}
        >
          {node.text}
        </a>{:else}{node.text}{/if}
    </span>
  {:else if node.type === 'image'}<img data-zp-block={blockId}
      src={safe(node.attrs?.src)}
      alt={node.attrs?.alt || ''}
      loading="lazy"
    />
  {:else if node.type === 'horizontalRule'}<hr data-zp-block={blockId}/>
  {:else if node.type === 'hardBreak'}<br />
  {:else if node.type === 'doc'}{#each node.content || [] as child}{@render rich(child,blockId)}{/each}
  {:else}
    <svelte:element
      data-zp-block={blockId}
      this={node.type === 'heading'
        ? `h${node.attrs?.level || 2}`
        : (
            {
              paragraph: 'p',
              bulletList: 'ul',
              orderedList: 'ol',
              listItem: 'li',
              blockquote: 'blockquote',
              codeBlock: 'pre',
            } as Record<string, string>
          )[node.type] || 'div'}
    >
      {#each node.content || [] as child}{@render rich(child)}{/each}
    </svelte:element>
  {/if}
{/snippet}

<div class="zp-blocks" class:embedded>
  {#each blocks as block (block.id)}
    {@const p = block.props as any}
    {@const dataset = datasets.find((d) => d.id === block.binding?.datasetId)}
    {#if block.type.startsWith('core/')}<CoreBlocks
        blocks={[block as CoreBlock]}
        {datasets}
        {context}
        {depth}
        scope={scope || context?.item?.id || 'content'}
      />
    {:else}
    {#snippet classic()}
    {#if block.type === 'RichText'}{@render rich(p.doc,embedded?undefined:block.id)}
    {:else if block.type === 'Hero'}<HeroRenderer props={p} blockId={block.id} {context} legacy/>
    {:else if block.type === 'Heading'}<svelte:element this={`h${p.level || 2}`} data-zp-block={block.id}>
        {p.text}
      </svelte:element>
    {:else if block.type === 'Paragraph'}<p data-zp-block={block.id}>{p.text}</p>
    {:else if block.type === 'Image'}<figure data-zp-block={block.id}>
        <img src={safe(p.src)} alt={p.alt} loading="lazy" />{#if p.alt}<figcaption>
            {p.alt}
          </figcaption>{/if}
      </figure>
    {:else if block.type === 'Quote'}<blockquote data-zp-block={block.id}>
        {p.text}{#if p.author}<cite>{p.author}</cite>{/if}
      </blockquote>
    {:else if block.type === 'Button'}<p data-zp-block={block.id}>
        {#if p.url}<a class="zp-button" href={safe(p.url)}>{p.label}</a>{:else}{p.label}{/if}
      </p>
    {:else if block.type === 'Divider'}<hr data-zp-block={block.id}/>
    {:else if block.type === 'Spacer'}<div data-zp-block={block.id} style="height:3rem"></div>
    {:else if block.type === 'Statistics'}<div class="zp-stats" data-zp-block={block.id}>
        {#each p.items as item}<div>
            <strong>{item.value}</strong><span>{item.label}</span>
          </div>{/each}
      </div>
    {:else if block.type === 'FAQ'}<section data-zp-block={block.id}>
        {#each p.items as item}<details>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>{/each}
      </section>
    {:else if block.type === 'ProductGrid'}
      {#if p.title}<h2>{p.title}</h2>{/if}
      <div class="zp-grid" data-zp-block={block.id}>
        {#each dataset?.rows.slice(0, block.binding?.limit || 12) || [] as row}<article
            class="zp-data-card"
          >
            {#if row.image}<img
                src={safe(row.image)}
                alt={text(row.title || row.name)}
                loading="lazy"
              />{/if}
            <h3>{text(row.title || row.name || Object.values(row)[0])}</h3>
            <p>{text(row.description || row.category)}</p>
            {#if row.price}<strong>{text(row.price)}</strong>{/if}
          </article>{/each}
      </div>
    {:else if block.type === 'DataTable'}
      {#if p.title}<h2>{p.title}</h2>{/if}
      <div class="zp-table" data-zp-block={block.id}>
        <table>
          <thead>
            <tr>
              {#each dataset?.columns || [] as col}<th>{col}</th>{/each}
            </tr>
          </thead><tbody>
            {#each dataset?.rows.slice(0, block.binding?.limit || 12) || [] as row}<tr>
                {#each dataset?.columns || [] as col}<td>{text(row[col])}</td>{/each}
              </tr>{/each}
          </tbody>
        </table>
      </div>
    {/if}
    {/snippet}
    {#if block.appearance}
      <div class={'zp-node '+block.appearance.scope}>
        {@html `<style>${renderBlockCss(block.appearance)}</style>`}
        {@render classic()}
        {#if block.appearance.backgroundVideo}<BackgroundVideo src={safe(block.appearance.backgroundVideo)}/>{/if}
      </div>
    {:else}{@render classic()}{/if}
    {/if}
  {/each}
</div>

<style>
  .zp-blocks {
    line-height: 1.8;
    overflow-wrap: anywhere;
    color: inherit;
  }
  .zp-blocks.embedded { line-height: inherit; }
  .zp-blocks.embedded :global(:where(p, li, blockquote)) { font: inherit; color: inherit; letter-spacing: inherit; text-align: inherit; }
  .zp-blocks :global(h1),
  .zp-blocks :global(h2),
  .zp-blocks :global(h3) {
    line-height: 1.2;
    letter-spacing: -0.035em;
    margin: 1.5em 0 0.65em;
  }
  .zp-blocks :global(h1) {
    font-size: var(--zp-font-size-h1, clamp(2.5rem, 6vw, 4.5rem));
  }
  .zp-blocks :global(h2) {
    font-size: var(--zp-font-size-h2, 2rem);
  }
  .zp-blocks :global(p) {
    margin: 1em 0;
  }
  .zp-blocks :global(img) {
    max-width: 100%;
    height: auto;
    border-radius: var(--zp-radius-medium, 10px);
  }
  .zp-blocks :global(a) {
    color: var(--accent, #0e7663);
  }
  .zp-blocks :global(blockquote) {
    border-left: 3px solid var(--accent, #0e7663);
    padding: 1rem 1.8rem;
    margin: 2rem 0;
    font-size: 1.4rem;
  }
  .zp-blocks :global(cite) {
    display: block;
    font-size: 1rem;
    margin-top: 0.75rem;
  }
  .zp-blocks :global(pre) {
    padding: 1.5rem;
    border-radius: 8px;
    background: var(--zp-color-muted, #edf0ee);
    overflow: auto;
  }
  .zp-blocks :global(hr) {
    border: 0;
    border-top: 1px solid var(--zp-color-border, #dce3df);
    margin: 2.5rem 0;
  }
  .zp-blocks :global(figcaption) {
    font-size: 0.875rem;
    text-align: center;
    opacity: 0.65;
  }
  .zp-blocks :global(.bold) {
    font-weight: 700;
  }
  .zp-blocks :global(.italic) {
    font-style: italic;
  }
  .zp-blocks :global(.strike) {
    text-decoration: line-through;
  }
  .zp-blocks :global(.code) {
    font-family: monospace;
    background: var(--zp-color-muted, #edf0ee);
    padding: 0.1rem 0.3rem;
  }
  .zp-hero {
    text-align: center;
    padding: 3rem 1rem 4rem;
    background: var(--surface, #edf4f0);
    border-radius: var(--zp-radius-large, 12px);
  }
  .zp-hero p {
    max-width: 550px;
    margin: 1rem auto 2rem;
  }
  .zp-blocks :global(.zp-button) {
    display: inline-block;
    padding: 0.65rem 1.4rem;
    border-radius: var(--zp-button-radius, 6px);
    background: var(--zp-button-background, var(--accent, #0e7663));
    color: var(--zp-button-text, white);
    text-decoration: none;
    font-weight: 600;
  }
  .zp-stats {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-around;
    gap: 2rem;
    padding: 2rem;
    background: var(--surface, #edf4f0);
    border-radius: 12px;
  }
  .zp-stats strong {
    font-size: 2.5rem;
    display: block;
  }
  .zp-stats span {
    opacity: 0.7;
  }
  .zp-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 1.5rem;
  }
  .zp-data-card {
    padding: 1.5rem;
    border: 1px solid var(--zp-color-border, #dce3df);
    border-radius: var(--zp-card-radius, 10px);
    background: var(--zp-card-background, transparent);
    color: var(--zp-card-text, inherit);
  }
  .zp-data-card img {
    width: 100%;
    aspect-ratio: 4/3;
    object-fit: cover;
  }
  .zp-table {
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    text-align: left;
    padding: 0.8rem;
    border-bottom: 1px solid var(--zp-color-border, #dce3df);
  }
  details {
    border-bottom: 1px solid var(--zp-color-border, #dce3df);
    padding: 1rem 0;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
</style>
