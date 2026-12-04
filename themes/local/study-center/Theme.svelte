<script lang="ts">
  import type { Snippet } from 'svelte';
  import { contentPath } from '@zeropress/shared';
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
  const articles = $derived(context.content.filter(item => item.type === 'post').slice(0, 3));
  const paths = [
    { id: 'design', title: 'Design studio', text: 'Study how layout, type and color work together.', exercise: 'Choose a printed page. Sketch its grid, then try the same layout with a different typeface.', icon: 'M4 16 15 5l4 4L8 20H4z M13 7l4 4' },
    { id: 'technology', title: 'Technology lab', text: 'Take an idea from a sketch to a working prototype.', exercise: 'Pick one everyday task. Outline the input and result, then build the smallest working version.', icon: 'm8 6-6 6 6 6 m8-12 6 6-6 6 m-3-15-2 18' },
    { id: 'business', title: 'Business school', text: 'Practice making decisions with real constraints.', exercise: 'Interview one prospective customer. Write down the problem in their words before proposing a solution.', icon: 'M3 8h18v12H3z M8 8V5h8v3 M3 12l9 3 9-3' },
    { id: 'teaching', title: 'Teaching practice', text: 'Turn a skill you know into a lesson others can use.', exercise: 'Write a single learning objective. Design a five-minute activity that lets someone demonstrate it.', icon: 'm2 9 10-5 10 5-10 5z M6 12v5l6 3 6-3v-5' },
  ];
  const pathLinks = paths.map(path => ({ id: path.id, label: path.title, url: '/#' + path.id }));
  const library = $derived(articles.map(item => ({ id: item.id, label: item.title, url: contentPath(item, context.contentTypes) })));
  const guideLinks = [{ id: 'guide', label: 'Learning guide', url: '/#guide' }, { id: 'programs', label: 'All programs', url: '/#programs' }];
  const siteLinks = $derived(menus?.primary?.length ? menus.primary : guideLinks);
  const nav = $derived<NavigationItem[]>([
    { id: 'programs', label: 'Programs', url: '/#programs', children: pathLinks },
    { id: 'paths', label: 'Learning paths', url: '/#programs' },
    ...(library.length ? [{ id: 'library', label: 'Library', url: '/#library', children: library }] : []),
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
      {#if home}
        <section id="programs" class="programs">
          <div class="wrap"><h2>Explore our learning paths</h2>
            <div class="path-grid">{#each paths as path}
              <details class="path" id={path.id}><summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d={path.icon}/></svg><strong>{path.title}</strong><span>{path.text}</span><b>First exercise <i>＋</i></b></summary><p>{path.exercise}</p></details>
            {/each}</div>
          </div>
        </section>
        {#if library.length}<section id="library" class="wrap resources"><h2>From the library</h2>
          <div class="article-grid">{#each articles as item}<a href={contentPath(item,context.contentTypes)}><strong>{item.title}</strong>{#if item.excerpt}<p>{item.excerpt}</p>{/if}<span>Read article →</span></a>{/each}</div>
        </section>{/if}
        <section class="guide wrap" id="guide"><div><h2>Plan your first lesson</h2><p>Choose a learning path, open its first exercise, and set aside time to practice.</p></div><a class="action" href="#programs">Choose a path →</a></section>
      {/if}
      <footer><div class="wrap">
        <div class="footer-cols"><div>{@render brand()}<p>{context.settings.tagline || 'A place for practical, independent learning.'}</p></div>
          <div><h3>Programs</h3>{#each pathLinks as item}<a href={href(item.url)}>{item.label}</a>{/each}</div>
          <div><h3>Learning center</h3>{#each guideLinks as item}<a href={href(item.url)}>{item.label}</a>{/each}</div>
          <div><h3>Resources</h3>{#each menus?.footer?.length ? menus.footer : siteLinks as item}<a href={href(item.url)}>{item.label}</a>{/each}</div>
        </div>
        {@render blocks([block])}
        <div class="legal"><span>© {new Date(context.generatedAt).getFullYear()} {context.settings.title}</span><a href="/feed.xml">RSS feed</a></div>
      </div></footer>
    {:else}
      <div class="page-block">{@render blocks([block])}</div>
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
  .programs,.resources { padding-block:64px; }
  .programs { background:var(--zp-color-muted); }
  h2 { font:750 clamp(28px,3vw,40px)/1.15 var(--zp-font-heading); margin:0 0 30px; letter-spacing:-.035em; }
  .programs h2,.resources h2 { text-align:center; }
  .path-grid,.article-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; align-items:start; }
  .path,.article-grid a { background:var(--zp-color-background); border:1px solid var(--zp-color-border); border-radius:12px; padding:21px; }
  .path summary { display:grid; gap:11px; }
  .path svg { box-sizing:content-box; padding:11px; color:#225ecf; background:#e6efff; border-radius:12px; }
  .path:nth-child(2) svg { color:#17705e; background:#e2f6ed; }
  .path:nth-child(3) svg { color:#92561a; background:#fff0d9; }
  .path:nth-child(4) svg { color:#8746ab; background:#f5eafb; }
  .path summary span,.path p,.article-grid p { color:#52617a; font-size:14px; }
  .path summary b,.article-grid span { color:var(--zp-color-primary); font-size:13px; }
  .path i { font-style:normal; }
  .path[open] i { visibility:hidden; }
  .article-grid { grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr)); }
  .article-grid a { color:inherit; text-decoration:none; display:grid; gap:10px; }
  .guide { background:#132841; color:white; margin-block:50px; border-radius:22px; padding:clamp(22px,5vw,58px); display:flex; align-items:center; justify-content:space-between; gap:24px; }
  .guide h2 { margin:0; }.guide p { max-width:42ch; margin-bottom:0; color:#d1ddec; }.guide a { flex-shrink:0; }
  footer { background:#081c2b; color:#fff; }
  .footer-cols { display:grid; grid-template-columns:1.35fr repeat(3,1fr); gap:32px; padding-block:58px; }
  footer h3 { font-size:16px; margin:0 0 16px; }.footer-cols p,footer a:not(.brand),.legal { color:#bccbd9; font-size:14px; }
  footer a:not(.brand) { text-decoration:none; display:block; margin-block:8px; }footer a:hover { text-decoration:underline; }
  .legal { border-top:1px solid #30414e; display:flex; justify-content:space-between; align-items:center; min-height:65px; }
  .page-block { width:min(calc(100% - 40px),var(--zp-content-width)); margin-inline:auto; }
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
    .programs,.resources { padding-block:40px; }.guide { flex-direction:column; align-items:start; }
    .study :global(.columns),.study :global(.grid) { grid-template-columns:1fr; }.footer-cols { gap:22px; }
  }
  @media(max-width:440px) { .path-grid { grid-template-columns:1fr; }.footer-cols > :first-child { grid-column:1/-1; } }
</style>
