<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { api, send, download, notify, session } from '$lib/api.svelte';
  import { themeVariables } from '@zeropress/shared/theme';
  import { modal } from '$lib/modal';
  import ThemePreview from './ThemePreview.svelte';
  import SiteEditor from './SiteEditor.svelte';
  import ThemeCustomizer from './ThemeCustomizer.svelte';
  import NavigationEditor from './NavigationEditor.svelte';
  import ThemeImport from './ThemeImport.svelte';
  import MaterialYouDemo from './MaterialYouDemo.svelte';
  let { onupdate }: { onupdate: () => void } = $props();
  let themes = $state<any[]>([]),
    settings = $state<any>(null),
    active = $state<any>(null),
    loading = $state(true),
    error = $state(''),
    busy = $state(false),
    selected = $state(''),
    draftState = $state<any>(null),
    preview = $state<any>(null),
    details = $state<any>(null),
    report = $state<any>(null),
    version = $state(''),
    policy = $state(''),
    job = $state<any>(null),
    log = $state(''),
    files = $state<Record<string, any>>({}),
    filename = $state('manifest.json'),
    fileInput = $state<HTMLInputElement>(),
    updateId = $state('');
  let importing = $state(false);
  const tab = $derived(page.url.searchParams.get('tab') || 'themes');
  const canDesign = $derived(['administrator', 'designer'].includes(session.user?.role || ''));
  const admin = $derived(session.user?.role === 'administrator');
  async function load() {
    error = '';
    try {
      [themes, active, settings] = await Promise.all([
        api('v1/themes'),
        api('v1/themes/active'),
        api('settings'),
      ]);
      selected = page.url.searchParams.get('theme') || selected || active.id;
    } catch (cause: any) {
      error = cause.message;
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    void load();
    const timer = setInterval(async () => {
      if (!job || ['ready', 'failed', 'cancelled'].includes(job.status)) return;
      try {
        job = await api('v1/builds/' + job.jobId);
        if (['ready', 'failed', 'cancelled'].includes(job.status)) {
          log = (await api(`v1/builds/${job.jobId}/logs`)).log;
          if (
            job.activation?.status === 'complete' ||
            (!job.activation && job.status === 'ready')
          ) {
            notify('Theme published.');
            onupdate();
            await load();
          }
        }
      } catch (cause: any) {
        error = cause.message;
      }
    }, 2500);
    return () => clearInterval(timer);
  });
  $effect(() => {
    const id = selected,
      target = tab;
    if (!id || target === 'themes' || target === 'menus') return;
    draftState = null;
    let cancelled = false;
    Promise.all([
      api(`v1/themes/${id}/settings`),
      target === 'files' ? api(`v1/themes/${id}/files`) : Promise.resolve({}),
    ])
      .then(([result, entries]) => {
        if (!cancelled) {
          draftState = result;
          files = entries;
        }
      })
      .catch((cause) => (error = cause.message));
    return () => {
      cancelled = true;
    };
  });
  function published(jobId: string) {
    job = { jobId, status: 'queued', progress: 0 };
    log = '';
  }
  async function upload(file: File | undefined) {
    if (!file) return;
    busy = true;
    error = '';
    try {
      const form = new FormData();
      form.append('file', file);
      await api(updateId ? `v1/themes/${updateId}/update` : 'v1/themes/install', {
        method: 'POST',
        body: form,
      });
      notify('Theme package validated and installed.');
      await load();
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
      if(fileInput)fileInput.value = '';
      updateId = '';
    }
  }
  async function showDetails(theme: any) {
    details = theme;
    version = theme.activeVersion || theme.version;
    report = null;
    policy = '';
    try {
      report = await api(
        `v1/themes/${theme.id}/compatibility?version=${encodeURIComponent(version)}`,
      );
    } catch (cause: any) {
      error = cause.message;
    }
  }
  async function checkVersion() {
    if (!details) return;
    report = null;
    try {
      report = await api(
        `v1/themes/${details.id}/compatibility?version=${encodeURIComponent(version)}&overridePolicy=${policy || 'keep'}`,
      );
    } catch (cause: any) {
      error = cause.message;
    }
  }
  async function activate() {
    if (!details || !report?.compatible) return;
    busy = true;
    try {
      const latest = await api(`v1/themes/${details.id}/settings`);
      const result = await send(`v1/themes/${details.id}/activate`, {
        revision: latest.revision,
        version,
        idempotencyKey: crypto.randomUUID(),
        ...(policy ? { overridePolicy: policy } : {}),
      });
      published(result.jobId);
      details = null;
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  async function remove(theme: any) {
    busy = true;
    try {
      await api(`v1/themes/${theme.id}`, { method: 'DELETE' });
      details = null;
      await load();
      notify('Inactive theme deleted.');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  function openEditor(theme: any, target: string) {
    selected = theme.id;
    void goto(`/appearance?tab=${target}&theme=${theme.id}`);
  }
</script>
{#snippet publicationStatus()}
{#if job}<div class="publication-status panel">
    <strong>Publication: {job.activation?.status || job.status}</strong><progress
      max="100"
      value={job.progress}
    ></progress><span
      >{job.activation?.error || job.reason || 'Building the candidate release…'}</span
    >{#if ['queued', 'building'].includes(job.status)}<button
        class="button small"
        onclick={async () => {
          try {
            await send(`v1/builds/${job.jobId}/cancel`, {});
            job = await api(`v1/builds/${job.jobId}`);
          } catch (cause: any) {
            error = cause.message;
          }
        }}>Cancel</button
      >{/if}{#if log}<details>
        <summary>Build log</summary>
        <pre>{log}</pre>
      </details>{/if}
  </div>{/if}
{/snippet}

{#if tab === 'editor' && canDesign}
  {@render publicationStatus()}
  {#if error}<p role="alert">{error} <a href="/appearance">Back to Appearance</a></p>
  {:else if draftState}{#key selected}<SiteEditor themeId={selected} initial={draftState} onpublished={published} />{/key}
  {:else}<p role="status">Opening site editor…</p>{/if}
{:else}
<div class="page-heading">
  <div>
    <h1>
      {tab === 'themes'
        ? 'Themes'
        : tab === 'editor'
          ? 'Site Editor'
          : tab === 'styles'
            ? 'Customize'
            : tab === 'menus'
              ? 'Menus'
              : tab === 'patterns'
                ? 'Patterns'
                : tab === 'widgets'
                  ? 'Widgets'
                  : 'Theme files'}
    </h1>
    <p>
      {tab === 'themes'
        ? 'Install a theme, review its layouts, and publish it as a validated static release.'
        : 'Edit your theme draft. The public site updates after a successful publication.'}
    </p>
  </div>
  {#if admin && tab === 'themes'}<button
      class="button primary"
      disabled={busy}
      onclick={() => {
        updateId = '';
        fileInput?.click();
      }}>Add theme ZIP</button
    ><button class="button" disabled={busy} onclick={() => (importing = !importing)}
      >Import design</button
    >{/if}
</div>
<input
  class="hidden"
  type="file"
  accept=".zip"
  bind:this={fileInput}
  onchange={(event) => upload(event.currentTarget.files?.[0])}
/>
<div class="tabs">
  {#each [{ id: 'themes', label: 'Themes' }, ...(canDesign ? [{ id: 'editor', label: 'Editor' }, { id: 'styles', label: 'Customize' }, { id: 'menus', label: 'Menus' }, { id: 'widgets', label: 'Widgets' }] : []), { id: 'patterns', label: 'Patterns' }, ...(canDesign ? [{ id: 'files', label: 'Theme files' }] : [])] as item}<a
      class:active={tab === item.id}
      href={`/appearance?tab=${item.id}${selected ? '&theme=' + selected : ''}`}>{item.label}</a
    >{/each}
</div>
{#if importing && admin && tab === 'themes'}<ThemeImport
    oninstalled={load}
    onclose={() => (importing = false)}
  />{/if}
{#if error}<div class="notice error" role="alert">
    {error}<button class="button small" onclick={load}>Reload</button>
  </div>{/if}
{@render publicationStatus()}
{#if loading}<div class="loading-panel" role="status">Loading themes…</div>
{:else if tab === 'themes'}
  <div class="theme-count">
    {themes.length} installed themes · Active: {active?.manifest.name}
    {active?.version}
  </div>
  <div class="theme-registry">
    {#each themes as theme (theme.id)}<article
        class="theme-entry panel"
        class:current={theme.active}
      >
        <button
          class="theme-sample"
          style={themeVariables({
            ...theme.config,
            settings: { ...theme.config.settings, material: undefined },
          })}
          onclick={() => (preview = { ...theme, version: theme.activeVersion || theme.version })}
          aria-label={`Preview ${theme.manifest.name}`}
          >{#if theme.manifest.screenshot}<img
              class="package-screenshot"
              src={`/api/v1/themes/${theme.id}/screenshot?version=${theme.version}`}
              alt={`${theme.manifest.name} screenshot`}
              loading="lazy"
              width="800"
              height="450"
            />{:else}<span class="sample-label">Typography sample</span><span class="sample-site"
              >{settings?.title}</span
            ><span class="sample-tagline">{settings?.tagline}</span><span class="sample-link"
              >Read the journal ↗</span
            >{/if}</button
        >
        <div class="theme-info">
          <div class="theme-name">
            <h2>{theme.manifest.name}</h2>
            {#if theme.active}<span class="badge published">Active</span
              >{/if}{#if theme.hasDraft}<span class="badge">Draft changes</span>{/if}
          </div>
          <p>{theme.manifest.description}</p>
          <small
            >{theme.manifest.author} · {theme.version}{#if theme.updateAvailable}
              · Update installed{/if}</small
          >
          <div class="theme-actions">
            <button class="button" onclick={() => showDetails(theme)}
              >{theme.active ? 'Details' : 'Details & activate'}</button
            ><button
              class="button"
              onclick={() =>
                (preview = { ...theme, version: theme.activeVersion || theme.version })}
              >Live preview</button
            >{#if canDesign}<button class="button" onclick={() => openEditor(theme, 'styles')}
                >Customize</button
              ><button class="button" onclick={() => openEditor(theme, 'editor')}>Edit</button>{/if}
          </div>
        </div>
      </article>{/each}
  </div>
{:else if tab === 'menus' && canDesign}<NavigationEditor />
{:else}
  <label class="theme-select"
    >Theme draft<select bind:value={selected}
      >{#each themes as theme}<option value={theme.id}>{theme.manifest.name}</option>{/each}</select
    ></label
  >
  {#if draftState}{#key `${selected}:${tab}`}
      {#if tab === 'styles' && canDesign}<ThemeCustomizer
          themeId={selected}
          initial={draftState}
          onpublished={published}
        />
      {:else if tab === 'patterns' || (canDesign && tab === 'widgets')}<SiteEditor
          themeId={selected}
          initial={draftState}
          startKind={tab === 'patterns' ? 'patterns' : 'widgets'}
          onpublished={published}
        />
      {:else if tab === 'files' && canDesign}<div class="theme-files panel">
          <label
            >Package file<select bind:value={filename}
              >{#each Object.keys(files) as path}<option value={path}>{path}</option>{/each}</select
            ></label
          >
          <p>
            Installed package files are immutable. Use the editor for overrides or upload a new
            version.
          </p>
          <pre>{typeof files[filename] === 'string'
              ? files[filename]
              : JSON.stringify(files[filename], null, 2)}</pre>
        </div>{/if}
    {/key}{:else}<p role="status">Loading draft…</p>{/if}
{/if}
{/if}
{#if preview}<div class="modal-backdrop">
    <div
      class="modal wide"
      role="dialog"
      aria-modal="true"
      aria-label="Live theme preview"
      use:modal={() => (preview = null)}
    >
      <div class="preview-header">
        <h2>{preview.manifest.name} · {preview.version}</h2>
        <button class="button" onclick={() => (preview = null)}>Close preview</button>
      </div>
      <ThemePreview
        themeId={preview.id}
        version={preview.version}
        draft={canDesign}
        trapFocus
        onescape={() => (preview = null)}
      />
    </div>
  </div>{/if}
{#if details}<section class="details-panel panel" aria-label="Theme details">
    <div class="preview-header">
      <h2>{details.manifest.name}</h2>
      <button class="button" onclick={() => (details = null)}>Close details</button>
    </div>
    <p>{details.manifest.description}</p>
    {#if admin && details.id === 'zeropress-materialyou'}<MaterialYouDemo />{/if}
    {#if details.manifest.parent}<p>
        Parent: {details.manifest.parent.id} ({details.manifest.parent.version}). Exact installed
        versions are pinned per child version.
      </p>{/if}
    {#each details.versions.find((item: any) => item.version === version)?.parents || [] as parent}<p
      >
        Pinned {parent.id}@{parent.version} · {parent.checksum.slice(0, 12)}
      </p>{/each}
    <p>
      {details.manifest.author} · {details.manifest.license} · Core {details.manifest.requires
        .zeropress} · Theme API {details.manifest.requires.themeApi}
    </p>
    <label
      >Version<select bind:value={version} onchange={checkVersion}
        >{#each details.versions as item}<option value={item.version}
            >{item.version} · {item.checksum.slice(0, 12)}</option
          >{/each}</select
      ></label
    >
    {#if report}<h3>{report.compatible ? 'Compatible' : 'Cannot activate'}</h3>
      {#each report.errors as message}<p class="validation-error">
          {message}
        </p>{/each}{#each report.warnings as message}<p>{message}</p>{/each}
      <p>
        {report.fallbacks.length} routes checked. Content and permalink records remain stored independently
        of the theme.
      </p>
      {#if report.overrideConflicts.length}<label
          >Override conflicts<select bind:value={policy} onchange={checkVersion}
            ><option value="">Choose how to update</option><option value="keep"
              >Keep existing overrides</option
            ><option value="reset">Reset conflicting overrides</option></select
          ></label
        >{/if}
      <details>
        <summary>Resolved templates</summary>
        <ul>
          {#each report.fallbacks as fallback}<li>{fallback.path} → {fallback.template}</li>{/each}
        </ul>
      </details>{:else}<p role="status">Checking compatibility…</p>{/if}
    <div class="theme-actions">
      <button class="button" onclick={() => (preview = { ...details, version })}
        >Preview selected version</button
      >
      {#if admin}<button
          class="button primary"
          disabled={busy || !report?.compatible || (report?.overrideConflicts.length && !policy)}
          onclick={activate}
          >{details.active ? 'Publish selected version' : 'Activate theme'}</button
        ><button
          class="button"
          disabled={busy}
          onclick={() => {
            updateId = details.id;
            fileInput?.click();
          }}>Upload update</button
        >{#if !details.active && !details.id.startsWith('zeropress-')}<button
            class="button danger"
            disabled={busy}
            onclick={() => remove(details)}>Delete theme</button
          >{/if}{/if}{#if canDesign}<button
          class="button"
          onclick={() =>
            download(
              `v1/themes/${details.id}/export?version=${encodeURIComponent(version)}`,
              `${details.id}-${version}.zip`,
            ).catch((cause) => (error = cause.message))}>Export ZIP</button
        >{/if}
    </div>
  </section>{/if}

<style>
  .hidden {
    display: none;
  }
  .tabs a {
    padding: 12px 16px;
    text-decoration: none;
    color: var(--muted);
    border-bottom: 2px solid transparent;
    font-size: 13px;
  }
  .tabs a.active {
    color: var(--accent);
    border-color: var(--accent);
  }
  .theme-count {
    font-size: 13px;
    color: var(--muted);
    margin: 20px 0;
  }
  .theme-registry {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
  }
  .theme-entry {
    overflow: hidden;
  }
  .theme-entry.current {
    border-color: var(--accent);
  }
  .theme-sample {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    width: 100%;
    min-height: 230px;
    padding: 32px;
    text-align: left;
    border: 0;
    border-bottom: 1px solid var(--zp-color-border);
    background: var(--zp-color-background);
    color: var(--zp-color-foreground);
    font-family: var(--zp-font-body);
  }
  .sample-label {
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    margin-bottom: 24px;
  }
  .package-screenshot {
    width: 100%;
    height: 230px;
    object-fit: cover;
    border-radius: 6px;
  }
  .sample-site {
    font-family: var(--zp-font-heading);
    font-size: clamp(27px, 2.5vw, 40px);
    line-height: 1.1;
    letter-spacing: -0.03em;
  }
  .sample-tagline {
    font-size: 14px;
    margin-top: 10px;
    line-height: 1.6;
  }
  .sample-link {
    font-size: 12px;
    color: var(--zp-color-primary);
    margin-top: 24px;
    text-decoration: underline;
  }
  .theme-info {
    padding: 22px;
  }
  .theme-name {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .theme-name h2 {
    margin: 0;
    font-size: 18px;
  }
  .theme-info p {
    font-size: 13px;
    line-height: 1.7;
    color: var(--muted);
    margin: 12px 0;
  }
  .theme-info small {
    font-size: 11px;
    color: var(--muted);
  }
  .theme-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 20px;
  }
  .theme-select {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    margin-top: 20px;
  }
  .theme-select select {
    min-width: 230px;
  }
  .details-panel {
    padding: 24px;
    margin-top: 24px;
    scroll-margin-top: 90px;
  }
  .preview-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
  }
  .preview-header h2 {
    margin: 0;
    font-size: 22px;
    font-family: Georgia, serif;
  }
  .details-panel p,
  .details-panel li {
    font-size: 13px;
    line-height: 1.7;
  }
  .details-panel label,
  .theme-files label {
    display: grid;
    gap: 8px;
    font-size: 12px;
    max-width: 400px;
  }
  .details-panel .validation-error {
    color: var(--danger);
  }
  .publication-status {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    padding: 16px;
    margin-top: 20px;
    font-size: 12px;
  }
  .publication-status details {
    width: 100%;
  }
  pre {
    max-height: 450px;
    overflow: auto;
    padding: 16px;
    background: var(--bg);
    font-size: 11px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .theme-files {
    padding: 24px;
    margin-top: 20px;
  }
  .theme-files p {
    font-size: 12px;
    color: var(--muted);
  }
  @media (max-width: 800px) {
    .theme-registry {
      grid-template-columns: 1fr;
    }
    .theme-sample {
      min-height: 210px;
    }
    .tabs {
      overflow: auto;
      white-space: nowrap;
    }
    .tabs a {
      display: inline-block;
    }
    .theme-select {
      flex-wrap: wrap;
    }
    .preview-header {
      flex-wrap: wrap;
    }
  }
</style>
