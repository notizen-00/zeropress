<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ThemeRenderContext } from './theme';
  import BlockRenderer from './BlockRenderer.svelte';

  let { props, blockId, context, legacy=false, width, alignment, children }: {
    props:Record<string,any>; blockId:string; context?:ThemeRenderContext;
    legacy?:boolean; width?:string; alignment?:string; children?:Snippet;
  } = $props();
  function url(value:unknown) {
    if(typeof value!=='string')return '';
    if(value.startsWith('asset:assets/'))return (context?.theme?.assetBase||'')+value.slice(6);
    return /^(https?:\/\/|\/(?!\/)|#)/i.test(value)?value:'';
  }
  const afterId=$derived('zp-after-hero-'+blockId);
</script>

<section class="zp-hero-section zp-dynamic-hero" class:zp-hero={legacy} class:explicit-width={!!width} style:--zp-hero-align={alignment} data-zp-block={legacy?blockId:undefined}>
  <div class="zp-hero-overlay" aria-hidden="true"></div>
  <div class="zp-hero-copy">
    {#if props.logo}<img class="zp-hero-logo" src={url(props.logo)} alt={props.logoAlt||''} width="160" height="100"/>{/if}
    <svelte:element this={context?.item?'h2':'h1'} class="zp-hero-title">{props.title}</svelte:element>
    {#if props.subtitle}<p class="zp-hero-subtitle">{props.subtitle}</p>{/if}
    {#if props.body}
      <div class="zp-hero-body"><BlockRenderer blocks={[{id:blockId+'-body',type:'RichText',version:1,props:{doc:props.body}}]} {context} embedded/></div>
    {:else if props.description}<p class="zp-hero-body">{props.description}</p>{/if}
    {#if props.label||props.secondaryLabel}
      <div class="zp-hero-actions">
        {#if props.label && (props.href||props.url)}<a class="zp-action zp-hero-button-one" href={url(props.href||props.url)}>{props.label}</a>{/if}
        {#if props.secondaryLabel && props.secondaryHref}<a class="zp-action zp-hero-button-two" href={url(props.secondaryHref)}>{props.secondaryLabel}</a>{/if}
      </div>
    {/if}
    {#if children}<div class="zp-hero-extra">{@render children()}</div>{/if}
  </div>
  {#if props.image}<img class="zp-hero-image" src={url(props.image)} alt={props.imageAlt||''} width="1200" height="800" fetchpriority="high"/>{/if}
  {#if props.showScrollIcon}<a class="zp-hero-scroll" href={url(props.scrollTarget)||'#'+afterId} aria-label="Scroll down">↓</a>{/if}
</section>
{#if props.showScrollIcon && !props.scrollTarget}<span id={afterId}></span>{/if}

<style>
  :where(.zp-dynamic-hero){position:relative;isolation:isolate;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;column-gap:30px;row-gap:20px;width:100%;max-width:100%;margin:auto;padding:var(--zp-spacing-xl,3rem) var(--zp-spacing-lg,1.5rem);background:var(--zp-color-muted,#f2f4f7);text-align:var(--zp-hero-align,center)}
  :where(.explicit-width){max-width:none}
  :where(.zp-hero){text-align:center;padding:3rem 1rem 4rem;border-radius:var(--zp-radius-large,12px)}
  :where(.zp-hero-overlay){position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;background:transparent}
  :where(.zp-hero-copy){position:relative;z-index:1;flex:0 1 auto;min-width:0;width:100%;max-width:100%;display:flex;flex-direction:column;gap:1rem;text-align:inherit;align-items:inherit}
  :where(.zp-hero-title){margin:0;font-family:var(--zp-font-heading,inherit);font-weight:700;font-size:var(--zp-block-font-size,clamp(2rem,4vw,3.5rem));line-height:1.15;color:inherit}
  .zp-hero-title{color:inherit}
  :where(.zp-hero-subtitle){margin:0;font-size:1.3rem;line-height:1.4;color:inherit}
  :where(.zp-hero-body){margin:0;max-width:100%;line-height:1.6;color:inherit}
  :where(.zp-hero-logo){display:block;width:160px;max-width:100%;height:auto;object-fit:contain}
  :where(.zp-hero-image){position:relative;z-index:1;display:block;flex:0 1 auto;min-width:0;width:100%;max-width:640px;height:auto;object-fit:contain}
  :where(.zp-hero-actions){display:flex;align-items:center;justify-content:inherit;flex-wrap:wrap;gap:1rem}
  :where(.zp-hero-actions a){display:inline-flex;justify-content:center;align-items:center;padding:.8rem 1.4rem;min-height:44px;border:1px solid currentColor;border-radius:var(--zp-radius-small,6px);color:inherit;text-decoration:none}
  .zp-hero-actions a{color:inherit}
  :where(.zp-hero-actions a:hover){text-decoration:underline;text-underline-offset:4px}
  :where(.zp-hero-scroll){position:absolute;z-index:2;bottom:.5rem;left:50%;transform:translateX(-50%);display:grid;place-items:center;min-width:44px;min-height:44px;color:inherit;font-size:1.75rem;text-decoration:none}
  :where(.zp-hero-extra){width:100%}
  @media(max-width:767px){.zp-dynamic-hero{flex-direction:column!important;grid-template-columns:minmax(0,1fr)!important}}
</style>
