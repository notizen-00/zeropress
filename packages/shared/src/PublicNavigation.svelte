<script lang="ts">
  import { themeText, type NavigationItem, type ThemeRenderContext } from './theme';
  let { items, context, chevrons = false, settings = {} }: { items: NavigationItem[]; context?: ThemeRenderContext; chevrons?: boolean; settings?: Record<string,any> } = $props();
  const label = (value: string) =>
    value.startsWith('i18n:') ? themeText(context, value.slice(5)) : value;
  const url=(value:string)=>value.startsWith('asset:')?(context?.theme?.assetBase||'')+value.slice(6):value;
  const current=(value:string)=>value==='/' ? context?.route?.kind==='front-page' : value===context?.path;
</script>
{#snippet itemLabel(item:NavigationItem)}
  {#if item.image}<img class="menu-image" src={url(item.image)} alt="" loading="lazy"/>{/if}
  {#if item.icon}<span aria-hidden="true">{item.icon}</span>{/if}
  <span>{label(item.label)}{#if item.description}<small>{item.description}</small>{/if}</span>
{/snippet}

{#snippet links(nodes: NavigationItem[])}
  <ul>
    {#each nodes as item (item.id)}
      <li class:mega={item.mega} style:--menu-columns={item.columns||3}>
        {#if item.children?.length}
          <details>
            <summary>
              {@render itemLabel(item)}
              {#if chevrons}<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
            </summary>
            <ul>
              {#if item.url}<li><a href={url(item.url)} aria-current={current(item.url)?'page':undefined}>{@render itemLabel(item)}</a></li>{/if}
              {#each item.children as child}<li>
                  {#if child.children?.length}{@render links([child])}{:else}<a href={url(child.url)}
                      >{@render itemLabel(child)}</a
                    >{/if}
                </li>{/each}
            </ul>
          </details>
        {:else}<a href={url(item.url)} aria-current={current(item.url)?'page':undefined}>{@render itemLabel(item)}</a>{/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#if items.length}
  <div class="zp-navigation" class:chevrons class:builder-menu={settings.builder} class:nav-sticky={settings.floating === "sticky"} class:nav-floating={settings.floating === "floating"} data-link-style={settings.linkStyle||'plain'} data-layout={settings.layout||'left'} data-zp-navigation
    style:--menu-text={settings.textColor||'var(--zp-color-foreground, #202c42)'}
    style:--menu-active={settings.activeColor||'var(--zp-color-primary, #315bc5)'}
    style:--menu-panel-text={settings.dropdownColor||'var(--zp-color-foreground, #202c42)'}
    style:--menu-panel={settings.dropdownBackground||'var(--zp-color-background, #fff)'}
    style:--nav-top={(settings.floatTop??16)+'px'} style:--nav-inset={(settings.floatInset??24)+'px'} style:--nav-surface={settings.surfaceColor||'var(--zp-color-background, #fff)'} style:--nav-radius={(settings.radius??28)+'px'} style:--nav-shadow={settings.shadow==='strong'?'0 18px 48px #10182826':settings.shadow==='none'?'none':'0 8px 28px #10182816'}
    style:--menu-font={(settings.fontSize||14)+'px'} style:--menu-gap={(settings.gap??12)+'px'}>
    {#if settings.logo || settings.brand}<a class="menu-brand" href={url(settings.logoUrl||'/')}>
      {#if settings.logo}<img src={url(settings.logo)} alt={settings.brand||context?.settings.title||'Home'} style:width={(settings.logoWidth||120)+'px'}/>{:else}{settings.brand}{/if}
    </a>{/if}
    <button
      type="button"
      class="zp-menu-button"
      data-zp-drawer-open
      hidden
      aria-expanded="false"
      aria-haspopup="dialog">{themeText(context, 'navigation.menu', 'Menu')}</button
    >
    <div data-zp-nav-content>
      <nav aria-label={themeText(context, 'navigation.primary', 'Main navigation')}>
        {@render links(items)}
      </nav>
    </div>
    <dialog aria-label={themeText(context, 'navigation.primary', 'Main navigation')} data-zp-drawer>
      <button type="button" class="zp-menu-button" data-zp-drawer-close
        >{themeText(context, 'navigation.close', 'Close menu')}</button
      >
    </dialog>
  </div>
{/if}

<style>
  .zp-navigation{display:flex;align-items:center;width:100%;max-width:none;min-width:0;box-sizing:border-box}
  .zp-navigation.nav-sticky{position:sticky;top:var(--nav-top);z-index:50}
  .zp-navigation.nav-floating{position:fixed;top:var(--nav-top);left:var(--nav-inset);right:var(--nav-inset);width:auto;max-width:none;z-index:1000;background:var(--nav-surface);border-radius:var(--nav-radius);box-shadow:var(--nav-shadow);padding:8px clamp(12px,2vw,28px);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
  .zp-navigation.nav-floating .builder-menu{width:100%}
  @media(max-width:767px){.zp-navigation.nav-floating{left:12px;right:12px;top:8px;padding:6px 10px;border-radius:18px}}
  .menu-image{width:28px;height:28px;object-fit:contain;flex-shrink:0}
  small{display:block;font-size:.8em;font-weight:400}
  .builder-menu{display:flex;align-items:center;flex-wrap:wrap;gap:16px;position:relative;width:100%;max-width:none;min-width:0;box-sizing:border-box}
  .menu-brand{flex-shrink:0}.menu-brand img{max-width:100%;height:auto;max-height:100px;object-fit:contain}
  .builder-menu > [data-zp-nav-content]{margin-inline-start:auto;min-width:0}
  .builder-menu[data-layout=center]{justify-content:center}
  .builder-menu[data-layout=center] > [data-zp-nav-content]{margin-inline-start:0}
  .builder-menu[data-layout=right]{flex-direction:row-reverse}
  .builder-menu :global(nav > ul){gap:var(--menu-gap)}
  .builder-menu :global(a),.builder-menu :global(summary){color:var(--menu-text);font-size:var(--menu-font);border-radius:0;gap:8px}
  .builder-menu :global(a:hover),.builder-menu :global(a[aria-current]),.builder-menu :global(summary:hover){color:var(--menu-active);background:transparent}
  .builder-menu[data-link-style=underline] :global(nav > ul > li > a),
  .builder-menu[data-link-style=underline] :global(nav > ul > li > details > summary),
  .builder-menu[data-link-style=underline-hover] :global(nav > ul > li > a:hover),
  .builder-menu[data-link-style=underline-hover] :global(nav > ul > li > details > summary:hover),
  .builder-menu[data-link-style=underline-hover] :global(a[aria-current]){text-decoration:underline;text-underline-offset:8px;text-decoration-thickness:2px}
  .builder-menu[data-link-style=pill] :global(a:hover),.builder-menu[data-link-style=pill] :global(a[aria-current]){border-radius:999px;background:var(--menu-active);color:var(--menu-panel)}
  .builder-menu[data-link-style=outline] :global(nav > ul > li > a),.builder-menu[data-link-style=outline] :global(nav > ul > li > details > summary){border:1px solid currentColor;border-radius:4px}
  .builder-menu :global(details > ul){background:var(--menu-panel);color:var(--menu-panel-text);border-radius:4px;border:1px solid currentColor}
  .builder-menu :global(details > ul a),.builder-menu :global(details > ul summary){color:var(--menu-panel-text)}
  .builder-menu :global(.mega){position:static}
  :global(.zp-node:has(> .builder-menu .mega)){flex:1;min-width:0}
  .builder-menu :global(.mega > details[open] > ul){grid-template-columns:repeat(var(--menu-columns),minmax(0,1fr));box-sizing:border-box;width:100%;min-width:0;max-width:100%;top:100%;inset-inline:0;padding:20px}
  .builder-menu :global(.mega > details[open] > ul a){white-space:normal;overflow-wrap:anywhere}
  .builder-menu dialog{background:var(--menu-panel);color:var(--menu-panel-text)}
  .builder-menu dialog :global(.mega > details[open] > ul){grid-template-columns:1fr;width:100%;max-width:100%}
  @media(max-width:1023px){
    .zp-navigation{width:100%;max-width:100%}
    .builder-menu :global(.mega > details[open] > ul){position:static;grid-template-columns:1fr;width:100%;max-width:100%}
  }

  .zp-navigation :global(ul) {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .zp-navigation :global(li) {
    position: relative;
    min-width: 0;
  }
  .zp-navigation :global(details) {
    padding: 0;
    border: 0;
  }
  .zp-navigation :global(a),
  .zp-navigation :global(summary),
  .zp-menu-button {
    min-height: 48px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    color: var(--zp-on-surface);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
    border-radius: 24px;
  }
  .zp-navigation :global(summary) {
    cursor: pointer;
    list-style: none;
    gap: 8px;
  }
  .zp-navigation:not(.chevrons) :global(summary)::after {
    content: '+';
  }
  .zp-navigation:not(.chevrons) :global(details[open] > summary)::after {
    content: '−';
  }
  .zp-navigation :global(a:hover),
  .zp-navigation :global(summary:hover) {
    background: var(--zp-secondary-container);
    color: var(--zp-on-secondary-container);
  }
  .chevrons :global(summary svg) {
    flex: 0 0 16px;
  }
  .chevrons :global(details[open] > summary svg) {
    transform: rotate(180deg);
  }
  .zp-navigation :global(details > ul) {
    display: none;
    position: absolute;
    inset-inline-end: 0;
    min-width: min(280px, 75vw);
    max-width: 85vw;
    padding: 8px;
    background: var(--zp-surface-container-high);
    border: 1px solid var(--zp-outline);
    border-radius: 16px;
    z-index: 5;
  }
  .zp-navigation :global(details[open] > ul) {
    display: grid;
  }
  .zp-navigation :global(details ul ul) {
    position: static;
    min-width: 0;
    max-width: 100%;
    display: block;
    border: 0;
    padding: 0;
  }
  .zp-menu-button {
    border: 1px solid var(--zp-outline);
    background: var(--zp-surface-container);
    color: var(--zp-on-surface);
    cursor: pointer;
  }
  .zp-menu-button[hidden],
  :global(.zp-site .zp-navigation[data-enhanced] > .zp-menu-button) {
    display: none;
  }
  dialog {
    position: fixed;
    inset: 0 0 0 auto;
    margin: 0;
    height: 100dvh;
    max-height: 100dvh;
    width: min(360px, 100%);
    max-width: 100%;
    padding: 24px;
    border: 0;
    background: var(--zp-surface-container-low);
    color: var(--zp-on-surface);
    overflow: auto;
  }
  dialog::backdrop {
    background: #0008;
  }
  dialog :global(nav > ul) {
    display: grid;
    margin-top: 24px;
  }
  dialog :global(details > ul) {
    position: static;
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }
  @media (max-width: 1023px) {
    :global(.zp-site .zp-navigation[data-enhanced] > .zp-menu-button) {
      display: flex;
    }
    :global(.zp-site .zp-navigation[data-enhanced] > [data-zp-nav-content]) {
      display: none;
    }
    .zp-navigation :global(details > ul) {
      position: static;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    :global([data-zp-motion='enabled']) .zp-menu-button,
    :global([data-zp-motion='enabled']) .zp-navigation :global(a) {
      transition: background-color 160ms ease;
    }
  }
</style>
