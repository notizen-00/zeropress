<script lang="ts">
  import '../lib/app.css';
  import { onMount } from 'svelte';
  import { appearance } from '$lib/appearance.svelte';
  let { children } = $props();
  onMount(() => {
    appearance.mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  });
</script>

{@render children()}
