<script lang="ts">
  import { onMount } from 'svelte';
  import {
    contentTypeSchema,
    roles,
    slugify,
    type ContentType,
    type Content,
    type Field,
  } from '@zeropress/shared';
  import { api, send, notify, session } from '$lib/api.svelte';
  import { modal } from '$lib/modal';
  import Icon from './Icon.svelte';
  import FieldDefinitions from './FieldDefinitions.svelte';
  let { onupdate }: { onupdate: () => void } = $props();
  let types = $state<ContentType[]>([]),
    content = $state<Content[]>([]),
    loading = $state(true),
    draft = $state<ContentType | null>(null),
    editing = $state<string | null>(null),
    tab = $state('basics'),
    saving = $state(false),
    error = $state(''),
    locked = $state<string[]>([]);
  async function load() {
    try {
      [types, content] = await Promise.all([
        api<ContentType[]>('content-types'),
        api<Content[]>('content'),
      ]);
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      loading = false;
    }
  }
  onMount(load);
  function open(type?: ContentType) {
    editing = type?.id || null;
    draft = type
      ? structuredClone($state.snapshot(type))
      : {
          id: '',
          label: '',
          singular: '',
          slug: '',
          description: '',
          fields: [],
          roles: [...roles],
          public: true,
          hasArchive: true,
          archiveTemplate: 'grid',
          singleTemplate: 'article',
          seoTitle: '',
          seoDescription: '',
          indexing: true,
        };
    if (!draft.roles.includes('administrator')) draft.roles.unshift('administrator');
    tab = 'basics';
    error = '';
    function keys(fields: Field[], prefix = ''): string[] {
      return fields.flatMap((f) => [prefix + f.key, ...keys(f.fields, `${prefix}${f.key}.`)]);
    }
    locked = type ? keys(type.fields) : [];
  }
  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (!draft) return;
    error = '';
    const checked = contentTypeSchema.safeParse(draft);
    if (!checked.success) {
      error = checked.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return;
    }
    saving = true;
    try {
      await send(
        editing ? `content-types/${editing}` : 'content-types',
        checked.data,
        editing ? 'PUT' : 'POST',
      );
      notify('Content type saved. Your site build is queued.');
      draft = null;
      await load();
      onupdate();
    } catch (e: any) {
      error = e.message;
    } finally {
      saving = false;
    }
  }
  function nameChanged(value: string, field: 'label' | 'singular') {
    if (!draft) return;
    const key = field === 'label' ? 'slug' : 'id';
    if (
      !editing &&
      (!draft[key] || draft[key] === slugify(draft[field]).slice(0, key === 'id' ? 40 : 60))
    )
      draft[key] = value ? slugify(value).slice(0, key === 'id' ? 40 : 60) : '';
    draft[field] = value;
  }
  async function remove(type: ContentType) {
    if (!confirm(`Remove ${type.label}? This is only possible when no content uses it.`)) return;
    try {
      await api(`content-types/${type.id}`, { method: 'DELETE' });
      notify('Content type removed.');
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
</script>

<div class="page-heading">
  <div>
    <h1>Content types</h1>
    <p>A home for the things that make your website different.</p>
  </div>
  {#if session.user?.role === 'administrator'}<button class="btn primary" onclick={() => open()}>
      <Icon name="plus" size={17} />Create content type
    </button>{/if}
</div>
<section class="types-intro">
  <span class="icon-tile"><Icon name="layers" size={25} /></span>
  <div>
    <h2>More than posts and pages.</h2>
    <p>
      Build a product collection, portfolio, team directory, or event calendar. Choose the fields,
      then let your editors take it from there.
    </p>
  </div>
</section>
{#if loading}<div class="loading-panel">
    <span class="spinner"></span>
  </div>{:else if !types.length}<section class="panel empty-state">
    <span class="icon-tile"><Icon name="template" size={25} /></span>
    <h2>Give your next idea a little structure.</h2>
    <p>
      Define a content type once. Every entry gets its own editor, revisions, and a place on your
      static website.
    </p>
    <button class="btn primary" onclick={() => open()}>Create your first content type</button>
  </section>{:else}<div class="type-grid">
    {#each types as type}<section class="panel type-card">
        <div class="type-card-top">
          <span class="icon-tile"><Icon name="layers" size={22} /></span><span
            class={`badge ${type.public ? 'published' : 'default'}`}
          >
            {type.public ? 'Public pages' : 'Workspace only'}
          </span>
        </div>
        <h2>{type.label}</h2>
        <p>
          {type.description ||
            `A collection of ${type.label.toLowerCase()}, thoughtfully organized.`}
        </p>
        <div class="type-stats">
          <span>
            {content.filter((c) => c.type === type.id && c.status !== 'trash').length} entries
          </span><span>{type.fields.length} fields</span><span>/{type.slug}/</span>
        </div>
        <div class="type-card-actions">
          <a class="btn" href={`/content/${type.id}`}>Manage entries</a><button
            class="icon-btn"
            aria-label={`Edit ${type.label} content type`}
            onclick={() => open(type)}
          >
            <Icon name="settings" size={17} />
          </button><button
            class="icon-btn"
            aria-label={`Remove ${type.label} content type`}
            onclick={() => remove(type)}
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
      </section>{/each}
  </div>{/if}
<div class="types-note">
  <Icon name="shield" size={16} />
  <p>
    Posts and pages stay available as built-in types. Field definitions and values live in SQLite,
    and public pages are built from a consistent snapshot.
  </p>
</div>
{#if draft}<div class="modal-backdrop">
    <div
      class="modal wide type-modal"
      use:modal={() => (draft = null)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="type-title"
    >
      <form onsubmit={save}>
        <div class="modal-heading">
          <div>
            <h2 id="type-title">
              {editing
                ? `Shape your ${draft.label.toLowerCase()}`
                : 'A little structure for a new idea.'}
            </h2>
            <p class="field-hint">Your content, your fields, your way of creating.</p>
          </div>
          <button
            type="button"
            class="icon-btn"
            aria-label="Close content type editor"
            onclick={() => (draft = null)}
          >
            <Icon name="close" />
          </button>
        </div>
        <div class="tabs">
          {#each [{ id: 'basics', label: 'The basics' }, { id: 'fields', label: 'Fields' }, { id: 'publishing', label: 'Public pages' }, { id: 'permissions', label: 'Permissions' }] as t}<button
              type="button"
              class:active={tab === t.id}
              onclick={() => (tab = t.id)}
            >
              {t.label}{#if t.id === 'fields'}<span class="tab-count">
                  {draft.fields.length}
                </span>{/if}
            </button>{/each}
        </div>
        {#if tab === 'basics'}<div class="form-grid">
            <div class="form-row">
              <label>
                Plural name<input
                  value={draft.label}
                  placeholder="Products"
                  maxlength="60"
                  oninput={(e) => nameChanged(e.currentTarget.value, 'label')}
                />
              </label><label>
                Singular name<input
                  value={draft.singular}
                  placeholder="Product"
                  maxlength="60"
                  oninput={(e) => nameChanged(e.currentTarget.value, 'singular')}
                />
              </label>
            </div>
            <label>
              Content type key<input
                bind:value={draft.id}
                readonly={!!editing}
                maxlength="40"
                placeholder="product"
              /><span class="field-hint">
                A permanent identifier. Existing entries keep this key when their names change.
              </span>
            </label><label>
              Description<textarea
                bind:value={draft.description}
                rows="4"
                maxlength="1000"
                placeholder="A thoughtful collection of things we make."
              ></textarea>
            </label>
          </div>
        {:else if tab === 'fields'}<FieldDefinitions
            bind:fields={draft.fields}
            {locked}
            types={[
              { id: 'post', label: 'Posts' },
              { id: 'page', label: 'Pages' },
              ...types.filter((t) => t.id !== draft?.id),
              ...(draft.id ? [{ id: draft.id, label: draft.label || draft.id }] : []),
            ]}
          />
        {:else if tab === 'publishing'}<div class="form-grid">
            <label class="check-label">
              <input type="checkbox" bind:checked={draft.public} />Generate public pages for this
              content type
            </label>
            <p class="field-hint">
              Workspace-only content is kept out of public snapshots, releases, and sitemaps.
            </p>
            <label>
              Route prefix<input
                bind:value={draft.slug}
                maxlength="60"
                placeholder="products"
              /><span class="field-hint">
                Entry URLs: /{draft.slug || 'products'}/entry-slug/. Changing this prefix changes
                public URLs after the next successful build.
              </span>
            </label><label class="check-label">
              <input
                type="checkbox"
                bind:checked={draft.hasArchive}
                disabled={!draft.public}
              />Create a collection archive at /{draft.slug || 'products'}/
            </label>
            <div class="form-row">
              <label>
                Archive layout<select bind:value={draft.archiveTemplate}>
                  <option value="grid">Card grid</option><option value="list">List</option>
                </select>
              </label><label>
                Entry template<select bind:value={draft.singleTemplate}>
                  <option value="article">Article</option><option value="default">
                    Default
                  </option><option value="landing">Landing page</option>
                </select>
              </label>
            </div>
            <label>
              Archive SEO title<input
                bind:value={draft.seoTitle}
                maxlength="120"
                placeholder={draft.label}
              />
            </label><label>
              SEO description<textarea bind:value={draft.seoDescription} rows="3" maxlength="320"
              ></textarea><span class="field-hint">
                Also used for entries without their own excerpt or description.
              </span>
            </label><label class="check-label">
              <input type="checkbox" bind:checked={draft.indexing} />Allow search engines to index
              these public pages
            </label>
          </div>
        {:else}<div class="form-grid">
            <h3>Who can work with this content?</h3>
            <p class="field-hint">
              Administrators always have access. Editors can manage all entries in an allowed type;
              authors and contributors work with their own entries.
            </p>
            {#each roles.filter((r) => r !== 'administrator') as role}<label class="check-label">
                <input
                  type="checkbox"
                  checked={draft.roles.includes(role)}
                  onchange={(e) =>
                    (draft!.roles = e.currentTarget.checked
                      ? [...draft!.roles, role]
                      : draft!.roles.filter((r) => r !== role))}
                />{role[0].toUpperCase() + role.slice(1)}
              </label>{/each}
          </div>{/if}
        {#if error}<div class="form-error" role="alert">{error}</div>{/if}
        <div class="modal-actions">
          <button type="button" class="btn" onclick={() => (draft = null)}>Cancel</button><button
            class="btn primary"
            disabled={saving}
          >
            <Icon name="save" size={16} />{saving ? 'Saving…' : 'Save content type'}
          </button>
        </div>
      </form>
    </div>
  </div>{/if}

<style>
  .types-intro {
    display: flex;
    align-items: flex-start;
    gap: 20px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 26px;
    margin-bottom: 25px;
  }
  .types-intro > .icon-tile {
    flex-shrink: 0;
  }
  .types-intro h2 {
    font-size: 1.125rem;
    margin-bottom: 8px;
  }
  .types-intro p {
    font-size: 1rem;
    color: var(--muted);
    margin: 0;
    max-width: 760px;
  }
  .type-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(285px, 1fr));
    gap: 22px;
  }
  .type-card {
    padding: 25px;
  }
  .type-card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 22px;
  }
  .type-card h2 {
    font-size: 1.25rem;
    margin-bottom: 10px;
  }
  .type-card > p {
    font-size: 1rem;
    color: var(--muted);
    min-height: 52px;
    max-width: 420px;
  }
  .type-stats {
    display: flex;
    gap: 15px;
    flex-wrap: wrap;
    font-size: 0.875rem;
    color: var(--muted);
    margin: 20px 0;
  }
  .type-card-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    border-top: 1px solid var(--border);
    padding-top: 18px;
  }
  .type-card-actions > .btn {
    margin-right: auto;
  }
  .types-note {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    color: var(--muted);
    margin: 25px 4px;
  }
  .types-note :global(svg) {
    flex-shrink: 0;
    margin-top: 4px;
  }
  .types-note p {
    font-size: 0.875rem;
    max-width: 800px;
  }
  .type-modal {
    max-width: 870px !important;
  }
  .type-modal .tabs {
    margin-top: 8px;
  }
  .type-modal label,
  .type-modal input,
  .type-modal textarea,
  .type-modal select {
    font-size: 0.875rem;
  }
  .type-modal input[readonly] {
    background: var(--surface-soft);
  }
  .type-modal h3 {
    font-size: 1.05rem;
  }
  @media (max-width: 600px) {
    .types-intro {
      padding: 22px;
      gap: 15px;
    }
    .types-intro p {
      font-size: 0.9375rem;
    }
    .type-grid {
      grid-template-columns: 1fr;
    }
    .types-intro > .icon-tile {
      width: 36px;
      height: 36px;
    }
    .page-heading {
      flex-wrap: wrap;
    }
    .type-modal .modal-actions {
      position: sticky;
      bottom: -23px;
      background: var(--elevated);
      padding: 18px 0;
      margin-bottom: -5px;
      border-top: 1px solid var(--border);
    }
  }
</style>
