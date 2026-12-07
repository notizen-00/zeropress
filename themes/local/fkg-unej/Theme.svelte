<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock, ThemeTemplate } from '@zeropress/shared/theme';

  let { template, blocks, variables }: {
    template: ThemeTemplate;
    blocks: Snippet<[CoreBlock[]]>;
    variables: string;
  } = $props();
</script>

<div class="faculty zp-site" data-theme-layout="fkg-unej" style={variables}>
  {@render blocks(template.blocks)}
</div>

<style>
  .faculty { position: relative; min-height: 100vh; background: var(--zp-color-background); color: var(--zp-color-foreground); font-family: var(--zp-font-body); overflow-wrap: anywhere; }
  .faculty :global(*) { box-sizing: border-box; }
  .faculty :global(a) { color: var(--zp-color-primary); }
  .faculty :global(img) { max-width: 100%; height: auto; }
  .faculty :global(h1), .faculty :global(h2) { font-family: var(--zp-font-heading); }
  .faculty :global(.container), .faculty :global(.footer) { width: min(100% - 2rem, 80rem); margin-inline: auto; padding-block: 2rem; }
  .faculty :global(.footer) { border-top: 1px solid var(--zp-color-border); }
  .faculty :global(.columns), .faculty :global(.grid) { display: grid; grid-template-columns: repeat(var(--zp-columns, 2), minmax(0, 1fr)); gap: 1rem; }
  .faculty :global(.row) { display: flex; align-items: center; flex-wrap: wrap; gap: 1rem; }

  .faculty :global(.header) { position: relative; z-index: 3; padding: 1.8rem max(4vw, calc((100% - 84rem) / 2)) 1rem; background: #10192c; color: white; }
  .faculty :global(.zp-node:has(> .zp-node > .header):has(+ [data-zp-block="faculty-hero"])) { position: absolute; inset: 0 0 auto; z-index: 3; }
  .faculty :global(.zp-node:has(+ [data-zp-block="faculty-hero"]) .header) { background: transparent; }
  .faculty :global([data-zp-block="utility"] > .row) { flex-wrap: nowrap; padding-inline: .7rem; gap: 1rem; }
  .faculty :global([data-zp-block="identity"]) { margin-inline-end: auto; }
  .faculty :global([data-zp-block="identity"] figure) { margin: 0; }
  .faculty :global([data-zp-block="identity"] img) { display: block; width: clamp(10rem, 15vw, 15rem); }
  .faculty :global([data-zp-block="language"]) { position: relative; z-index: 2; }
  .faculty :global([data-zp-block="language"] summary) { display: flex; align-items: center; gap: .55rem; background: white; color: #20232a; padding: .65rem .85rem; font-weight: 700; cursor: pointer; }
  .faculty :global([data-zp-block="language"] summary::before) { content: ''; width: 1.8rem; height: 1.15rem; background: linear-gradient(#dd1022 50%, #fff 50%); border: 1px solid #ddd; }
  .faculty :global([data-zp-block="language"] summary::after) { content: '⌄'; }
  .faculty :global([data-zp-block="language"] .zp-accordion-content) { position: absolute; right: 0; min-width: 11rem; background: white; padding: .5rem; }
  .faculty :global([data-zp-block="language"] a) { display: block; padding: .5rem; color: #10192c; }
  .faculty :global([data-zp-block="search-link"] a) { display: grid; place-content: center; position: relative; width: 44px; height: 44px; font-size: 0; }
  .faculty :global([data-zp-block="search-link"] a::before) { content: ''; width: 12px; height: 12px; border: 2px solid white; border-radius: 50%; }
  .faculty :global([data-zp-block="search-link"] a::after) { content: ''; position: absolute; width: 8px; height: 2px; background: white; transform: rotate(45deg); top: 30px; left: 27px; }
  .faculty :global(.header .builder-menu) { margin-top: clamp(1.25rem, 5vh, 3rem); }
  .faculty :global(.header .builder-menu > [data-zp-nav-content]) { flex: 1; }
  .faculty :global(.header nav > ul) { justify-content: space-between; }
  .faculty :global(.header nav a), .faculty :global(.header nav summary) { padding-inline: .45rem; font-weight: 700; text-decoration: none; }
  .faculty :global(.header nav details > ul) { min-width: 12.5rem; background: var(--menu-panel); color: var(--menu-panel-text); border: 0; border-top: 2px solid #139e91; border-radius: 0; padding: 0; gap: 0; }
  .faculty :global(.header nav details > ul a) { font-size: .84rem; padding: .7rem .9rem; border-bottom: 1px solid #ffffff20; }
  .faculty :global(.header .zp-menu-button) { color: white; background: #10192c; border: 1px solid #ffffff66; }
  @media (min-width: 1024px) {
    .faculty :global(.header) { padding-top: 2.6rem; }
    .faculty :global(.header nav > ul > li > details > summary), .faculty :global(.header nav > ul > li > a) { min-height: 5rem; }
    .faculty :global(.header nav > ul > li:not(.mega) > details > ul) { top: 100%; inset-inline: 0 auto; }
    .faculty :global(.header nav > ul > li:nth-last-child(-n+2):not(.mega) > details > ul) { inset-inline: auto 0; }
  }

  .faculty :global([data-zp-block="faculty-hero"] > .container) { width: 100%; position: relative; isolation: isolate; display: grid; align-content: center; min-height: max(40rem, 100svh); padding: 11rem 4vw 5rem; border-bottom: 5px solid #f1a829; color: white; background: #192d35; text-align: center; }
  .faculty :global([data-zp-block="campus-photo"]) { position: absolute; inset: 0; z-index: -1; }
  .faculty :global([data-zp-block="campus-photo"] figure) { height: 100%; margin: 0; }
  .faculty :global([data-zp-block="campus-photo"] img) { display: block; width: 100%; height: 100%; object-fit: cover; filter: brightness(.37); }
  .faculty :global([data-zp-block="hero-copy"] .stack) { display: grid; gap: clamp(1rem, 3vh, 1.8rem); justify-items: center; }
  .faculty :global([data-zp-block="intro"] p) { margin: 0; color: #61d6c5; font-size: clamp(1.05rem, 1.55vw, 1.5rem); font-weight: 700; }
  .faculty :global([data-zp-block="headline"] h1) { margin: 0 auto; max-width: 36ch; color: inherit; font-size: clamp(2rem, 3.6vw, 3.4rem); line-height: 1.03; font-weight: 800; letter-spacing: -.025em; text-wrap: balance; }
  .faculty :global([data-zp-block="description"] p) { margin: 0 auto; max-width: 80rem; font-size: clamp(1rem, 1.28vw, 1.25rem); line-height: 1.23; font-weight: 650; text-wrap: balance; }
  .faculty :global(.zp-node:has(> .zp-node > .header):has(+ [data-zp-block="page-banner"])) { position: absolute; inset: 0 0 auto; z-index: 3; }
  .faculty :global(.zp-node:has(+ [data-zp-block="page-banner"]) .header) { background: transparent; }
  .faculty :global([data-zp-block="page-banner"] > .group) { position: relative; isolation: isolate; min-height: 28.5rem; padding: 17rem 1.25rem 6rem; background: #192d35; color: white; text-align: center; }
  .faculty :global([data-zp-block="page-photo"]) { position: absolute; inset: 0; z-index: -1; }
  .faculty :global([data-zp-block="page-photo"] figure) { height: 100%; margin: 0; }
  .faculty :global([data-zp-block="page-photo"] img) { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; filter: brightness(.45); }
  .faculty :global([data-zp-block="page-title"] h1) { margin: 0 0 1.5rem; color: inherit; font-size: clamp(1.6rem, 2vw, 2rem); line-height: 1.2; }
  .faculty :global([data-zp-block="page-breadcrumb"] > .row) { justify-content: center; gap: .65rem; }
  .faculty :global([data-zp-block="page-breadcrumb"] a), .faculty :global([data-zp-block="page-breadcrumb"] h2) { margin: 0; font-size: .75rem; font-weight: 700; text-transform: uppercase; }
  .faculty :global([data-zp-block="page-breadcrumb"] a) { color: #65dfc5; text-decoration: none; }
  .faculty :global([data-zp-block="breadcrumb-current"]) { display: flex; align-items: center; gap: .65rem; }
  .faculty :global([data-zp-block="breadcrumb-current"]::before) { content: '›'; }
  .faculty :global([data-zp-block="page-article"] > .container) { width: min(100% - 2.5rem, 81rem); padding-block: clamp(3rem, 5.25vw, 6.25rem); line-height: 1.65; }
  .faculty :global([data-zp-block="page-article"] h2) { color: var(--zp-color-primary); font-size: 1.5rem; line-height: 1.35; }
  .faculty :global([data-zp-block="page-article"] p), .faculty :global([data-zp-block="page-article"] li) { font-size: 1rem; }
  @media (max-width: 1023px) {
    .faculty :global(.header) { padding: 1rem; }
    .faculty :global(.header .builder-menu) { margin-top: 1rem; }
    .faculty :global(.header dialog nav > ul) { gap: .25rem; }
    .faculty :global(.header dialog nav details > ul) { min-width: 0; }
    .faculty :global(.header dialog nav a), .faculty :global(.header dialog nav summary) { white-space: normal; }
    .faculty :global([data-zp-block="utility"] > .row) { padding: 0; gap: .35rem; }
    .faculty :global([data-zp-block="faculty-hero"] > .container) { padding: 11rem 1.25rem 4rem; }
  }
  @media (max-width: 640px) {
    .faculty :global(.columns), .faculty :global(.grid) { grid-template-columns: 1fr; }
  }
</style>
