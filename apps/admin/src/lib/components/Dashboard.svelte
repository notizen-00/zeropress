<script lang="ts">
  import { onMount } from 'svelte';
  import { contentAdminPath } from '@zeropress/shared';
  import Icon from './Icon.svelte';
  import { relative, send, notify, session } from '$lib/api.svelte';
  let { data, onupdate }: { data: any; onupdate: () => void } = $props();
  let screenOptions = $state(false),
    welcome = $state(true),
    showActivity = $state(true),
    showStatus = $state(true),
    showDraft = $state(true),
    preferencesReady = $state(false);
  let title = $state(''),
    body = $state(''),
    busy = $state(false);
  const recent = $derived(data.content.filter((c: any) => c.status !== 'trash').slice(0, 5));
  const drafts = $derived(data.content.filter((c: any) => c.status === 'draft').slice(0, 4));
  const activeRelease = $derived(data.releases.find((r: any) => r.active));
  const stats = [
    { key: 'posts', label: 'Posts', icon: 'posts' },
    { key: 'pages', label: 'Pages', icon: 'pages' },
    { key: 'media', label: 'Media files', icon: 'media' },
    { key: 'datasets', label: 'Datasets', icon: 'database' },
  ];
  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('zp-dashboard') || '{}');
      if (typeof saved.welcome === 'boolean') welcome = saved.welcome;
      if (typeof saved.activity === 'boolean') showActivity = saved.activity;
      if (typeof saved.status === 'boolean') showStatus = saved.status;
      if (typeof saved.draft === 'boolean') showDraft = saved.draft;
    } catch {}
    preferencesReady = true;
  });
  $effect(() => {
    if (preferencesReady)
      try {
        localStorage.setItem(
          'zp-dashboard',
          JSON.stringify({ welcome, activity: showActivity, status: showStatus, draft: showDraft }),
        );
      } catch {}
  });
  async function saveDraft(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      await send('content', {
        type: 'post',
        title,
        slug:
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || `draft-${Date.now()}`,
        status: 'draft',
        blocks: body
          ? [
              {
                id: crypto.randomUUID(),
                type: 'RichText',
                version: 1,
                props: {
                  doc: {
                    type: 'doc',
                    content: [{ type: 'paragraph', content: [{ type: 'text', text: body }] }],
                  },
                },
              },
            ]
          : [],
      });
      title = '';
      body = '';
      notify('Draft saved.');
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
</script>

<div class="dashboard-heading page-heading">
  <div>
    <h1>Dashboard</h1>
    <p>Welcome back, {session.user?.name.split(' ')[0]}. Here’s what’s happening with your site.</p>
  </div>
  <button
    class="screen-tab options-trigger"
    aria-expanded={screenOptions}
    onclick={() => (screenOptions = !screenOptions)}
    ><Icon name="settings" size={14} />Screen Options</button
  >
</div>
{#if screenOptions}<section class="screen-options-panel">
    <h2>Make this space yours</h2>
    <div>
      <label class="check-label"
        ><input type="checkbox" bind:checked={showStatus} />At a Glance</label
      ><label class="check-label"
        ><input type="checkbox" bind:checked={showActivity} />Activity</label
      ><label class="check-label"
        ><input type="checkbox" bind:checked={showDraft} />Quick Draft</label
      ><label class="check-label"><input type="checkbox" bind:checked={welcome} />Welcome</label>
    </div>
  </section>{/if}
{#if welcome}<section class="site-overview">
    <div class="site-overview-main">
      <div class="overview-label">
        <span>Your publication</span><span class={`badge ${activeRelease ? 'published' : 'draft'}`}
          >{activeRelease ? 'Live' : 'Not published'}</span
        >
      </div>
      <h2>{data.settings.title}</h2>
      <p>{data.settings.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
      <div class="overview-actions">
        <a class="btn primary" href="/posts/new"><Icon name="edit" size={15} />Write a post</a><a
          class="site-preview"
          href={data.settings.url}
          target="_blank"
          rel="noreferrer">View site<Icon name="external" size={14} /></a
        >
      </div>
    </div>
    <div class="site-shortcuts">
      <button
        class="icon-btn dismiss-welcome"
        aria-label="Dismiss site overview"
        onclick={() => (welcome = false)}><Icon name="close" size={16} /></button
      ><span class="shortcut-heading">A few useful places</span><a href="/pages/new"
        ><Icon name="pages" size={17} /><span>Create a page</span><Icon name="right" size={14} /></a
      ><a href="/appearance?tab=styles"
        ><Icon name="appearance" size={17} /><span>Customize your site</span><Icon
          name="right"
          size={14}
        /></a
      ><a href="/appearance?tab=menus"
        ><Icon name="menu" size={17} /><span>Manage navigation</span><Icon
          name="right"
          size={14}
        /></a
      ><a href="/comments"
        ><Icon name="comments" size={17} /><span>Manage comments</span><Icon
          name="right"
          size={14}
        /></a
      >
    </div>
  </section>{/if}
{#if showStatus}<section class="glance-links" aria-label="At a glance">
    {#each stats as stat}<a href={`/${stat.key}`}
        ><div><Icon name={stat.icon} size={16} /><span>{stat.label}</span></div>
        <strong>{data.stats[stat.key] || 0}</strong><span class="stat-caption"
          >{stat.key === 'posts'
            ? `${data.content.filter((c: any) => c.type === 'post' && c.status === 'draft').length} in draft`
            : stat.key === 'pages'
              ? `${data.content.filter((c: any) => c.type === 'page' && c.status === 'published').length} published`
              : stat.key === 'media'
                ? 'In your library'
                : 'Ready to connect'}</span
        ></a
      >{/each}
  </section>{/if}
<div class="dashboard-widgets" class:single-column={!showActivity}>
  {#if showActivity}<div class="dashboard-main">
      <section class="workspace-card recent-documents">
        <header>
          <div>
            <h2>Recent documents</h2>
            <p>Pick up where you left off.</p>
          </div>
          <a href="/posts" class="text-link">All posts <Icon name="right" size={14} /></a>
        </header>
        <div class="document-list">
          {#each recent as item}<a class="document-row" href={contentAdminPath(item)}
              ><span class="document-icon"
                ><Icon name={item.type === 'page' ? 'pages' : 'posts'} size={18} /></span
              ><span class="document-name"
                ><strong>{item.title}</strong><small
                  >{item.type === 'page'
                    ? 'Page'
                    : data.contentTypes?.find((t: any) => t.id === item.type)?.singular || 'Post'} ·
                  {item.author}</small
                ></span
              ><span class={`badge ${item.status}`}>{item.status}</span><span class="document-date"
                >{relative(item.updatedAt)}</span
              ><Icon name="right" size={14} /></a
            >{:else}<div class="empty-state">
              <h2>No documents yet</h2>
              <p>Your saved posts and pages will appear here.</p>
              <a class="btn" href="/posts/new">Write your first post</a>
            </div>{/each}
        </div>
      </section>
      <details class="workspace-card activity-card" open>
        <summary><span>Recent activity</span><Icon name="down" size={15} /></summary>
        <ul class="activity-list">
          {#each data.activity.slice(0, 4) as entry}<li>
              <span class="activity-marker"
                ><Icon
                  name={entry.action.startsWith('content')
                    ? 'edit'
                    : entry.action.startsWith('build')
                      ? 'publishing'
                      : 'activity'}
                  size={14}
                /></span
              ><span class="activity-copy"
                ><strong>{entry.action.replaceAll('.', ' ')}</strong><small>{entry.detail}</small
                ></span
              ><time>{relative(entry.createdAt)}</time>
            </li>{:else}<li>No activity yet.</li>{/each}
        </ul>
      </details>
    </div>{/if}
  <div class="dashboard-aside">
    {#if showDraft}<details class="workspace-card draft-card" open>
        <summary><span>Quick Draft</span><Icon name="down" size={15} /></summary>
        <div class="draft-content">
          <p>An idea worth keeping? Start here.</p>
          <form class="quick-draft" onsubmit={saveDraft}>
            <label
              >Title<input
                bind:value={title}
                required
                maxlength="200"
                placeholder="What’s the story?"
              /></label
            ><label
              >Content<textarea
                placeholder="Put a few thoughts on the page…"
                rows="4"
                bind:value={body}
              ></textarea></label
            ><button class="btn primary" disabled={busy}
              >{busy ? 'Saving…' : 'Save Draft'}<Icon name="right" size={14} /></button
            >
          </form>
          {#if drafts.length}<div class="recent-drafts">
              <h3>Your drafts</h3>
              {#each drafts as draft}<a href={contentAdminPath(draft)}
                  ><span>{draft.title}</span><Icon name="right" size={13} /></a
                >{/each}
            </div>{/if}
        </div>
      </details>{/if}
    <section class="publishing-note">
      <span class="publishing-note-icon"><Icon name="publishing" size={19} /></span>
      <div>
        <h2>{activeRelease ? 'Your site is live' : 'Ready when you are'}</h2>
        <p>
          {activeRelease
            ? 'Your latest release is available to readers.'
            : 'Publish a post or page to build your site.'}
        </p>
        <a href="/publishing">Manage publishing <Icon name="right" size={13} /></a><span
          class="publishing-note-separator">·</span
        ><a href="/tools">Site health</a>
      </div>
    </section>
  </div>
</div>

<style>
  .dashboard-heading {
    margin-bottom: 28px;
  }
  .screen-options-panel > div {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
  }
  .screen-options-panel h2 {
    font-size: 14px;
  }
  .site-overview {
    display: grid;
    grid-template-columns: minmax(0, 1.5fr) minmax(260px, 1fr);
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 16px;
    margin-bottom: 24px;
    overflow: hidden;
  }
  .site-overview-main {
    padding: 32px 36px;
  }
  .overview-label {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 11px;
    color: var(--muted);
  }
  .overview-label .badge {
    font-size: 9px;
    padding: 4px 6px;
  }
  .site-overview h2 {
    font:
      400 clamp(30px, 3vw, 42px) / 1.15 Georgia,
      serif;
    letter-spacing: -1.1px;
    margin: 16px 0 9px;
    color: var(--ink);
  }
  .site-overview-main > p {
    font-size: 12px;
    margin: 0;
    color: var(--muted);
  }
  .overview-actions {
    display: flex;
    align-items: center;
    gap: 21px;
    margin-top: 27px;
  }
  .site-preview {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    color: var(--muted);
    font-size: 12px;
  }
  .site-shortcuts {
    position: relative;
    display: grid;
    align-content: center;
    border-left: 1px solid var(--border);
    margin: 25px 0;
    padding: 0 32px;
  }
  .shortcut-heading {
    font-size: 12px;
    color: var(--muted);
    display: block;
    margin: 0 0 11px;
  }
  .site-shortcuts > a {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 37px;
    font-size: 11.5px;
    color: var(--muted);
  }
  .site-shortcuts > a:hover {
    color: var(--accent);
  }
  .site-shortcuts > a > span {
    flex: 1;
  }
  .site-shortcuts > a > :global(svg:last-child) {
    color: var(--muted);
  }
  .dismiss-welcome {
    position: absolute;
    right: 8px;
    top: -17px;
    width: 28px;
    height: 28px;
    color: var(--muted);
  }
  .glance-links {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    border: 1px solid var(--border);
    background: var(--surface);
    border-radius: 14px;
    padding: 22px 0;
    margin-bottom: 27px;
  }
  .glance-links > a {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 0 27px;
    border-right: 1px solid var(--border);
    color: var(--ink);
  }
  .glance-links > a:last-child {
    border: 0;
  }
  .glance-links > a > div {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--muted);
  }
  .glance-links > a > strong {
    font-size: 32px;
    font-weight: 500;
    line-height: 1.1;
    letter-spacing: -1px;
    font-variant-numeric: tabular-nums;
  }
  .stat-caption {
    font-size: 12px;
    color: var(--muted);
  }
  .glance-links > a:hover strong {
    color: var(--accent);
  }
  .dashboard-widgets {
    display: grid;
    grid-template-columns: minmax(0, 1.65fr) minmax(290px, 1fr);
    gap: 24px;
  }
  .dashboard-widgets.single-column {
    grid-template-columns: 1fr;
    max-width: 600px;
  }
  .dashboard-main,
  .dashboard-aside {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .workspace-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
  }
  .workspace-card > header,
  .workspace-card > summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 22px 24px;
    border-bottom: 1px solid var(--border);
  }
  .workspace-card h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 550;
    letter-spacing: -0.35px;
  }
  .workspace-card header p {
    font-size: 12px;
    color: var(--muted);
    margin: 6px 0 0;
  }
  .workspace-card header .text-link {
    font-size: 12px;
    white-space: nowrap;
    color: var(--accent);
  }
  .document-row {
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 18px 23px;
    border-bottom: 1px solid var(--border);
    color: var(--ink);
    min-height: 76px;
  }
  .document-row:last-child {
    border: 0;
  }
  .document-row:hover {
    background: var(--surface-soft);
  }
  .document-icon {
    display: grid;
    place-items: center;
    width: 34px;
    height: 39px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 7px;
    color: var(--muted);
    flex-shrink: 0;
  }
  .document-name {
    min-width: 0;
    flex: 1;
  }
  .document-name strong {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 550;
    letter-spacing: -0.15px;
    color: var(--ink);
  }
  .document-name small {
    display: block;
    margin-top: 5px;
    font-size: 12px;
    color: var(--muted);
  }
  .document-date {
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
  }
  .document-row > :global(svg) {
    color: var(--muted);
    flex-shrink: 0;
  }
  .document-row > .badge {
    font-size: 9px;
  }
  .workspace-card > summary {
    font-size: 14px;
    font-weight: 550;
    list-style: none;
    cursor: pointer;
    min-height: 62px;
  }
  .workspace-card > summary::-webkit-details-marker {
    display: none;
  }
  .workspace-card > summary > :global(svg) {
    color: var(--muted);
  }
  .workspace-card:not([open]) > summary {
    border: 0;
  }
  .workspace-card:not([open]) > summary > :global(svg) {
    transform: rotate(-90deg);
  }
  .activity-list {
    list-style: none;
    margin: 0;
    padding: 7px 24px 17px;
  }
  .activity-list > li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 0;
    border-bottom: 1px solid var(--border);
  }
  .activity-list > li:last-child {
    border: 0;
  }
  .activity-marker {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 1px solid var(--border);
    border-radius: 50%;
    background: var(--surface-soft);
    color: var(--muted);
    flex-shrink: 0;
  }
  .activity-copy {
    min-width: 0;
    flex: 1;
  }
  .activity-copy strong {
    display: block;
    font-size: 12px;
    font-weight: 500;
    text-transform: capitalize;
    color: var(--ink);
  }
  .activity-copy small {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--muted);
    margin-top: 3px;
  }
  .activity-list time {
    color: var(--muted);
    font-size: 11px;
    white-space: nowrap;
  }
  .draft-content {
    padding: 22px 24px;
  }
  .draft-content > p {
    font-size: 12px;
    color: var(--muted);
    margin-bottom: 18px;
  }
  .quick-draft {
    display: grid;
    gap: 17px;
  }
  .quick-draft label {
    font-size: 12px;
    color: var(--muted);
    gap: 7px;
  }
  .quick-draft input,
  .quick-draft textarea {
    font-size: 13px;
    background: var(--field);
    border-color: var(--border);
    border-radius: 8px;
  }
  .quick-draft textarea {
    min-height: 119px;
    resize: vertical;
  }
  .quick-draft .btn {
    justify-content: space-between;
    margin-top: 2px;
    font-size: 13px;
    min-height: 37px;
  }
  .recent-drafts {
    margin-top: 25px;
    padding-top: 20px;
    border-top: 1px solid var(--border);
  }
  .recent-drafts h3 {
    font-size: 12px;
    font-weight: 500;
    color: var(--muted);
    letter-spacing: 0;
    margin: 0 0 9px;
  }
  .recent-drafts a {
    display: flex;
    align-items: center;
    gap: 10px;
    justify-content: space-between;
    padding: 7px 0;
    font-size: 12px;
    color: var(--muted);
  }
  .recent-drafts a > span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recent-drafts a > :global(svg) {
    flex-shrink: 0;
    color: var(--muted);
  }
  .publishing-note {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 21px 22px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .publishing-note-icon {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 9px;
    color: var(--muted);
    background: var(--hover);
  }
  .publishing-note h2 {
    font-size: 13px;
    font-weight: 550;
    letter-spacing: -0.1px;
    color: var(--ink);
    margin: 0 0 6px;
  }
  .publishing-note p {
    font-size: 12px;
    color: var(--muted);
    margin: 0 0 10px;
  }
  .publishing-note a {
    color: var(--muted);
    font-size: 12px;
  }
  .publishing-note-separator {
    color: var(--muted);
    font-size: 10px;
    margin: 0 7px;
  }
  @media (max-width: 1200px) {
    .document-date {
      display: none;
    }
    .site-shortcuts {
      padding-inline: 24px;
    }
    .glance-links > a {
      padding-inline: 22px;
    }
    .site-overview-main {
      padding: 29px;
    }
  }
  @media (max-width: 1050px) {
    .dashboard-widgets {
      grid-template-columns: 1fr;
    }
    .dashboard-aside {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      align-items: start;
    }
    .site-overview {
      grid-template-columns: minmax(0, 1.3fr) minmax(230px, 1fr);
    }
  }
  @media (max-width: 782px) {
    .dashboard-heading {
      align-items: flex-start;
    }
    .dashboard-heading p {
      font-size: 12px;
      max-width: 230px;
    }
    .dashboard-heading .screen-tab {
      font-size: 0;
      min-width: 40px;
      padding: 8px;
    }
    .dashboard-heading .screen-tab > :global(svg) {
      width: 16px;
      height: 16px;
    }
    .site-overview {
      grid-template-columns: 1fr;
    }
    .site-overview-main {
      padding: 27px;
    }
    .site-overview h2 {
      font-size: 35px;
    }
    .site-shortcuts {
      border-left: 0;
      border-top: 1px solid var(--border);
      margin: 0;
      padding: 20px 27px;
    }
    .dismiss-welcome {
      top: 10px;
      right: 12px;
    }
    .shortcut-heading {
      font-size: 11px;
    }
    .site-shortcuts > a {
      min-height: 44px;
      font-size: 12px;
    }
    .glance-links {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px 0;
      padding: 22px 0;
    }
    .glance-links > a {
      padding-inline: 24px;
    }
    .glance-links > a:nth-child(2) {
      border: 0;
    }
    .glance-links > a > div {
      font-size: 11px;
    }
    .glance-links strong {
      font-size: 30px;
    }
    .dashboard-aside {
      display: flex;
    }
    .workspace-card > header,
    .workspace-card > summary {
      padding: 20px;
    }
    .document-row {
      padding: 16px 18px;
      gap: 10px;
    }
    .document-row > .badge {
      display: none;
    }
    .document-name strong {
      font-size: 12px;
    }
    .activity-list {
      padding-inline: 20px;
    }
    .draft-content {
      padding: 20px;
    }
    .quick-draft input,
    .quick-draft textarea {
      font-size: 16px;
    }
    .quick-draft .btn {
      min-height: 44px;
    }
    .screen-options-panel > div {
      gap: 15px;
    }
    .overview-actions .site-preview {
      font-size: 12px;
    }
    .publishing-note p,
    .publishing-note a {
      font-size: 11px;
    }
  }
</style>
