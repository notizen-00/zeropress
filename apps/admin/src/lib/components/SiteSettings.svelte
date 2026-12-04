<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { api, send, notify, session } from '$lib/api.svelte';
  import type { Settings } from '@zeropress/shared';
  let { mode, onupdate }: { mode: string; onupdate: () => void } = $props();
  let settings = $state<Settings | null>(null),
    loading = $state(true),
    saving = $state(false),
    error = $state('');
  const tab = $derived(page.url.searchParams.get('tab') || 'general');
  onMount(async () => {
    try {
      settings = await api('settings');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      loading = false;
    }
  });
  async function save(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    try {
      settings = await send('settings', settings, 'PUT');
      notify('Settings saved. A fresh static build is queued.');
      onupdate();
    } catch (cause: any) {
      error = cause.message;
    } finally {
      saving = false;
    }
  }
</script>

<div class="page-heading">
  <div>
    <h1>
      {tab === 'reading'
        ? 'Reading Settings'
        : tab === 'seo'
          ? 'Search Engine Visibility'
          : 'General Settings'}
    </h1>
    <p>Manage site identity, reading preferences, and search visibility.</p>
  </div>
</div>
<div class="tabs">
  <a class:active={tab === 'general'} href="/settings">General</a><a
    class:active={tab === 'reading'}
    href="/settings?tab=reading">Reading</a
  ><a class:active={tab === 'seo'} href="/settings?tab=seo">Search & privacy</a>
</div>
{#if error}<div class="notice error" role="alert">{error}</div>{/if}
{#if loading}<div class="loading-panel" role="status">
    Loading settings…
  </div>{:else if settings}<form class="panel settings-form" onsubmit={save}>
    {#if tab === 'reading'}<h2>Reading</h2>
      <label
        >Posts per page<input
          type="number"
          min="1"
          max="100"
          bind:value={settings.postsPerPage}
          required
        /></label
      >
      <p class="field-hint">
        Choose a static homepage and posts page under <a href="/appearance?tab=styles"
          >Customize → Homepage</a
        >.
      </p>
    {:else if tab === 'seo'}<h2>Search visibility</h2>
      <label
        >Site description<textarea rows="4" bind:value={settings.description} maxlength="320"
        ></textarea></label
      ><label class="check-label"
        ><input type="checkbox" bind:checked={settings.indexing} />Allow search engines to index
        this site</label
      >
      <p class="field-hint">
        Disabling indexing adds noindex metadata and a disallow rule in robots.txt. Private drafts
        require authentication.
      </p>
      <div class="search-preview">
        <span>{settings.url}</span><strong>{settings.title} | {settings.tagline}</strong>
        <p>{settings.description}</p>
      </div>
    {:else}<h2>Site identity</h2>
      <div class="form-grid">
        <label>Site title<input bind:value={settings.title} maxlength="100" required /></label
        ><label>Tagline<input bind:value={settings.tagline} maxlength="200" /></label><label
          >Public site URL<input type="url" bind:value={settings.url} required /></label
        ><label
          >Language<select bind:value={settings.language}
            ><option value="en">English</option><option value="id">Bahasa Indonesia</option></select
          ></label
        ><label
          >Timezone<select bind:value={settings.timezone}
            >{#each ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Singapore', 'UTC', 'Europe/London', 'America/New_York', 'America/Los_Angeles'] as zone}<option
                >{zone}</option
              >{/each}</select
          ></label
        >
      </div>
      <p class="field-hint">
        Manage logos, typography, colors, templates, and menus in <a href="/appearance"
          >Appearance</a
        >.
      </p>{/if}
    <div class="settings-save">
      <button class="btn primary" disabled={saving || session.user?.role !== 'administrator'}
        >{saving ? 'Saving…' : 'Save changes'}</button
      ><span>Changes queue a fresh static build.</span>
    </div>
  </form>{/if}

<style>
  .tabs a {
    padding: 12px 16px;
    color: var(--muted);
    text-decoration: none;
    border-bottom: 2px solid transparent;
  }
  .tabs a.active {
    color: var(--accent);
    border-color: var(--accent);
  }
  .settings-form {
    padding: 28px;
    margin-top: 24px;
    max-width: 960px;
  }
  .settings-form h2 {
    font-size: 20px;
    margin-top: 0;
  }
  .settings-form label {
    display: grid;
    gap: 8px;
    font-size: 13px;
    max-width: 600px;
  }
  .form-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
  }
  .settings-form .check-label {
    display: flex;
    align-items: center;
    margin: 20px 0;
  }
  .check-label input {
    width: auto;
  }
  .settings-save {
    display: flex;
    gap: 14px;
    align-items: center;
    border-top: 1px solid var(--border);
    padding-top: 22px;
    margin-top: 26px;
  }
  .settings-save span,
  .field-hint {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.7;
  }
  .search-preview {
    display: grid;
    gap: 10px;
    padding: 20px;
    border: 1px solid var(--border);
    margin-top: 24px;
  }
  .search-preview span {
    font-size: 12px;
    color: var(--muted);
  }
  .search-preview p {
    margin: 0;
    font-size: 13px;
  }
  @media (max-width: 650px) {
    .form-grid {
      grid-template-columns: 1fr;
    }
    .settings-form {
      padding: 20px;
    }
    .settings-save {
      flex-wrap: wrap;
    }
  }
</style>
