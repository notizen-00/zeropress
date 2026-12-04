<script lang="ts">
  import PublicRoute from '$lib/PublicRoute.svelte';
  let { data } = $props();
</script>

<PublicRoute {data} entry={data.entry} />
