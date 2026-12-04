<script lang="ts">
  import { onMount } from 'svelte';
  import { api, send, notify } from '$lib/api.svelte';
  import type { NavigationItem } from '@zeropress/shared/theme';
  let menus = $state<any[]>([]),
    selected = $state(''),
    items = $state<NavigationItem[]>([]),
    name = $state(''),
    revision = $state(1),
    busy = $state(false),
    error = $state(''),
    loading = $state(true);
  async function load() {
    try {
      menus = await api('v1/navigations');
      if (menus.length) choose(selected || menus[0].id);
    } catch (cause: any) {
      error = cause.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);
  function choose(menuId: string) {
    error = '';
    selected = menuId;
    const menu = menus.find((item) => item.id === menuId);
    items = structuredClone($state.snapshot(menu?.items || []));
    name = menu?.name || '';
    revision = menu?.revision || 1;
  }
  function add(nodes: NavigationItem[]) {
    nodes.push({ id: crypto.randomUUID(), label: 'New link', url: '/', children: [] });
  }
  function reorder(nodes: NavigationItem[], index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= nodes.length) return;
    [nodes[index], nodes[target]] = [nodes[target], nodes[index]];
  }
  async function save() {
    busy = true;
    error = '';
    try {
      const result = await send(
        `v1/navigations${selected ? '/' + selected : ''}`,
        { name, items, ...(selected ? { revision } : {}) },
        selected ? 'PATCH' : 'POST',
      );
      selected = result.id;
      revision = result.revision;
      await load();
      notify('Menu draft saved. Publish the assigned theme to update the public site.');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  async function remove() {
    busy = true;
    try {
      await api(`v1/navigations/${selected}`, {
        method: 'DELETE',
        body: JSON.stringify({ revision }),
      });
      selected = '';
      await load();
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

{#snippet links(nodes: NavigationItem[], depth: number)}
  <ol class="menu-tree">
    {#each nodes as item, index (item.id)}<li>
        <div class="menu-row">
          <label>Label<input bind:value={item.label} maxlength="100" /></label><label
            >URL<input bind:value={item.url} placeholder="/about/" /></label
          >
          <div class="menu-actions">
            <button
              class="button small"
              disabled={index === 0}
              onclick={() => reorder(nodes, index, -1)}
              aria-label={`Move ${item.label} up`}>↑</button
            ><button
              class="button small"
              disabled={index === nodes.length - 1}
              onclick={() => reorder(nodes, index, 1)}
              aria-label={`Move ${item.label} down`}>↓</button
            ><button
              class="button small"
              disabled={depth >= 7}
              onclick={() => add((item.children ||= []))}>Add child</button
            >{#if index > 0}<button
                class="button small"
                onclick={() => {
                  const [node] = nodes.splice(index, 1);
                  (nodes[index - 1].children ||= []).push(node);
                }}>Indent</button
              >{/if}<button class="text-danger" onclick={() => nodes.splice(index, 1)}
              >Remove</button
            >
          </div>
        </div>
        {#if item.children?.length}{@render links(item.children, depth + 1)}{/if}
      </li>{/each}
  </ol>
{/snippet}
<div class="navigation-editor panel">
  <div class="navigation-toolbar">
    <label
      >Menu<select value={selected} onchange={(event) => choose(event.currentTarget.value)}
        ><option value="">New menu</option>{#each menus as menu}<option value={menu.id}
            >{menu.name}</option
          >{/each}</select
      ></label
    ><button class="button" onclick={() => choose('')}>Create menu</button>
  </div>
  {#if error}<div class="notice error" role="alert">{error}</div>{/if}
  {#if loading}<p>Loading menus…</p>{:else}<label class="menu-name"
      >Menu name<input bind:value={name} required maxlength="100" /></label
    >{@render links(items, 0)}<button class="button" onclick={() => add(items)}>Add link</button>
    <div class="navigation-footer">
      <p>Assign this menu under Customize → Navigation locations, then publish the theme.</p>
      <button class="button primary" disabled={busy || !name.trim()} onclick={save}
        >Save menu draft</button
      >{#if selected}<button class="button danger" disabled={busy} onclick={remove}
          >Delete menu</button
        >{/if}
    </div>{/if}
</div>

<style>
  .navigation-editor {
    padding: 24px;
    margin-top: 20px;
  }
  .navigation-toolbar {
    display: flex;
    gap: 12px;
    align-items: end;
    margin-bottom: 20px;
  }
  .navigation-editor label {
    display: grid;
    gap: 6px;
    font-size: 12px;
  }
  .menu-name {
    max-width: 400px;
  }
  .menu-tree {
    list-style: none;
    padding: 0;
    margin: 14px 0;
  }
  .menu-tree .menu-tree {
    padding-left: 24px;
    border-left: 2px solid var(--border);
  }
  .menu-row {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    padding: 12px;
    margin: 8px 0;
    border-radius: 8px;
  }
  .menu-actions {
    grid-column: 1/-1;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .navigation-footer {
    margin-top: 24px;
    border-top: 1px solid var(--border);
    padding-top: 16px;
  }
  .navigation-footer p {
    font-size: 12px;
    color: var(--muted);
  }
  .navigation-footer button {
    margin-right: 8px;
  }
  @media (max-width: 600px) {
    .menu-row {
      grid-template-columns: 1fr;
    }
    .menu-tree .menu-tree {
      padding-left: 12px;
    }
    .navigation-editor {
      padding: 16px;
    }
    .menu-actions button {
      min-height: 44px;
    }
  }
</style>
