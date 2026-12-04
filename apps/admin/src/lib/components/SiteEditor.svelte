<script lang="ts">
  import VisualBuilder from './VisualBuilder.svelte';
  let { themeId, initial, startKind = 'templates', onpublished }: {
    themeId: string;
    initial: any;
    startKind?: 'templates' | 'parts' | 'patterns' | 'widgets';
    onpublished: (jobId: string) => void;
  } = $props();
</script>

{#key themeId}
  <VisualBuilder themeSource={{themeId, initial, startKind, onpublished}} />
{/key}
