<script lang="ts">
  import type { Dataset } from '@zeropress/shared';
  import MediaPicker from './MediaPicker.svelte';
  let {
    schema,
    value,
    onchange,
    prefix = 'field',
    datasets = [],
  }: {
    schema: any;
    value: any;
    onchange: (value: any) => void;
    prefix?: string;
    datasets?: Dataset[];
  } = $props();
  let mediaPath = $state<(string | number)[] | null>(null);
  function update(path: (string | number)[], next: any) {
    const copy = structuredClone($state.snapshot(value));
    let cursor = copy;
    for (const key of path.slice(0, -1)) cursor = cursor[key] ||= {};
    cursor[path[path.length - 1]] = next;
    onchange(copy);
  }
  function defaults(contract: any): any {
    return (
      contract.default ??
      contract.const ??
      contract.enum?.[0] ??
      (contract.type === 'object'
        ? Object.fromEntries(
            Object.entries(contract.properties || {}).map(([key, item]) => [key, defaults(item)]),
          )
        : contract.type === 'array'
          ? []
          : contract.type === 'boolean'
            ? false
            : ['number', 'integer'].includes(contract.type)
              ? contract.minimum || 0
              : '')
    );
  }
  const label = (key: string) =>
    key
      .replace(/([A-Z])/g, ' $1')
      .replace(/[-_]/g, ' ')
      .replace(/^./, (v) => v.toUpperCase());
</script>

{#snippet field(contract: any, current: any, path: (string | number)[], title: string)}
  {@const fieldId = prefix + '-' + path.join('-')}
  {#if contract.type === 'object'}
    <fieldset>
      <legend>{title}</legend
      >{#each Object.entries(contract.properties || {}) as [key, child]}{@render field(
          child,
          current?.[key],
          [...path, key],
          label(key),
        )}{/each}
    </fieldset>
  {:else if contract.type === 'array'}
    <fieldset>
      <legend>{title}</legend>{#each current || [] as item, i}<div class="repeat-row">
          {@render field(contract.items || {}, item, [...path, i], `${title} ${i + 1}`)}<button
            type="button"
            class="text-danger"
            onclick={() =>
              update(
                path,
                current.filter((_: any, index: number) => index !== i),
              )}>Remove {i + 1}</button
          >
        </div>{/each}<button
        type="button"
        class="button"
        disabled={(current?.length || 0) >= (contract.maxItems || 100)}
        onclick={() => update(path, [...(current || []), defaults(contract.items || {})])}
        >Add {title.toLowerCase()}</button
      >
    </fieldset>
  {:else if contract.type === 'boolean'}
    <label class="check-row"
      ><input
        type="checkbox"
        checked={!!current}
        onchange={(event) => update(path, event.currentTarget.checked)}
      />{title}</label
    >
  {:else if contract.enum || contract.const || contract.oneOf}
    {@const options =
      contract.oneOf ||
      (contract.enum || [contract.const]).map((value: any) => ({
        const: value,
        title: String(value),
      }))}
    <label for={fieldId}>{title}</label><select
      id={fieldId}
      value={current ?? contract.default ?? contract.const ?? ''}
      onchange={(event) =>
        update(
          path,
          ['number', 'integer'].includes(contract.type)
            ? Number(event.currentTarget.value)
            : event.currentTarget.value,
        )}
      >{#if contract.oneOf}<option value="">Choose target</option
        >{/if}{#each options as option}<option value={option.const}
          >{option.title || option.const}</option
        >{/each}</select
    >
  {:else if path.join('.') === 'source.id' || path.join('.') === 'datasetId'}
    <label for={fieldId}>Dataset</label><select
      id={fieldId}
      value={current || ''}
      onchange={(event) => update(path, event.currentTarget.value)}
      ><option value="">Choose approved dataset</option>{#each datasets as item}<option
          value={item.id}>{item.name}</option
        >{/each}</select
    >
  {:else if (path.includes('fieldMapping') || ['field', 'labelField', 'valueField'].includes(String(path.at(-1)))) && datasets.some((item) => item.id === (value.source?.id || value.datasetId))}
    {@const dataset = datasets.find((item) => item.id === (value.source?.id || value.datasetId))!}
    <label for={fieldId}>{title}</label><select
      id={fieldId}
      value={current || ''}
      onchange={(event) => update(path, event.currentTarget.value)}
      ><option value="">Not mapped</option
      >{#each dataset.publicColumns || dataset.columns as column}<option>{column}</option
        >{/each}</select
    >
  {:else if ['number', 'integer'].includes(contract.type)}
    <label for={fieldId}>{title}</label><input
      id={fieldId}
      type="number"
      value={current ?? contract.default ?? 0}
      min={contract.minimum}
      max={contract.maximum}
      step={contract.type === 'integer' ? 1 : 'any'}
      oninput={(event) => update(path, event.currentTarget.valueAsNumber || 0)}
    />
  {:else if contract.maxLength > 1000 && !['src', 'href', 'url'].includes(String(path.at(-1)))}
    <label for={fieldId}>{title}</label><textarea
      id={fieldId}
      rows="4"
      maxlength={contract.maxLength}
      value={current || ''}
      oninput={(event) => update(path, event.currentTarget.value)}
    ></textarea>
  {:else}
    <label for={fieldId}>{title}</label><input
      id={fieldId}
      value={current ?? ''}
      maxlength={contract.maxLength || 2048}
      oninput={(event) => update(path, event.currentTarget.value)}
    />
    {#if !path.includes('fieldMapping') && ['src', 'poster', 'image'].includes(String(path.at(-1)))}<button
        type="button"
        class="button small"
        onclick={() => (mediaPath = path)}>Choose media</button
      >{/if}
    {#if path.includes('fieldMapping') && datasets.find((item) => item.id === value.source?.id)}<small
        >Approved columns: {datasets
          .find((item) => item.id === value.source?.id)
          ?.publicColumns?.join(', ') || 'none'}</small
      >{/if}
  {/if}
{/snippet}
<div class="block-fields">
  {#if value?.scope?.startsWith('zp-custom-') && Array.isArray(value.nodes)}
    <p>Revise this layout in <a href="/ai">AI Studio</a>. Dataset rows stay linked.</p>
    <label
      >Maximum dataset rows<input
        type="number"
        min="1"
        max="1000"
        value={value.limit || 1000}
        oninput={(event) => update(['limit'], event.currentTarget.valueAsNumber)}
      /></label
    >
    <details>
      <summary>Generated source</summary>
      <pre>{value.sourceCode}</pre>
      <pre>{value.css}</pre>
    </details>
  {:else}
    {#each Object.entries(schema.properties || {}) as [key, contract]}{@render field(
        contract,
        value?.[key],
        [key],
        label(key),
      )}{/each}
  {/if}
</div>
{#if mediaPath}<MediaPicker
    onclose={() => (mediaPath = null)}
    onselect={(url, alt) => {
      update(mediaPath!, url);
      mediaPath = null;
    }}
  />{/if}

<style>
  pre {
    max-width: 100%;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .block-fields {
    display: grid;
    gap: 8px;
  }
  fieldset {
    min-width: 0;
    border: 1px solid var(--border);
    padding: 12px;
    display: grid;
    gap: 8px;
    border-radius: 6px;
    margin: 8px 0;
  }
  legend {
    font-size: 12px;
    font-weight: 600;
    padding: 0 5px;
  }
  label,
  small {
    font-size: 12px;
  }
  small {
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .repeat-row {
    border-bottom: 1px solid var(--border);
    padding-bottom: 10px;
    display: grid;
    gap: 6px;
  }
  input,
  select,
  textarea {
    width: 100%;
    min-width: 0;
  }
  .check-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .check-row input {
    width: auto;
  }
</style>
