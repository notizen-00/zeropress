<script lang="ts">
  import { modal } from '$lib/modal';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { themeStyles, type Dataset, type Settings } from '@zeropress/shared';
  import BlockRenderer from '@zeropress/shared/BlockRenderer.svelte';
  import { api, send, notify, date, session } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  import ThemePreview from './ThemePreview.svelte';
  let { mode, onupdate }: { mode?: string; onupdate: () => void } = $props();
  let tab = $state('builder'),
    prompt = $state(''),
    datasets = $state<Dataset[]>([]),
    datasetId = $state(''),
    busy = $state(false),
    uploading = $state(false),
    definition = $state<any>(null),
    generations = $state<any[]>([]),
    currentId = $state(''),
    provider = $state<any>(null),
    providerName = $state('openai'),
    model = $state('gpt-4.1-mini'),
    endpoint = $state('https://api.openai.com/v1'),
    apiKey = $state(''),
    tokenLimit = $state(1000000),
    outputMode = $state('auto'),
    usage = $state({ tokens: 0, generations: 0 }),
    selectedDataset = $state<Dataset | null>(null),
    input: HTMLInputElement,
    error = $state('');
  let siteSettings = $state<Settings | null>(null);
  let refreshInput = $state<HTMLInputElement>();
  async function refreshDataset(file: File | undefined) {
    if (!file || !selectedDataset) return;
    busy = true;
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await api(
        `v1/datasets/${selectedDataset.id}/refresh?version=${selectedDataset.version}`,
        { method: 'POST', body: form },
      );
      datasets = datasets.map((item) => (item.id === result.id ? result : item));
      selectedDataset = result;
      notify('Dataset version saved.');
    } catch (cause: any) {
      notify(cause.message, true);
    } finally {
      busy = false;
      if (refreshInput) refreshInput.value = '';
    }
  }
  let reviewId = $state(''),
    activeThemeId = $state(''),
    aiColumns = $state<string[]>([]);
  const approvedAiColumns = $derived(
    (datasets.find((item) => item.id === datasetId)?.aiColumns || []).filter((column) =>
      datasets.find((item) => item.id === datasetId)?.publicColumns?.includes(column),
    ),
  );
  $effect(() => {
    const selected = datasetId;
    aiColumns = [...approvedAiColumns];
  });
  const tabs = [
    { id: 'builder', label: 'Page builder', icon: 'template' },
    { id: 'datasets', label: 'Datasets', icon: 'database' },
    { id: 'generations', label: 'Generations', icon: 'layers' },
    { id: 'providers', label: 'Providers', icon: 'settings' },
    { id: 'usage', label: 'Usage', icon: 'activity' },
  ];
  const suggestions = [
    {
      icon: 'template',
      title: 'A landing page for my studio',
      description: 'Introduce your work, services, and approach.',
      prompt:
        'Build a landing page for a small creative studio. Include an introduction, our design approach, services, and a contact section. Do not invent clients, testimonials, or statistics.',
    },
    {
      icon: 'layers',
      title: 'A collection from my data',
      description: 'Build a product grid from an imported dataset.',
      prompt:
        'Create a product collection page from my dataset. Start with a welcoming hero and introduction, then show the dataset as a product grid, followed by a call to action.',
    },
    {
      icon: 'posts',
      title: 'An about page',
      description: 'Outline your background, work, and contact details.',
      prompt:
        'Build an about page for an independent writer and designer. Include an introduction, a background section, an approach to work, and a contact button. Mark any details I need to supply as placeholders.',
    },
  ];
  async function load() {
    try {
      activeThemeId = (await api('v1/themes/active')).id;
      [datasets, siteSettings] = await Promise.all([
        api<Dataset[]>('datasets'),
        api<Settings>('settings'),
      ]);
      if (session.user?.role === 'administrator') {
        provider = await api('ai/provider');
        if (provider) {
          providerName = provider.provider;
          model = provider.model;
          outputMode = provider.outputMode || 'auto';
          endpoint = provider.endpoint;
          tokenLimit = provider.monthlyTokenLimit;
        }
      }
      if (['administrator', 'designer', 'editor', 'author'].includes(session.user?.role || '')) {
        generations = await api('ai/generations');
        usage = await api('ai/usage');
      }
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  onMount(() => {
    datasetId = page.url.searchParams.get('dataset') || '';
    tab = mode || 'builder';
    void load();
    const timer = setInterval(async () => {
      if (!currentId) return;
      try {
        generations = await api('ai/generations');
        const g = generations.find((g) => g.id === currentId);
        if (g?.status === 'completed') {
          definition = g.result;
          reviewId = g.id;
          currentId = '';
          busy = false;
          notify('Page draft ready to review.');
        } else if (g?.status === 'failed') {
          error = g.error;
          currentId = '';
          busy = false;
        }
      } catch (e: any) {
        error = e.message;
        currentId = '';
        busy = false;
      }
    }, 2500);
    return () => clearInterval(timer);
  });
  async function generate() {
    if (prompt.trim().length < 10) {
      error = 'Tell us a little more about the page you have in mind.';
      return;
    }
    error = '';
    busy = true;
    try {
      const context = definition
        ? `Refine this existing page: ${JSON.stringify(definition).slice(0, 6000)}. Requested change: ${prompt}`
        : prompt;
      const result = await send('ai/generate', {
        prompt: context,
        datasetId: datasetId || undefined,
        columns: datasetId ? aiColumns : undefined,
      });
      currentId = result.id;
      tab = 'builder';
    } catch (e: any) {
      error = e.message;
      busy = false;
    }
  }
  async function approve() {
    if (!definition) return;
    busy = true;
    try {
      const item = await send(`ai/generations/${reviewId}/approve`, {});
      notify('Page approved and saved as a draft.');
      onupdate();
      await goto(`/pages/${item.id}`);
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function upload(file: File | null) {
    if (!file) return;
    uploading = true;
    try {
      const form = new FormData();
      form.append('file', file);
      const item = await api<Dataset>('datasets', { method: 'POST', body: form });
      datasets = [item, ...datasets];
      datasetId = item.id;
      notify(`Imported ${item.rows.length} rows from ${file.name}.`);
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      uploading = false;
      if (input) input.value = '';
    }
  }
  async function removeDataset(d: Dataset) {
    if (!confirm(`Delete ${d.name}?`)) return;
    try {
      await api(`datasets/${d.id}`, { method: 'DELETE' });
      datasets = datasets.filter((item) => item.id !== d.id);
      if (selectedDataset?.id === d.id) selectedDataset = null;
      notify('Dataset removed.');
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function savePolicy() {
    if (!selectedDataset) return;
    try {
      const result = await send(
        `v1/datasets/${selectedDataset.id}/policy`,
        {
          version: selectedDataset.version,
          publicColumns: selectedDataset.publicColumns || [],
          aiColumns: selectedDataset.aiColumns || [],
        },
        'PATCH',
      );
      datasets = datasets.map((item) => (item.id === result.id ? result : item));
      selectedDataset = result;
      notify('Dataset approvals saved as a new version.');
    } catch (cause: any) {
      notify(cause.message, true);
    }
  }
  function providerChanged() {
    apiKey = '';
    const configs: Record<string, { model: string; endpoint: string }> = {
      openai: { model: 'gpt-4.1-mini', endpoint: 'https://api.openai.com/v1' },
      anthropic: { model: 'claude-sonnet-4-5', endpoint: 'https://api.anthropic.com/v1' },
      codex: { model: '', endpoint: 'https://api.openai.com/v1' },
      gemini: { model: '', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai' },
      ollama: { model: 'qwen3:8b', endpoint: 'http://localhost:11434/v1' },
      compatible: { model: '', endpoint: 'http://localhost:8000/v1' },
    };
    model = configs[providerName].model;
    endpoint = configs[providerName].endpoint;
  }
  async function saveProvider(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      provider = await send(
        'ai/provider',
        {
          provider: providerName,
          model,
          endpoint,
          apiKey: apiKey || undefined,
          monthlyTokenLimit: tokenLimit,
          outputMode,
        },
        'PUT',
      );
      apiKey = '';
      notify('Provider settings saved.');
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  const cell = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''));
</script>

<div class="page-heading">
  <div>
    <h1>{mode === 'datasets' ? 'Datasets' : 'AI Studio'}</h1>
    <p>
      {mode === 'datasets'
        ? 'Import data, inspect rows, and connect it to your pages.'
        : 'Generate and refine page drafts with your connected provider.'}
    </p>
  </div>
  <div class="heading-actions">
    {#if mode === 'datasets'}<button
        class="btn primary"
        disabled={uploading}
        onclick={() => input.click()}
      >
        <Icon name="upload" size={16} />{uploading ? 'Importing…' : 'Import dataset'}
      </button>{:else}<button class="btn" onclick={() => (tab = 'providers')}>
        <Icon name="settings" size={15} />Manage providers
      </button>{/if}
  </div>
</div>
<input
  class="file-input"
  type="file"
  accept=".json,.csv,.xlsx"
  bind:this={input}
  onchange={(e) => upload(e.currentTarget.files?.[0] || null)}
/>
{#if mode !== 'datasets'}<div class="tabs">
    {#each tabs.filter((t) => t.id !== 'providers' || session.user?.role === 'administrator') as t}<button
        class:active={tab === t.id}
        onclick={() => (tab = t.id)}
      >
        <Icon name={t.icon} size={16} />{t.label}{#if t.id === 'datasets'}<span class="tab-count">
            {datasets.length}
          </span>{/if}
      </button>{/each}
  </div>{/if}
{#if tab === 'builder'}
  <div class="studio-layout">
    <section class="builder-panel panel">
      <div class="builder-intro">
        <label class="eyebrow" for="page-brief">Describe your page</label>
        <h2>{definition ? 'Refine your draft' : 'What are you working on?'}</h2>
        <p>
          {definition
            ? 'Describe the changes you want, then review the updated page below.'
            : 'Describe the audience, sections, and purpose of your page. Add a dataset if it needs source data.'}
        </p>
      </div>
      <div class="prompt-composer">
        <textarea
          id="page-brief"
          bind:value={prompt}
          maxlength="10000"
          rows="5"
          placeholder="A home page for my design studio: introduce our work, explain our services, and add a contact section. Our audience is small business owners."
          onkeydown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              void generate();
            }
          }}
        ></textarea>
        <div class="composer-footer">
          <div>
            <Icon name="database" size={15} /><select
              aria-label="Optional dataset"
              bind:value={datasetId}
            >
              <option value="">Add a dataset (optional)</option>{#each datasets as d}<option
                  value={d.id}
                >
                  {d.name}
                </option>{/each}
            </select>
          </div>
          <button
            class="btn primary"
            disabled={busy || prompt.trim().length < 10}
            onclick={generate}
          >
            <Icon name={busy ? 'clock' : 'right'} size={16} />{busy
              ? 'Creating your page…'
              : definition
                ? 'Refine page'
                : 'Generate page'}
          </button>
        </div>
      </div>
      {#if datasetId}<fieldset class="ai-columns">
          <legend>Columns sent to AI</legend>{#each approvedAiColumns as column}<label
              class="check-label"
              ><input type="checkbox" bind:group={aiColumns} value={column} />{column}</label
            >{:else}<p>
              Page generation needs columns approved for both the public site and AI. An
              administrator can approve them under Datasets.
            </p>{/each}
        </fieldset>{/if}
      {#if error}<div class="form-error" role="alert">{error}</div>{/if}
      <div class="builder-disclaimer">
        <Icon name="shield" size={13} /><span>
          Review generated content before saving it as a draft.
        </span><kbd>Ctrl + Enter</kbd>
      </div>
      {#if !provider && session.user?.role === 'administrator'}<div class="provider-nudge">
          <Icon name="settings" size={17} /><span>
            Connect an AI provider before generating a page.
          </span><button class="btn small" onclick={() => (tab = 'providers')}>
            Connect provider
          </button>
        </div>{/if}
    </section>
    <aside class="studio-context panel">
      <div class="context-heading">
        <Icon name="layers" size={17} />
        <h3>Draft context</h3>
      </div>
      <div class="context-item">
        <span>Page layout</span><strong>
          <Icon name="template" size={15} />Your existing theme
        </strong>
        <p>Pages use the blocks and styles already available on your site.</p>
      </div>
      <div class="context-item">
        <span>Provider</span><strong>
          <Icon name="settings" size={15} />{provider
            ? `${provider.provider} · ${provider.model}`
            : 'Connect in Providers'}
        </strong>
      </div>
      <div class="context-item">
        <span>Source data</span><strong>
          <Icon name="database" size={15} />{datasetId
            ? datasets.find((d) => d.id === datasetId)?.name
            : 'No dataset selected'}
        </strong>
      </div>
    </aside>
  </div>
  {#if definition}<section class="panel generated-preview">
      <div class="panel-heading">
        <div>
          <h2>{definition.title}</h2>
          <p>Draft preview · Check the content before saving.</p>
        </div>
        <button class="btn primary" disabled={busy} onclick={approve}>
          <Icon name="check" size={16} />Approve & save draft
        </button>
      </div>
      <div class="generated-page" style={themeStyles(siteSettings)}>
        {#if activeThemeId}<ThemePreview
            themeId={activeThemeId}
            draft={false}
            content={{ ...definition, type: 'page', status: 'draft' }}
          />{/if}
      </div>
    </section>{:else}<h3 class="suggestions-heading">Start with a brief</h3>
    <div class="suggestion-grid">
      {#each suggestions as s}<button
          class="suggestion-card panel"
          onclick={() => (prompt = s.prompt)}
        >
          <span><Icon name={s.icon} size={20} /></span>
          <h3>{s.title}</h3>
          <p>{s.description}</p>
          <span class="suggestion-use">Use this brief<Icon name="plus" size={14} /></span>
        </button>{/each}
    </div>{/if}
{:else if tab === 'datasets'}
  <section class="dataset-banner">
    <div class="icon-tile"><Icon name="database" size={25} /></div>
    <div>
      <h2>Source data for your pages</h2>
      <p>
        Import a CSV, JSON, or Excel file. Turn rows into product collections, directories, or
        tables.
      </p>
    </div>
    {#if mode !== 'datasets'}<button class="btn" disabled={uploading} onclick={() => input.click()}>
        <Icon name="upload" size={15} />{uploading ? 'Importing…' : 'Import dataset'}
      </button>{/if}
  </section>
  <section class="panel">
    <div class="panel-heading">
      <div>
        <h2>Dataset library</h2>
        <p>Up to 10,000 rows and 100 columns per dataset.</p>
      </div>
      <span class="badge default">{datasets.length} datasets</span>
    </div>
    {#if !datasets.length}<div class="empty-state">
        <div class="icon-tile"><Icon name="database" size={26} /></div>
        <h2>No datasets yet</h2>
        <p>Import a CSV, JSON, or Excel file to use its rows in your pages.</p>
        <button class="btn primary" onclick={() => input.click()}>Import your first dataset</button>
      </div>{:else}<div class="table-wrap">
        <table>
          <thead>
            <tr><th>Dataset</th><th>Rows</th><th>Columns</th><th>Imported</th><th></th></tr>
          </thead><tbody>
            {#each datasets as d}<tr>
                <td>
                  <button class="dataset-name" onclick={() => (selectedDataset = d)}>
                    <Icon name="database" size={18} />{d.name}
                  </button>
                </td><td>{d.rows.length.toLocaleString()}</td><td>{d.columns.length}</td><td
                  class="muted"
                >
                  {date(d.createdAt)}
                </td><td>
                  <div class="dataset-actions">
                    <button class="btn small" onclick={() => (selectedDataset = d)}>
                      Explore data
                    </button><button
                      class="icon-btn"
                      aria-label={`Delete ${d.name}`}
                      onclick={() => removeDataset(d)}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </td>
              </tr>{/each}
          </tbody>
        </table>
      </div>{/if}
  </section>
{:else if tab === 'providers'}<section class="panel form-panel">
    <h2>Provider settings</h2>
    <p>
      Connect your preferred AI provider. API keys are encrypted on disk and stay on your server.
    </p>
    {#if session.user?.role === 'administrator'}<form
        class="provider-form form-grid"
        onsubmit={saveProvider}
      >
        <label>
          Provider<select
            aria-label="Provider"
            bind:value={providerName}
            onchange={providerChanged}
          >
            <option value="openai">OpenAI</option><option value="anthropic">
              Anthropic Claude
            </option><option value="codex">Codex (Responses API)</option><option value="gemini"
              >Google Gemini</option
            ><option value="ollama">Ollama (local)</option><option value="compatible">
              OpenAI-compatible / vLLM
            </option>
          </select>
        </label>
        <div class="form-row">
          <label>
            Model<input bind:value={model} required placeholder="Model ID" maxlength="100" />
          </label><label>
            Monthly token budget<input
              type="number"
              bind:value={tokenLimit}
              min="1000"
              max="100000000"
              required
            />
          </label>
        </div>
        <label>
          API base URL<input type="url" bind:value={endpoint} required /><span class="field-hint">
            Include the API version, for example /v1. Local endpoints are supported for self-hosted
            models.
          </span>
        </label><label>
          API key<input
            type="password"
            bind:value={apiKey}
            placeholder={provider?.hasKey
              ? 'Key securely stored · leave blank to keep it'
              : 'Your provider API key'}
            autocomplete="off"
          /><span class="field-hint">Ollama usually does not need a key.</span>
        </label>
        <label
          >Output format<select bind:value={outputMode}
            ><option value="auto">Automatic with fallback</option><option value="schema"
              >JSON Schema with fallback</option
            ><option value="json">JSON mode with fallback</option><option value="text"
              >Text with JSON recovery</option
            ></select
          ></label
        >
        <div class="provider-capabilities">
          <span><Icon name="check" size={13} />Text generation</span><span>
            <Icon name="check" size={13} />Validated JSON output
          </span><span><Icon name="check" size={13} />Budget tracking</span>
        </div>
        <div>
          <button class="btn primary" disabled={busy}>
            <Icon name="save" size={16} />{busy ? 'Saving…' : 'Save provider'}
          </button>
        </div>
      </form>{:else}<p class="field-hint">Your administrator manages AI providers.</p>{/if}
  </section>
{:else if tab === 'generations'}<section class="panel">
    <div class="panel-heading">
      <div>
        <h2>Generation history</h2>
        <p>Review page drafts, theme edits and generation errors.</p>
      </div>
      <button class="icon-btn" aria-label="Refresh generations" onclick={load}>
        <Icon name="refresh" size={16} />
      </button>
    </div>
    {#if !generations.length}<div class="empty-state">
        <div class="icon-tile"><Icon name="ai" size={25} /></div>
        <h2>No generated pages yet</h2>
        <p>Your generated pages will appear here.</p>
        <button class="btn primary" onclick={() => (tab = 'builder')}>
          Create your first page
        </button>
      </div>{:else}<div class="generation-list">
        {#each generations as g}<div>
            <span class="icon-tile"><Icon name="ai" size={19} /></span>
            <div>
              <h3>{g.result?.title || g.prompt.slice(0, 90)}</h3>
              <p>{date(g.createdAt)}{g.error ? ` · ${g.error}` : ''}</p>
              {#if import.meta.env.DEV && g.diagnostics?.length}<details>
                  <summary>Generation diagnostics</summary>
                  <pre>{JSON.stringify(g.diagnostics, null, 2)}</pre>
                </details>{/if}
            </div>
            <span class={`badge ${g.status === 'completed' ? 'published' : g.status}`}>
              {g.status}
            </span>{#if g.target}<a
                class="btn small"
                href={`/appearance?tab=${g.target.kind === 'patterns' ? 'patterns' : 'editor'}&theme=${encodeURIComponent(g.target.themeId)}&kind=${g.target.kind}&document=${encodeURIComponent(g.target.documentId)}&block=${encodeURIComponent(g.target.blockId || '')}&generation=${encodeURIComponent(g.id)}`}
                >Review theme edit</a
              >{:else if g.result}<button
                class="btn small"
                onclick={() => {
                  definition = g.result;
                  reviewId = g.id;
                  tab = 'builder';
                }}
              >
                Review page
              </button>{/if}
          </div>{/each}
      </div>{/if}
  </section>
{:else if tab === 'usage'}<div class="grid-two">
    <section class="panel usage-card">
      <span class="icon-tile"><Icon name="activity" size={23} /></span>
      <p>Tokens this month</p>
      <strong>{usage.tokens.toLocaleString()}</strong>
      <div class="usage-meter">
        <span
          style:width={`${Math.min(100, (usage.tokens / (provider?.monthlyTokenLimit || 1000000)) * 100)}%`}
        ></span>
      </div>
      <small>
        of {(provider?.monthlyTokenLimit || 1000000).toLocaleString()} monthly token budget
      </small>
    </section>
    <section class="panel usage-card">
      <span class="icon-tile"><Icon name="ai" size={23} /></span>
      <p>Pages generated this month</p>
      <strong>{usage.generations}</strong><small>Recorded generation requests this month</small>
    </section>
  </div>
  <div class="usage-note">
    <Icon name="help" size={16} />
    <p>
      Usage resets each calendar month in UTC. Provider billing is handled directly by your
      provider. If a provider omits token usage, ZeroPress records a conservative 6,000-token
      estimate.
    </p>
  </div>{/if}
{#if selectedDataset}<div class="modal-backdrop">
    <div
      use:modal={() => (selectedDataset = null)}
      class="modal wide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dataset-title"
    >
      <div class="modal-heading">
        <div>
          <h2 id="dataset-title">{selectedDataset.name}</h2>
          <p class="field-hint">
            {selectedDataset.rows.length} rows · {selectedDataset.columns.length} columns · First 50
            rows
          </p>
        </div>
        <button
          class="icon-btn"
          aria-label="Close dataset"
          onclick={() => (selectedDataset = null)}
        >
          <Icon name="close" />
        </button>
      </div>
      <div class="table-wrap dataset-preview">
        <table>
          <thead>
            <tr>
              {#each selectedDataset.columns as column}<th>{column}</th>{/each}
            </tr>
          </thead><tbody>
            {#each selectedDataset.rows.slice(0, 50) as row}<tr>
                {#each selectedDataset.columns as column}<td>{cell(row[column])}</td>{/each}
              </tr>{/each}
          </tbody>
        </table>
      </div>
      {#if ['administrator', 'designer', 'editor'].includes(session.user?.role || '')}<input
          type="file"
          class="file-input"
          bind:this={refreshInput}
          accept=".csv,.json,.xlsx"
          onchange={(event) => refreshDataset(event.currentTarget.files?.[0])}
        /><button class="btn" disabled={busy} onclick={() => refreshInput?.click()}
          >Refresh dataset file</button
        >{/if}
      {#if session.user?.role === 'administrator'}<details class="dataset-policy" open>
          <summary>Column approvals · Version {selectedDataset.version || 1}</summary>
          <p>
            New datasets stay private. Approve each column separately for the public site and AI
            requests.
          </p>
          <table>
            <thead><tr><th>Column</th><th>Public site</th><th>AI provider</th></tr></thead><tbody
              >{#each selectedDataset.columns as column}<tr
                  ><th>{column}</th><td
                    ><input
                      type="checkbox"
                      aria-label={`Publish ${column}`}
                      checked={selectedDataset.publicColumns?.includes(column)}
                      onchange={(event) => {
                        const list = selectedDataset!.publicColumns || [];
                        selectedDataset!.publicColumns = event.currentTarget.checked
                          ? [...list, column]
                          : list.filter((item) => item !== column);
                      }}
                    /></td
                  ><td
                    ><input
                      type="checkbox"
                      aria-label={`Send ${column} to AI`}
                      checked={selectedDataset.aiColumns?.includes(column)}
                      onchange={(event) => {
                        const list = selectedDataset!.aiColumns || [];
                        selectedDataset!.aiColumns = event.currentTarget.checked
                          ? [...list, column]
                          : list.filter((item) => item !== column);
                      }}
                    /></td
                  ></tr
                >{/each}</tbody
            >
          </table>
          <button class="btn" onclick={savePolicy}>Save column approvals</button>
        </details>{/if}
      <div class="modal-actions">
        <button
          class="btn primary"
          onclick={() => {
            datasetId = selectedDataset!.id;
            selectedDataset = null;
            tab = 'builder';
            if (mode === 'datasets') goto(`/ai?dataset=${datasetId}`);
          }}
        >
          Create with this dataset
        </button>
      </div>
    </div>
  </div>{/if}

<style>
  .file-input {
    display: none;
  }
  .studio-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: 22px;
    align-items: start;
  }
  .builder-panel {
    padding: 28px;
    min-width: 0;
  }
  .builder-intro {
    margin-bottom: 24px;
  }
  .builder-intro > .eyebrow {
    display: block;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .builder-intro h2 {
    font-family: Georgia, serif;
    font-size: 30px;
    letter-spacing: -0.03em;
    font-weight: 400;
    margin: 10px 0 12px;
    line-height: 1.2;
  }
  .builder-intro p {
    font-size: 13px;
    color: var(--muted);
    line-height: 1.7;
    max-width: 560px;
    margin: 0;
  }
  .prompt-composer {
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    background: var(--field);
  }
  .prompt-composer:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #b5482c18;
  }
  .prompt-composer textarea {
    border: 0;
    padding: 20px;
    font-size: 14px;
    resize: vertical;
    min-height: 176px;
    outline: none;
    box-shadow: none;
  }
  .prompt-composer textarea::placeholder {
    color: var(--muted);
    line-height: 1.7;
  }
  .composer-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 13px;
    border-top: 1px solid var(--border);
    background: var(--surface);
    gap: 8px;
  }
  .composer-footer > div {
    display: flex;
    align-items: center;
    color: var(--muted);
    min-width: 0;
    gap: 4px;
  }
  .composer-footer select {
    border: 0;
    background-color: transparent;
    box-shadow: none;
    font-size: 13px;
    color: var(--muted);
    width: min(220px, 100%);
    padding-left: 5px;
  }
  .composer-footer .btn {
    font-size: 13px;
    min-height: 40px;
    padding: 0.5rem 0.75rem;
  }
  .builder-disclaimer {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.75rem;
    color: var(--muted);
    padding: 13px 3px 0;
  }
  .builder-disclaimer kbd {
    margin-left: auto;
    font-size: 0.75rem;
  }
  .studio-context {
    padding: 22px;
  }
  .context-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border);
  }
  .context-heading h3 {
    font-size: 14px;
    margin: 0;
    color: var(--ink);
  }
  .context-item {
    padding: 20px 0;
    border-bottom: 1px solid var(--border);
  }
  .context-item > span {
    display: block;
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--muted);
    margin-bottom: 10px;
  }
  .context-item strong {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .context-item p {
    font-size: 0.75rem;
    color: var(--muted);
    line-height: 1.7;
    margin: 10px 0 0;
  }
  .context-item:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .provider-nudge {
    display: flex;
    align-items: center;
    gap: 10px;
    border: 1px solid var(--border);
    background: var(--surface-soft);
    border-radius: 10px;
    padding: 13px;
    margin-top: 20px;
    color: var(--muted);
  }
  .provider-nudge > span {
    flex: 1;
    font-size: 0.75rem;
    line-height: 1.7;
  }
  .provider-nudge .btn {
    font-size: 0.75rem;
    color: var(--ink);
  }
  .suggestions-heading {
    font-size: 13px;
    color: var(--muted);
    font-weight: 500;
    margin: 28px 0 17px;
  }
  .suggestion-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }
  .suggestion-card {
    padding: 22px;
    text-align: left;
    transition: border-color 0.15s;
  }
  .suggestion-card:hover {
    border-color: var(--accent);
  }
  .suggestion-card > span:first-child {
    display: grid;
    place-items: center;
    height: 35px;
    width: 35px;
    background: var(--surface);
    color: var(--muted);
    border-radius: 8px;
    margin-bottom: 16px;
  }
  .suggestion-card h3 {
    font-size: 14px;
    font-weight: 600;
    margin: 0 0 8px;
    color: var(--ink);
  }
  .suggestion-card p {
    font-size: 0.75rem;
    color: var(--muted);
    margin-bottom: 21px;
  }
  .suggestion-use {
    font-size: 0.75rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--accent);
  }
  .generated-preview {
    margin-top: 25px;
  }
  .generated-page {
    padding: 35px 55px;
    max-width: 900px;
    margin: auto;
  }
  .dataset-banner {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 25px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 14px;
    margin-bottom: 24px;
  }
  .dataset-banner h2 {
    font-size: 18px;
    color: var(--ink);
    margin-bottom: 5px;
  }
  .dataset-banner p {
    font-size: 0.75rem;
    color: var(--muted);
    margin: 0;
  }
  .dataset-banner > .btn {
    margin-left: auto;
    flex-shrink: 0;
  }
  .dataset-name {
    display: flex;
    gap: 12px;
    align-items: center;
    border: 0;
    background: none;
    font-size: 0.8rem;
    color: var(--ink);
  }
  .dataset-name :global(svg) {
    color: var(--muted);
  }
  .dataset-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    align-items: center;
  }
  .dataset-preview {
    max-height: 50vh;
  }
  .dataset-preview td {
    max-width: 250px;
    min-width: 90px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .provider-form {
    max-width: 650px;
  }
  .provider-capabilities {
    display: flex;
    gap: 15px;
    flex-wrap: wrap;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .provider-capabilities > span {
    display: flex;
    gap: 5px;
    align-items: center;
  }
  .generation-list {
    padding: 0 24px 18px;
  }
  .generation-list > div {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 18px 0;
    border-top: 1px solid var(--border);
  }
  .generation-list .icon-tile {
    width: 37px;
    height: 37px;
    color: var(--muted);
    background: var(--surface);
    flex-shrink: 0;
  }
  .generation-list > div > div {
    flex: 1;
    min-width: 0;
  }
  .generation-list h3 {
    font-size: 0.79rem;
    font-weight: 500;
    margin: 0 0 7px;
  }
  .generation-list p {
    font-size: 0.75rem;
    color: var(--muted);
    line-height: 1.6;
    margin: 0;
  }
  .usage-card {
    padding: 30px;
  }
  .usage-card p {
    font-size: 0.8rem;
    color: var(--muted);
    margin: 25px 0 12px;
  }
  .usage-card > strong {
    display: block;
    font-size: 3rem;
    font-weight: 550;
    letter-spacing: -0.06em;
    margin-bottom: 20px;
  }
  .usage-card > small {
    display: block;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .usage-meter {
    height: 5px;
    background: var(--border);
    border-radius: 3px;
    margin: 22px 0 12px;
  }
  .usage-meter > span {
    display: block;
    height: 100%;
    background: var(--accent);
    border-radius: 3px;
  }
  .usage-note {
    display: flex;
    gap: 10px;
    margin: 24px 4px;
    color: var(--muted);
  }
  .usage-note > :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .usage-note p {
    font-size: 0.75rem;
    max-width: 750px;
  }
  @media (max-width: 1150px) {
    .studio-layout {
      grid-template-columns: 1fr;
    }
    .studio-context {
      display: none;
    }
    .suggestion-grid {
      gap: 15px;
    }
    .suggestion-card {
      padding: 20px;
    }
  }
  @media (max-width: 650px) {
    .suggestion-grid {
      grid-template-columns: 1fr;
    }
    .suggestion-card > span:first-child {
      margin-bottom: 12px;
    }
    .suggestion-card {
      padding: 23px;
    }
    .suggestion-card p {
      margin-bottom: 14px;
    }
    .builder-panel {
      padding: 27px 17px 18px;
    }
    .builder-intro h2 {
      font-size: 1.4rem;
    }
    .composer-footer {
      flex-wrap: wrap;
      gap: 10px;
    }
    .composer-footer > div {
      flex: 1 0 100%;
    }
    .composer-footer select {
      flex: 1;
      width: auto;
      min-width: 0;
      min-height: 44px;
    }
    .composer-footer .btn {
      min-height: 44px;
      width: 100%;
    }
    .builder-disclaimer kbd {
      display: none;
    }
    .provider-nudge {
      flex-wrap: wrap;
    }
    .provider-nudge > .btn {
      margin-left: 27px;
    }
    .dataset-banner {
      align-items: flex-start;
      flex-wrap: wrap;
      padding: 22px;
      gap: 15px;
    }
    .dataset-banner > div:nth-child(2) {
      flex: 1;
    }
    .dataset-banner > .btn {
      margin-left: 0;
    }
    .generated-page {
      padding: 25px;
    }
    .generated-preview .panel-heading {
      flex-wrap: wrap;
      gap: 15px;
    }
    .generation-list > div {
      flex-wrap: wrap;
    }
    .generation-list > div > div {
      flex-basis: 70%;
    }
    .studio-layout .form-error {
      font-size: 0.75rem;
    }
  }
</style>
