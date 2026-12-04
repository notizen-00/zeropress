<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { CoreBlock, ThemeRenderContext, ThemeTemplate } from '@zeropress/shared/theme';
  import coverImage from '../study-center/classroom.webp';
  let { context, template, blocks, variables }: {
    context: ThemeRenderContext; template: ThemeTemplate; blocks: Snippet<[CoreBlock[]]>; variables: string;
  } = $props();
</script>

<div class="zp-site atlas" style={variables} data-theme-layout="atlas" style:--atlas-photo={'url("'+coverImage+'")'}>
  {#each template.blocks as block (block.id)}
    {#if block.id === 'atlas-breadcrumb'}
      <nav aria-label="Breadcrumb">
        {@render blocks([block])}
      </nav>
    {:else}
      {@render blocks([block])}
    {/if}
  {/each}
</div>

<style>
  .atlas {min-height:100vh;background:var(--zp-color-background);color:var(--zp-color-foreground);font:var(--zp-font-size-body)/1.6 var(--zp-font-body);overflow-wrap:anywhere}
  .atlas :global(*) {box-sizing:border-box}
  .atlas :global(.atlas-cover) {background:linear-gradient(90deg,#121c29ed,#121c2988),var(--atlas-photo) center/cover;color:white;padding:clamp(3rem,8vw,7rem) max(5vw,1rem)}
  .atlas :global(.atlas-cover a),.atlas :global(.atlas-cover h1) {color:inherit}
  .atlas :global(h1) {font:600 clamp(2.25rem,5vw,4.75rem)/1.1 Georgia,serif;margin:.25em 0}
  .atlas :global(.header),.atlas :global(.footer),.atlas :global(.row) {display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
  .atlas :global(.header),.atlas :global(.footer) {justify-content:space-between;padding:1rem max(5vw,1rem)}
  .atlas :global(.container) {max-width:var(--zp-block-width,var(--zp-wide-width));margin:auto;padding:clamp(1rem,4vw,3rem)}
  .atlas :global(.columns),.atlas :global(.grid) {display:grid;grid-template-columns:repeat(var(--zp-columns,2),minmax(0,1fr));gap:1rem}
  .atlas :global(.zp-posts) {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:2rem}
  .atlas :global(img) {max-width:100%;height:auto}
  @media(max-width:767px){.atlas :global(.columns),.atlas :global(.grid){grid-template-columns:1fr}}
</style>
