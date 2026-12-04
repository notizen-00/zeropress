<script lang="ts">
  import { contentAdminPath } from '@zeropress/shared';
  import { modal } from '$lib/modal';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { roles, type Content } from '@zeropress/shared';
  import { api, send, notify, download, date, relative, session } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  import Redirects from './Redirects.svelte';
  let { section, onupdate }: { section: string; onupdate: () => void } = $props();
  let loading = $state(true),
    items = $state<any[]>([]),
    content = $state<Content[]>([]),
    settings = $state<any>(null),
    health = $state<any>(null),
    error = $state(''),
    busy = $state(false),
    showForm = $state(false),
    query = $state(''),
    filter = $state('all'),
    name = $state(''),
    email = $state(''),
    password = $state(''),
    currentPassword = $state(''),
    role = $state('author'),
    description = $state(''),
    profileName = $state(session.user?.name || ''),
    importInput = $state<HTMLInputElement>(),
    previewImport = $state<any>(null),
    pluginDetail = $state<any>(null);
  const labels: Record<string, { title: string; description: string }> = {
    users: { title: 'Users', description: 'Manage site users.' },
    profile: { title: 'Profile', description: 'Manage your profile.' },
    tools: { title: 'Tools', description: 'Manage your installation.' },
    seo: {
      title: 'SEO',
      description: 'Review page metadata and search visibility.',
    },
    comments: {
      title: 'Comments',
      description: 'Review and moderate comments on your site.',
    },
    plugins: {
      title: 'Plugins',
      description: 'Inspect the modules included in your installation.',
    },
    categories: {
      title: 'Categories',
      description: 'Organize posts into categories.',
    },
    tags: {
      title: 'Tags',
      description: 'Add shared topics to your posts.',
    },
  };
  const label = $derived(labels[section] || labels.tools);
  let filtered = $derived(
    items.filter(
      (i) =>
        (i.name || i.body || '').toLowerCase().includes(query.toLowerCase()) &&
        (filter === 'all' || i.status === filter),
    ),
  );
  let auditRows = $derived(
    content
      .filter((c) => c.status === 'published')
      .map((c) => {
        const issues = [];
        if (!(c.seoDescription || c.excerpt)) issues.push('Missing description');
        if ((c.seoTitle || c.title).length > 60) issues.push('Long title');
        if ((c.seoDescription || c.excerpt).length > 160) issues.push('Long description');
        if (!c.featuredImage) issues.push('No social image');
        return { content: c, issues };
      }),
  );
  let score = $derived(
    !auditRows.length
      ? 100
      : Math.round((auditRows.filter((r) => !r.issues.length).length / auditRows.length) * 100),
  );
  const modules = [
    {
      name: 'Static publishing',
      icon: 'publishing',
      description:
        'SvelteKit builds. Consistent snapshots. Versioned releases with atomic deployment.',
      detail:
        'Publishing is a built-in module. Publish a post or page to queue a static build. The worker validates its output, then activates the release. A failed build leaves the current release in place.',
    },
    {
      name: 'Search essentials',
      icon: 'globe',
      description:
        'Canonical URLs, social previews, structured data, robots.txt, and XML sitemaps.',
      detail:
        'Search metadata is generated at build time, directly into your public HTML. Customize metadata in each document or set site-wide defaults in Settings.',
    },
    {
      name: 'AI Studio',
      icon: 'ai',
      description: 'Your provider. Your design system. Validated, theme-aware page generation.',
      detail:
        'Connect OpenAI, Anthropic, Ollama, or an OpenAI-compatible provider. The worker validates every generated component before showing the preview. Generated pages are saved as drafts only after your approval.',
    },
    {
      name: 'Media optimization',
      icon: 'media',
      description: 'Smart resizing and WebP conversion for a lighter, faster public site.',
      detail:
        'Uploaded raster images are limited to 40 megapixels, rotated, resized to a maximum of 2400 × 2400, stripped of metadata, and converted to WebP. Only images referenced by published content enter public releases.',
    },
  ];
  async function load() {
    loading = true;
    error = '';
    try {
      if (section === 'users') items = await api('users');
      if (section === 'comments') items = await api('comments');
      if (['categories', 'tags'].includes(section))
        items = (await api<any[]>('taxonomies')).filter(
          (t) => t.kind === (section === 'tags' ? 'tag' : 'category'),
        );
      if (section === 'tools') health = await api('tools/health');
      if (section === 'seo') {
        [content, settings] = await Promise.all([api<Content[]>('content'), api('settings')]);
      }
    } catch (e: any) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);
  $effect(() => {
    if (section === 'users' && page.url.searchParams.has('add')) showForm = true;
  });
  async function create(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      if (section === 'users') await send('users', { name, email, password, role });
      else
        await send('taxonomies', {
          name,
          description,
          kind: section === 'tags' ? 'tag' : 'category',
        });
      notify(section === 'users' ? 'User added.' : 'Item added.');
      showForm = false;
      name = '';
      email = '';
      password = '';
      description = '';
      await load();
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function deleteTaxonomy(t: any) {
    if (!confirm(`Delete ${t.name}?`)) return;
    try {
      await api(`taxonomies/${t.id}`, { method: 'DELETE' });
      notify('Taxonomy removed.');
      await load();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function moderate(c: any, status: string) {
    try {
      await send(`comments/${c.id}`, { status }, 'PATCH');
      await load();
      notify('Comment updated.');
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function exportContent() {
    try {
      const data = await api('tools/export'),
        url = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: 'application/json',
          }),
        ),
        a = document.createElement('a');
      a.href = url;
      a.download = `zeropress-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Your content export is ready.');
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  function xmlValue(node: Element, name: string) {
    return node.getElementsByTagName(name)[0]?.textContent?.trim() || '';
  }
  function wordpressBlocks(html: string) {
    const parsed = new DOMParser().parseFromString(html || '', 'text/html');
    const blocks: any[] = [];
    const addText = (text: string, type = 'Paragraph', level = 2) => {
      const value = text.replace(/\s+/g, ' ').trim();
      if (value) blocks.push({ id: crypto.randomUUID(), type, version: 1, props: type === 'Heading' ? { text: value, level } : { text: value } });
    };
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) { addText(node.textContent || ''); return; }
      if (!(node instanceof HTMLElement)) return;
      const tag = node.tagName.toLowerCase();
      if (tag === 'img') {
        const src = node.getAttribute('src') || '';
        if (/^https?:\/\//i.test(src)) blocks.push({ id: crypto.randomUUID(), type: 'Image', version: 1, props: { src, alt: node.getAttribute('alt') || '' } });
        return;
      }
      if (['script', 'style', 'noscript'].includes(tag)) return;
      if (['p','h1','h2','h3','h4','h5','h6','blockquote','li'].includes(tag)) {
        if (tag.startsWith('h')) addText(node.textContent || '', 'Heading', Number(tag.slice(1)));
        else if (tag === 'blockquote') blocks.push({ id: crypto.randomUUID(), type: 'Quote', version: 1, props: { text: (node.textContent || '').trim() } });
        else addText(node.textContent || '');
        node.querySelectorAll('img').forEach((img) => walk(img));
        return;
      }
      [...node.childNodes].forEach(walk);
    };
    [...parsed.body.childNodes].forEach(walk);
    return blocks.slice(0, 200);
  }
  function parseWordPressExport(xml: string) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror') || !doc.getElementsByTagName('rss').length)
      throw new Error('This is not a valid WordPress WXR export (.xml).');
    const allItems = [...doc.getElementsByTagName('item')];
    const attachments = new Map(allItems
      .filter((item) => xmlValue(item, 'wp:post_type') === 'attachment')
      .map((item) => [xmlValue(item, 'wp:post_id'), xmlValue(item, 'wp:attachment_url')] as const)
      .filter(([id, url]) => !!id && /^https?:\/\//i.test(url)));
    const entries = allItems.flatMap((item) => {
      const wpType = xmlValue(item, 'wp:post_type');
      if (!['post', 'page'].includes(wpType) || xmlValue(item, 'wp:status') === 'trash') return [];
      const title = xmlValue(item, 'title') || 'Untitled';
      const rawSlug = xmlValue(item, 'wp:post_name') || title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const slug = rawSlug.slice(0, 160) || ('imported-' + crypto.randomUUID().slice(0, 8));
      const terms = [...item.getElementsByTagName('category')];
      const categories = terms.filter((term) => term.getAttribute('domain') === 'category')
        .map((term) => term.textContent?.trim() || '').filter(Boolean);
      const tags = terms.filter((term) => term.getAttribute('domain') === 'post_tag')
        .map((term) => term.textContent?.trim() || '').filter(Boolean);
      const thumbnailId = [...item.getElementsByTagName('wp:postmeta')]
        .find((meta) => xmlValue(meta, 'wp:meta_key') === '_thumbnail_id');
      const featuredImage = thumbnailId ? attachments.get(xmlValue(thumbnailId, 'wp:meta_value')) || '' : '';
      return [{
        type: wpType, title: title.slice(0, 200), slug, status: 'draft',
        excerpt: xmlValue(item, 'excerpt:encoded').replace(/<[^>]*>/g, '').slice(0, 1000),
        blocks: wordpressBlocks(xmlValue(item, 'content:encoded')),
        customFields: {}, featuredImage, template: '',
        categories: [...new Set(categories)].slice(0, 20), tags: [...new Set(tags)].slice(0, 50),
        seoTitle: '', seoDescription: '', parentId: null, scheduledAt: null,
      }];
    });
    if (!entries.length) throw new Error('No WordPress posts or pages were found in this export.');
    const imageUrls = [...new Set(entries.flatMap((entry) => [
      entry.featuredImage,
      ...entry.blocks.filter((block: any) => block.type === 'Image').map((block: any) => block.props?.src),
    ]).filter((url) => typeof url === 'string' && /^https?:\/\//i.test(url)))];
    return { version: 1, content: entries, wordpressMediaUrls: imageUrls };
  }
  async function prepareImport(file: File | null) {
    if (!file) return;
    try {
      if (file.size > 5000000) throw new Error('Choose an export file smaller than 5 MB');
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.xml') || text.trimStart().startsWith('<?xml') || text.includes('<rss')) {
        previewImport = parseWordPressExport(text);
      } else {
        const data = JSON.parse(text);
        if (data.version !== 1 || !Array.isArray(data.content))
          throw new Error('Choose a ZeroPress JSON export or WordPress WXR XML export');
        previewImport = data;
      }
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      if (importInput) importInput.value = '';
    }
  }
  async function doImport() {
    busy = true;
    try {
      const payload = { ...previewImport, content: previewImport.content.map((item: any) => ({ ...item, blocks: [...(item.blocks || [])] })) };
      const mediaUrls = previewImport.wordpressMediaUrls || [];
      const mediaMap = new Map<string, string>();
      let mediaFailures = 0;
      for (const url of mediaUrls) {
        try {
          const uploaded = await send('media/import-url', { url });
          mediaMap.set(url, uploaded.url);
        } catch {
          mediaFailures++;
        }
      }
      for (const item of payload.content) {
        if (item.featuredImage && mediaMap.has(item.featuredImage)) item.featuredImage = mediaMap.get(item.featuredImage);
        item.blocks = item.blocks.map((block: any) => block.type === 'Image' && mediaMap.has(block.props?.src)
          ? { ...block, props: { ...block.props, src: mediaMap.get(block.props.src) } }
          : block);
      }
      delete payload.wordpressMediaUrls;
      const result = await send('tools/import', payload);
      notify(`Imported ${result.count} draft(s). ${mediaUrls.length - mediaFailures} image(s) copied to Media Library.${mediaFailures ? ` ${mediaFailures} image(s) could not be copied and keep their original URL.` : ''}`);
      previewImport = null;
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function backup() {
    busy = true;
    try {
      await download('v1/tools/backup', `zeropress-backup-${Date.now()}.zip`);
      notify('Full site backup downloaded.');
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function saveProfile(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      await send(
        'profile',
        {
          name: profileName,
          ...(password ? { password, currentPassword } : {}),
        },
        'PATCH',
      );
      if (password) {
        session.user = null;
        notify('Password changed. Please sign in again.');
      } else {
        session.user!.name = profileName;
        notify('Your profile is up to date.');
      }
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
</script>

<div class="page-heading">
  <div>
    <h1>{label.title}</h1>
    <p>{label.description}</p>
  </div>
  <div class="heading-actions">
    {#if section === 'users'}<button class="btn primary" onclick={() => (showForm = true)}>
        <Icon name="plus" size={17} />{section === 'users'
          ? 'Add New User'
          : section === 'tags'
            ? 'Add tag'
            : 'Add category'}
      </button>{:else if section === 'seo'}<a href="/settings" class="btn">
        <Icon name="settings" size={16} />SEO settings
      </a>{:else if section === 'tools'}<button class="btn" onclick={load}>
        <Icon name="refresh" size={16} />Check health
      </button>{/if}
  </div>
</div>
{#if error}<div class="form-error" role="alert">
    {error}
  </div>{:else if loading}<div class="loading-panel">
    <span class="spinner"></span>
  </div>
{:else if section === 'users' || section === 'categories' || section === 'tags' || section === 'comments'}
  {#if ['categories', 'tags'].includes(section)}<div class="tabs">
      <a href="/categories" class:active={section === 'categories'}>Categories</a><a
        href="/tags"
        class:active={section === 'tags'}
      >
        Tags
      </a><a href="/posts">All posts</a>
    </div>{/if}
  {#if section === 'comments'}<div class="tabs">
      {#each ['all', 'pending', 'approved', 'spam', 'trash'] as s}<button
          class:active={filter === s}
          onclick={() => (filter = s)}
        >
          {s[0].toUpperCase() + s.slice(1)}<span class="tab-count">
            {s === 'all' ? items.length : items.filter((i) => i.status === s).length}
          </span>
        </button>{/each}
    </div>{/if}
  <section class="panel">
    <div class="toolbar">
      <span class="collection-count">
        {items.length}
        {section === 'users' ? 'people' : section}
      </span>
      <div class="search-field">
        <Icon name="search" size={15} /><input
          type="search"
          bind:value={query}
          placeholder={`Search ${section}…`}
          aria-label={`Search ${section}`}
        />
      </div>
    </div>
    {#if !filtered.length}<div class="empty-state">
        <div class="icon-tile">
          <Icon
            name={section === 'comments' ? 'comments' : section === 'users' ? 'users' : 'folder'}
            size={25}
          />
        </div>
        <h2>No {section} found.</h2>
        <p>
          {section === 'comments'
            ? 'Comments received by your installation appear here for review. Your public site remains static.'
            : 'Add your first item to give your workspace a little more structure.'}
        </p>
      </div>{:else}<div class="table-wrap">
        <table>
          <thead>
            <tr>
              {#if section === 'users'}<th>Name</th><th>Email</th><th>Role</th><th>
                  Joined
                </th>{:else if section === 'comments'}<th>Comment</th><th>Author</th><th>
                  Status
                </th><th>Actions</th>{:else}<th>Name</th><th>Slug</th><th>Description</th><th
                ></th>{/if}
            </tr>
          </thead><tbody>
            {#each filtered as i}<tr>
                {#if section === 'users'}<td>
                    <div class="person-cell">
                      <span class="avatar">
                        {i.name
                          .split(' ')
                          .map((n: string) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                      <div>
                        <strong>{i.name}</strong>{#if i.id === session.user?.id}<small>
                            That’s you
                          </small>{/if}
                      </div>
                    </div>
                  </td><td class="muted">{i.email}</td><td>
                    <span class="badge default">{i.role}</span>
                  </td><td class="muted">
                    {date(i.createdAt)}
                  </td>{:else if section === 'comments'}<td class="comment-body">
                    {i.body}<small>{relative(i.createdAt)}</small>
                  </td><td>{i.author}</td><td>
                    <span class={`badge ${i.status}`}>{i.status}</span>
                  </td><td>
                    <div class="moderation">
                      {#if i.status !== 'approved'}<button
                          class="btn small"
                          onclick={() => moderate(i, 'approved')}
                        >
                          Approve
                        </button>{/if}<button
                        class="icon-btn"
                        aria-label="Mark as spam"
                        onclick={() => moderate(i, 'spam')}
                      >
                        <Icon name="alert" size={15} />
                      </button><button
                        class="icon-btn"
                        aria-label="Trash comment"
                        onclick={() => moderate(i, 'trash')}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </td>{:else}<td><strong class="taxonomy-title">{i.name}</strong></td><td
                    class="muted"
                  >
                    {i.slug}
                  </td><td class="muted">{i.description || 'No description'}</td><td
                    style="text-align:right"
                  >
                    <button
                      class="icon-btn"
                      aria-label={`Delete ${i.name}`}
                      onclick={() => deleteTaxonomy(i)}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </td>{/if}
              </tr>{/each}
          </tbody>
        </table>
      </div>{/if}
  </section>
{:else if section === 'profile'}<form class="panel form-panel" onsubmit={saveProfile}>
    <div class="profile-intro">
      <span class="avatar profile-avatar">
        {session.user?.name
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')}
      </span>
      <div>
        <h2>{session.user?.name}</h2>
        <span class="badge default">{session.user?.role}</span>
      </div>
    </div>
    <div class="form-grid">
      <label>Display name<input bind:value={profileName} required maxlength="100" /></label><label>
        Email<input value={session.user?.email} disabled /><span class="field-hint">
          Your account’s sign-in address.
        </span>
      </label>
      <h3 class="section-title">Change password</h3>
      <label>
        Current password<input
          type="password"
          bind:value={currentPassword}
          autocomplete="current-password"
          placeholder="Only needed if changing your password"
        />
      </label><label>
        New password<input
          type="password"
          bind:value={password}
          minlength="10"
          maxlength="200"
          autocomplete="new-password"
          placeholder="At least 10 characters"
        /><span class="field-hint">Changing your password signs out all your sessions.</span>
      </label>
      <div>
        <button class="btn primary" disabled={busy}>
          <Icon name="save" size={16} />Save profile
        </button>
      </div>
    </div>
  </form>
{:else if section === 'tools'}<section class="health-banner panel">
    <span class="icon-tile"><Icon name="shield" size={26} /></span>
    <div>
      <span class="eyebrow">SITE HEALTH</span>
      <h2>
        {JSON.stringify(health?.database).includes('ok')
          ? 'Looking good under the hood.'
          : 'Your site needs a closer look.'}
      </h2>
      <p>SQLite integrity checked · WAL mode enabled · {health?.node}</p>
    </div>
    <span class="badge published">Healthy</span>
  </section>
  <div class="tool-grid">
    <section class="panel tool-card">
      <span class="icon-tile"><Icon name="download" size={23} /></span>
      <h2>Export content</h2>
      <p>Export content, datasets, taxonomies, and site settings as a portable JSON file.</p>
      <button class="btn" onclick={exportContent}>
        <Icon name="download" size={15} />Export content
      </button>
    </section>
    <section class="panel tool-card">
      <span class="icon-tile"><Icon name="upload" size={23} /></span>
      <h2>Import content</h2>
      <p>Import a ZeroPress JSON backup or a WordPress WXR (.xml) export. Posts and pages are saved as drafts.</p>
      <button class="btn" onclick={() => importInput?.click()}>
        <Icon name="upload" size={15} />Import content
      </button><input
        class="file-input"
        type="file"
        accept=".json,.xml,application/xml,text/xml"
        bind:this={importInput}
        onchange={(e) => prepareImport(e.currentTarget.files?.[0] || null)}
      />
    </section>
    <section class="panel tool-card">
      <span class="icon-tile"><Icon name="database" size={23} /></span>
      <h2>Site backup</h2>
      <p>
        Download the database, media, theme packages, retained releases, settings and AI key
        together. Restore into a new data directory with npm run restore.
      </p>
      <button class="btn" disabled={busy} onclick={backup}>
        <Icon name="download" size={15} />{busy ? 'Preparing…' : 'Download site backup'}
      </button>
    </section>
    <section class="panel tool-card">
      <span class="icon-tile"><Icon name="book" size={23} /></span>
      <h2>API reference</h2>
      <p>Explore the REST API documentation and connect ZeroPress to your development workflow.</p>
      <a href="/api/docs" target="_blank" rel="noreferrer" class="btn">
        <Icon name="external" size={15} />API reference
      </a>
    </section>
  </div>
  <section class="panel environment">
    <div class="panel-heading">
      <h2>Your installation</h2>
      <span class="badge default">v{health?.version}</span>
    </div>
    <div><span>Runtime</span><strong>Node.js {health?.node}</strong></div>
    <div>
      <span>Database</span><strong>SQLite · WAL · foreign keys enabled</strong>
    </div>
    <div><span>Job queue</span><strong>{health?.queue}</strong></div>
    <div>
      <span>Active release</span><strong>
        {health?.activeRelease?.slice(0, 8) || 'No release yet'}
      </strong>
    </div>
  </section>
{:else if section === 'seo'}{#if session.user?.role === 'administrator'}<Redirects />{/if}
  <div class="seo-summary">
    <section class="seo-score panel">
      <div class="score-circle" style={`--score:${score}%`}>
        <span>{score}<small>/ 100</small></span>
      </div>
      <div>
        <span class="eyebrow">CONTENT READINESS</span>
        <h2>
          {score === 100 ? 'Metadata checks passed' : 'Metadata needs attention'}
        </h2>
        <p>
          {auditRows.length} published pages checked for titles, descriptions, and social images.
        </p>
      </div>
    </section>
    <section class="panel seo-indexing">
      <Icon name={settings?.indexing ? 'globe' : 'lock'} size={23} /><strong>
        {settings?.indexing ? 'Visible to search engines' : 'Indexing disabled'}
      </strong><a href="/settings">Manage visibility</a>
    </section>
  </div>
  <section class="panel">
    <div class="panel-heading">
      <div>
        <h2>Published page metadata</h2>
        <p>Review metadata before your next release.</p>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Page</th><th>Metadata checks</th><th></th></tr></thead><tbody>
          {#each auditRows as row}<tr>
              <td>
                <a class="table-title" href={contentAdminPath(row.content)}>
                  {row.content.title}
                </a>
                <div class="table-secondary">/{row.content.slug}/</div>
              </td><td>
                {#if !row.issues.length}<span class="badge published">
                    <Icon name="check" size={12} />Looking good
                  </span>{:else}<div class="seo-issues">
                    {#each row.issues as issue}<span class="badge pending">{issue}</span>{/each}
                  </div>{/if}
              </td><td>
                <a class="btn small" href={contentAdminPath(row.content)}> Edit metadata </a>
              </td>
            </tr>{:else}<tr>
              <td colspan="3">
                <div class="empty-state">
                  <p>Publish your first page to run a metadata audit.</p>
                </div>
              </td>
            </tr>{/each}
        </tbody>
      </table>
    </div>
  </section>
  <div class="seo-links">
    <a
      class="panel"
      href={`${settings?.url.replace(/\/$/, '')}/sitemap.xml`}
      target="_blank"
      rel="noreferrer"
    >
      <Icon name="layers" size={20} />
      <div>
        <strong>XML sitemap</strong><span>Generated automatically with each release.</span>
      </div>
      <Icon name="external" size={15} />
    </a><a
      class="panel"
      href={`${settings?.url.replace(/\/$/, '')}/robots.txt`}
      target="_blank"
      rel="noreferrer"
    >
      <Icon name="shield" size={20} />
      <div>
        <strong>Robots.txt</strong><span>Your site’s indexing instructions.</span>
      </div>
      <Icon name="external" size={15} />
    </a>
  </div>
{:else if section === 'plugins'}<section class="extensions-banner">
    <span class="icon-tile"><Icon name="plugins" size={25} /></span>
    <div>
      <h2>Built-in modules</h2>
      <p>
        Static publishing, search metadata, AI drafts, and media optimization are included in your
        installation.
      </p>
    </div>
  </section>
  <div class="plugin-grid">
    {#each modules as module}<section class="panel plugin-card">
        <div class="plugin-top">
          <span class="icon-tile"><Icon name={module.icon} size={24} /></span><span
            class="badge published"
          >
            Built in
          </span>
        </div>
        <h2>{module.name}</h2>
        <p>{module.description}</p>
        <div>
          <span>ZeroPress · v0.1.0</span><button
            class="text-link"
            onclick={() => (pluginDetail = module)}
          >
            How it works<Icon name="help" size={14} />
          </button>
        </div>
      </section>{/each}
  </div>
  <div class="extension-note">
    <Icon name="code" size={18} />
    <p>
      Third-party plugin installation and executable plugin hooks are not enabled in this version.
      The SDK manifest contract is available in the shared package for local development.
    </p>
  </div>{/if}
{#if showForm || ['categories', 'tags'].includes(section)}<div
    class={['categories', 'tags'].includes(section) ? 'taxonomy-inline' : 'modal-backdrop'}
  >
    <div
      class="modal-container"
      role={section === 'users' ? 'dialog' : 'region'}
      aria-modal={section === 'users' ? true : undefined}
      aria-labelledby="add-title"
      use:modal={section === 'users' ? () => (showForm = false) : undefined}
    >
      <form class="modal" onsubmit={create}>
        <div class="modal-heading">
          <div>
            <h2 id="add-title">
              {section === 'users'
                ? 'Add New User'
                : section === 'tags'
                  ? 'Add New Tag'
                  : 'Add New Category'}
            </h2>
          </div>
          <button
            type="button"
            class="icon-btn"
            aria-label="Close form"
            onclick={() => (showForm = false)}
          >
            <Icon name="close" />
          </button>
        </div>
        <div class="form-grid">
          <label>
            Name<input
              bind:value={name}
              required
              maxlength="100"
              placeholder={section === 'users' ? 'Alex Morgan' : 'Design & inspiration'}
            />
          </label>{#if section === 'users'}<label>
              Email<input type="email" bind:value={email} required />
            </label><label>
              Initial password<input
                type="password"
                bind:value={password}
                required
                minlength="10"
                maxlength="200"
                autocomplete="new-password"
              />
            </label><label>
              Role<select bind:value={role}>
                {#each roles as r}<option value={r}>
                    {r[0].toUpperCase() + r.slice(1)}
                  </option>{/each}
              </select><span class="field-hint">
                Administrators manage settings and users. Editors manage all content. Authors manage
                their own. Contributors submit drafts for review.
              </span>
            </label>{:else}<label>
              Description<textarea rows="4" bind:value={description} maxlength="1000"></textarea>
            </label>{/if}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" onclick={() => (showForm = false)}>
            Cancel
          </button><button class="btn primary" disabled={busy}>
            {busy
              ? 'Adding…'
              : section === 'users'
                ? 'Add New User'
                : 'Add ' + (section === 'tags' ? 'tag' : 'category')}
          </button>
        </div>
      </form>
    </div>
  </div>{/if}
{#if previewImport}<div class="modal-backdrop">
    <div
      use:modal={() => (previewImport = null)}
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div class="modal-heading">
        <div class="icon-tile"><Icon name="upload" size={24} /></div>
        <button class="icon-btn" aria-label="Cancel import" onclick={() => (previewImport = null)}>
          <Icon name="close" />
        </button>
      </div>
      <h2 id="import-title">Import content into ZeroPress</h2>
      <p class="muted">
        Import {previewImport.content.length} content entries as drafts. Existing content stays saved.
        Duplicate permalinks stop the import so you can resolve them first.
      </p>
      <p class="field-hint">
        WordPress imports preserve titles, slugs, excerpts, categories, tags, basic text, headings, quotes, and image blocks. Public HTTP/HTTPS images and featured images are copied into ZeroPress Media Library and converted to WebP when the source allows it. Imported items are drafts; users, comments, menus, and plugins are not migrated.
      </p>
      <div class="modal-actions">
        <button class="btn" onclick={() => (previewImport = null)}>Cancel</button><button
          class="btn primary"
          disabled={busy}
          onclick={doImport}
        >
          {busy ? 'Importing…' : 'Import as drafts'}
        </button>
      </div>
    </div>
  </div>{/if}
{#if pluginDetail}<div class="modal-backdrop">
    <div
      use:modal={() => (pluginDetail = null)}
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="module-title"
    >
      <div class="modal-heading">
        <div class="icon-tile"><Icon name={pluginDetail.icon} size={24} /></div>
        <button class="icon-btn" aria-label="Close details" onclick={() => (pluginDetail = null)}>
          <Icon name="close" />
        </button>
      </div>
      <h2 id="module-title">{pluginDetail.name}</h2>
      <p class="muted">{pluginDetail.detail}</p>
      <button class="btn primary" onclick={() => (pluginDetail = null)}>Got it</button>
    </div>
  </div>{/if}

<style>
  .collection-count {
    font-size: 0.78rem;
    color: var(--muted);
  }
  .person-cell {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .person-cell .avatar {
    width: 35px;
    height: 35px;
    font-size: 0.75rem;
  }
  .person-cell strong {
    display: block;
    font-size: 0.8rem;
    font-weight: 550;
  }
  .person-cell small {
    display: block;
    font-size: 0.75rem;
    color: var(--muted);
    margin-top: 4px;
  }
  .taxonomy-title {
    font-weight: 500;
    font-size: 0.8rem;
  }
  .comment-body {
    max-width: 400px;
    line-height: 1.7;
  }
  .comment-body small {
    display: block;
    color: var(--muted);
    font-size: 0.75rem;
    margin-top: 6px;
  }
  .moderation {
    display: flex;
    gap: 7px;
  }
  .profile-intro {
    display: flex;
    gap: 18px;
    align-items: center;
    border-bottom: 1px solid var(--border);
    padding-bottom: 25px;
    margin-bottom: 30px;
  }
  .profile-intro h2 {
    font-size: 1.1rem;
    margin-bottom: 8px;
  }
  .profile-avatar {
    width: 60px;
    height: 60px;
    font-size: 1.2rem;
    background: var(--hover);
    color: var(--ink);
  }
  .file-input {
    display: none;
  }
  .health-banner {
    padding: 27px;
    display: flex;
    gap: 20px;
    align-items: center;
    margin-bottom: 24px;
  }
  .health-banner .eyebrow {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .health-banner h2 {
    font-size: 1.2rem;
    margin: 7px 0 6px;
    color: var(--ink);
  }
  .health-banner p {
    font-size: 0.75rem;
    color: var(--muted);
    margin: 0;
  }
  .health-banner > .badge {
    margin-left: auto;
  }
  .tool-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 23px;
  }
  .tool-card {
    padding: 27px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .tool-card > .icon-tile {
    margin-bottom: 23px;
  }
  .tool-card h2 {
    font-size: 1rem;
    margin-bottom: 10px;
    color: var(--ink);
  }
  .tool-card p {
    font-size: 0.78rem;
    color: var(--muted);
    line-height: 1.9;
    margin-bottom: 22px;
    max-width: 430px;
    flex: 1;
  }
  .environment {
    margin-top: 25px;
    padding-bottom: 15px;
  }
  .environment > div:not(.panel-heading) {
    margin: 0 25px;
    padding: 13px 0;
    display: flex;
    justify-content: space-between;
    gap: 15px;
    border-bottom: 1px solid var(--border);
    font-size: 0.75rem;
    color: var(--muted);
  }
  .environment > div:last-child {
    border: 0;
  }
  .environment strong {
    font-size: 0.76rem;
    color: var(--ink);
    font-weight: 450;
    text-align: right;
  }
  .seo-summary {
    display: grid;
    grid-template-columns: 1fr 260px;
    gap: 22px;
    margin-bottom: 25px;
  }
  .seo-score {
    display: flex;
    align-items: center;
    gap: 25px;
    padding: 27px;
  }
  .score-circle {
    width: 89px;
    height: 89px;
    border-radius: 50%;
    background: conic-gradient(var(--success-text) var(--score), var(--surface-soft) 0);
    padding: 6px;
    flex-shrink: 0;
  }
  .score-circle > span {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: var(--surface);
    border-radius: 50%;
    font-size: 1.9rem;
    letter-spacing: -0.06em;
    font-weight: 500;
    color: var(--ink);
  }
  .score-circle small {
    font-size: 0.75rem;
    color: var(--muted);
    letter-spacing: 0;
    margin-top: 1px;
  }
  .seo-score .eyebrow {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .seo-score h2 {
    font-size: 1.12rem;
    line-height: 1.5;
    margin: 10px 0;
    color: var(--ink);
  }
  .seo-score p {
    font-size: 0.75rem;
    color: var(--muted);
    margin: 0;
  }
  .seo-indexing {
    padding: 25px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 13px;
    text-align: center;
  }
  .seo-indexing > :global(svg) {
    color: var(--success-text);
  }
  .seo-indexing > strong {
    font-size: 0.8rem;
    font-weight: 450;
    color: var(--ink);
  }
  .seo-indexing > a {
    font-size: 0.75rem;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
    padding-bottom: 2px;
  }
  .seo-issues {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .seo-links {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
    margin-top: 25px;
  }
  .seo-links > a {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 22px;
    color: var(--muted);
  }
  .seo-links > a > div {
    flex: 1;
  }
  .seo-links strong {
    display: block;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--ink);
  }
  .seo-links span {
    font-size: 0.75rem;
    display: block;
    color: var(--muted);
    margin-top: 6px;
  }
  .extensions-banner {
    padding: 25px;
    display: flex;
    align-items: center;
    gap: 20px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 10px;
    margin-bottom: 25px;
  }
  .extensions-banner h2 {
    font-size: 1.1rem;
    color: var(--ink);
    margin-bottom: 7px;
  }
  .extensions-banner p {
    font-size: 0.77rem;
    color: var(--muted);
    line-height: 1.9;
    margin: 0;
  }
  .plugin-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 23px;
  }
  .plugin-card {
    padding: 25px;
  }
  .plugin-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 23px;
  }
  .plugin-card h2 {
    font-size: 1.05rem;
    color: var(--ink);
  }
  .plugin-card > p {
    font-size: 0.79rem;
    color: var(--muted);
    line-height: 1.8;
    min-height: 48px;
    margin-bottom: 25px;
  }
  .plugin-card > div:last-child {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 18px;
    border-top: 1px solid var(--border);
  }
  .plugin-card > div:last-child > span {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .plugin-card .text-link {
    border: 0;
    background: none;
    font-size: 0.75rem;
    color: var(--accent);
    padding: 0;
  }
  .extension-note {
    display: flex;
    gap: 10px;
    color: var(--muted);
    margin: 25px 4px;
  }
  .extension-note > :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .extension-note p {
    font-size: 0.75rem;
    line-height: 1.8;
  }
  @media (max-width: 1050px) {
    .seo-summary {
      grid-template-columns: 1fr;
    }
    .seo-indexing {
      flex-direction: row;
      gap: 18px;
      padding: 23px;
    }
    .seo-indexing > a {
      margin-left: auto;
    }
    .tool-grid,
    .plugin-grid {
      gap: 18px;
    }
    .tool-card,
    .plugin-card {
      padding: 23px;
    }
  }
  @media (max-width: 650px) {
    .tool-grid,
    .plugin-grid,
    .seo-links {
      grid-template-columns: 1fr;
    }
    .health-banner {
      padding: 22px;
      gap: 13px;
    }
    .health-banner h2 {
      font-size: 1rem;
    }
    .health-banner > .badge {
      display: none;
    }
    .health-banner .icon-tile {
      flex-shrink: 0;
    }
    .seo-score {
      padding: 22px;
      gap: 17px;
    }
    .score-circle {
      width: 70px;
      height: 70px;
    }
    .score-circle > span {
      font-size: 1.6rem;
    }
    .seo-score h2 {
      font-size: 1rem;
    }
    .seo-indexing {
      flex-wrap: wrap;
      gap: 12px;
    }
    .seo-indexing > a {
      font-size: 0.75rem;
    }
    .extensions-banner {
      align-items: flex-start;
    }
    .extensions-banner .icon-tile {
      flex-shrink: 0;
    }
    .environment strong {
      font-size: 0.75rem;
    }
    .plugin-card > p {
      min-height: 0;
    }
  }
</style>
