<script lang="ts">
  import { onMount } from 'svelte';
  import { api, send, notify } from '$lib/api.svelte';
  let status = $state<any>(null),
    busy = $state(false),
    error = $state('');
  const endpoint = 'v1/themes/zeropress-materialyou/demo';
  onMount(() => {
    api(endpoint)
      .then((value) => (status = value))
      .catch((cause) => (error = cause.message));
  });
  async function change(remove = false) {
    busy = true;
    error = '';
    try {
      await send(endpoint, {}, remove ? 'DELETE' : 'POST');
      status = await api(endpoint);
      notify(
        remove
          ? 'Untouched demo drafts removed.'
          : 'Demo drafts created. Review them before publishing.',
      );
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

<details class="demo-import">
  <summary>Optional university demo</summary>
  <p>
    Creates fictional Indonesian university pages, news, draft menus and a synthetic staff dataset.
    Existing content, site identity and homepage stay as configured. No photos are imported; add
    your approved campus media in Site Editor.
  </p>
  {#if error}<p class="notice error" role="alert">{error}</p>{/if}
  {#if status?.imported}
    <p>
      {status.content.length} demo drafts are available. Review and publish them through Content, then
      assign the demo menus and homepage in Customize. The homepage changes only when you choose it and
      publish the theme.
    </p>
    <p>
      Rollback removes only untouched drafts, menus and the synthetic dataset. Edited, published or
      referenced demo records are protected.
    </p>
    <button type="button" class="button danger" disabled={busy} onclick={() => change(true)}
      >Remove untouched demo drafts</button
    >
  {:else}
    <button type="button" class="button" disabled={busy || !status} onclick={() => change()}
      >Import university demo as drafts</button
    >
  {/if}
</details>

<style>
  .demo-import {
    margin-block: 24px;
    padding-block: 20px;
    border-block: 1px solid var(--line);
  }
  summary {
    cursor: pointer;
    min-height: 44px;
    font-weight: 600;
  }
  p {
    max-width: 80ch;
    line-height: 1.6;
  }
</style>
