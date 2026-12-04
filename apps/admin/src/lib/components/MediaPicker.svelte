<script lang="ts">
  import { onMount } from 'svelte';
  import { modal } from '$lib/modal';
  import { api, notify, date } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  let {
    onselect,
    onclose,
    featured = false,
    libraryOnly = false,
  }: {
    onselect: (url: string, alt: string) => void;
    onclose: () => void;
    featured?: boolean;
    libraryOnly?: boolean;
  } = $props();
  let items = $state<any[]>([]),
    selected = $state<any>(null),
    query = $state(''),
    tab = $state('library'),
    url = $state(''),
    alt = $state(''),
    busy = $state(false),
    loading = $state(true),
    loadError = $state(''),
    error = $state('');
  let fileInput = $state<HTMLInputElement>();
  const filtered = $derived(
    items.filter((m) => m.name.toLowerCase().includes(query.toLowerCase())),
  );
  async function loadMedia() {
    loading = true;
    loadError = '';
    try {
      items = await api('media');
    } catch (e: any) {
      loadError = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    void loadMedia();
  });
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    busy = true;
    error = '';
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10_000_000) throw new Error('Maximum upload file size: 10 MB.');
        const form = new FormData();
        form.append('file', file);
        selected = await api('media', { method: 'POST', body: form });
      }
      await loadMedia();
      tab = 'library';
    } catch (e: any) {
      error = e.message;
    } finally {
      busy = false;
    }
  }
  async function insert() {
    if (tab === 'url') {
      if (!/^https?:\/\//i.test(url) && !/^\/(?!\/)/.test(url)) {
        error = 'Enter an HTTP(S) URL or a local image path.';
        return;
      }
      onselect(url, alt);
      onclose();
      return;
    }
    if (!selected) return;
    busy = true;
    try {
      await api(`media/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ alt: selected.alt || '' }),
      });
      onselect(selected.url, selected.alt || '');
      onclose();
    } catch (e: any) {
      error = e.message;
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
</script>

<div class="modal-backdrop">
  <div
    class="media-picker"
    role="dialog"
    aria-modal="true"
    aria-label={featured ? 'Featured image' : 'Insert media'}
    use:modal={onclose}
  >
    <header>
      <h2>{featured ? 'Featured image' : 'Insert Media'}</h2>
      <button class="icon-btn" aria-label="Close media picker" onclick={onclose}
        ><Icon name="close" size={24} /></button
      >
    </header>
    <nav aria-label="Media sources">
      {#each [['upload', 'Upload files'], ['library', 'Media Library'], ...libraryOnly ? [] : [['url', 'Insert from URL']]] as [id, label]}<button
          class:active={tab === id}
          onclick={() => {
            tab = id;
            error = '';
          }}>{label}</button
        >{/each}
    </nav>
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="picker-content">
      {#if tab === 'upload'}<div class="upload-files">
          <h3>Select files to upload</h3>
          <button class="btn" disabled={busy} onclick={() => fileInput?.click()}
            >{busy ? 'Uploading…' : 'Select Files'}</button
          >
          <p>Maximum upload file size: 10 MB.</p>
          <input
            class="file-input"
            type="file"
            accept="image/*"
            multiple
            bind:this={fileInput}
            onchange={(e) => upload(e.currentTarget.files)}
          />
        </div>
      {:else if tab === 'url'}<div class="url-fields">
          <label>Image URL<input type="url" bind:value={url} placeholder="https://" /></label><label
            >Alternative Text<input bind:value={alt} maxlength="500" /></label
          >
        </div>
      {:else}<div class="picker-library">
          <label class="picker-search">Search media<input type="search" bind:value={query} /></label
          >
          {#if loading}<div class="library-state" role="status">
              <span class="spinner" aria-hidden="true"></span>
              <p>Loading media…</p>
            </div>
          {:else if loadError}<div class="library-state" role="alert">
              <Icon name="alert" size={24} />
              <h3>Media could not be loaded</h3>
              <p>{loadError}</p>
              <button class="btn" onclick={loadMedia}>Reload library</button>
            </div>
          {:else}<div class="picker-grid">
              {#each filtered as m}<button
                  class:selected={selected?.id === m.id}
                  aria-label={`Select ${m.name}`}
                  aria-pressed={selected?.id === m.id}
                  onclick={() => (selected = { ...m })}
                  ><img
                    src={m.url}
                    alt={m.alt || m.name}
                    width="150"
                    height="150"
                    loading="lazy"
                  /></button
                >{:else}<div class="library-state">
                  <h3>{query ? 'No matching images' : 'No images yet'}</h3>
                  <p>
                    {query
                      ? 'Try another name or clear the search.'
                      : libraryOnly ? 'Upload an image to use as a background.' : 'Upload an image or insert one from a URL.'}
                  </p>
                </div>{/each}
            </div>{/if}
        </div>
        <aside class="attachment-details">
          {#if selected}<h3>Attachment details</h3>
            <img
              src={selected.url}
              alt={selected.alt || selected.name}
              width="150"
              height="120"
            /><strong>{selected.name}</strong>
            <p>
              {date(selected.createdAt)}<br />{Math.round(selected.size / 1024)}
              KB
            </p>
            <label
              >Alternative Text<textarea rows="3" bind:value={selected.alt} maxlength="500"
              ></textarea></label
            >
            <p>
              Describe the purpose of the image. Leave empty if the image is decorative.
            </p>{:else}<p>Select an image to view its details.</p>{/if}
        </aside>{/if}
    </div>
    <footer>
      <span>{selected && tab === 'library' ? '1 item selected' : ''}</span><button
        class="btn primary"
        disabled={busy ||
          (tab === 'library' && loading) ||
          (tab === 'library' && !selected) ||
          tab === 'upload' ||
          (tab === 'url' && !url)}
        onclick={insert}>{libraryOnly ? 'Use background image' : featured ? 'Set featured image' : 'Insert into post'}</button
      >
    </footer>
  </div>
</div>

<style>
  .media-picker {
    width: min(1400px, 100%);
    height: min(850px, 90dvh);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    box-shadow: 0 5px 15px #0005;
    min-height: 0;
  }
  .media-picker > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
  }
  .media-picker h2 {
    font-size: 22px;
    font-weight: 400;
    margin: 0;
  }
  .media-picker > nav {
    display: flex;
    padding: 0 20px;
    border-bottom: 1px solid var(--border);
    gap: 12px;
    overflow-x: auto;
    flex-shrink: 0;
  }
  .media-picker > nav button {
    background: none;
    border: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    padding: 12px;
    color: var(--muted);
    min-height: 44px;
    font-size: 13px;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .media-picker > nav button.active {
    border-bottom-color: var(--accent);
    color: var(--accent);
  }
  .picker-content {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .picker-library {
    padding: 16px;
    flex: 1;
    overflow: auto;
    min-width: 0;
  }
  .picker-search {
    max-width: 250px;
    margin-left: auto;
    margin-bottom: 16px;
  }
  .picker-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: 12px;
  }
  .library-state {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 220px;
    padding: 24px 12px;
    text-align: center;
    color: var(--muted);
  }
  .library-state h3 {
    font-size: 16px;
    color: var(--ink);
    margin: 14px 0 0;
  }
  .library-state p {
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .picker-grid button {
    padding: 0;
    border: 1px solid var(--border);
    background: var(--surface-soft);
    aspect-ratio: 1;
  }
  .picker-grid button.selected {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .picker-grid img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .attachment-details {
    width: 280px;
    padding: 20px;
    background: var(--surface-soft);
    border-left: 1px solid var(--border);
    overflow: auto;
  }
  .attachment-details h3 {
    font-size: 12px;
    color: var(--muted);
  }
  .attachment-details img {
    object-fit: contain;
    display: block;
    margin-bottom: 10px;
  }
  .attachment-details strong {
    display: block;
    overflow-wrap: anywhere;
  }
  .attachment-details p {
    font-size: 12px;
    color: var(--muted);
  }
  .media-picker footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px;
    border-top: 1px solid var(--border);
  }
  .upload-files {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
  }
  .upload-files h3 {
    font-size: 22px;
    font-weight: 400;
  }
  .upload-files .btn {
    font-size: 18px;
    padding: 6px 24px;
  }
  .url-fields {
    width: 100%;
    padding: 30px;
    display: grid;
    align-content: start;
    gap: 20px;
  }
  .media-picker .form-error {
    margin: 10px 20px;
  }
  @media (max-width: 650px) {
    .media-picker {
      height: 94dvh;
    }
    .attachment-details {
      width: 180px;
      padding: 12px;
    }
    .picker-grid {
      grid-template-columns: repeat(auto-fill, minmax(85px, 1fr));
    }
    .media-picker > nav {
      padding: 0 8px;
      gap: 0;
    }
    .media-picker > nav button {
      padding: 10px 8px;
      font-size: 12px;
    }
  }
  @media (max-width: 420px) {
    .attachment-details {
      width: 135px;
    }
    .picker-library {
      padding: 12px;
    }
    .picker-grid {
      grid-template-columns: 1fr;
    }
    .media-picker h2 {
      font-size: 20px;
    }
  }
</style>
