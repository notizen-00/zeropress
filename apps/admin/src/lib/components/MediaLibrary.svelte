<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { modal } from '$lib/modal';
  import { api, notify, date } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  let { onupdate }: { onupdate: () => void } = $props();
  let items = $state<any[]>([]),
    query = $state(''),
    loading = $state(true),
    uploading = $state(false),
    view = $state('grid'),
    selected = $state<any>(null),
    dragging = $state(false),
    showUpload = $state(false),
    error = $state(''),
    bulk = $state(false),
    checked = $state<string[]>([]),
    month = $state('all');
  let input = $state<HTMLInputElement>();
  const filtered = $derived(
    items.filter(
      (m) =>
        m.name.toLowerCase().includes(query.toLowerCase()) &&
        (month === 'all' || m.createdAt.slice(0, 7) === month),
    ),
  );
  const months = $derived([...new Set(items.map((m) => m.createdAt.slice(0, 7)))].sort().reverse());
  async function load() {
    try {
      items = await api('media');
    } catch (e: any) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    showUpload = page.url.searchParams.has('upload');
    void load();
  });
  $effect(() => {
    if (page.url.searchParams.has('upload')) showUpload = true;
  });
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    uploading = true;
    error = '';
    let count = 0;
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10_000_000) throw new Error(`${file.name} exceeds 10 MB.`);
        const form = new FormData();
        form.append('file', file);
        await api('media', { method: 'POST', body: form });
        count++;
      }
      notify(`${count} image(s) added to your library.`);
    } catch (e: any) {
      error = e.message;
    } finally {
      uploading = false;
      await load();
      onupdate();
      if (input) input.value = '';
    }
  }
  async function saveAlt() {
    if (!selected) return;
    try {
      await api(`media/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ alt: selected.alt }),
      });
      notify('Attachment updated.');
      await load();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function remove() {
    if (!selected || !confirm('Permanently delete this file? This cannot be undone.')) return;
    try {
      await api(`media/${selected.id}`, { method: 'DELETE' });
      selected = null;
      await load();
      onupdate();
      notify('File deleted.');
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  function select(m: any) {
    if (bulk)
      checked = checked.includes(m.id) ? checked.filter((id) => id !== m.id) : [...checked, m.id];
    else selected = { ...m };
  }
  async function deleteSelected() {
    if (!checked.length || !confirm('Permanently delete selected files? This cannot be undone.'))
      return;
    try {
      for (const id of checked) await api(`media/${id}`, { method: 'DELETE' });
      checked = [];
      bulk = false;
      notify('Selected files deleted.');
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      await load();
      onupdate();
    }
  }
  function next(direction: number) {
    const index = filtered.findIndex((m) => m.id === selected?.id);
    const item = filtered[index + direction];
    if (item) selected = { ...item };
  }
</script>

<div class="page-heading">
  <h1>Media Library</h1>
  <button class="btn" onclick={() => (showUpload = !showUpload)}>Add New Media File</button><input
    class="file-input"
    type="file"
    accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heif,image/heic"
    multiple
    bind:this={input}
    onchange={(e) => upload(e.currentTarget.files)}
  />
</div>
{#if error}<p class="form-error" role="alert">{error}</p>{/if}
{#if showUpload}<section
    class="upload-zone"
    class:dragging
    aria-label="Image upload drop zone"
    ondragover={(e) => {
      e.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={(e) => {
      e.preventDefault();
      dragging = false;
      void upload(e.dataTransfer?.files || null);
    }}
  >
    <button
      class="icon-btn upload-close"
      aria-label="Close uploader"
      onclick={() => (showUpload = false)}><Icon name="close" /></button
    >
    <h2>{uploading ? 'Uploading…' : 'Drop files to upload'}</h2>
    <button class="btn" disabled={uploading} onclick={() => input?.click()}>Select Files</button>
    <p>Maximum upload file size: 10 MB.</p>
  </section>{/if}
<section class="media-panel">
  <div class="toolbar">
    <div class="toolbar-group">
      <button
        class="icon-btn"
        class:active={view === 'list'}
        aria-label="List view"
        onclick={() => (view = 'list')}><Icon name="list" /></button
      ><button
        class="icon-btn"
        class:active={view === 'grid'}
        aria-label="Grid view"
        onclick={() => (view = 'grid')}><Icon name="layers" /></button
      ><select aria-label="Filter media by date" bind:value={month}
        ><option value="all">All dates</option>{#each months as m}<option value={m}
            >{new Date(`${m}-02`).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })}</option
          >{/each}</select
      ><button
        class="btn"
        onclick={() => {
          bulk = !bulk;
          checked = [];
        }}>{bulk ? 'Cancel Selection' : 'Bulk Select'}</button
      >{#if bulk}<button class="btn danger" disabled={!checked.length} onclick={deleteSelected}
          >Delete Permanently</button
        >{/if}
    </div>
    <label class="media-search"
      >Search media<input type="search" aria-label="Search media" bind:value={query} /></label
    >
  </div>
  {#if loading}<div class="loading-panel">
      <span class="spinner"></span>
    </div>{:else if !filtered.length}<div class="empty-state">
      <h2>No media items found.</h2>
      <button
        class="btn"
        onclick={() => {
          showUpload = true;
          input?.click();
        }}>Upload files</button
      >
    </div>{:else if view === 'grid'}<div class="media-grid">
      {#each filtered as m}<button
          class="media-attachment"
          class:selected={checked.includes(m.id)}
          onclick={() => select(m)}
          aria-label={`Edit ${m.name}`}
          aria-pressed={bulk ? checked.includes(m.id) : undefined}
          ><img
            src={m.url}
            alt={m.alt || m.name}
            width="240"
            height="240"
            loading="lazy"
          />{#if bulk}<span class="attachment-check">{checked.includes(m.id) ? '✓' : ''}</span
            >{/if}</button
        >{/each}
    </div>{:else}<div class="table-wrap">
      <table>
        <thead><tr><th>File</th><th>Alternative Text</th><th>Size</th><th>Date</th></tr></thead
        ><tbody
          >{#each filtered as m}<tr
              ><td
                ><button class="media-row" onclick={() => select(m)}
                  ><img src={m.url} alt="" width="60" height="60" />{m.name}</button
                ></td
              ><td>{m.alt || 'No alternative text'}</td><td>{Math.round(m.size / 1024)} KB</td><td
                >{date(m.createdAt)}</td
              ></tr
            >{/each}</tbody
        >
      </table>
    </div>{/if}
  <div class="media-count">
    Showing {filtered.length} of {items.length} media items
  </div>
</section>
{#if selected}<div class="modal-backdrop">
    <div
      class="attachment-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Attachment details"
      use:modal={() => (selected = null)}
    >
      <header>
        <h2>Attachment details</h2>
        <div>
          <button
            class="icon-btn"
            aria-label="Previous attachment"
            disabled={filtered[0]?.id === selected.id}
            onclick={() => next(-1)}>‹</button
          ><button
            class="icon-btn"
            aria-label="Next attachment"
            disabled={filtered.at(-1)?.id === selected.id}
            onclick={() => next(1)}>›</button
          ><button
            class="icon-btn"
            aria-label="Close media detail"
            onclick={() => (selected = null)}><Icon name="close" size={24} /></button
          >
        </div>
      </header>
      <div class="attachment-body">
        <div class="attachment-preview">
          <img src={selected.url} alt={selected.alt || selected.name} />
        </div>
        <aside>
          <strong>{selected.name}</strong>
          <p>
            {date(selected.createdAt)}<br />{Math.round(selected.size / 1024)} KB<br />File type:
            {selected.mime === 'image/avif' ? 'AVIF' : selected.mime || 'Unknown'}
          </p>
          <hr />
          <label
            >Alternative Text<textarea
              aria-label="Alternative Text"
              rows="4"
              bind:value={selected.alt}
              maxlength="500"
            ></textarea><span class="field-hint"
              >Describe the purpose of the image. Leave empty if it is decorative.</span
            ></label
          ><label>File URL<input readonly value={selected.url} /></label><button
            class="btn"
            onclick={async () => {
              try {
                await navigator.clipboard.writeText(selected.url);
                notify('URL copied.');
              } catch {
                notify('Unable to copy. Select the File URL to copy it.', true);
              }
            }}>Copy URL to clipboard</button
          >
          <div class="detail-actions">
            <button class="btn primary" onclick={saveAlt}>Save changes</button><button
              class="text-link danger"
              onclick={remove}>Delete permanently</button
            >
          </div>
        </aside>
      </div>
    </div>
  </div>{/if}

<style>
  .upload-zone {
    position: relative;
    padding: 45px 20px;
    border: 4px dashed #c3c4c7;
    background: transparent;
    text-align: center;
    margin: 20px 0;
  }
  .upload-zone.dragging {
    border-color: var(--accent);
    background: #f0f6fc;
  }
  .upload-zone h2 {
    font-size: 22px;
    font-weight: 400;
  }
  .upload-zone > .btn {
    font-size: 18px;
    padding: 5px 25px;
  }
  .upload-zone p {
    margin: 16px 0 0;
    font-size: 12px;
  }
  .upload-close {
    position: absolute;
    right: 4px;
    top: 4px;
  }
  .media-panel {
    border: 1px solid var(--border);
    background: var(--surface);
  }
  .media-panel > .toolbar {
    border-bottom: 1px solid var(--border);
    padding: 10px;
  }
  .media-search {
    font-size: 12px;
    gap: 3px;
  }
  .media-search input {
    width: 220px;
  }
  .media-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
    gap: 16px;
    padding: 16px;
  }
  .media-attachment {
    position: relative;
    aspect-ratio: 1;
    border: 1px solid var(--border);
    background: var(--surface-soft);
    padding: 0;
  }
  .media-attachment img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .media-attachment.selected {
    outline: 4px solid var(--accent);
    outline-offset: 2px;
  }
  .attachment-check {
    position: absolute;
    right: 0;
    top: 0;
    width: 28px;
    height: 28px;
    border: 1px solid var(--border);
    background: var(--elevated);
    color: var(--accent);
    font-weight: 600;
    font-size: 20px;
  }
  .media-count {
    padding: 20px;
    text-align: center;
    color: var(--muted);
  }
  .media-row {
    display: flex;
    gap: 12px;
    align-items: center;
    background: none;
    border: 0;
    color: var(--accent);
    font-weight: 600;
  }
  .media-row img {
    object-fit: cover;
  }
  .attachment-modal {
    width: 100%;
    height: 90dvh;
    max-width: 1450px;
    background: var(--elevated);
    display: flex;
    flex-direction: column;
  }
  .attachment-modal > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--border);
    min-height: 56px;
    padding-left: 20px;
  }
  .attachment-modal h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 400;
  }
  .attachment-modal > header > div {
    display: flex;
  }
  .attachment-modal > header .icon-btn {
    width: 56px;
    height: 56px;
    border-left: 1px solid var(--border);
    border-radius: 0;
    font-size: 28px;
  }
  .attachment-body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .attachment-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-width: 0;
    background: var(--surface-soft);
    padding: 30px;
  }
  .attachment-preview img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .attachment-body > aside {
    width: 340px;
    padding: 20px;
    background: var(--surface-soft);
    border-left: 1px solid var(--border);
    overflow: auto;
  }
  .attachment-body > aside > strong {
    overflow-wrap: anywhere;
  }
  .attachment-body p {
    color: var(--muted);
    font-size: 12px;
  }
  .attachment-body hr {
    border: 0;
    border-top: 1px solid var(--border);
    margin: 20px 0;
  }
  .attachment-body label {
    margin-bottom: 20px;
    font-size: 12px;
  }
  .detail-actions {
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: 20px;
    margin-top: 24px;
  }
  @media (max-width: 782px) {
    .media-grid {
      grid-template-columns: repeat(auto-fill, minmax(95px, 1fr));
      gap: 12px;
      padding: 12px;
    }
    .media-panel > .toolbar {
      align-items: end;
    }
    .media-search input {
      width: 180px;
      max-width: 100%;
    }
    .attachment-body {
      display: block;
      overflow: auto;
    }
    .attachment-preview {
      height: 40vh;
      padding: 15px;
    }
    .attachment-body > aside {
      width: auto;
      overflow: visible;
      border-left: 0;
    }
    .attachment-modal h2 {
      font-size: 18px;
    }
    .attachment-modal > header {
      padding-left: 12px;
    }
    .attachment-modal > header .icon-btn {
      width: 44px;
    }
    .media-panel .toolbar-group {
      width: 100%;
    }
  }
</style>
