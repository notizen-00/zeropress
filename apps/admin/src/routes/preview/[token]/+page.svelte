<script lang="ts">
  import ThemeRenderer from '@zeropress/shared/ThemeRenderer.svelte';
  import { resolveTemplate } from '@zeropress/shared/theme';
  let { data } = $props();
  const context = $derived({
    ...data.context,
    item: data.entry.item,
    route: data.entry.route,
    title: data.entry.title,
    page: data.entry.page,
    path: data.entry.path,
  });
  const template = $derived(resolveTemplate(context.theme.templates, data.entry.route));
</script>

<svelte:head
  ><title>Private preview · {data.entry.title}</title><meta
    name="robots"
    content="noindex,nofollow"
  /><meta name="zp-preview-path" content={data.entry.path} /><link rel="stylesheet" href={`/api/v1/previews/${data.token}/styles.css`} /></svelte:head
>
<ThemeRenderer {template} {context} />

<style>
  :global(body) {
    margin: 0;
    padding: 0;
  }
</style>
