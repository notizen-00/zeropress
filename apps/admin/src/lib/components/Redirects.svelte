<script lang="ts">
  import { onMount } from 'svelte';
  import { api, send, notify } from '$lib/api.svelte';
  let items = $state<{ from: string; to: string; status: 301 | 302 }[]>([]),
    revision = $state(1),
    busy = $state(false),
    error = $state('');
  onMount(async () => {
    try {
      const result = await api('v1/redirects');
      items = result.items;
      revision = result.revision;
    } catch (cause: any) {
      error = cause.message;
    }
  });
  async function save() {
    busy = true;
    try {
      const result = await send('v1/redirects', { revision, items }, 'PUT');
      revision = result.revision;
      notify('Redirects saved. A static release is queued.');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel redirect-panel">
  <h2>Redirects</h2>
  <p>
    Published permalink changes create a 301 redirect automatically. Local destinations appear in
    the release when their page is public. The bundled static server sends the HTTP redirect.
  </p>
  {#if error}<div class="notice error" role="alert">
      {error}
    </div>{/if}{#each items as item, index}<div class="redirect-row">
      <label>From<input bind:value={item.from} placeholder="/old-page/" /></label><label
        >To<input bind:value={item.to} placeholder="/current-page/" /></label
      ><label
        >Status<select bind:value={item.status}
          ><option value={301}>301 permanent</option><option value={302}>302 temporary</option
          ></select
        ></label
      ><button class="text-danger" onclick={() => items.splice(index, 1)}>Remove</button>
    </div>{/each}
  <div class="redirect-actions">
    <button class="btn" onclick={() => items.push({ from: '/old-page/', to: '/', status: 301 })}
      >Add redirect</button
    ><button class="btn primary" disabled={busy} onclick={save}>Save redirects</button>
  </div>
</section>

<style>
  .redirect-panel {
    padding: 24px;
    margin-top: 24px;
  }
  .redirect-panel h2 {
    font-size: 18px;
  }
  .redirect-panel p {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.7;
  }
  .redirect-row {
    display: grid;
    grid-template-columns: 1fr 1fr 150px auto;
    gap: 12px;
    align-items: end;
    margin: 14px 0;
  }
  .redirect-row label {
    display: grid;
    gap: 6px;
    font-size: 12px;
  }
  .redirect-actions {
    display: flex;
    gap: 10px;
    margin-top: 16px;
  }
  @media (max-width: 800px) {
    .redirect-row {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 500px) {
    .redirect-row {
      grid-template-columns: 1fr;
    }
  }
</style>
