<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock, ThemeTemplate } from '@zeropress/shared/theme';

  let { template, blocks, variables }: {
    template:ThemeTemplate; blocks:Snippet<[CoreBlock[]]>; variables:string;
  } = $props();
  const home=$derived(template.id==='front-page');
  const isPart=(block:CoreBlock,slug:string)=>block.type==='core/template-part'&&block.props.slug===slug;
</script>

<div class="material-you zp-site" data-theme-layout="material-you" style={variables}>
  {#if home}
    {@render blocks(template.blocks.filter(block=>isPart(block,'header')))}
    <main id="zp-main">
      {#each template.blocks.filter(block=>!isPart(block,'header')&&!isPart(block,'footer')) as block (block.id)}
        <section id={block.id}>
          {#if block.id==='features'}<span id="themes"></span>{/if}
          {@render blocks([block])}
        </section>
      {/each}
    </main>
    {@render blocks(template.blocks.filter(block=>isPart(block,'footer')))}
  {:else}
    {@render blocks(template.blocks)}
  {/if}
</div>

<style>
  .material-you { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; background: var(--zp-color-background); color: var(--zp-color-foreground); font: 400 1rem/1.5 var(--zp-font-body); overflow-wrap: anywhere; }
  .material-you > :global(*) { flex-shrink: 0; }
  .material-you > :global(.zp-node:has(.footer)) { margin-top: auto; width: 100%; }
  .material-you :global(*) { box-sizing: border-box; }
  .material-you :global(:where(a)) { color: inherit; }
  .material-you :global(:where(a, button, summary)) { -webkit-tap-highlight-color: transparent; }
  .material-you :global(:where(a:focus-visible, button:focus-visible, summary:focus-visible)) { outline: 3px solid var(--zp-color-primary); outline-offset: 5px; }
  .material-you :global(:where(p, h1, h2, h3, figure)) { margin: 0; }
  .material-you :global(:where(h1, h2, h3)) { color: inherit; font-family: var(--zp-font-heading); }
  .material-you :global(:where(img)) { display: block; max-width: 100%; height: auto; }
  .material-you :global(:where(.row)) { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
  .material-you :global(:where(.grid, .columns)) { display: grid; grid-template-columns: repeat(var(--zp-columns,2), minmax(0,1fr)); gap: 1.25rem; }
  .material-you :global(:where(.container)) { max-width: 72rem; margin-inline: auto; padding: clamp(1.5rem,5vw,4rem); }
  .material-you :global(:where(.zp-posts, .zp-data-grid, .zp-gallery)) { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 1.5rem; }
  .material-you :global(:where(.header)) { max-width: 76rem; margin: auto; padding: .7rem 2.5rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
  .material-you :global(:where(.my-brand)) { display: inline-flex; align-items: center; gap: .6rem; color: #270c44; font-size: 1.85rem; font-weight: 800; letter-spacing: -.055em; text-decoration: none; }
  .material-you :global(:where(.my-brand)::before) { content: ''; width: .85rem; height: .85rem; margin: -.85rem 1rem 0 0; background: #7b4ed5; border-radius: 5px; box-shadow: 1rem 0 #7041c7, 0 1rem #7041c7, 1rem 1rem #9469e0; }
  .material-you :global(:where(.header > .zp-node:has(.zp-navigation))) { margin-inline: auto; }
  .material-you :global(:where(.header .zp-navigation)) { width: auto; }
  .material-you :global(:where(.header nav a, .header nav summary)) { font-weight: 600; padding: .6rem; }
  .material-you :global(:where(.header .my-header-actions)) { gap: 1rem; }
  .material-you :global(.zp-menu-button) { background: #eee2fc; color: #47206e; border: 1px solid #e5d9f3; }
  .material-you :global(:where(.my-button)) { display: inline-flex; justify-content: center; align-items: center; min-height: 44px; padding: .7rem 1.4rem; border-radius: 99px; background: linear-gradient(120deg,#7041c7,#8158da); color: white; font-size: .9rem; font-weight: 650; text-decoration: none; transition: box-shadow .18s ease, transform .18s ease; }
  .material-you :global(:where(.my-button:hover)) { box-shadow: 0 6px 18px #7041c72b; transform: translateY(-2px); }
  .material-you :global(:where(.my-soft)) { background: #eee2fc; color: #47206e; }
  .material-you :global(:where(.my-text-link)) { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; font-weight: 650; font-size: .95rem; }
  .material-you :global(:where(.my-text-link:hover)) { text-decoration: underline; text-underline-offset: 5px; }

  .material-you :global(:where(.my-hero)) { max-width: 76rem; margin: auto; grid-template-columns: .87fr 1.13fr; gap: 0; padding: 4rem 2.5rem 2rem; align-items: center; }
  .material-you :global(:where(.my-hero-copy)) { position: relative; z-index: 1; }
  .material-you :global(:where(.my-eyebrow)) { width: fit-content; border-radius: 99px; background: #eee1fc; padding: .45rem 1.1rem; margin-bottom: 1.25rem; font-size: .8rem; font-weight: 650; }
  .material-you :global(:where(.my-headline)) { max-width: 13.5ch; font-size: clamp(2.6rem,4.6vw,3.8rem); font-weight: 800; line-height: 1.04; letter-spacing: -.055em; }
  .material-you :global(:where(.my-emphasis)) { color: #9466d8; font: italic 700 clamp(3.7rem,6vw,5.2rem)/1.05 Georgia,serif; letter-spacing: -.045em; margin-bottom: 1.25rem; }
  .material-you :global(:where(.my-hero-description)) { max-width: 30rem; color: #494258; font-size: 1rem; line-height: 1.45; }
  .material-you :global(:where(.my-hero-actions)) { margin-block: 1.6rem; gap: 2rem; }
  .material-you :global(:where(.my-primary-action)) { padding-inline: 1.7rem; min-height: 48px; font-size: 1rem; }
  .material-you :global(:where(.my-note)) { max-width: 26rem; color: #60576d; font-size: .9rem; }
  .material-you :global(:where(.my-art figure)) { margin: -1.7rem -2rem -1rem -.5rem; }
  .material-you :global(:where(.my-art img)) { width: 100%; mix-blend-mode: multiply; }
  .material-you :global(:where(.my-ribbon)) { max-width: 75rem; margin: .5rem auto 0; padding: .9rem 1.25rem; border-radius: 99px; background: #eddefa; color: #552a82; text-align: center; font-size: .78rem; font-weight: 600; letter-spacing: .16em; }
  .material-you :global(:where(.my-benefits-section)) { max-width: 76rem; margin: auto; padding: 3rem 1.7rem 2.5rem; }
  .material-you :global(:where(.my-section-heading)) { text-align: center; font-size: clamp(1.8rem,3.2vw,2.6rem); line-height: 1.15; font-weight: 750; letter-spacing: -.045em; }
  .material-you :global(:where(.my-section-description)) { max-width: 46rem; margin: .7rem auto 2rem; text-align: center; color: #51485f; line-height: 1.4; }
  .material-you :global(:where(.my-benefits)) { gap: 1.2rem; }
  .material-you :global(:where(.my-benefit)) { position: relative; isolation: isolate; overflow: hidden; padding: 1.3rem 2.4rem 1.6rem; border-radius: 30px; min-height: 13.5rem; }
  .material-you :global(:where(.my-benefit)::after) { content: ''; position: absolute; z-index: -1; top: -2.5rem; right: -2.5rem; width: 9rem; height: 7rem; border-radius: 30% 60% 30% 70%; background: var(--my-shape); transform: rotate(24deg); }
  .material-you :global(:where(.my-pink)) { background: #fcecf2; --my-shape: #ffd3db; }
  .material-you :global(:where(.my-mint)) { background: #eaf8ee; --my-shape: #c8efd4; }
  .material-you :global(:where(.my-yellow)) { background: #fff8e0; --my-shape: #ffe8a6; }
  .material-you :global(:where(.my-card-icon)) { display: grid; place-content: center; width: 4.6rem; height: 3.5rem; margin-bottom: .6rem; border-radius: 45%; background: var(--my-shape); font-size: 2.5rem; line-height: 1; }
  .material-you :global(:where(.my-mint .my-card-icon)) { color: #075b4b; }
  .material-you :global(:where(.my-yellow .my-card-icon)) { color: #986000; }
  .material-you :global(:where(.my-benefit h3)) { margin-bottom: .4rem; font-size: 1.35rem; line-height: 1.2; letter-spacing: -.04em; font-weight: 750; }
  .material-you :global(:where(.my-benefit p:not(.my-card-icon))) { font-size: .95rem; color: #494258; line-height: 1.4; }
  .material-you :global(:where(.my-features-section)) { max-width: 80rem; margin: 0 auto; padding: 1.6rem 3.3rem 2rem; border-radius: 44px 44px 0 0; background: radial-gradient(ellipse at 0 0,#eadcfc,transparent 46%),radial-gradient(ellipse at 100% 65%,#e4d2fa,transparent 45%),#f4edfe; }
  .material-you :global(:where(.my-features-section .my-section-description)) { margin-bottom: 1.25rem; }
  .material-you :global(:where(.my-features)) { gap: 1rem; }
  .material-you :global(:where(.my-feature)) { position: relative; padding: 1.25rem 1.15rem 1.3rem 6.1rem; border: 1px solid white; border-radius: 28px; background: #fcf9ffb8; }
  .material-you :global(:where(.my-feature-icon)) { position: absolute; left: 1rem; top: .8rem; display: grid; place-content: center; width: 4.25rem; height: 3.2rem; border-radius: 45%; color: #6741b0; background: #e8d9fc; font-size: 2.4rem; line-height: 1; }
  .material-you :global(:where(.my-feature-themes)) { background: #edf4ffcf; }
  .material-you :global(:where(.my-feature-themes .my-feature-icon)) { background: #c6e8ff; color: #036a9a; }
  .material-you :global(:where(.my-feature-blocks)) { background: #fdebffcf; }
  .material-you :global(:where(.my-feature-blocks .my-feature-icon)) { background: #facdf6; color: #83339a; }
  .material-you :global(:where(.my-feature h3)) { margin-bottom: .4rem; font-size: 1.2rem; line-height: 1.2; letter-spacing: -.035em; }
  .material-you :global(:where(.my-feature p:not(.my-feature-icon))) { font-size: .8rem; line-height: 1.4; }
  .material-you :global(:where(.my-bottom-action)) { display: flex; width: fit-content; margin: 1.6rem auto 0; }
  .material-you :global(:where(.footer)) { max-width: 76rem; margin: auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.4rem; padding: 2rem 2.5rem; }
  .material-you :global(:where(.footer p, .footer small)) { color: #60536d; font-size: .85rem; }
  .material-you :global(:where(.footer small)) { width: 100%; text-align: center; }
  @media(max-width:1023px) {
    .material-you :global(:where(.header)) { padding-inline: 1.25rem; flex-wrap: wrap; }
    .material-you :global(:where(.header > .zp-node:has(.zp-navigation))) { order: 3; width: 100%; margin: 0; }
    .material-you :global(:where(.header .zp-navigation)) { width: 100%; }
    .material-you :global(:where(.header .zp-menu-button)) { background: #eee2fc; color: #47206e; }
    .material-you :global(:where(.header .my-header-actions)) { gap: .4rem; }
    .material-you :global(:where(.my-hero)) { padding: 2.5rem 1.5rem 2rem; }
    .material-you :global(:where(.my-headline)) { font-size: clamp(2.5rem,4.8vw,3.6rem); }
    .material-you :global(:where(.my-art figure)) { margin: 0 -1rem; }
    .material-you :global(:where(.my-benefit)) { padding: 1.25rem; }
    .material-you :global(:where(.my-features-section)) { padding-inline: 1.5rem; }
    .material-you :global(:where(.my-feature)) { padding: 1.3rem; }
    .material-you :global(:where(.my-feature-icon)) { position: static; margin-bottom: .7rem; }
  }
  @media(max-width:767px) {
    .material-you :global(:where(.my-hero)) { gap: 1.5rem; padding-top: 1.8rem; }
    .material-you :global(:where(.my-headline)) { font-size: clamp(2.7rem,9vw,3.7rem); }
    .material-you :global(:where(.my-emphasis)) { font-size: 4.2rem; }
    .material-you :global(:where(.my-hero-actions)) { gap: .6rem; align-items: flex-start; }
    .material-you :global(:where(.my-ribbon)) { margin: 0 1rem; font-size: .65rem; line-height: 1.8; letter-spacing: .09em; }
    .material-you :global(:where(.my-benefits-section)) { padding: 2.3rem 1.25rem; }
    .material-you :global(:where(.my-benefit)) { padding: 1.5rem; min-height: auto; }
    .material-you :global(:where(.my-features-section)) { padding: 2rem 1.25rem; }
    .material-you :global(:where(.footer)) { padding-inline: 1.25rem; }
    .material-you :global(:where(.my-brand)) { font-size: 1.4rem; }
    .material-you :global(:where(.my-header-actions .my-button)) { padding: .6rem .8rem; font-size: .75rem; }
  }
  @media(prefers-reduced-motion:reduce) {
    .material-you :global(:where(.my-button)) { transition: none; }
    .material-you :global(:where(.my-button:hover)) { transform: none; }
  }
</style>
