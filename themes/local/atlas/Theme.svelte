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
  .atlas {
    display: flex;
    flex-direction: column;

    min-height: 100vh;
    min-height: 100dvh;

    background: var(--zp-color-background);
    color: var(--zp-color-foreground);
    font: var(--zp-font-size-body)/1.6 var(--zp-font-body);
    overflow-wrap: anywhere;
}
  .atlas :global(*) {box-sizing:border-box}
  .atlas :global(a) {color:var(--zp-color-primary);text-decoration:none}
  .atlas :global(a:hover) {text-decoration:underline}
  .atlas :global(.zp-site-title) {font:700 clamp(1.35rem,2.2vw,2rem)/1.1 var(--zp-font-heading);letter-spacing:-.035em;color:inherit}
  .atlas :global(.header) {min-height:84px;padding:1rem max(5vw,1.25rem);display:flex;align-items:center;justify-content:space-between;gap:2rem}
  .atlas :global(.header nav),.atlas :global(nav[aria-label="Primary navigation"]) {margin-left:auto}
  .atlas :global(nav ul) {list-style:none;margin:0;padding:0;display:flex;align-items:center;gap:clamp(1rem,2vw,2rem)}
  .atlas :global(nav li) {position:relative;margin:0;padding:0}
  .atlas :global(nav a),.atlas :global(nav button),.atlas :global(nav summary) {display:inline-flex;align-items:center;gap:.35rem;padding:.65rem 0;color:inherit;font:600 .92rem/1.2 var(--zp-font-body);text-decoration:none}
  .atlas :global(nav a:hover),.atlas :global(nav summary:hover) {color:var(--zp-color-primary)}
  .atlas :global(nav ul ul) {position:absolute;z-index:10;top:100%;left:0;min-width:190px;display:grid;gap:.15rem;padding:.6rem;background:var(--zp-color-background);border:1px solid var(--zp-color-border);border-radius:10px;box-shadow:0 12px 32px #15223818}
  .atlas :global(nav ul ul a) {padding:.65rem .75rem;white-space:nowrap}
  .atlas :global(.builder-menu nav li.mega) {position:static}
  .atlas :global(.builder-menu nav li.mega > details > ul) {left:auto}
  .atlas :global(.atlas-cover) {background:linear-gradient(90deg,#121c29ed,#121c2988),var(--atlas-photo) center/cover;color:white;padding:clamp(3rem,8vw,7rem) max(5vw,1rem)}
  .atlas :global(.atlas-cover a),.atlas :global(.atlas-cover h1) {color:inherit}
  .atlas :global(h1) {font:600 clamp(2.25rem,5vw,4.75rem)/1.1 Georgia,serif;margin:.25em 0}
  .atlas :global(.atlas-cover-copy) {max-width:680px;margin-top:clamp(1.5rem,4vw,3rem)}
  .atlas :global(.atlas-cover-copy h2) {max-width:13ch;margin:0 0 .8rem;color:inherit;font:600 clamp(2rem,4vw,3.7rem)/1.05 Georgia,serif;letter-spacing:-.035em}
  .atlas :global(.atlas-cover-copy p) {max-width:54ch;margin:0;color:#f4f1e9;font-size:clamp(1rem,1.5vw,1.2rem)}
  .atlas :global(.header),.atlas :global(.footer),.atlas :global(.row) {display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
  .atlas :global(.header),.atlas :global(.footer) {justify-content:space-between;padding:1rem max(5vw,1rem)}
  .atlas :global(.container) {max-width:var(--zp-block-width,var(--zp-wide-width));margin:auto;padding:clamp(1rem,4vw,3rem)}
  .atlas :global(.columns),.atlas :global(.grid) {display:grid;grid-template-columns:repeat(var(--zp-columns,2),minmax(0,1fr));gap:1rem}
  .atlas :global(.atlas-showcase) {padding-block:clamp(1.5rem,4vw,3.5rem)}
  .atlas :global(.atlas-section-copy) {max-width:700px;margin:0 0 clamp(1.5rem,3vw,2.5rem)}
  .atlas :global(.atlas-section-copy h2),.atlas :global(.atlas-latest-title),.atlas :global(.atlas-story-copy h2) {margin:0 0 .65rem;color:#172b45;font:600 clamp(1.8rem,3vw,2.65rem)/1.12 Georgia,serif;letter-spacing:-.03em}
  .atlas :global(.atlas-section-copy p),.atlas :global(.atlas-story-copy p) {max-width:60ch;margin:0;color:#535b61}
  .atlas :global(.atlas-feature-grid) {gap:clamp(.8rem,1.6vw,1.35rem)}
  .atlas :global(.atlas-feature-card) {height:100%;padding:0 1.2rem 1.4rem;border:1px solid #e2dccf;background:#fff;transition:transform .18s ease,border-color .18s ease}
  .atlas :global(.atlas-feature-card:hover) {transform:translateY(-3px);border-color:#b58b4b}
  .atlas :global(.atlas-feature-card .atlas-art) {margin:0 -1.2rem 1.2rem}
  .atlas :global(.atlas-feature-card h3) {margin:.35rem 0 .5rem;color:#172b45;font:600 1.35rem/1.2 Georgia,serif}
  .atlas :global(.atlas-feature-card p) {margin:0;color:#535b61;font-size:.95rem}
  /* These replaceable CSS panels mark image slots in the editable starter layout. */
  .atlas :global(.atlas-art) {position:relative;display:flex;align-items:flex-end;min-height:clamp(10rem,19vw,15rem);padding:1rem;overflow:hidden;background:#e8e3d9;color:#172b45}
  .atlas :global(.atlas-art::before),.atlas :global(.atlas-art::after) {position:absolute;content:"";pointer-events:none}
  .atlas :global(.atlas-art p) {position:relative;z-index:1;margin:0;padding:.45rem .65rem;background:#fffdf8;color:#172b45;font:600 .8rem/1.2 var(--zp-font-body);letter-spacing:.02em}
  .atlas :global(.atlas-art-paper::before) {inset:16% 23% 22% 23%;border:1px solid #b58b4b;background:#f8f5ed;box-shadow:12px 10px 0 #d8c7a7;transform:rotate(-4deg)}
  .atlas :global(.atlas-art-paper::after) {width:22%;height:22%;right:15%;top:15%;border-radius:50%;background:#c8d1c7}
  .atlas :global(.atlas-art-window) {background:#d9e1df}
  .atlas :global(.atlas-art-window::before) {inset:13% 15% 18%;border:8px solid #fffdf8;background:linear-gradient(135deg,#b9c9c1 0 48%,#f1e6d3 48% 100%);box-shadow:8px 8px 0 #aab8b3}
  .atlas :global(.atlas-art-window::after) {width:2px;inset:13% auto 18% 50%;background:#fffdf8}
  .atlas :global(.atlas-art-notes) {background:#eee1cf}
  .atlas :global(.atlas-art-notes::before) {inset:18% 20% 22%;border-left:3px solid #b58b4b;background:repeating-linear-gradient(to bottom,#fffdf8 0 24px,#e4dfd5 25px 26px);box-shadow:10px 8px 0 #d2c1a6}
  .atlas :global(.atlas-art-wide) {height:100%;min-height:clamp(16rem,28vw,25rem);background:#d6ddd5}
  .atlas :global(.atlas-art-wide::before) {inset:12% 15% 17%;border:1px solid #b58b4b;background:#f5f2eb;box-shadow:14px 12px 0 #c4cec1;transform:rotate(2deg)}
  .atlas :global(.atlas-story) {align-items:stretch;margin-block:clamp(2rem,5vw,4.5rem);background:#f5f2eb}
  .atlas :global(.atlas-story-copy) {align-self:center;padding:clamp(1.5rem,4vw,3.5rem)}
  .atlas :global(.atlas-story-copy h2) {max-width:12ch}
  .atlas :global(.atlas-latest-title) {margin:clamp(2rem,4vw,3.5rem) 0 0;padding:0 clamp(0rem,1.5vw,1rem)}
  .atlas :global(.zp-posts) {width:min(1120px,calc(100% - 3rem));margin:3rem auto 5rem;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5rem;align-items:stretch}
  .atlas :global(.zp-posts article) {min-width:0;overflow:hidden;background:var(--zp-color-background);border:1px solid var(--zp-color-border);border-radius:14px;box-shadow:0 8px 28px #17243a0b;transition:transform .2s ease,box-shadow .2s ease}
  .atlas :global(.zp-posts article:hover) {transform:translateY(-4px);box-shadow:0 16px 36px #17243a16}
  .atlas :global(.zp-posts article>a) {height:100%;display:flex;flex-direction:column;color:inherit;text-decoration:none}
  .atlas :global(.zp-posts article img) {display:block;width:100%;height:210px;object-fit:cover}
  .atlas :global(.zp-posts article h2) {font:700 clamp(1.1rem,1.5vw,1.35rem)/1.3 var(--zp-font-heading);margin:.35rem 1.2rem .65rem;color:var(--zp-color-foreground)}
  .atlas :global(.zp-posts article p:not(.zp-meta)) {margin:0 1.2rem 1.25rem;color:color-mix(in srgb,var(--zp-color-foreground) 72%,transparent);font-size:.94rem;line-height:1.65}
  .atlas :global(.zp-posts article .zp-meta) {margin:1.1rem 1.2rem 0;color:var(--zp-color-secondary);font-size:.78rem;font-weight:600}
  .atlas :global(img) {max-width:100%;height:auto}

  /* Sticky footer layout */
.atlas :global(.footer) {
    margin-top: auto;
    width: 100%;
    flex-shrink: 0;
}

/* Mencegah header menyusut */
.atlas :global(.header) {
    flex-shrink: 0;
}

/* Jika footer dibungkus oleh template part */
.atlas > :global(.zp-node:has(.footer)) {
    margin-top: auto;
    width: 100%;
    flex-shrink: 0;
}
  @media(max-width:900px){.atlas :global(.zp-posts){grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:767px){
    .atlas :global(.header){min-height:68px;align-items:flex-start;flex-direction:column;gap:.4rem}
    .atlas :global(nav ul){flex-wrap:wrap;gap:.25rem 1rem}
    .atlas :global(nav ul ul){position:static;box-shadow:none}
    .atlas :global(.columns),.atlas :global(.grid),.atlas :global(.zp-posts){grid-template-columns:1fr}
    .atlas :global(.zp-posts){width:calc(100% - 2rem);margin:2rem auto}
    .atlas :global(.zp-posts article img){height:220px}
    .atlas :global(.atlas-feature-card) {padding:0 1rem 1.2rem}
    .atlas :global(.atlas-feature-card .atlas-art) {margin:0 -1rem 1rem}
    .atlas :global(.atlas-story) {margin-block:2rem}
    .atlas :global(.atlas-art-wide) {min-height:15rem}
  }

  /* Atlas component design system: editorial, restrained, high-contrast */
  .atlas :global(.zp-action) {
    display:inline-flex;align-items:center;justify-content:center;gap:.65rem;
    min-height:48px;padding:13px 24px;border:1px solid #172b45;
    border-radius:3px;background:#172b45;color:#fff!important;
    font:700 .88rem/1.1 var(--zp-font-body);letter-spacing:.035em;
    text-decoration:none;box-shadow:4px 4px 0 #d7b77a;
    transition:transform .18s ease,box-shadow .18s ease,background .18s ease;
  }
  .atlas :global(.zp-action:hover) {background:#294967;transform:translate(2px,2px);box-shadow:2px 2px 0 #d7b77a;text-decoration:none}
  .atlas :global(.zp-posts article) {border-radius:3px;border-color:#e4dfd5;box-shadow:none;background:#fff}
  .atlas :global(.zp-posts article:hover) {transform:translateY(-3px);box-shadow:0 14px 30px #172b4515}
  .atlas :global(.zp-posts article h2) {font-family:Georgia,serif;font-weight:600;letter-spacing:-.025em}
  .atlas :global(.zp-posts article img) {filter:saturate(.82)}
  .atlas :global(input),.atlas :global(textarea),.atlas :global(select) {
    width:100%;min-height:46px;padding:11px 13px;border:1px solid #d8d2c7;
    border-radius:3px;background:#fff;color:#172b45;font:inherit;outline:none;
  }
  .atlas :global(input:focus),.atlas :global(textarea:focus),.atlas :global(select:focus) {
    border-color:#b58b4b;box-shadow:0 0 0 3px #b58b4b22;
  }
  .atlas :global(blockquote) {margin:2rem 0;padding:1rem 1.5rem;border-left:3px solid #b58b4b;background:#f5f2eb;font:italic 1.25rem/1.6 Georgia,serif}
  .atlas :global(hr) {border:0;border-top:1px solid #e4dfd5;margin:2rem 0}
  @media(prefers-reduced-motion:reduce){.atlas :global(.atlas-feature-card){transition:none}.atlas :global(.atlas-feature-card:hover){transform:none}}
</style>
