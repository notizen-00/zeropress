<script lang="ts">
  import { fieldTypes, slugify, type Field } from '@zeropress/shared';
  import FieldDefinitions from './FieldDefinitions.svelte';
  import Icon from './Icon.svelte';
  let {
    fields = $bindable(),
    depth = 0,
    prefix = '',
    locked = [],
    types = [],
  }: {
    fields: Field[];
    depth?: number;
    prefix?: string;
    locked?: string[];
    types?: { id: string; label: string }[];
  } = $props();
  const labels: Record<string, string> = {
    text: 'Text',
    richtext: 'Rich text',
    number: 'Number',
    currency: 'Currency',
    date: 'Date',
    boolean: 'True / false',
    select: 'Select',
    multiselect: 'Multi-select',
    media: 'Media',
    url: 'URL',
    repeater: 'Repeater',
    relationship: 'Relationship',
    json: 'JSON',
  };
  function add() {
    fields = [
      ...fields,
      {
        key: '',
        label: '',
        type: 'text',
        required: false,
        public: true,
        description: '',
        options: [],
        relatedType: '',
        fields: [],
      },
    ];
  }
  function labelChanged(field: Field, value: string) {
    const previous = field.label ? slugify(field.label).replaceAll('-', '_').slice(0, 40) : '';
    if (!locked.includes(prefix + field.key) && (!field.key || field.key === previous))
      field.key = value ? slugify(value).replaceAll('-', '_').slice(0, 40) : '';
    field.label = value;
  }
</script>

<div class="definition-fields">
  {#each fields as field, i}<details open class="field-definition">
      <summary>
        <Icon name="grip" size={16} /><span>{field.label || 'New field'}</span><small>
          {labels[field.type]}
        </small>
      </summary>
      <div class="field-body">
        <div class="form-row">
          <label>
            Field label<input
              value={field.label}
              required
              maxlength="100"
              placeholder="Price"
              oninput={(e) => labelChanged(field, e.currentTarget.value)}
            />
          </label><label>
            Field key<input
              bind:value={field.key}
              required
              pattern="[a-z][a-z0-9_]*"
              maxlength="40"
              readonly={locked.includes(prefix + field.key)}
              placeholder="price"
            /><span class="field-hint">
              {locked.includes(prefix + field.key)
                ? 'This saved key keeps existing values connected.'
                : 'A permanent key for this field, such as price or project_url.'}
            </span>
          </label>
        </div>
        <label>
          Field type<select
            aria-label="Field type"
            bind:value={field.type}
            onchange={() => {
              if (field.type !== 'repeater') field.fields = [];
            }}
          >
            {#each fieldTypes.filter((t) => depth < 2 || t !== 'repeater') as type}<option
                value={type}
              >
                {labels[type]}
              </option>{/each}
          </select>
        </label><label>
          Help text<input
            bind:value={field.description}
            maxlength="500"
            placeholder="A little guidance for your editors…"
          />
        </label>{#if ['select', 'multiselect'].includes(field.type)}<label>
            Choices<textarea
              rows="4"
              value={field.options.join('\n')}
              onchange={(e) =>
                (field.options = e.currentTarget.value
                  .split('\n')
                  .map((v) => v.trim())
                  .filter(Boolean))}
              placeholder="Small&#10;Medium&#10;Large"
            ></textarea><span class="field-hint"> One unique choice per line. </span>
          </label>{/if}{#if field.type === 'relationship'}<label>
            Related content type<select bind:value={field.relatedType}>
              <option value="">Choose a content type</option>{#each types as type}<option
                  value={type.id}
                >
                  {type.label}
                </option>{/each}
            </select>
          </label>{/if}
        <div class="field-flags">
          <label class="check-label">
            <input type="checkbox" bind:checked={field.required} />Required to publish
          </label><label class="check-label">
            <input type="checkbox" bind:checked={field.public} />Show on public pages
          </label><button
            type="button"
            class="btn small danger"
            onclick={() => (fields = fields.filter((_, n) => n !== i))}
          >
            <Icon name="trash" size={14} />Remove field
          </button>
        </div>
        {#if field.type === 'repeater'}<div class="nested-fields">
            <h3>Repeatable fields</h3>
            <p class="field-hint">
              Editors can add up to 50 rows. Use subfields to describe each row.
            </p>
            <FieldDefinitions
              bind:fields={field.fields}
              depth={depth + 1}
              prefix={`${prefix}${field.key}.`}
              {locked}
              {types}
            />
          </div>{/if}
      </div>
    </details>{/each}<button
    type="button"
    class="btn"
    onclick={add}
    disabled={fields.length >= (depth ? 20 : 40)}
  >
    <Icon name="plus" size={16} />Add {depth ? 'subfield' : 'field'}
  </button>{#if !fields.length}<p class="field-hint">
      Start with the details that matter. You can add more fields as your collection grows.
    </p>{/if}
</div>

<style>
  .definition-fields {
    display: grid;
    gap: 16px;
  }
  .field-definition {
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    overflow: hidden;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 15px 18px;
    background: var(--surface-soft);
    cursor: pointer;
    font-size: 0.875rem;
    list-style: none;
  }
  summary span {
    font-weight: 550;
    flex: 1;
  }
  summary small {
    color: var(--muted);
    font-size: 0.75rem;
  }
  .field-body {
    padding: 20px;
    display: grid;
    gap: 20px;
  }
  .field-flags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 18px;
    border-top: 1px solid var(--border);
    padding-top: 16px;
  }
  .field-flags > .btn {
    margin-left: auto;
  }
  .nested-fields {
    border-top: 1px solid var(--border);
    padding-top: 20px;
  }
  .nested-fields h3 {
    font-size: 1rem;
    margin-bottom: 7px;
  }
  .definition-fields > .btn {
    justify-self: start;
  }
  .definition-fields > p {
    margin: 0;
  }
  .field-body label {
    font-size: 0.875rem;
  }
  .field-body input,
  .field-body select,
  .field-body textarea {
    font-size: 0.875rem;
  }
  input[readonly] {
    background: var(--surface-soft) !important;
    color: var(--muted) !important;
  }
  @media (max-width: 600px) {
    .field-body {
      padding: 16px;
    }
    .field-flags {
      gap: 14px;
    }
    .field-flags > .btn {
      margin-left: 0;
    }
    .nested-fields :global(.field-body) {
      padding: 13px;
    }
    .nested-fields :global(.form-row) {
      grid-template-columns: 1fr;
    }
  }
</style>
