<script lang="ts">
  import { onMount } from 'svelte';
  import type { Field, Content } from '@zeropress/shared';
  import CustomFieldsEditor from './CustomFieldsEditor.svelte';
  import JsonField from './JsonField.svelte';
  import RichTextField from './RichTextField.svelte';
  import Icon from './Icon.svelte';
  let {
    fields,
    values,
    media = [],
    content = [],
    onchange,
  }: {
    fields: Field[];
    values: Record<string, unknown>;
    media?: any[];
    content?: Content[];
    onchange: (values: Record<string, unknown>) => void;
  } = $props();
  const set = (key: string, value: unknown) => onchange({ ...values, [key]: value });
  onMount(() => {
    const defaults = Object.fromEntries(
      fields
        .filter((f) => f.type === 'boolean' && values[f.key] === undefined)
        .map((f) => [f.key, false]),
    );
    if (Object.keys(defaults).length) onchange({ ...values, ...defaults });
  });
</script>

<div class="custom-fields-form">
  {#each fields as field (field.key)}{@const value = values[field.key] as any}
    <div class="custom-field">
      <div class="custom-field-label">
        <span>
          {field.label}{#if field.required}<b aria-label="Required to publish">*</b>{/if}
        </span>{#if !field.public}<span class="private-label">
            <Icon name="lock" size={12} />Private
          </span>{/if}
      </div>
      {#if field.type === 'richtext'}<RichTextField
          {value}
          label={field.label}
          onchange={(value) => set(field.key, value)}
        />
      {:else if field.type === 'json'}<JsonField
          {value}
          label={field.label}
          onchange={(value) => set(field.key, value)}
        />
      {:else if field.type === 'repeater'}<div class="repeater-rows">
          {#each value || [] as row, i}<section>
              <CustomFieldsEditor
                fields={field.fields}
                values={row}
                {media}
                {content}
                onchange={(next) => {
                  const rows = [...value];
                  rows[i] = next;
                  set(field.key, rows);
                }}
              /><button
                type="button"
                class="btn small danger"
                onclick={() =>
                  set(
                    field.key,
                    value.filter((_: unknown, n: number) => n !== i),
                  )}
              >
                <Icon name="trash" size={14} />Remove row
              </button>
            </section>{/each}<button
            type="button"
            class="btn"
            disabled={(value?.length || 0) >= 50}
            onclick={() => set(field.key, [...(value || []), {}])}
          >
            <Icon name="plus" size={16} />Add {field.label.toLowerCase()} row
          </button>
        </div>
      {:else if field.type === 'currency'}<div class="currency-field">
          <input
            aria-label={field.label}
            type="number"
            step="any"
            value={value?.amount ?? ''}
            oninput={(e) =>
              set(
                field.key,
                e.currentTarget.value === ''
                  ? undefined
                  : { amount: e.currentTarget.valueAsNumber, currency: value?.currency || 'IDR' },
              )}
          /><input
            aria-label={`${field.label} currency`}
            value={value?.currency || 'IDR'}
            maxlength="3"
            pattern="[A-Z]{3}"
            placeholder="IDR"
            oninput={(e) =>
              set(field.key, {
                amount: value?.amount ?? 0,
                currency: e.currentTarget.value.toUpperCase(),
              })}
          />
        </div>
      {:else if field.type === 'boolean'}<label class="check-label">
          <input
            type="checkbox"
            aria-label={field.label}
            checked={value || false}
            onchange={(e) => set(field.key, e.currentTarget.checked)}
          />Yes
        </label>
      {:else if field.type === 'select'}<select
          aria-label={field.label}
          value={value || ''}
          onchange={(e) => set(field.key, e.currentTarget.value || undefined)}
        >
          <option value="">Choose an option</option>{#each field.options as option}<option>
              {option}
            </option>{/each}
        </select>
      {:else if field.type === 'multiselect'}<div class="multi-options">
          {#each field.options as option}<label class="check-label">
              <input
                type="checkbox"
                checked={value?.includes(option) || false}
                onchange={(e) =>
                  set(
                    field.key,
                    e.currentTarget.checked
                      ? [...(value || []), option]
                      : (value || []).filter((v: string) => v !== option),
                  )}
              />{option}
            </label>{/each}
        </div>
      {:else if field.type === 'media'}<div>
          <select
            aria-label={field.label}
            value={value || ''}
            onchange={(e) => set(field.key, e.currentTarget.value || undefined)}
          >
            <option value="">Choose an image</option>{#each media as image}<option
                value={image.url}
              >
                {image.name}
              </option>{/each}
          </select>{#if value}<img class="field-image" src={value} alt={field.label} />{/if}<input
            aria-label={`${field.label} URL`}
            value={value || ''}
            placeholder="Or paste an image URL"
            oninput={(e) => set(field.key, e.currentTarget.value)}
          />
        </div>
      {:else if field.type === 'relationship'}<select
          aria-label={field.label}
          value={value || ''}
          onchange={(e) => set(field.key, e.currentTarget.value || undefined)}
        >
          <option value="">
            Choose an entry
          </option>{#each content.filter((c) => c.type === field.relatedType && c.status !== 'trash') as item}<option
              value={item.id}
            >
              {item.title}
            </option>{/each}
        </select>
      {:else if field.type === 'number'}<input
          aria-label={field.label}
          type="number"
          step="any"
          value={value ?? ''}
          oninput={(e) =>
            set(
              field.key,
              e.currentTarget.value === '' ? undefined : e.currentTarget.valueAsNumber,
            )}
        />
      {:else if field.type === 'date'}<input
          aria-label={field.label}
          type="date"
          value={value || ''}
          oninput={(e) => set(field.key, e.currentTarget.value || undefined)}
        />
      {:else}<input
          aria-label={field.label}
          type="text"
          value={value || ''}
          placeholder={field.type === 'url' ? 'https://… or /about/' : ''}
          maxlength="20000"
          oninput={(e) => set(field.key, e.currentTarget.value)}
        />{/if}
      {#if field.description}<p class="field-hint">{field.description}</p>{/if}
    </div>{/each}
</div>

<style>
  .custom-fields-form {
    display: grid;
    gap: 24px;
  }
  .custom-field-label {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 10px;
    font-size: 0.875rem;
    font-weight: 550;
  }
  .custom-field-label b {
    color: var(--danger);
    margin-left: 4px;
    font-weight: 500;
  }
  .private-label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--muted);
  }
  .currency-field {
    display: grid;
    grid-template-columns: 1fr 90px;
    gap: 10px;
  }
  .multi-options {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding: 8px 0;
  }
  .repeater-rows {
    display: grid;
    gap: 14px;
  }
  .repeater-rows > section {
    border: 1px solid var(--border);
    background: var(--surface-soft);
    padding: 20px;
    border-radius: 8px;
  }
  .repeater-rows > section > .btn {
    margin-top: 18px;
  }
  .repeater-rows > .btn {
    justify-self: start;
  }
  .field-image {
    max-width: 100%;
    height: 140px;
    object-fit: contain;
    display: block;
    margin: 12px 0;
    border-radius: 7px;
  }
  .custom-field input,
  .custom-field select,
  .custom-field :global(textarea) {
    font-size: 0.875rem;
  }
  .custom-field > .field-hint {
    margin: 8px 0 0;
  }
  .custom-field :global(.check-label) {
    font-size: 0.875rem;
  }
</style>
