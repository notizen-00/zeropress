<script lang="ts">
  import NavigationItems from './NavigationItems.svelte';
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
    ><NavigationItems bind:items />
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
    .navigation-editor {
      padding: 16px;
    }

  }
</style>
