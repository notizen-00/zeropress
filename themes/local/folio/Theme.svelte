<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock, ThemeRenderContext, ThemeTemplate } from '@zeropress/shared/theme';

  let { context, template, blocks, variables }: {
    context: ThemeRenderContext;
    template: ThemeTemplate;
    blocks: Snippet<[CoreBlock[]]>;
    variables: string;
  } = $props();
  const background = $derived(context.theme?.draft.identity.backgroundImage);
</script>

<div class="folio zp-site" style={variables} data-theme-layout="folio">
  {#if background}
    <img class="cover" src={background.startsWith('asset:') ? context.theme!.assetBase + background.slice(6) : background} alt="" />
  {/if}
  {#each template.blocks as block (block.id)}
    {#if block.type === 'core/template-part' && block.props.slug === 'header'}
      <div class="masthead">{@render blocks([block])}</div>
    {:else if block.type === 'core/template-part' && block.props.slug === 'footer'}
      <div class="colophon">{@render blocks([block])}</div>
    {:else}
      {@render blocks([block])}
    {/if}
  {/each}
</div>

<style>
  .folio { min-height:100vh; background:var(--zp-color-background); color:var(--zp-color-foreground); font:var(--zp-font-size-body)/1.65 var(--zp-font-body); overflow-wrap:anywhere; }
  .folio :global(*) { box-sizing:border-box; }
  .masthead,.colophon { padding-inline:clamp(16px,4vw,64px); }
  .masthead { border-top:6px solid var(--zp-color-primary); border-bottom:1px solid var(--zp-color-border); }
  .colophon { border-top:1px solid var(--zp-color-border); margin-top:3rem; }
  .masthead :global(.header),.colophon :global(.footer) { max-width:var(--zp-wide-width); margin:auto; padding-block:1.25rem; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:1rem; }
  .masthead :global(.zp-site-title) { font: bold clamp(1.5rem,3vw,2.5rem)/1 var(--zp-font-heading); letter-spacing:-.045em; text-decoration:none; color:inherit; }
  .folio :global(.container) { max-width:var(--zp-block-width,var(--zp-content-width)); padding:var(--zp-spacing-xl) var(--zp-spacing-lg); margin-inline:auto; }
  .folio :global(.zp-node) { min-width:0; }
  .folio :global(h1),.folio :global(h2),.folio :global(h3) { font-family:var(--zp-font-heading); line-height:1.12; text-wrap:balance; }
  .folio :global(h1) { font-size:var(--zp-block-font-size,var(--zp-font-size-h1)); margin-block:0 .5em; letter-spacing:-.035em; }
  .folio :global(a) { color:var(--zp-color-primary); }
  .folio :global(img),.folio :global(video) { max-width:100%; height:auto; }
  .cover { display:block; width:100%; max-height:24rem; object-fit:cover; }
  .folio :global(.zp-action) { display:inline-flex; padding:.6em 1.2em; background:var(--zp-button-background); color:var(--zp-button-text); border-radius:var(--zp-button-radius); }
  .folio :global(.zp-layout) { gap:var(--zp-spacing-lg); }
  .folio :global(.row),.folio :global(.stack),.folio :global(.group) { display:flex; }
  .folio :global(.row) { flex-wrap:wrap; align-items:center; }
  .folio :global(.stack),.folio :global(.group) { flex-direction:column; }
  .folio :global(.columns),.folio :global(.grid) { display:grid; grid-template-columns:repeat(var(--zp-columns,2),minmax(0,1fr)); }
  .folio :global(.zp-posts),.folio :global(.zp-data-grid) { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr)); gap:var(--zp-spacing-lg); }
  .folio :global([data-zp-body] .zp-blocks > [data-zp-full-section]) { width:100vw!important; max-width:none!important; margin-inline:calc(50% - 50vw)!important; }
  .folio :global([data-zp-body] .zp-blocks > [data-zp-wide-section]) { width:min(100vw,var(--zp-wide-width))!important; max-width:none!important; margin-inline:calc((100% - min(100vw,var(--zp-wide-width))) / 2)!important; }
  @media (max-width:600px) { .folio :global(.columns),.folio :global(.grid) { grid-template-columns:1fr; } }
</style>
