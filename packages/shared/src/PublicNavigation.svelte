<script lang="ts">
  import { themeText, type NavigationItem, type ThemeRenderContext } from './theme';
  let { items, context, chevrons = false }: { items: NavigationItem[]; context?: ThemeRenderContext; chevrons?: boolean } = $props();
  const label = (value: string) =>
    value.startsWith('i18n:') ? themeText(context, value.slice(5)) : value;
</script>

{#snippet links(nodes: NavigationItem[])}
  <ul>
    {#each nodes as item (item.id)}
      <li>
        {#if item.children?.length}
          <details>
            <summary>
              {label(item.label)}
              {#if chevrons}<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
            </summary>
            <ul>
              <li><a href={item.url}>{label(item.label)}</a></li>
              {#each item.children as child}<li>
                  {#if child.children?.length}{@render links([child])}{:else}<a href={child.url}
                      >{label(child.label)}</a
                    >{/if}
                </li>{/each}
            </ul>
          </details>
        {:else}<a href={item.url}>{label(item.label)}</a>{/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#if items.length}
  <div class="zp-navigation" class:chevrons data-zp-navigation>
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
