<script lang="ts">
  import { modal } from '$lib/modal';
  import { onMount } from 'svelte';
  import { api, send, notify, date, relative, session } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  let { onupdate }: { onupdate: () => void } = $props();
  let releases = $state<any[]>([]),
    loading = $state(true),
    loadError = $state(''),
    busy = $state(false),
    tab = $state('releases'),
    selected = $state<any>(null),
    settings = $state<any>(null),
    queue = $state('Local worker');
  let active = $derived(releases.find((r) => r.active));
  let pending = $derived(releases.filter((r) => ['queued', 'building'].includes(r.status)));
  async function load() {
    try {
      releases = await api('releases');
      loadError = '';
      if (selected) selected = releases.find((r) => r.id === selected.id) || selected;
    } catch (e: any) {
      loadError = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    void load();
    void api('settings')
      .then((v) => (settings = v))
      .catch((e) => notify(e.message, true));
    void api('overview')
      .then((v) => (queue = v.queue))
      .catch((e) => notify(e.message, true));
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  });
  async function build() {
    busy = true;
    try {
      await send('releases', {});
      notify('Your site build is queued.');
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function activate(release: any) {
    if (
      !confirm(
        'Activate this release? Your live site will show this version. Current content in the CMS stays saved.',
      )
    )
      return;
    busy = true;
    try {
      await send(`releases/${release.id}/activate`, {});
      notify('Release activated. Your live site is updated.');
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
</script>

<div class="page-heading">
  <div>
    <h1>Publishing</h1>
    <p>Build your site, review releases, and manage the live version.</p>
  </div>
  <div class="heading-actions">
    <a class="btn" href={settings?.url || 'http://localhost:4173'} target="_blank" rel="noreferrer">
      <Icon name="external" size={15} />Visit site
    </a><button class="btn primary" disabled={busy} onclick={build}>
      <Icon name="publishing" size={16} />{busy ? 'Queueing…' : 'Build & deploy'}
    </button>
  </div>
</div>
<div class="release-overview">
  <section class="live-release panel">
    <div class="live-icon" class:deployed={!!active}>
      <Icon name={active ? 'success' : 'globe'} size={24} />
    </div>
    <div>
      <span class="eyebrow">Live website</span>
      <h2>
        {loading
          ? 'Checking release status…'
          : loadError && !releases.length
            ? 'Release status unavailable'
            : active
              ? 'Your site is live'
              : 'No release yet'}
      </h2>
      <p>
        {loading
          ? 'Fetching your release history.'
          : loadError && !releases.length
            ? 'Reload releases to check the live version.'
            : active
              ? `Release ${active.id.slice(0, 8)} · Published ${relative(active.completedAt)}`
              : 'Build your first release to publish your site.'}
      </p>
    </div>
    <span class={`badge ${active ? 'published' : 'draft'}`}>
      {loading
        ? 'Checking'
        : loadError && !releases.length
          ? 'Unavailable'
          : active
            ? 'Live'
            : 'Not deployed'}
    </span>
  </section>
  <section class="queue-card panel">
    <span class="icon-tile"><Icon name="layers" size={21} /></span>
    <div>
      <strong>{loading || (loadError && !releases.length) ? '…' : pending.length}</strong><span>
        {loading
          ? 'Checking queue'
          : loadError && !releases.length
            ? 'Queue status unavailable'
            : pending.length === 1
              ? 'build in progress'
              : 'builds in queue'}
      </span>
    </div>
    <small>{queue}</small>
  </section>
</div>
<div class="tabs">
  {#each [{ id: 'releases', label: 'Releases', icon: 'layers' }, { id: 'queue', label: 'Build queue', icon: 'clock' }, { id: 'deployment', label: 'Deployment', icon: 'settings' }] as t}<button
      class:active={tab === t.id}
      onclick={() => (tab = t.id)}
    >
      <Icon name={t.icon} size={16} />{t.label}{#if t.id === 'queue' && pending.length}<span
          class="tab-count"
        >
          {pending.length}
        </span>{/if}
    </button>{/each}
</div>
{#if tab === 'deployment'}<section class="panel form-panel">
    <h2>Deployment details</h2>
    <p>
      Your public site serves prebuilt HTML, CSS, and JavaScript. Every deployment switches the
      active release atomically.
    </p>
    <div class="deployment-info">
      <div><span>Public URL</span><strong>{settings?.url}</strong></div>
      <div><span>Build engine</span><strong>SvelteKit + adapter-static</strong></div>
      <div><span>Queue engine</span><strong>{queue}</strong></div>
      <div>
        <span>Release strategy</span><strong>Versioned directories · atomic pointer switch</strong>
      </div>
      <div><span>Public database access</span><strong>None required</strong></div>
    </div>
    <a href="/settings" class="btn">Manage site settings</a>
  </section>
{:else}<section class="panel">
    <div class="panel-heading">
      <div>
        <h2>{tab === 'queue' ? 'Build queue' : 'Release history'}</h2>
        <p>
          {tab === 'queue'
            ? 'Queued and running builds appear here.'
            : 'Open a release to inspect its build log.'}
        </p>
      </div>
      <button class="icon-btn" aria-label="Refresh releases" onclick={load}>
        <Icon name="refresh" size={16} />
      </button>
    </div>
    {#if loadError}<div class="release-error" role="alert">
        <Icon name="alert" size={20} />
        <div>
          <strong>Could not refresh releases</strong>
          <p>{loadError}{releases.length ? ' Last loaded data is shown below.' : ''}</p>
        </div>
        <button class="btn" onclick={load}>Try again</button>
      </div>{/if}
    {#if loading}<div class="loading-panel" role="status" aria-label="Loading releases">
        <span class="spinner" aria-hidden="true"></span>
      </div>{:else if !loadError && !(tab === 'queue' ? pending : releases).length}<div
        class="empty-state"
      >
        <div class="icon-tile">
          <Icon name={tab === 'queue' ? 'checks' : 'publishing'} size={25} />
        </div>
        <h2>{tab === 'queue' ? 'No builds in progress' : 'No releases yet'}</h2>
        <p>
          {tab === 'queue'
            ? 'New builds will appear here when you publish content or deploy your site.'
            : 'Build your site to create the first release.'}
        </p>
        {#if tab !== 'queue'}<button class="btn primary" onclick={build}>
            Build your site
          </button>{/if}
      </div>{:else if (tab === 'queue' ? pending : releases).length}<div class="table-wrap">
        <table>
          <thead>
            <tr><th>Release</th><th>Status</th><th>Pages</th><th>Created</th><th></th></tr>
          </thead><tbody>
            {#each tab === 'queue' ? pending : releases as r}<tr>
                <td>
                  <button class="release-name" onclick={() => (selected = r)}>
                    <span class="release-icon">
                      <Icon
                        name={r.active ? 'globe' : r.status === 'failed' ? 'alert' : 'layers'}
                        size={17}
                      />
                    </span><span><strong>{r.reason}</strong><small>{r.id.slice(0, 8)}</small></span>
                  </button>
                </td><td>
                  <span class={`badge ${r.active ? 'published' : r.status}`}>
                    {r.active ? 'Live' : r.status}
                  </span>
                </td><td class="muted">{r.pageCount ?? 'Pending'}</td><td class="muted">
                  {relative(r.createdAt)}
                </td><td>
                  <div class="release-actions">
                    <button class="btn small" onclick={() => (selected = r)}>
                      View log
                    </button>{#if r.status === 'ready' && !r.active && session.user?.role === 'administrator'}<button
                        class="icon-btn"
                        aria-label="Activate this release"
                        disabled={busy}
                        onclick={() => activate(r)}
                      >
                        <Icon name="restore" size={16} />
                      </button>{/if}
                  </div>
                </td>
              </tr>{/each}
          </tbody>
        </table>
      </div>{/if}
  </section>{/if}
<div class="publish-note">
  <Icon name="shield" size={15} />
  <p>
    Every release is a snapshot. A failed build keeps your current site live. Rollback restores the
    site files; your CMS content stays saved.
  </p>
</div>
{#if selected}<div class="modal-backdrop">
    <div
      use:modal={() => (selected = null)}
      class="modal wide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="build-log-title"
    >
      <div class="modal-heading">
        <div>
          <h2 id="build-log-title">Build log</h2>
          <p class="field-hint">{selected.reason} · {selected.id.slice(0, 8)}</p>
        </div>
        <button class="icon-btn" aria-label="Close log" onclick={() => (selected = null)}>
          <Icon name="close" />
        </button>
      </div>
      <span class={`badge ${selected.status}`}>{selected.status}</span>
      <pre class="build-log">{selected.log || 'Waiting for the build worker…'}</pre>
      <div class="modal-actions">
        {#if selected.status === 'failed'}<button
            class="btn primary"
            onclick={() => {
              selected = null;
              void build();
            }}
          >
            Queue a new build
          </button>{/if}<button class="btn" onclick={() => (selected = null)}>Close log</button>
      </div>
    </div>
  </div>{/if}

<style>
  .release-overview {
    display: grid;
    grid-template-columns: 1fr 270px;
    gap: 20px;
    margin-bottom: 30px;
  }
  .live-release {
    display: flex;
    gap: 20px;
    align-items: center;
    padding: 25px;
  }
  .live-icon {
    width: 53px;
    height: 53px;
    display: grid;
    place-items: center;
    background: var(--surface-soft);
    color: var(--muted);
    border-radius: 13px;
    flex-shrink: 0;
  }
  .live-icon.deployed {
    background: var(--success-bg);
    color: var(--success-text);
  }
  .live-release .eyebrow {
    color: var(--muted);
    font-size: 0.75rem;
  }
  .live-release h2 {
    font-size: 1.2rem;
    margin: 8px 0;
  }
  .live-release p {
    margin: 0;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .live-release > .badge {
    margin-left: auto;
  }
  .queue-card {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 25px;
    position: relative;
  }
  .queue-card .icon-tile {
    height: 43px;
    width: 43px;
  }
  .queue-card strong {
    display: block;
    font-size: 1.8rem;
    letter-spacing: -0.06em;
    font-weight: 500;
  }
  .queue-card div > span {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .queue-card small {
    position: absolute;
    top: 15px;
    right: 15px;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .release-name {
    display: flex;
    align-items: center;
    gap: 12px;
    background: none;
    border: 0;
    padding: 0;
    text-align: left;
  }
  .release-icon {
    height: 35px;
    width: 35px;
    background: var(--surface-soft);
    color: var(--muted);
    border-radius: 8px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .release-name strong {
    display: block;
    font-size: 0.77rem;
    font-weight: 500;
    margin-bottom: 6px;
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .release-name small {
    font-family: monospace;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .release-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
  }
  .release-error {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 20px 24px;
    border-top: 1px solid var(--border);
    color: var(--ink);
  }
  .release-error > div {
    flex: 1;
    min-width: 0;
  }
  .release-error p {
    margin: 5px 0 0;
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .release-error :global(svg) {
    flex-shrink: 0;
    color: var(--accent);
  }
  .publish-note {
    display: flex;
    gap: 9px;
    color: var(--muted);
    margin: 23px 4px;
    align-items: flex-start;
  }
  .publish-note :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .publish-note p {
    font-size: 0.75rem;
    line-height: 1.7;
    margin: 0;
  }
  .build-log {
    background: #272b27;
    color: #f6f5f1;
    border: 1px solid #272b27;
    padding: 23px;
    max-height: 50vh;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: monospace;
    font-size: 0.75rem;
    border-radius: 7px;
    margin-top: 20px;
  }
  .deployment-info {
    display: grid;
    gap: 20px;
    margin: 30px 0;
    max-width: 700px;
  }
  .deployment-info > div {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    border-bottom: 1px solid var(--border);
    padding-bottom: 15px;
    font-size: 0.8rem;
  }
  .deployment-info span {
    color: var(--muted);
  }
  .deployment-info strong {
    font-weight: 450;
    text-align: right;
  }
  @media (max-width: 1050px) {
    .release-overview {
      grid-template-columns: 1fr;
    }
    .queue-card {
      padding: 20px;
    }
    .queue-card strong {
      display: inline;
      margin-right: 15px;
    }
    .queue-card div > span {
      font-size: 0.78rem;
    }
  }
  @media (max-width: 550px) {
    .release-error {
      flex-wrap: wrap;
      padding: 20px;
    }
    .live-release {
      padding: 20px;
      gap: 13px;
    }
    .live-release h2 {
      font-size: 1rem;
    }
    .live-release > .badge {
      display: none;
    }
    .live-icon {
      height: 40px;
      width: 40px;
    }
    .release-name strong {
      max-width: 190px;
    }
    .page-heading {
      flex-wrap: wrap;
    }
    .deployment-info > div {
      flex-direction: column;
      gap: 7px;
    }
    .deployment-info strong {
      text-align: left;
    }
  }
</style>
