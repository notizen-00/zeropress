<script lang="ts">
  import { contentPath, safeUrl, type Field, type Content, type ContentType } from './index';
  import BlockRenderer from './BlockRenderer.svelte';
  let {
    fields,
    values,
    content = [],
    contentTypes = [],
    language = 'en',
  }: {
    fields: Field[];
    values: Record<string, unknown>;
    content?: Content[];
    contentTypes?: ContentType[];
    language?: string;
  } = $props();
  const url = (value: unknown) =>
    typeof value === 'string' && safeUrl.safeParse(value).success ? value : '#';
</script>

{#snippet renderFields(definitions: Field[], data: Record<string, unknown>)}
  <dl class="custom-fields">
    {#each definitions.filter((f) => f.public && data[f.key] !== undefined && data[f.key] !== null) as field}
      {@const value = data[field.key] as any}
      <div class:wide={['repeater', 'richtext', 'json', 'media'].includes(field.type)}>
        <dt>{field.label}</dt>
        <dd>
          {#if field.type === 'repeater'}<div class="repeater">
              {#each value as row}<section>
                  {@render renderFields(field.fields, row)}
                </section>{/each}
            </div>
          {:else if field.type === 'richtext'}<BlockRenderer
              blocks={[{ id: field.key, type: 'RichText', version: 1, props: { doc: value } }]}
            />
          {:else if field.type === 'currency'}{new Intl.NumberFormat(language, {
              style: 'currency',
              currency: value.currency,
            }).format(value.amount)}
          {:else if field.type === 'number'}{new Intl.NumberFormat(language).format(value)}
          {:else if field.type === 'date'}{new Date(`${value}T00:00:00Z`).toLocaleDateString(
              language,
              { dateStyle: 'long', timeZone: 'UTC' },
            )}
          {:else if field.type === 'boolean'}{value ? 'Yes' : 'No'}
          {:else if field.type === 'multiselect'}{value.join(', ')}
          {:else if field.type === 'media'}<img src={url(value)} alt={field.label} loading="lazy" />
          {:else if field.type === 'url'}<a href={url(value)} rel="noreferrer">{value}</a>
          {:else if field.type === 'json'}<pre>{JSON.stringify(value, null, 2)}</pre>
          {:else if field.type === 'relationship'}{@const target = content.find(
              (c) => c.id === value,
            )}{#if target}<a href={contentPath(target, contentTypes)}>
                {target.title}
              </a>{:else}<span>Not published</span>{/if}
          {:else}{String(value)}{/if}
        </dd>
      </div>{/each}
  </dl>
{/snippet}
{#if fields.some((f) => f.public && values[f.key] !== undefined)}<section
    class="field-details"
    aria-label="Additional details"
  >
    {@render renderFields(fields, values)}
  </section>{/if}

<style>
  .field-details {
    margin-top: 2.5rem;
    padding-top: 1.5rem;
    border-top: 1px solid currentColor;
  }
  .custom-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
    margin: 0;
  }
  .custom-fields > div {
    min-width: 0;
  }
  .wide {
    grid-column: 1/-1;
  }
  dt {
    font-size: 0.875rem;
    opacity: 0.65;
    margin-bottom: 0.5rem;
  }
  dd {
    margin: 0;
    font-size: 1rem;
    line-height: 1.8;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  a {
    color: var(--accent, #0e7663);
  }
  img {
    max-width: 100%;
    max-height: 450px;
    object-fit: contain;
    border-radius: 8px;
  }
  .repeater {
    display: grid;
    gap: 1rem;
  }
  .repeater > section {
    border: 1px solid #859e8e40;
    border-radius: 8px;
    padding: 1.25rem;
  }
  pre {
    font-size: 0.875rem;
    overflow: auto;
    padding: 1rem;
    background: #849b8c10;
    border-radius: 6px;
    white-space: pre-wrap;
  }
  @media (max-width: 600px) {
    .custom-fields {
      grid-template-columns: 1fr;
    }
  }
</style>
