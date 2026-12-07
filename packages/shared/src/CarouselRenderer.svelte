<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock } from './theme';
  import { initializeCarousel } from './carousel';

  let {
    block,
    depth = 0,
    scope = 'carousel',
    renderSlide,
  }: {
    block: CoreBlock;
    depth?: number;
    scope?: string;
    renderSlide: Snippet<[CoreBlock, number, string]>;
  } = $props();

  const legacySlides = $derived((block.props.images || []).filter((image: {src: string}) => image.src).map((image: {src: string; alt: string}, index: number) => ({
    id: `${block.id}-legacy-${index}`,
    type: 'core/image' as const,
    version: 1 as const,
    props: { src: image.src, alt: image.alt, width: 1200, height: 800, caption: '' },
  })));
  const slides = $derived(block.children?.length ? block.children : legacySlides);
  const settings = $derived({
    autoplay: block.props.autoplay === true,
    interval: Math.max(1000, Math.min(15000, Number(block.props.interval) || 5000)),
    loop: block.props.loop !== false,
    showArrows: block.props.showArrows !== false,
    showIndicators: block.props.showIndicators !== false,
    pauseOnHover: block.props.pauseOnHover !== false,
    height: ['auto', 'small', 'medium', 'large', 'full'].includes(block.props.height)
      ? block.props.height
      : 'auto',
    effect: block.props.effect === 'fade' ? 'fade' : 'slide',
  });
  let element = $state<HTMLElement>();
  $effect(() => {
    slides; settings;
    if (element) return initializeCarousel(element);
  });
</script>

{#if slides.length}
  <section
    bind:this={element}
    class="zp-carousel"
    class:fade={settings.effect === 'fade'}
    class:has-indicators={settings.showIndicators}
    class:height-small={settings.height === 'small'}
    class:height-medium={settings.height === 'medium'}
    class:height-large={settings.height === 'large'}
    class:height-full={settings.height === 'full'}
    data-zp-carousel={JSON.stringify(settings)}
    role="region"
    aria-roledescription="carousel"
    aria-label="Content carousel"
    tabindex="0"
  >
    <div
      class="zp-carousel-track"
      style={settings.effect === 'slide' ? 'transform:translateX(0%)' : undefined}
    >
      {#each slides as slide, index (slide.id)}
        <div
          class="zp-carousel-slide"
          class:active={index === 0}
          aria-hidden={index !== 0}
          inert={index !== 0}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
        >
          {@render renderSlide(slide, depth + 1, `${scope}-${block.id}-${slide.id}`)}
        </div>
      {/each}
    </div>

    {#if settings.showArrows && slides.length > 1}
      <button class="arrow previous" type="button" aria-label="Previous slide" data-zp-carousel-control="previous" disabled={!settings.loop}>‹</button>
      <button class="arrow next" type="button" aria-label="Next slide" data-zp-carousel-control="next">›</button>
    {/if}

    {#if settings.showIndicators && slides.length > 1}
      <div class="indicators" role="group" aria-label="Choose slide">
        {#each slides as slide, index (slide.id)}
          <button
            type="button"
            class:active={index === 0}
            aria-label={`Go to slide ${index + 1}`}
            aria-current={index === 0 ? 'true' : undefined}
            data-zp-carousel-control={index}
          ></button>
        {/each}
      </div>
    {/if}
    {#if settings.autoplay && slides.length > 1}
      <button class="autoplay-toggle" type="button" data-zp-carousel-control="toggle">Pause slideshow</button>
    {/if}
    <span class="slide-status" aria-live="polite" aria-atomic="true" data-zp-carousel-status>1 of {slides.length}</span>
  </section>
{:else}
  <div class="zp-carousel-empty" role="note">
    <strong>Carousel belum memiliki slide.</strong>
    <span>Pilih Carousel di Layers, lalu gunakan Insert Module untuk menambahkan Group, Hero, Image, atau modul lainnya. Setiap modul langsung di dalam Carousel menjadi satu slide.</span>
  </div>
{/if}

<style>
  .zp-carousel{position:relative;isolation:isolate;overflow:hidden;width:100%;min-width:0;outline-offset:4px;touch-action:pan-y}
  .zp-carousel-track{display:flex;align-items:stretch;width:100%;transition:transform .45s cubic-bezier(.22,.61,.36,1)}
  .zp-carousel-slide{flex:0 0 100%;min-width:0;min-height:0}
  .zp-carousel.fade .zp-carousel-track{display:grid;transform:none;transition:none}
  .zp-carousel.fade .zp-carousel-slide{grid-area:1/1;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .45s ease,visibility .45s}
  .zp-carousel.fade .zp-carousel-slide.active{opacity:1;visibility:visible;pointer-events:auto}
  .zp-carousel.height-small .zp-carousel-slide{min-height:260px}
  .zp-carousel.height-medium .zp-carousel-slide{min-height:380px}
  .zp-carousel.height-large .zp-carousel-slide{min-height:520px}
  .zp-carousel.height-full .zp-carousel-slide{min-height:100svh}
  .zp-carousel .arrow{position:absolute;z-index:2;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:42px;height:42px;border:0;border-radius:50%;background:#101820b8;color:white;font:32px/1 sans-serif;cursor:pointer}
  .zp-carousel .arrow:disabled{opacity:.35;cursor:not-allowed}
  .zp-carousel .arrow.previous{left:14px}.zp-carousel .arrow.next{right:14px}
  .zp-carousel .indicators{position:absolute;z-index:2;left:50%;bottom:18px;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;gap:9px;padding:8px 12px;border-radius:30px;background:#10182055}
  .zp-carousel .indicators button{width:9px;height:9px;padding:0;border:0;border-radius:50%;background:#ffffffa0;cursor:pointer;transition:width .2s,background .2s}
  .zp-carousel .indicators button.active{width:24px;border-radius:8px;background:white}
  .autoplay-toggle{position:absolute;z-index:2;top:12px;right:12px;padding:8px 12px;border:1px solid #fff8;border-radius:6px;background:#101820e6;color:white;font:600 12px/1.4 sans-serif;cursor:pointer}
  .slide-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .zp-carousel-empty{display:grid;gap:5px;padding:20px;border:1px dashed var(--zp-color-border,#9ca3af);border-radius:8px;color:inherit}
  .zp-carousel-empty span{font-size:.9em;opacity:.7}
  @media(prefers-reduced-motion:reduce){.zp-carousel-track,.zp-carousel.fade .zp-carousel-slide,.zp-carousel .indicators button{transition:none}}
  :global(html[data-zpb-editing]) .zp-carousel-track,:global(html[data-zpb-editing]) .zp-carousel-slide{transition:none}
</style>
