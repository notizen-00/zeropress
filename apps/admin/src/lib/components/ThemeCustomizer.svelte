<script lang="ts">
  import { z } from 'zod';
  import { onMount, untrack } from 'svelte';
  import {
    themeConfigSchema,
    mergeThemeConfig,
    themeDraftSchema,
    type ThemeDraft,
  } from '@zeropress/shared/theme';
  import { api, send, notify, session } from '$lib/api.svelte';
  import BlockFields from './BlockFields.svelte';
  import ThemePreview from './ThemePreview.svelte';
  import MediaPicker from './MediaPicker.svelte';
  let {
    themeId,
    initial,
    onpublished,
  }: { themeId: string; initial: any; onpublished: (jobId: string) => void } = $props();
  let draft = $state<ThemeDraft>(untrack(() => themeDraftSchema.parse(initial.draft))),
    revision = $state(untrack(() => initial.revision)),
    busy = $state(false),
    width = $state('desktop'),
    error = $state(''),
    media = $state<'logo' | 'favicon' | 'backgroundImage' | null>(null),
    pages = $state<any[]>([]),
    menus = $state<any[]>([]);
  const config = $derived(
    mergeThemeConfig(
      initial.theme.config,
      initial.theme.variations[draft.variation] || {},
      draft.overrides,
    ),
  );
  const homepageEditorHref = $derived(
    draft.homepage.mode === 'page' && draft.homepage.pageId
      ? `/builder/${draft.homepage.pageId}`
      : '/appearance?tab=editor',
  );
  const schema = z.toJSONSchema(themeConfigSchema, { target: 'draft-7' }) as any;
  if (untrack(() => initial.theme.config.settings.material))
    delete schema.properties.settings.properties.colors;
  else delete schema.properties.settings.properties.material;
  onMount(() => {
    Promise.all([api('content'), api('v1/navigations')])
      .then(([content, navigation]) => {
        pages = content.filter((item: any) => item.type === 'page' && item.status === 'published');
        menus = navigation;
      })
      .catch((cause) => (error = cause.message));
  });
  async function save(publish = false) {
    busy = true;
    error = '';
    try {
      const result = await send(`v1/themes/${themeId}/settings`, { revision, draft }, 'PATCH');
      revision = result.revision;
      draft = result.draft;
      notify('Theme draft saved.');
      if (publish) {
        const job = await send(`v1/themes/${themeId}/activate`, {
          revision,
          idempotencyKey: crypto.randomUUID(),
        });
        onpublished(job.jobId);
      }
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  async function reset() {
    busy = true;
    try {
      const result = await send(`v1/themes/${themeId}/settings/reset`, { revision });
      draft = result.draft;
      revision = result.revision;
      notify('Customization draft reset. Publish to apply it to your site.');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

<div class="customizer-toolbar">
  <select aria-label="Preview device" bind:value={width}
    ><option value="desktop">Desktop</option><option value="tablet">Tablet</option><option
      value="mobile">Mobile</option
    ></select
  ><button class="button" disabled={busy} onclick={reset}>Reset draft</button><button
    class="button"
    disabled={busy}
    onclick={() => save()}>Save draft</button
  >{#if session.user?.role === 'administrator'}<button
      class="button primary"
      disabled={busy}
      onclick={() => save(true)}>Publish theme</button
    >{/if}
</div>
{#if error}<div class="notice error" role="alert">{error}</div>{/if}
<div class="customizer">
  <aside class="panel customizer-fields">
    <h3>Global styles</h3>
    <p>Changes stay in your theme draft until published.</p>
    {#if config.settings.material}<p>
        MaterialYou: the seed generates light and dark palettes on save and preview. Set
        institutional links under Navigation locations, and edit sections in Site Editor.
      </p>{/if}
    <label
      >Variation<select bind:value={draft.variation}
        ><option value="">Default</option
        >{#each Object.keys(initial.theme.variations) as variation}<option value={variation}
            >{variation}</option
          >{/each}</select
      ></label
    >
    <details open>
      <summary>Design tokens</summary><BlockFields
        schema={{
          type: 'object',
          properties: { settings: schema.properties.settings, styles: schema.properties.styles },
        }}
        value={{ settings: config.settings, styles: config.styles }}
        onchange={(value) => (draft.overrides = value)}
      />
    </details>
    <details>
      <summary>Custom CSS</summary>
      <label
        >Scoped CSS<textarea
          bind:value={draft.customCss}
          rows="10"
          spellcheck="false"
          placeholder={'.zp-site h2 { color: var(--zp-color-primary); }'}
        ></textarea></label
      >
      <p>
          Start selectors with .zp-site. Hover, animation, layers and container queries are supported.
          Use local packaged media; external resources and executable code are rejected.
      </p>
    </details>
    <details>
      <summary>Site identity</summary>{#each ['logo', 'favicon', 'backgroundImage'] as key}<label
          >{key === 'backgroundImage' ? 'Background image' : key}<input
            value={(draft.identity as any)[key]}
            oninput={(event) => ((draft.identity as any)[key] = event.currentTarget.value)}
          /></label
        ><button class="button small" onclick={() => (media = key as typeof media)}
          >Choose media</button
        >{/each}
    </details>
    <details>
      <summary>Homepage</summary><label
        >Display<select bind:value={draft.homepage.mode}
          ><option value="latest">Latest posts</option><option value="page">Static page</option
          ></select
        ></label
      >{#if draft.homepage.mode === 'page'}<label
          >Homepage<select bind:value={draft.homepage.pageId}
            ><option value="">Choose published page</option>{#each pages as item}<option
                value={item.id}>{item.title}</option
              >{/each}</select
          ></label
        >{/if}<label
        >Posts page<select bind:value={draft.homepage.postsPageId}
          ><option value="">None</option>{#each pages as item}<option value={item.id}
              >{item.title}</option
            >{/each}</select
        ></label
      >
      <a class="homepage-builder button" href={homepageEditorHref}>
        Edit homepage with Visual Builder
      </a>
      <p class="field-hint">
        {draft.homepage.mode === 'page' && draft.homepage.pageId
          ? 'Opens the selected static homepage in the visual page builder.'
          : 'Opens the front-page template in Site Editor. Add and arrange sections visually.'}
      </p>
    </details>
    <details>
      <summary>Navigation locations</summary
      >{#each initial.theme.manifest.navigationLocations as location}<label
          >{location}<select
            value={draft.navigationLocations[location] || ''}
            onchange={(event) => {
              if (event.currentTarget.value)
                draft.navigationLocations[location] = event.currentTarget.value;
              else delete draft.navigationLocations[location];
            }}
            ><option value="">Unassigned</option>{#each menus as menu}<option value={menu.id}
                >{menu.name}</option
              >{/each}</select
          ></label
        >{/each}<a href="/appearance?tab=menus">Edit menus</a>
    </details>
  </aside>
  <div class="customizer-preview"><ThemePreview {themeId} customization={draft} {width} /></div>
</div>
{#if media}<MediaPicker
    onclose={() => (media = null)}
    onselect={(url) => {
      draft.identity[media!] = url;
      media = null;
    }}
  />{/if}

<style>
  .customizer-toolbar {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin: 18px 0;
  }
  .customizer {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  .customizer-fields {
    padding: 20px;
    max-height: 78vh;
    overflow: auto;
    scrollbar-width: none;
  }
  .customizer-fields h3 {
    font-size: 17px;
    margin: 0 0 8px;
  }
  .customizer-fields p {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.7;
  }
  .customizer-fields label {
    display: grid;
    gap: 6px;
    font-size: 12px;
    margin: 12px 0;
  }
  .customizer-fields select {
    width: 100%;
  }
  .customizer-fields details {
    border-top: 1px solid var(--border);
    padding-top: 14px;
    margin-top: 16px;
  }
  .homepage-builder {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 8px;
    text-decoration: none;
  }
  .customizer-fields summary {
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .customizer-preview {
    min-width: 0;
  }
  @media (max-width: 900px) {
    .customizer {
      grid-template-columns: 1fr;
    }
    .customizer-fields {
      max-height: 60vh;
    }
    .customizer-toolbar {
      flex-wrap: wrap;
    }
  }
</style>
