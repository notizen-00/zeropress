<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock, NavigationItem, ThemeRenderContext, ThemeTemplate } from '@zeropress/shared/theme';
  import classroom from './classroom.webp';

  let { context, template, blocks, variables }: {
    context: ThemeRenderContext;
    template: ThemeTemplate;
    blocks: Snippet<[CoreBlock[]]>;
    variables: string;
  } = $props();
  const home = $derived(template.id === 'front-page');
  const menus = $derived(context.theme?.draft.navigations);
  const identity = $derived(context.theme?.draft.identity);
  const guideLinks = [{ id: 'guide', label: 'Learning guide', url: '/#guide' }, { id: 'programs', label: 'All programs', url: '/#programs' }];
  const siteLinks = $derived(menus?.primary?.length ? menus.primary : guideLinks);
  const nav = $derived<NavigationItem[]>([
    { id: 'programs', label: 'Programs', url: '/#programs' },
    { id: 'library', label: 'Library', url: '/#library' },
    { id: 'guide', label: 'Learning guide', url: '/#guide' },
    { id: 'resources', label: 'Resources', url: '/', children: siteLinks },
  ]);
  function asset(url?: string) {
    return url?.startsWith('asset:') ? context.theme!.assetBase + url.slice(6) : url;
  }
  function href(url: string) {
    return home && url.startsWith('/#') ? url.slice(1) : url;
  }
</script>

{#snippet brand()}
  <a class="brand" href="/">
    {#if identity?.logo}<img src={asset(identity.logo)} alt="" />
    {:else}<span class="brand-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5q4-1 8 2 4-3 8-2v13q-4-1-8 2-4-3-8-2z M12 7v13"/></svg></span>{/if}
    <span>{context.settings.title}</span>
  </a>
{/snippet}
{#snippet links(items: NavigationItem[], level = 0)}
  <ul>
    {#each items as item (item.id)}
      <li>
        {#if item.children?.length}
          <details name={'study-menu-' + level}><summary>{item.label}</summary>
            <div class="submenu"><a href={href(item.url)}>{item.label}</a>{@render links(item.children, level + 1)}</div>
          </details>
        {:else}<a href={href(item.url)}>{item.label}</a>{/if}
      </li>
    {/each}
  </ul>
{/snippet}

<div class="study zp-site" style={variables} data-theme-layout="study-center">
  {#each template.blocks as block (block.id)}
    {#if block.type === 'core/template-part' && block.props.slug === 'header'}
      <header class="bar"><div class="wrap bar-inner">
        {@render brand()}
        <nav class="desktop" aria-label="Main navigation">{@render links(nav)}</nav>
        <a class="action header-action" href={href('/#programs')}>Explore programs</a>
        <details class="mobile"><summary aria-label="Navigation menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg></summary>
          <nav aria-label="Mobile navigation">{@render links(nav)}</nav>
        </details>
      </div>{@render blocks([block])}</header>
    {:else if home && block.id === 'study-intro'}
      <section class="hero wrap">
        <div class="hero-copy">{@render blocks([block])}</div>
        <div class="art">
          <img class="portrait" src={asset(identity?.backgroundImage) || classroom} alt="An instructor teaching in a classroom" fetchpriority="high" />
          <a class="lesson-card" href={href('/#teaching')}><span class="card-icon">↗</span><small>LEARNING PATH</small><strong>Teaching practice</strong><span>View program →</span></a>
          <a class="lesson-note" href={href('/#guide')}><b aria-hidden="true">▶</b><span><small>GET STARTED</small><strong>Your first lesson</strong></span></a>
        </div>
      </section>
    {:else if block.type === 'core/template-part' && block.props.slug === 'footer'}
      <footer><div class="wrap">
        <div class="footer-cols"><div>{@render brand()}<p>{context.settings.tagline || 'A place for practical, independent learning.'}</p></div>
          <div><h3>Explore</h3><a href={href('/#programs')}>Programs</a><a href={href('/#library')}>Library</a></div>
          <div><h3>Learning center</h3><a href={href('/#guide')}>Learning guide</a><a href={href('/#programs')}>All programs</a></div>
          <div><h3>Resources</h3>{#each menus?.footer?.length ? menus.footer : siteLinks as item}<a href={href(item.url)}>{item.label}</a>{/each}</div>
        </div>
        {@render blocks([block])}
        <div class="legal"><span>© {new Date(context.generatedAt).getFullYear()} {context.settings.title}</span><a href="/feed.xml">RSS feed</a></div>
      </div></footer>
    {:else}
      <div class="page-block" class:home-section={home}>{@render blocks([block])}</div>
    {/if}
  {/each}
</div>

<style>
  .study {
    display:flex;
    flex-direction:column;
    min-height:100vh;
    min-height:100svh;
    color:var(--zp-color-foreground);
    background:var(--zp-color-background);
    font:var(--zp-font-size-body)/1.55 var(--zp-font-body);
    overflow-wrap:anywhere;
  }
  .study > footer { width:100%; margin-top:auto; flex-shrink:0; }
  .study > .page-block { flex:1 0 auto; }
  .study :global(*),.study :global(*::before),.study :global(*::after) { box-sizing:border-box; }
  .wrap { width:min(960px,calc(100% - 48px)); margin-inline:auto; }
  .bar { position:sticky; top:0; z-index:5; background:var(--zp-color-background); border-bottom:1px solid var(--zp-color-border); }
  .bar-inner { min-height:80px; display:flex; align-items:center; justify-content:space-between; gap:18px; }
  .bar :global(.zp-node:empty) { display:none; }
  .brand { display:inline-flex; align-items:center; gap:9px; font-weight:800; font-size:21px; line-height:1.1; letter-spacing:-.04em; text-decoration:none; color:inherit; min-width:0; }
  .brand > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .brand img { max-width:80px; max-height:36px; object-fit:contain; }
  .brand-icon { background:var(--zp-color-primary); color:white; border-radius:5px; width:34px; height:35px; flex:none; display:grid; place-items:center; box-shadow:inset 0 -3px #0002; }
  svg { width:22px; height:22px; }
  nav { font-size:14px; font-weight:650; }
  nav ul { list-style:none; padding:0; margin:0; }
  .desktop > ul { display:flex; align-items:center; gap:clamp(12px,1.5vw,24px); }
  nav a,nav summary { color:inherit; text-decoration:none; display:block; padding:10px 0; white-space:nowrap; }
  summary { cursor:pointer; list-style:none; }
  summary::-webkit-details-marker { display:none; }
  nav summary::after { content:''; display:inline-block; width:6px; height:6px; border:solid currentColor; border-width:0 1.5px 1.5px 0; transform:rotate(45deg); margin:0 0 3px 7px; }
  nav details { position:relative; }
  .submenu,.mobile nav { background:var(--zp-color-background); color:var(--zp-color-foreground); padding:12px 20px; border:1px solid var(--zp-color-border); border-radius:10px; box-shadow:0 12px 32px #14294618; }
  .desktop .submenu { position:absolute; min-width:180px; top:100%; right:0; }
  nav a:hover,nav summary:hover { color:var(--zp-color-primary); }
  .action,.hero :global(.zp-action) { display:inline-flex; align-items:center; justify-content:center; padding:11px 19px; min-height:42px; background:var(--zp-color-primary); color:var(--zp-on-primary); font-size:14px; font-weight:700; text-decoration:none; border-radius:8px; }
  .header-action { white-space:nowrap; }
  .mobile { display:none; }
  .hero { display:grid; grid-template-columns:1fr 1fr; align-items:center; gap:48px; min-height:520px; padding-block:36px; }
  .hero-copy :global(h1) { font:750 clamp(36px,3.35vw,49px)/1.12 var(--zp-font-heading); margin:12px 0 22px; letter-spacing:-.04em; }
  .hero-copy :global(h1::first-line) { color:var(--zp-color-primary); }
  .hero-copy :global(p) { max-width:36ch; font-size:18px; line-height:1.6; color:#52617a; margin:0; }
  .hero-copy :global(.subject) { color:var(--zp-color-primary); font-size:14px; font-weight:750; letter-spacing:.07em; text-transform:uppercase; }
  .hero-copy :global(.row) { margin-top:26px; gap:12px; }
  .hero :global(.secondary) { background:transparent; color:inherit; box-shadow:inset 0 0 0 1px #a8b6c8; }
  .art { aspect-ratio:1.05; position:relative; isolation:isolate; }
  .art::before { content:''; background:var(--zp-color-primary); position:absolute; inset:8% -1% 4% 3%; border-radius:48% 52% 52% 48% / 38% 50% 50% 62%; transform:rotate(-9deg); }
  .portrait { position:absolute; width:90%; height:91%; top:2%; left:3%; object-fit:cover; object-position:center; border-radius:52% 46% 29% 55% / 42% 48% 49% 54%; }
  .lesson-card,.lesson-note { position:absolute; display:grid; gap:4px; background:white; color:#202c42; text-decoration:none; padding:14px; border-radius:10px; box-shadow:0 6px 24px #182b4b2a; font-size:14px; }
  .lesson-card { right:-3%; top:5%; width:148px; }
  .art small { font-size:9px; letter-spacing:.1em; font-weight:700; color:#52617a; }
  .card-icon,.lesson-note b { background:#e9f1ff; color:#2265d7; display:grid; place-items:center; width:35px; height:35px; border-radius:9px; font-size:20px; }
  .lesson-card > span:last-child { font-size:12px; color:#295ca6; }
  .lesson-note { left:0; bottom:0; display:flex; align-items:center; gap:12px; }
  .lesson-note strong { display:block; }
  .study section[id],.path { scroll-margin-top:96px; }
  .study-programs,.study-library { width:100%; padding:64px max(24px,calc((100% - 960px)/2)); }
  .study-programs { background:var(--zp-color-muted); }
  .study-library { background:var(--zp-color-background); }
  h2 { font:750 clamp(28px,3vw,40px)/1.15 var(--zp-font-heading); margin:0 0 30px; letter-spacing:-.035em; }
  .study-programs > :global(.zp-node) { width:min(960px,100%); margin-inline:auto; }
  .study-programs > :global(.zp-node:first-child),.study-library > :global(.zp-node:first-child) { text-align:center; }
  .path-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; align-items:stretch; }
  .path { min-width:0; background:var(--zp-color-background); border:1px solid var(--zp-color-border); border-radius:12px; padding:21px; }
  .path :global(h3) { font:700 18px/1.25 var(--zp-font-heading); margin:0 0 12px; }
  .path :global(p) { color:#52617a; font-size:14px; margin:0 0 10px; }
  .path :global(.path-exercise) { padding-top:12px; border-top:1px solid var(--zp-color-border); }
  .study-library > :global(.zp-node) { width:min(960px,100%); margin-inline:auto; }
  .study-library :global(.zp-related-posts),.study-library :global(.zp-post-grid) { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
  .study-guide { width:min(960px,calc(100% - 48px)); margin:50px auto; background:#132841; color:white; border-radius:22px; padding:clamp(22px,5vw,58px); display:flex; align-items:center; justify-content:space-between; gap:24px; }
  .study-guide :global(h2) { margin:0; }.study-guide :global(p) { max-width:42ch; margin-bottom:0; color:#d1ddec; }.study-guide :global(.zp-action) { flex-shrink:0; }
  footer { background:#081c2b; color:#fff; }
  .footer-cols { display:grid; grid-template-columns:1.35fr repeat(3,1fr); gap:32px; padding-block:58px; }
  footer h3 { font-size:16px; margin:0 0 16px; }.footer-cols p,footer a:not(.brand),.legal { color:#bccbd9; font-size:14px; }
  footer a:not(.brand) { text-decoration:none; display:block; margin-block:8px; }footer a:hover { text-decoration:underline; }
  .legal { border-top:1px solid #30414e; display:flex; justify-content:space-between; align-items:center; min-height:65px; }
  .page-block { width:min(calc(100% - 40px),var(--zp-content-width)); margin-inline:auto; }
  .page-block.home-section { width:100%; max-width:none; margin-inline:0; }
  .page-block :global(main) { padding-block:40px; }
  .study :global(.row) { display:flex; flex-wrap:wrap; gap:var(--zp-spacing-lg); }
  .study :global(.columns),.study :global(.grid) { display:grid; grid-template-columns:repeat(var(--zp-columns,2),minmax(0,1fr)); gap:var(--zp-spacing-lg); }
  .study :global(img:not(.portrait)),.study :global(video) { max-width:100%; }
  .study :global([data-zp-body] .zp-blocks > [data-zp-full-section]) { width:100vw!important; max-width:none!important; margin-inline:calc(50% - 50vw)!important; }
  .study :global([data-zp-body] .zp-blocks > [data-zp-wide-section]) { width:min(100vw,var(--zp-wide-width))!important; max-width:none!important; margin-inline:calc((100% - min(100vw,var(--zp-wide-width))) / 2)!important; }
  @media(max-width:860px) {
    .desktop { display:none; }.mobile { display:block; }.mobile > summary { width:42px; height:42px; display:grid; place-items:center; }
    .mobile nav { position:absolute; top:100%; inset-inline:12px; max-height:70vh; overflow:auto; }.mobile .submenu { border:0; box-shadow:none; padding-block:0; }
    .header-action { margin-left:auto; }.path-grid,.footer-cols { grid-template-columns:repeat(2,minmax(0,1fr)); }
  }
  @media(max-width:600px) {
    .wrap { width:calc(100% - 32px); }.bar-inner { min-height:62px; gap:8px; }.brand { font-size:17px; }.header-action { font-size:12px; padding-inline:10px; }
    .hero { grid-template-columns:1fr; gap:18px; padding-block:30px; }.art { width:min(92%,400px); margin:auto; }.lesson-card { right:-3%; }
    .study-programs,.study-library { padding:40px 16px; }
    .study-guide { width:calc(100% - 32px); flex-direction:column; align-items:start; }
    .path-grid,.study-library :global(.zp-related-posts),.study-library :global(.zp-post-grid) { grid-template-columns:1fr; }
    .study :global(.columns),.study :global(.grid) { grid-template-columns:1fr; }.footer-cols { gap:22px; }
  }
  @media(max-width:440px) { .footer-cols > :first-child { grid-column:1/-1; } }

  /* Study Center component design system: energetic, friendly, learning-focused */
  .study :global(.zp-action) {
    display:inline-flex;align-items:center;justify-content:center;gap:.55rem;
    min-height:46px;padding:12px 23px;border:1px solid var(--zp-color-primary);
    border-radius:12px;background:var(--zp-color-primary);color:var(--zp-on-primary,#fff)!important;
    font:750 .92rem/1.15 var(--zp-font-body);letter-spacing:-.01em;
    text-decoration:none;box-shadow:0 5px 0 color-mix(in srgb,var(--zp-color-primary) 72%,#102b57);
    transition:transform .18s ease,box-shadow .18s ease,filter .18s ease;
  }
  .study :global(.zp-action:hover) {transform:translateY(-2px);box-shadow:0 7px 0 color-mix(in srgb,var(--zp-color-primary) 72%,#102b57);filter:brightness(1.05);text-decoration:none}
  .study :global(.zp-action:active) {transform:translateY(2px);box-shadow:0 2px 0 color-mix(in srgb,var(--zp-color-primary) 72%,#102b57)}
  .study :global(.zp-posts article) {border:1px solid #e1eaf7;border-radius:18px;background:#fff;box-shadow:0 8px 24px #1e4d8510;overflow:hidden;transition:transform .2s ease,box-shadow .2s ease}
  .study :global(.zp-posts article:hover) {transform:translateY(-5px);box-shadow:0 16px 34px #1e4d8520}
  .study :global(.zp-posts article img) {width:100%;height:205px;object-fit:cover}
  .study :global(.zp-posts article h2) {font:750 1.2rem/1.3 var(--zp-font-heading);letter-spacing:-.025em;margin:8px 18px;color:#202c42}
  .study :global(.zp-posts article p:not(.zp-meta)) {margin:0 18px 20px;color:#5c6b82;font-size:.92rem}
  .study :global(.zp-posts article .zp-meta) {margin:16px 18px 0;color:var(--zp-color-primary);font-size:.75rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
  .study :global(input),.study :global(textarea),.study :global(select) {
    width:100%;min-height:48px;padding:12px 15px;border:1px solid #d8e4f3;
    border-radius:12px;background:#f8fbff;color:#202c42;font:inherit;outline:none;
    transition:border-color .18s ease,box-shadow .18s ease,background .18s ease;
  }
  .study :global(input:focus),.study :global(textarea:focus),.study :global(select:focus) {
    border-color:var(--zp-color-primary);background:#fff;box-shadow:0 0 0 4px color-mix(in srgb,var(--zp-color-primary) 13%,transparent);
  }
  .study :global(blockquote) {margin:2rem 0;padding:20px 24px;border:1px solid #dce9fb;border-left:5px solid var(--zp-color-primary);border-radius:0 14px 14px 0;background:#f3f7ff;color:#34445c;font-weight:600}
  .study :global(hr) {border:0;border-top:1px solid #e3ebf6;margin:2rem 0}
  .study :global(a:not(.zp-action):hover) {text-underline-offset:4px}
</style>
