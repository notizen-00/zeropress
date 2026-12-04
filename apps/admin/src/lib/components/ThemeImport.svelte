<script lang="ts">
  import { api, notify } from '$lib/api.svelte';
  let { oninstalled, onclose }: { oninstalled: () => Promise<void>; onclose: () => void } =
    $props();
  let id = $state(''),
    file = $state<File | null>(null),
    proposal = $state<any>(null),
    busy = $state(false),
    error = $state('');
  async function convert() {
    if (!file) return;
    busy = true;
    error = '';
    proposal = null;
    try {
      const form = new FormData();
      form.set('file', file);
      proposal = await api(`v1/themes/import?id=${encodeURIComponent(id)}`, {
        method: 'POST',
        body: form,
      });
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  async function install() {
    if (!proposal) return;
    busy = true;
    error = '';
    try {
      const bytes = Uint8Array.from(atob(proposal.archive), (value) => value.charCodeAt(0));
      const form = new FormData();
      form.set(
        'file',
        new Blob([bytes], { type: 'application/zip' }),
        proposal.manifest.id + '.zip',
      );
      await api('v1/themes/install', { method: 'POST', body: form });
      notify('Converted theme installed. Preview it before activation.');
      await oninstalled();
      onclose();
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel theme-import" aria-label="Theme import assistant">
  <div class="import-heading">
    <h2>Import a theme design</h2>
    <button class="button" onclick={onclose}>Close import</button>
  </div>
  <p>
    Convert supported colors, font sizes and layout widths from a WordPress block theme. The result
    uses ZeroPress starter templates. Source templates, PHP, JavaScript, fonts and media are listed
    in the report and remain outside the converted package.
  </p>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      void convert();
    }}
  >
    <label
      >New theme ID<input
        bind:value={id}
        required
        pattern={'[a-z][a-z0-9-]{0,79}'}
        placeholder="my-journal"
      /></label
    >
    <label
      >WordPress theme.json or ZIP<input
        type="file"
        accept=".json,.zip"
        required
        onchange={(event) => {
          file = event.currentTarget.files?.[0] || null;
          proposal = null;
        }}
      /></label
    >
    <button class="button" disabled={busy || !file}>Convert and review</button>
  </form>
  {#if busy}<p role="status">Processing theme package…</p>{/if}
  {#if error}<p class="notice error" role="alert">{error}</p>{/if}
  {#if proposal}
    <h3>{proposal.manifest.name}</h3>
    <p>
      {proposal.report.mapped.length} tokens mapped. {proposal.report.skippedCount} source entries were
      not imported. Installing creates an inactive theme.
    </p>
    <details open>
      <summary>Mapped tokens</summary>{#if proposal.report.mapped.length}<ul>
          {#each proposal.report.mapped as item}<li>{item}</li>{/each}
        </ul>{:else}<p>No compatible tokens found. The starter design will be used.</p>{/if}
    </details>
    <details>
      <summary>Entries not imported</summary>
      <ul>
        {#each proposal.report.skipped as item}<li>{item}</li>{/each}
      </ul>
    </details>
    <button class="button primary" disabled={busy} onclick={install}>Install converted theme</button
    >
  {/if}
</section>

<style>
  .theme-import {
    padding: 20px;
    margin: 16px 0;
  }
  .import-heading {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 21px;
  }
  p,
  li,
  summary {
    font-size: 13px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: end;
  }
  label {
    display: grid;
    gap: 6px;
    font-size: 13px;
    min-width: 0;
    max-width: 100%;
  }
  details {
    margin: 12px 0;
  }
  ul {
    max-height: 220px;
    overflow: auto;
  }
  @media (max-width: 700px) {
    form {
      display: grid;
    }
    .import-heading {
      align-items: start;
    }
  }
</style>
