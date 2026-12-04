<script lang="ts">
  import { onMount } from 'svelte';
  import {
    contentAdminBase,
    contentAdminPath,
    contentPath,
    type Content,
    type ContentType,
  } from '@zeropress/shared';
  import { api, send, notify, date, session } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  let {
    type,
    definition,
    onupdate,
  }: { type: string; definition?: ContentType; onupdate: () => void } = $props();
  const base = $derived(contentAdminBase(type));
  const plural = $derived(definition?.label || (type === 'post' ? 'Posts' : 'Pages'));
  const singular = $derived(definition?.singular.toLowerCase() || type);
  let items = $state<Content[]>([]),
    loading = $state(true),
    error = $state(''),
    query = $state(''),
    search = $state(''),
    status = $state('all'),
    category = $state('all'),
    month = $state('all'),
    appliedCategory = $state('all'),
    appliedMonth = $state('all');
  let selected = $state<string[]>([]),
    bulk = $state(''),
    currentPage = $state(1),
    perPage = $state(20),
    quick = $state<Content | null>(null),
    busy = $state(false),
    sortBy = $state('updatedAt'),
    ascending = $state(false),
    screenOptions = $state(false),
    expanded = $state<string[]>([]),
    siteUrl = $state('');
  let showAuthor = $state(true),
    showCategories = $state(true),
    showTags = $state(true),
    showDate = $state(true);
  let preferencesReady = $state(false);
  $effect(() => {
    if (preferencesReady)
      try {
        localStorage.setItem(
          `zp-list-${type}`,
          JSON.stringify({
            author: showAuthor,
            categories: showCategories,
            tags: showTags,
            date: showDate,
            perPage,
          }),
        );
      } catch {}
  });
  const filtered = $derived(
    items
      .filter(
        (c) =>
          c.type === type &&
          (status === 'all' ? c.status !== 'trash' : c.status === status) &&
          c.title.toLowerCase().includes(query.toLowerCase()) &&
          (appliedCategory === 'all' || c.categories.includes(appliedCategory)) &&
          (appliedMonth === 'all' || c.updatedAt.slice(0, 7) === appliedMonth),
      )
      .sort(
        (a, b) =>
          (sortBy === 'title'
            ? a.title.localeCompare(b.title)
            : a.updatedAt.localeCompare(b.updatedAt)) * (ascending ? 1 : -1),
      ),
  );
  const pageCount = $derived(Math.max(1, Math.ceil(filtered.length / perPage)));
  const pageNumber = $derived(Math.min(Math.max(1, currentPage), pageCount));
  const shown = $derived(filtered.slice((pageNumber - 1) * perPage, pageNumber * perPage));
  const categories = $derived([
    ...new Set(items.filter((c) => c.type === type).flatMap((c) => c.categories)),
  ]);
  const months = $derived(
    [...new Set(items.filter((c) => c.type === type).map((c) => c.updatedAt.slice(0, 7)))]
      .sort()
      .reverse(),
  );
  const counts = $derived(
    Object.fromEntries(
      ['all', 'published', 'draft', 'pending', 'scheduled', 'trash'].map((s) => [
        s,
        items.filter(
          (c) => c.type === type && (s === 'all' ? c.status !== 'trash' : c.status === s),
        ).length,
      ]),
    ),
  );
  async function load() {
    error = '';
    try {
      items = await api<Content[]>('content');
    } catch (e: any) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(`zp-list-${type}`) || '{}');
      if (typeof saved.author === 'boolean') showAuthor = saved.author;
      if (typeof saved.categories === 'boolean') showCategories = saved.categories;
      if (typeof saved.tags === 'boolean') showTags = saved.tags;
      if (typeof saved.date === 'boolean') showDate = saved.date;
      if (Number.isInteger(saved.perPage) && saved.perPage >= 1 && saved.perPage <= 100)
        perPage = saved.perPage;
    } catch {}
    preferencesReady = true;
    await load();
    try {
      siteUrl = (await api('settings')).url;
    } catch {}
  });
  function toggle(id: string) {
    selected = selected.includes(id) ? selected.filter((i) => i !== id) : [...selected, id];
  }
  async function update(c: Content, nextStatus: string) {
    try {
      await send(`content/${c.id}`, { ...c, status: nextStatus }, 'PUT');
      notify(nextStatus === 'trash' ? 'Moved to trash.' : 'Content updated.');
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function remove(c: Content) {
    if (!confirm('Permanently delete this item? This cannot be undone.')) return;
    try {
      await api(`content/${c.id}`, { method: 'DELETE' });
      await load();
      onupdate();
      notify('Item permanently deleted.');
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function applyBulk() {
    if (!bulk || !selected.length) return;
    if (
      bulk === 'delete' &&
      !confirm('Permanently delete selected content? This cannot be undone.')
    )
      return;
    busy = true;
    let count = 0;
    try {
      for (const id of selected) {
        const c = items.find((c) => c.id === id);
        if (!c) continue;
        if (bulk === 'delete') await api(`content/${id}`, { method: 'DELETE' });
        else await send(`content/${id}`, { ...c, status: bulk }, 'PUT');
        count++;
      }
      notify(`${count} item(s) updated.`);
    } catch (e: any) {
      notify(`${count} updated. ${e.message}`, true);
    } finally {
      selected = [];
      busy = false;
      await load();
      onupdate();
    }
  }
  async function saveQuick(e: SubmitEvent) {
    e.preventDefault();
    if (!quick) return;
    busy = true;
    try {
      await send(`content/${quick.id}`, quick, 'PUT');
      quick = null;
      notify('Changes saved.');
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  function sort(key: string) {
    ascending = sortBy === key ? !ascending : true;
    sortBy = key;
  }
  function selectAll(checked: boolean) {
    selected = checked
      ? [...new Set([...selected, ...shown.map((c) => c.id)])]
      : selected.filter((id) => !shown.some((c) => c.id === id));
  }
</script>

{#snippet pagination(position: string)}<div class="pagination">
    <span>{filtered.length} items</span><button
      aria-label={`First page ${position}`}
      disabled={pageNumber === 1}
      onclick={() => (currentPage = 1)}>«</button
    ><button
      aria-label={`Previous page ${position}`}
      disabled={pageNumber === 1}
      onclick={() => (currentPage = pageNumber - 1)}>‹</button
    ><label class="page-number"
      ><span class="sr-only">Current page {position}</span><input
        type="number"
        min="1"
        max={pageCount}
        value={pageNumber}
        onchange={(e) =>
          (currentPage = Math.min(pageCount, Math.max(1, e.currentTarget.valueAsNumber || 1)))}
      /></label
    ><span>of <strong>{pageCount}</strong></span><button
      aria-label={`Next page ${position}`}
      disabled={pageNumber >= pageCount}
      onclick={() => (currentPage = pageNumber + 1)}>›</button
    ><button
      aria-label={`Last page ${position}`}
      disabled={pageNumber >= pageCount}
      onclick={() => (currentPage = pageCount)}>»</button
    >
  </div>{/snippet}
<div class="page-heading content-heading">
  <h1>{plural}</h1>
  <a href={`${base}/new`} class="btn">Add {singular}</a><button
    class="screen-tab options-trigger"
    aria-expanded={screenOptions}
    onclick={() => (screenOptions = !screenOptions)}
    >Screen Options <Icon name="down" size={14} /></button
  >
</div>
{#if screenOptions}<section class="screen-options-panel">
    <h2>Columns</h2>
    <div>
      <label class="check-label"><input type="checkbox" bind:checked={showAuthor} />Author</label
      >{#if type === 'post'}<label class="check-label"
          ><input type="checkbox" bind:checked={showCategories} />Categories</label
        ><label class="check-label"><input type="checkbox" bind:checked={showTags} />Tags</label
        >{/if}<label class="check-label"
        ><input type="checkbox" bind:checked={showDate} />Date</label
      >
    </div>
    <label class="per-page"
      >Number of items per page:<input
        type="number"
        min="1"
        max="100"
        bind:value={perPage}
        onchange={() => {
          perPage = Math.min(100, Math.max(1, perPage || 20));
          currentPage = 1;
        }}
      /></label
    >
  </section>{/if}
<div class="list-heading">
  <div class="tabs status-filters">
    {#each ['all', 'published', 'draft', 'pending', 'scheduled', 'trash'] as value}{#if value === 'all' || counts[value]}<button
          class:active={status === value}
          onclick={() => {
            status = value;
            selected = [];
            currentPage = 1;
          }}
          >{value === 'all'
            ? 'All'
            : value === 'pending'
              ? 'Pending'
              : value[0].toUpperCase() + value.slice(1)}
          <span class="tab-count">({counts[value] || 0})</span></button
        >{/if}{/each}
  </div>
  <form
    class="search-field"
    onsubmit={(e) => {
      e.preventDefault();
      query = search;
      currentPage = 1;
    }}
  >
    <input type="search" bind:value={search} aria-label={`Search ${plural.toLowerCase()}`} /><button
      class="btn">Search {plural}</button
    >
  </form>
</div>
<div class="list-table-actions">
  <div class="toolbar-group">
    <select aria-label="Bulk action" bind:value={bulk}
      ><option value="">Bulk actions</option><option value="draft"
        >{status === 'trash' ? 'Restore' : 'Move to draft'}</option
      >{#if session.user?.role !== 'contributor'}<option value="published">Publish</option
        >{/if}{#if status === 'trash'}<option value="delete">Delete permanently</option
        >{:else}<option value="trash">Move to Trash</option>{/if}</select
    ><button class="btn" disabled={!bulk || !selected.length || busy} onclick={applyBulk}
      >Apply</button
    ><select aria-label="Filter by date" bind:value={month}
      ><option value="all">All dates</option>{#each months as m}<option value={m}
          >{new Date(`${m}-02`).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          })}</option
        >{/each}</select
    >{#if type === 'post'}<select aria-label="Filter category" bind:value={category}
        ><option value="all">All Categories</option>{#each categories as c}<option value={c}
            >{c}</option
          >{/each}</select
      >{/if}<button
      class="btn"
      onclick={() => {
        appliedCategory = category;
        appliedMonth = month;
        currentPage = 1;
      }}>Filter</button
    >
  </div>
  {@render pagination('top')}
</div>
{#if error}<p class="form-error" role="alert">
    {error} <button class="btn" onclick={load}>Try again</button>
  </p>{/if}
{#if loading}<div class="loading-panel">
    <span class="spinner"></span>
  </div>{:else}<div class="table-wrap posts-table">
    <table>
      <thead
        ><tr
          ><th class="check-col"
            ><input
              type="checkbox"
              aria-label="Select visible content"
              checked={shown.length > 0 && shown.every((c) => selected.includes(c.id))}
              onchange={(e) => selectAll(e.currentTarget.checked)}
            /></th
          ><th
            class="title-col"
            aria-sort={sortBy === 'title' ? (ascending ? 'ascending' : 'descending') : 'none'}
            ><button class="sort-heading" onclick={() => sort('title')}
              >Title <span>↕</span></button
            ></th
          >{#if showAuthor}<th class="secondary-col">Author</th
            >{/if}{#if type === 'post' && showCategories}<th class="secondary-col">Categories</th
            >{/if}{#if type === 'post' && showTags}<th class="secondary-col">Tags</th
            >{/if}{#if showDate}<th
              class="date-col"
              aria-sort={sortBy === 'updatedAt' ? (ascending ? 'ascending' : 'descending') : 'none'}
              ><button class="sort-heading" onclick={() => sort('updatedAt')}
                >Date <span>↕</span></button
              ></th
            >{/if}</tr
        ></thead
      >
      <tbody
        >{#each shown as c}
          {#if quick?.id === c.id}<tr class="inline-edit-row"
              ><td colspan="6"
                ><form class="inline-edit" onsubmit={saveQuick}>
                  <h2>QUICK EDIT</h2>
                  <div class="quick-edit-fields">
                    <div>
                      <label>Title<input bind:value={quick.title} maxlength="200" required /></label
                      ><label
                        >Slug<input
                          bind:value={quick.slug}
                          required
                          pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        /></label
                      >
                    </div>
                    <div>
                      {#if type === 'post'}<label
                          >Categories<input
                            value={quick.categories.join(', ')}
                            oninput={(e) =>
                              (quick!.categories = e.currentTarget.value
                                .split(',')
                                .map((t) => t.trim())
                                .filter(Boolean))}
                          /></label
                        ><label
                          >Tags<input
                            value={quick.tags.join(', ')}
                            oninput={(e) =>
                              (quick!.tags = e.currentTarget.value
                                .split(',')
                                .map((t) => t.trim())
                                .filter(Boolean))}
                          /></label
                        >{/if}
                    </div>
                    <div>
                      <label
                        >Status<select bind:value={quick.status}
                          ><option value="draft">Draft</option><option value="pending"
                            >Pending review</option
                          >{#if session.user?.role !== 'contributor'}<option value="published"
                              >Published</option
                            >{/if}<option value="trash">Trash</option
                          >{#if quick.status === 'scheduled'}<option value="scheduled"
                              >Scheduled</option
                            >{/if}</select
                        ></label
                      >
                    </div>
                  </div>
                  <div class="inline-edit-actions">
                    <button type="button" class="btn" onclick={() => (quick = null)}>Cancel</button
                    ><button class="btn primary" disabled={busy}
                      >{busy ? 'Updating…' : 'Update'}</button
                    >
                  </div>
                </form></td
              ></tr
            >
          {:else}<tr class:row-expanded={expanded.includes(c.id)}
              ><td class="check-col"
                ><input
                  type="checkbox"
                  aria-label={`Select ${c.title}`}
                  checked={selected.includes(c.id)}
                  onchange={() => toggle(c.id)}
                /></td
              ><td class="title-col"
                ><a class="table-title" href={contentAdminPath(c)}>{c.title || '(no title)'}</a
                >{#if c.status !== 'published'}<span class="post-state">
                    ({c.status === 'pending'
                      ? 'Pending'
                      : c.status[0].toUpperCase() + c.status.slice(1)})</span
                  >{/if}
                <div class="row-actions">
                    {#if c.type==='page' && c.status!=='trash'}<a href={'/builder/'+c.id}>Visual Builder</a><span>|</span>{/if}
                  {#if c.status === 'trash'}<button onclick={() => update(c, 'draft')}
                      >Restore</button
                    ><span>|</span><button class="trash-link" onclick={() => remove(c)}
                      >Delete Permanently</button
                    >{:else}<a href={contentAdminPath(c)}>Edit</a><span>|</span><button
                      onclick={() => (quick = structuredClone($state.snapshot(c)))}
                      >Quick Edit</button
                    ><span>|</span><button class="trash-link" onclick={() => update(c, 'trash')}
                      >Trash</button
                    >{#if c.status === 'published'}<span>|</span><a
                        href={`${siteUrl.replace(/\/$/, '')}${contentPath(c, definition ? [definition] : [])}`}
                        target="_blank"
                        rel="noreferrer">View</a
                      >{/if}{/if}
                </div>
                <button
                  class="row-toggle icon-btn"
                  aria-label={`Show details for ${c.title}`}
                  aria-expanded={expanded.includes(c.id)}
                  onclick={() =>
                    (expanded = expanded.includes(c.id)
                      ? expanded.filter((id) => id !== c.id)
                      : [...expanded, c.id])}><Icon name="down" /></button
                >
                <div class="mobile-row-details">
                  {c.author}<br />{c.categories.join(', ') || 'Uncategorized'}<br />{date(
                    c.updatedAt,
                  )}
                </div></td
              >{#if showAuthor}<td class="secondary-col"
                  ><span class="author-name">{c.author}</span></td
                >{/if}{#if type === 'post' && showCategories}<td class="secondary-col"
                  >{c.categories.join(', ') || 'Uncategorized'}</td
                >{/if}{#if type === 'post' && showTags}<td class="secondary-col"
                  >{c.tags.join(', ') || 'No tags'}</td
                >{/if}{#if showDate}<td class="date-col"
                  ><span
                    >{c.status === 'published'
                      ? 'Published'
                      : c.status === 'scheduled'
                        ? 'Scheduled'
                        : 'Last Modified'}</span
                  ><br />{new Date(c.updatedAt).toLocaleString('en-US', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}</td
                >{/if}</tr
            >{/if}
        {:else}<tr><td colspan="6">No {plural.toLowerCase()} found.</td></tr>{/each}</tbody
      >
      <tfoot
        ><tr
          ><th class="check-col"
            ><input
              type="checkbox"
              aria-label="Select visible content bottom"
              checked={shown.length > 0 && shown.every((c) => selected.includes(c.id))}
              onchange={(e) => selectAll(e.currentTarget.checked)}
            /></th
          ><th>Title</th>{#if showAuthor}<th class="secondary-col">Author</th
            >{/if}{#if type === 'post' && showCategories}<th class="secondary-col">Categories</th
            >{/if}{#if type === 'post' && showTags}<th class="secondary-col">Tags</th
            >{/if}{#if showDate}<th class="date-col">Date</th>{/if}</tr
        ></tfoot
      >
    </table>
  </div>
  <div class="list-table-actions bottom-actions">
    <span>{selected.length ? `${selected.length} selected` : ''}</span>{@render pagination(
      'bottom',
    )}
  </div>{/if}

<style>
  .content-heading {
    position: relative;
  }
  .content-heading > .btn {
    text-transform: capitalize;
  }
  .options-trigger {
    position: absolute;
    right: 60px;
    top: -23px;
  }
  .screen-options-panel {
    padding: 18px;
    border: 1px solid var(--border);
    background: var(--surface);
    margin-bottom: 20px;
  }
  .screen-options-panel h2 {
    font-size: 13px;
  }
  .screen-options-panel > div {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
  }
  .per-page {
    display: flex;
    flex-direction: row;
    align-items: center;
    margin-top: 20px;
    gap: 10px;
  }
  .per-page input {
    width: 70px;
  }
  .list-heading {
    display: flex;
    justify-content: space-between;
    align-items: end;
    margin: 10px 0 8px;
    gap: 15px;
  }
  .status-filters {
    margin: 0;
    flex-wrap: wrap;
  }
  .status-filters button {
    font-size: 13px;
  }
  .list-table-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin: 8px 0;
    flex-wrap: wrap;
  }
  .list-table-actions select {
    width: auto;
    max-width: 160px;
  }
  .posts-table {
    border: 1px solid #c3c4c7;
    box-shadow: 0 1px 1px #0001;
    background: white;
  }
  .check-col {
    width: 35px;
    padding: 10px 0 10px 10px;
  }
  .title-col {
    position: relative;
    width: 40%;
  }
  thead th,
  tfoot th {
    padding: 9px 10px;
    font-size: 14px;
  }
  tfoot th {
    border-top: 1px solid var(--border);
    border-bottom: 0;
  }
  td {
    padding: 12px 10px;
    font-size: 13px;
  }
  .sort-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    background: none;
    border: 0;
    padding: 0;
    color: var(--accent);
    font-size: 14px;
  }
  .sort-heading span {
    color: #a7aaad;
    font-size: 12px;
  }
  .row-actions {
    display: flex;
    gap: 5px;
    align-items: center;
    flex-wrap: wrap;
    visibility: hidden;
    margin-top: 5px;
    font-size: 12px;
    color: var(--accent);
  }
  .row-actions span {
    color: #a7aaad;
  }
  .row-actions button {
    border: 0;
    padding: 0;
    background: none;
    font-size: inherit;
    color: inherit;
  }
  .row-actions .trash-link {
    color: var(--danger);
  }
  tr:hover .row-actions,
  tr:focus-within .row-actions {
    visibility: visible;
  }
  .post-state {
    font-size: 13px;
    font-weight: 600;
  }
  .author-name {
    color: var(--muted);
  }
  .date-col {
    width: 180px;
    font-size: 12px;
  }
  .row-toggle,
  .mobile-row-details {
    display: none;
  }
  .inline-edit-row {
    background: var(--surface-soft);
  }
  .inline-edit {
    padding: 10px 5px;
  }
  .inline-edit h2 {
    font-size: 12px;
  }
  .quick-edit-fields {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr;
    gap: 30px;
  }
  .quick-edit-fields > div {
    display: grid;
    align-content: start;
    gap: 12px;
  }
  .quick-edit-fields label {
    font-size: 12px;
  }
  .inline-edit-actions {
    display: flex;
    justify-content: space-between;
    margin-top: 20px;
  }
  .page-number {
    display: block;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .bottom-actions {
    margin-top: 12px;
  }
  @media (max-width: 782px) {
    .list-heading {
      display: block;
    }
    .list-heading .search-field {
      margin: 15px 0;
    }
    .list-heading .search-field input {
      flex: 1;
      max-width: none;
    }
    .list-heading .search-field button {
      font-size: 12px;
    }
    .options-trigger {
      top: -34px;
      right: 60px;
    }
    .list-table-actions > .pagination {
      margin-left: auto;
    }
    .list-table-actions select {
      max-width: 140px;
    }
    .secondary-col,
    .date-col {
      display: none;
    }
    .title-col {
      width: auto;
    }
    .title-col > .table-title {
      padding-right: 24px;
      display: inline-block;
    }
    .row-actions {
      visibility: visible;
      margin-top: 12px;
      gap: 10px;
    }
    .row-actions a,
    .row-actions button {
      padding-block: 5px;
      min-height: 30px;
    }
    .row-toggle {
      display: flex;
      position: absolute;
      right: 3px;
      top: 7px;
    }
    .row-expanded .mobile-row-details {
      display: block;
      margin-top: 10px;
      font-size: 12px;
      color: #646970;
    }
    .quick-edit-fields {
      grid-template-columns: 1fr;
      gap: 15px;
    }
    .status-filters button {
      padding: 5px;
    }
    .per-page {
      flex-wrap: wrap;
    }
  }
</style>
