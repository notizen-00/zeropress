<script lang="ts">
  import { z } from 'zod';
  import {
    coreBlockRegistry,
    newCoreBlock,
    cloneBlockTree,
    blockStyleSchema,
    type CoreBlock,
    type CoreBlockType,
  } from '@zeropress/shared/theme';
  import type { Dataset } from '@zeropress/shared';
  import BlockFields from './BlockFields.svelte';
  import CoreBlockSettings from './CoreBlockSettings.svelte';
  let {
    block,
    onchange,
    datasets = [],
  }: { block: CoreBlock; onchange: (block: CoreBlock) => void; datasets?: Dataset[] } = $props();
  let insertType = $state<CoreBlockType>('core/paragraph');
  const propsSchema = $derived(
    z.toJSONSchema(coreBlockRegistry[block.type].props, { target: 'draft-7' }),
  );
  const styles = z.toJSONSchema(blockStyleSchema, { target: 'draft-7' });
  function swap(index: number, direction: number) {
    const children = [...block.children!],
      target = index + direction;
    if (target < 0 || target >= children.length) return;
    [children[index], children[target]] = [children[target], children[index]];
    onchange({ ...block, children });
  }
</script>

<BlockFields
  schema={propsSchema}
  value={block.props}
  {datasets}
  prefix={block.id}
  onchange={(props) => onchange({ ...block, props })}
/>
<details>
  <summary>Block styles</summary><BlockFields
    schema={styles}
    value={block.style || {}}
    prefix={`${block.id}-style`}
    onchange={(style) => onchange({ ...block, style })}
  />
</details>
{#if 'container' in coreBlockRegistry[block.type]}<fieldset>
    <legend>Nested blocks</legend>{#each block.children || [] as child, index (child.id)}<details
        class="nested-child"
      >
        <summary>{coreBlockRegistry[child.type].title}</summary><CoreBlockSettings
          block={child}
          {datasets}
          onchange={(next) =>
            onchange({
              ...block,
              children: block.children!.map((item) => (item.id === next.id ? next : item)),
            })}
        />
        <div class="nested-actions">
          <button type="button" onclick={() => swap(index, -1)}>Move up</button><button
            type="button"
            onclick={() => swap(index, 1)}>Move down</button
          ><button
            type="button"
            onclick={() =>
              onchange({ ...block, children: [...block.children!, ...cloneBlockTree([child])] })}
            >Duplicate</button
          ><button
            type="button"
            class="text-danger"
            onclick={() =>
              onchange({
                ...block,
                children: block.children!.filter((item) => item.id !== child.id),
              })}>Delete</button
          >
        </div>
      </details>{/each}<label
      >New block<select bind:value={insertType}
        >{#each Object.entries(coreBlockRegistry) as [type, contract]}<option value={type}
            >{contract.title}</option
          >{/each}</select
      ></label
    ><button
      type="button"
      class="button"
      onclick={() =>
        onchange({
          ...block,
          children: [...(block.children || []), newCoreBlock(insertType, crypto.randomUUID())],
        })}>Insert nested block</button
    >
  </fieldset>{/if}

<style>
  details {
    margin: 12px 0;
  }
  summary {
    font-size: 12px;
    cursor: pointer;
  }
  fieldset {
    border: 1px solid var(--border);
    border-radius: 6px;
    min-width: 0;
    padding: 12px;
    margin-top: 16px;
  }
  legend,
  label {
    font-size: 12px;
  }
  label {
    display: grid;
    gap: 6px;
  }
  .nested-child {
    border-bottom: 1px solid var(--border);
    padding-bottom: 12px;
  }
  .nested-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 12px;
  }
  .nested-actions button {
    font-size: 11px;
    padding: 6px;
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--ink);
  }
</style>
