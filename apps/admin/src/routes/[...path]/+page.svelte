<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { api, send, session, notices, notify, editorUi } from '$lib/api.svelte';
  import { modal } from '$lib/modal';
  import { contentAdminPath, type ContentType } from '@zeropress/shared';
  import Icon from '$lib/components/Icon.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import Login from '$lib/components/Login.svelte';
  import Dashboard from '$lib/components/Dashboard.svelte';
  import ContentList from '$lib/components/ContentList.svelte';
  import MediaLibrary from '$lib/components/MediaLibrary.svelte';
  import AIStudio from '$lib/components/AIStudio.svelte';
  import Publishing from '$lib/components/Publishing.svelte';
  import SiteSettings from '$lib/components/SiteSettings.svelte';
  import ThemeManager from '$lib/components/ThemeManager.svelte';
  import Management from '$lib/components/Management.svelte';

  let loading = $state(true),
    configured = $state(true),
    error = $state('');
  let overview = $state<any>(null),
    types = $state<ContentType[]>([]);
  let mobile = $state(false),
    collapsed = $state(false),
    searchOpen = $state(false);
  let search = $state(''),
    help = $state(false),
    userMenu = $state(false),
    newMenu = $state(false);
  const baseNav = [
    {
      label: 'Dashboard',
      path: '',
      icon: 'dashboard',
      children: [['Home', '/']],
    },
    {
      label: 'Posts',
      path: 'posts',
      icon: 'posts',
      children: [
        ['All Posts', '/posts'],
        ['Add New Post', '/posts/new'],
        ['Categories', '/categories'],
        ['Tags', '/tags'],
      ],
    },
    {
      label: 'Media',
      path: 'media',
      icon: 'media',
      children: [
        ['Library', '/media'],
        ['Add New Media File', '/media?upload=1'],
      ],
    },
    {
      label: 'Pages',
      path: 'pages',
      icon: 'pages',
      children: [
        ['All Pages', '/pages'],
        ['Add New Page', '/pages/new'],
      ],
    },
    { label: 'Comments', path: 'comments', icon: 'comments', children: [] },
    {
      label: 'Appearance',
      path: 'appearance',
      icon: 'appearance',
      children: [
        ['Themes', '/appearance'],
        ['Editor', '/appearance?tab=editor'],
        ['Customize', '/appearance?tab=styles'],
        ['Menus', '/appearance?tab=menus'],
        ['Patterns', '/appearance?tab=patterns'],
        ['Widgets', '/appearance?tab=widgets'],
        ['Theme files', '/appearance?tab=files'],
      ],
    },
    {
      label: 'Plugins',
      path: 'plugins',
      icon: 'plugins',
      children: [['Installed Plugins', '/plugins']],
    },
    {
      label: 'Users',
      path: 'users',
      icon: 'users',
      children: [
        ['All Users', '/users'],
        ['Add New User', '/users?add=1'],
        ['Profile', '/profile'],
      ],
    },
    {
      label: 'Tools',
      path: 'tools',
      icon: 'tools',
      children: [
        ['Site Health', '/tools'],
        ['Import', '/tools?tab=import'],
        ['Export', '/tools?tab=export'],
      ],
    },
    {
      label: 'Settings',
      path: 'settings',
      icon: 'settings',
      children: [
        ['General', '/settings'],
        ['Reading', '/settings?tab=reading'],
        ['Search Engine Visibility', '/settings?tab=seo'],
      ],
    },
    { label: 'AI Studio', path: 'ai', icon: 'ai', children: [] },
    { label: 'Datasets', path: 'datasets', icon: 'database', children: [] },
    {
      label: 'Publishing',
      path: 'publishing',
      icon: 'publishing',
      children: [],
    },
    { label: 'SEO', path: 'seo', icon: 'seo', children: [] },
    {
      label: 'Content Types',
      path: 'content-types',
      icon: 'layers',
      children: [],
    },
  ];
  const segments = $derived(page.url.pathname.split('/').filter(Boolean));
  const section = $derived(segments[0] || '');
  const navPath = $derived(
    section === 'content'
      ? `content/${segments[1]}`
      : ['categories', 'tags'].includes(section)
        ? 'posts'
        : section === 'profile'
          ? 'users'
          : section,
  );
  const nav = $derived([
    ...baseNav.slice(0, 4),
    ...types.map((t) => ({
      label: t.label,
      path: `content/${t.id}`,
      icon: 'layers',
      children: [
        [`All ${t.label}`, `/content/${t.id}`],
        [`Add New ${t.singular}`, `/content/${t.id}/new`],
      ],
    })),
    ...baseNav
      .slice(4)
      .filter(
        (item) =>
          item.path !== 'appearance' ||
          ['administrator', 'designer', 'editor'].includes(session.user?.role || ''),
      ),
  ]);
  const definition = $derived(types.find((t) => t.id === segments[1]));
  const navGroups = $derived([
    {
      label: 'Content',
      items: nav.filter(
        (n) =>
          ['', 'posts', 'pages', 'media', 'comments'].includes(n.path) ||
          n.path.startsWith('content/'),
      ),
    },
    {
      label: 'Publishing',
      items: nav.filter((n) => ['ai', 'datasets', 'publishing', 'seo'].includes(n.path)),
    },
    {
      label: 'Workspace',
      items: nav.filter((n) =>
        ['appearance', 'plugins', 'users', 'tools', 'content-types', 'settings'].includes(n.path),
      ),
    },
  ]);
  const siteHost = $derived(
    overview?.settings.url?.replace(/^https?:\/\//, '').replace(/\/$/, '') || 'Your website',
  );
  const editing = $derived(
    (['posts', 'pages'].includes(section) && !!segments[1]) ||
      (section === 'content' && !!segments[2]),
  );
  const active = $derived(nav.find((n) => n.path === navPath)?.label || 'Dashboard');
  const results = $derived(
    (overview?.content || [])
      .filter((c: any) => c.title.toLowerCase().includes(search.toLowerCase()))
      .slice(0, 8),
  );
  async function refresh() {
    try {
      overview = await api('overview');
      types = overview.contentTypes || [];
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  async function init() {
    loading = true;
    error = '';
    try {
      configured = (await api('auth/status')).configured;
      if (configured) {
        try {
          const auth = await api('auth/me');
          session.user = auth.user;
          session.csrf = auth.csrf;
          await refresh();
        } catch {
          session.user = null;
        }
      }
    } catch {
      error = 'Unable to connect to the server. Please try again.';
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    void init();
    try {
      collapsed = localStorage.getItem('zp-menu-collapsed') === 'true';
    } catch {}
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchOpen = !searchOpen;
      }
      if (e.key === 'Escape') {
        searchOpen = false;
        help = false;
        userMenu = false;
        newMenu = false;
        mobile = false;
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  async function logout() {
    try {
      await send('auth/logout', {});
      session.user = null;
      userMenu = false;
      await goto('/');
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  function toggleMenu() {
    collapsed = !collapsed;
    try {
      localStorage.setItem('zp-menu-collapsed', String(collapsed));
    } catch {}
  }
  function positionSubmenu(event: MouseEvent | FocusEvent) {
    const item = (event.currentTarget as HTMLElement).parentElement;
    if (!item) return;
    item.style.setProperty(
      '--submenu-top',
      `${Math.max(12, Math.min(item.getBoundingClientRect().top, window.innerHeight - 260))}px`,
    );
  }
</script>

<svelte:head
  ><title>{active} ‹ {overview?.settings.title || 'ZeroPress'} | ZeroPress</title><meta
    name="description"
    content="ZeroPress site administration"
  /></svelte:head
>
{#if loading}
  <div class="boot">
    <span class="spinner"></span>
    <p>Loading administration…</p>
  </div>
{:else if error}
  <div class="boot">
    <h1>Connection error</h1>
    <p role="alert">{error}</p>
    <button class="btn primary" onclick={init}>Try again</button>
  </div>
{:else if !session.user}
  <div class="auth-theme"><ThemeToggle /></div>
  <Login
    {configured}
    ondone={() => {
      configured = true;
      void refresh();
    }}
  />
{:else if section === 'appearance' && page.url.searchParams.get('tab') === 'editor' && ['administrator','designer'].includes(session.user.role)}
  <ThemeManager onupdate={refresh} />
{:else if section === 'builder' && segments.length === 2}
  {#key segments[1]}{#await import('$lib/components/VisualBuilder.svelte')}<p role="status">Opening visual builder…</p>{:then component}<component.default contentId={segments[1]} />{/await}{/key}
{:else}
  <div
    class="admin-app"
    class:folded={collapsed}
    class:editor-route={editing}
    class:fullscreen={editorUi.fullscreen}
  >
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <header class="workspace-header" aria-label="Workspace toolbar">
      <button
        class="icon-btn mobile-menu"
        aria-label="Open navigation"
        aria-expanded={mobile}
        onclick={() => (mobile = !mobile)}><Icon name="menu" size={24} /></button
      >
      <div class="workspace-breadcrumb">
        <a href="/" aria-label="Workspace home"><Icon name="home" size={17} /></a><span>/</span
        ><strong>{active}</strong>
      </div>
      <div class="header-spacer"></div>
      <button
        class="workspace-search"
        aria-label="Search anything..."
        onclick={() => (searchOpen = true)}
        ><Icon name="search" size={17} /><span>Search workspace</span><kbd>Ctrl K</kbd></button
      >
      <button
        class="icon-btn header-help"
        aria-label="Help"
        aria-expanded={help}
        onclick={() => (help = !help)}><Icon name="help" size={19} /></button
      >
      <div class="header-dropdown">
        <button
          class="btn primary header-create"
          aria-expanded={newMenu}
          onclick={() => (newMenu = !newMenu)}
          ><Icon name="plus" size={17} /><span>Create</span></button
        >
        {#if newMenu}<div class="header-menu create-menu">
            <a href="/posts/new" onclick={() => (newMenu = false)}>Post</a><a
              href="/media?upload=1"
              onclick={() => (newMenu = false)}>Media</a
            ><a href="/pages/new" onclick={() => (newMenu = false)}>Page</a
            >{#if session.user.role === 'administrator'}<a
                href="/users?add=1"
                onclick={() => (newMenu = false)}>User</a
              >{/if}
          </div>{/if}
      </div>
      <ThemeToggle />
      <div class="header-dropdown account-menu">
        <button
          class="account-trigger"
          aria-label="Open account menu"
          aria-expanded={userMenu}
          onclick={() => (userMenu = !userMenu)}
          ><span class="avatar">{session.user.name.slice(0, 1)}</span></button
        >
        {#if userMenu}<div class="header-menu user-popover">
            <strong>{session.user.name}</strong><a
              href="/profile"
              onclick={() => (userMenu = false)}>Edit Profile</a
            ><button
              onclick={() => {
                help = true;
                userMenu = false;
              }}>Help & guides</button
            ><button onclick={logout}>Log Out</button>
          </div>{/if}
      </div>
    </header>
    {#if mobile}<button
        class="mobile-scrim"
        aria-label="Close navigation"
        onclick={() => (mobile = false)}
      ></button>{/if}
    <aside class="sidebar" class:mobile-open={mobile}>
      <a class="sidebar-brand" href="/" aria-label="ZeroPress home"
        >ZeroPress<span>workspace</span></a
      >
      <a
        class="site-switcher"
        href={overview?.settings.url || 'http://localhost:4173'}
        target="_blank"
        rel="noreferrer"
        ><span class="site-initial">{(overview?.settings.title || 'S').slice(0, 1)}</span><span
          ><strong>{overview?.settings.title || 'My Site'}</strong><small>{siteHost}</small></span
        ><Icon name="external" size={14} /></a
      >
      <nav aria-label="Main navigation">
        {#each navGroups as group}<div class="nav-group">
            <span class="nav-group-label">{group.label}</span>
            {#each group.items as item}
              {#if !['users', 'content-types'].includes(item.path) || session.user.role === 'administrator' || (item.path === 'users' && section === 'profile')}
                <div class="nav-item" class:current={navPath === item.path}>
                  <a
                    href={`/${item.path}`}
                    class="nav-main"
                    title={item.label}
                    onmouseenter={positionSubmenu}
                    onfocus={positionSubmenu}
                    aria-current={navPath === item.path ? 'page' : undefined}
                    onclick={() => (mobile = false)}
                    ><Icon name={item.icon} size={18} /><span>{item.label}</span>
                    {#if item.children.length}<span class="nav-chevron"
                        ><Icon name="right" size={12} /></span
                      >{/if}</a
                  >
                  {#if item.children.length}<div
                      class="nav-submenu"
                      aria-label={`${item.label} submenu`}
                    >
                      {#each item.children as [label, href]}<a
                          {href}
                          class:current={page.url.pathname + page.url.search === href}
                          onclick={() => (mobile = false)}>{label}</a
                        >{/each}
                    </div>{/if}
                </div>
              {/if}
            {/each}
          </div>{/each}
      </nav>
      <button
        class="collapse-menu"
        onclick={toggleMenu}
        aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
        aria-expanded={!collapsed}
        ><Icon name={collapsed ? 'right' : 'collapse'} size={20} /><span>Collapse menu</span
        ></button
      >
    </aside>
    <div class="workspace">
      {#if help}<section class="context-help">
          <h2>{active}</h2>
          <p>
            Use the navigation to manage your site. In the editor, add content blocks, save a draft,
            preview your changes, then publish.
          </p>
          <a href="/api/docs" target="_blank" rel="noreferrer">ZeroPress API documentation</a>
        </section>{/if}
      <main class="main-content" id="main-content" tabindex="-1">
        {#if ['posts', 'pages'].includes(section) && segments[1]}
          {#key page.url.pathname}{#await import('$lib/components/ContentEditor.svelte')}<div
                class="loading-panel"
              >
                <span class="spinner"></span>
              </div>{:then { default: ContentEditor }}<ContentEditor
                type={section === 'pages' ? 'page' : 'post'}
                contentId={segments[1] === 'new' ? undefined : segments[1]}
                onupdate={refresh}
              />{/await}{/key}
        {:else if section === 'posts' || section === 'pages'}
          {#key section}<ContentList
              type={section === 'pages' ? 'page' : 'post'}
              onupdate={refresh}
            />{/key}
        {:else if section === 'content-types'}
          {#if session.user.role === 'administrator'}{#await import('$lib/components/ContentTypes.svelte')}<div
                class="loading-panel"
              >
                <span class="spinner"></span>
              </div>{:then { default: ContentTypes }}<ContentTypes
                onupdate={refresh}
              />{/await}{:else}<p class="form-error" role="alert">
              Only administrators can change content types.
            </p>{/if}
        {:else if section === 'content'}
          {#if definition}{#key page.url.pathname}{#if segments[2]}{#await import('$lib/components/ContentEditor.svelte')}<div
                    class="loading-panel"
                  >
                    <span class="spinner"></span>
                  </div>{:then { default: ContentEditor }}<ContentEditor
                    type={definition.id}
                    {definition}
                    contentId={segments[2] === 'new' ? undefined : segments[2]}
                    onupdate={refresh}
                  />{/await}{:else}<ContentList
                  type={definition.id}
                  {definition}
                  onupdate={refresh}
                />{/if}{/key}{:else}<p class="form-error" role="alert">
              This content type is unavailable for your account.
            </p>{/if}
        {:else if section === 'media'}<MediaLibrary onupdate={refresh} />
        {:else if section === 'ai' || section === 'datasets'}{#key section}<AIStudio
              mode={section === 'datasets' ? 'datasets' : undefined}
              onupdate={refresh}
            />{/key}
        {:else if section === 'publishing'}<Publishing onupdate={refresh} />
        {:else if section === 'appearance'}<ThemeManager onupdate={refresh} />
        {:else if section === 'settings'}{#key section}<SiteSettings
              mode={section}
              onupdate={refresh}
            />{/key}
        {:else if section}{#key section}<Management {section} onupdate={refresh} />{/key}
        {:else if overview}<Dashboard data={overview} onupdate={refresh} />{/if}
      </main>
      <footer class="app-footer">
        <span>Made for your next story.</span><span
          >ZeroPress <span class="footer-version">0.1.0</span></span
        >
      </footer>
    </div>
  </div>
{/if}
<div class="toast-stack" aria-live="polite">
  {#each notices as n (n.id)}<div class="toast" class:error={n.error} role="status">
      <span>{n.message}</span><button
        aria-label="Dismiss notification"
        onclick={() =>
          notices.splice(
            notices.findIndex((i) => i.id === n.id),
            1,
          )}><Icon name="close" size={18} /></button
      >
    </div>{/each}
</div>
{#if searchOpen}
  <div class="modal-backdrop">
    <div
      class="search-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Search workspace"
      use:modal={() => (searchOpen = false)}
    >
      <div class="search-modal-input">
        <Icon name="search" /><input
          aria-label="Search your workspace"
          placeholder="Search your workspace…"
          bind:value={search}
        /><button class="icon-btn" aria-label="Close search" onclick={() => (searchOpen = false)}
          ><Icon name="close" /></button
        >
      </div>
      <h2>Content</h2>
      {#each results as c}<a href={contentAdminPath(c)} onclick={() => (searchOpen = false)}
          ><Icon name={c.type === 'page' ? 'pages' : 'posts'} />{c.title}</a
        >{:else}<p>No matching content.</p>{/each}
      <h2>Go to</h2>
      {#each nav
        .filter((n) => n.label.toLowerCase().includes(search.toLowerCase()))
        .slice(0, 5) as n}<a href={`/${n.path}`} onclick={() => (searchOpen = false)}
          ><Icon name={n.icon} />{n.label}</a
        >{/each}
    </div>
  </div>
{/if}
