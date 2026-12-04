<script lang="ts">
  let { children } = $props();
</script>

<svelte:head><meta name="generator" content="ZeroPress" /></svelte:head>
{@render children()}

<style>
  :global(body) {
    margin: 0;
    font-family: system-ui, sans-serif;
  }
  :global(*) {
    box-sizing: border-box;
  }
</style>
