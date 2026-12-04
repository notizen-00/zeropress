<script lang="ts">
  import { appearance, toggleTheme } from '$lib/appearance.svelte';
  import Icon from './Icon.svelte';
  let { showLabel = false }: { showLabel?: boolean } = $props();
  const label = $derived(
    appearance.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
  );
</script>

<button
  class:icon-btn={!showLabel}
  class="theme-toggle"
  aria-label={label}
  title={label}
  onclick={toggleTheme}
>
  <Icon name={appearance.mode === 'dark' ? 'sun' : 'moon'} size={18} />
  {#if showLabel}<span>{label}</span>{/if}
</button>
