<script lang="ts">
  import PublicRoute from '$lib/PublicRoute.svelte';
  import { publicRoutes } from '@zeropress/shared/theme-routing';
  let { data } = $props();
</script>

<PublicRoute {data} entry={publicRoutes(data)[0]} />
