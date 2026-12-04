<script lang="ts">
  import { onMount, mount, unmount, tick } from 'svelte';
  import { goto, beforeNavigate } from '$app/navigation';
  import { Editor, Extension, Node as TiptapNode, type JSONContent } from '@tiptap/core';
  import { closeHistory } from '@tiptap/pm/history';
  import StarterKit from '@tiptap/starter-kit';
  import Placeholder from '@tiptap/extension-placeholder';
  import Image from '@tiptap/extension-image';
  import {
    blockSchema,
    contentSchema,
    contentAdminBase,
    contentPath,
    fieldValuesSchema,
    slugify,
    type Block,
    type LegacyBlock,
    type Content,
    type Dataset,
    type Settings,
    type ContentType,
  } from '@zeropress/shared';
  import BlockRenderer from '@zeropress/shared/BlockRenderer.svelte';
  import CustomFieldValues from '@zeropress/shared/CustomFieldValues.svelte';
  import CustomFieldsEditor from './CustomFieldsEditor.svelte';
  import MediaPicker from './MediaPicker.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import ThemePreview from './ThemePreview.svelte';
  import CoreBlockSettings from './CoreBlockSettings.svelte';
  import {
    coreBlockRegistry,
    newCoreBlock,
    type CoreBlock,
    type CoreBlockType,
  } from '@zeropress/shared/theme';
  import Icon from './Icon.svelte';
  import { modal } from '$lib/modal';
  import { api, send, notify, session, date, editorUi } from '$lib/api.svelte';
  import { blocksToDocument, documentToBlocks, nodeText } from '$lib/editor-document';
  let {
    type,
    contentId,
    definition,
    onupdate,
  }: {
    type: string;
    definition?: ContentType;
    contentId?: string;
    onupdate: () => void;
  } = $props();
  let element = $state<HTMLDivElement>();
  let editor = $state<Editor | null>(null),
    item = $state<Content | null>(null),
    doc = $state<JSONContent>({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
  let title = $state(''),
    slug = $state(''),
    excerpt = $state(''),
    status = $state('draft'),
    featuredImage = $state(''),
    categories = $state(''),
    tags = $state(''),
    seoTitle = $state(''),
    seoDescription = $state(''),
    parentId = $state(''),
    scheduledAt = $state('');
  let template = $state(''),
    activeThemeId = $state(''),
    templates = $state<any[]>([]);
  let customFields = $state<Record<string, unknown>>({}),
    knownContent = $state<Content[]>([]),
    contentTypes = $state<ContentType[]>([]),
    datasets = $state<Dataset[]>([]),
    media = $state<any[]>([]),
    siteSettings = $state<Settings | null>(null),
    taxonomies = $state<any[]>([]);
  let loading = $state(true),
    loadError = $state(''),
    busy = $state(false),
    dirty = $state(false),
    saveMessage = $state('Saved');
  let leftPanel = $state(''),
    inspector = $state(true),
    activeTab = $state('document'),
    outline = $state(false),
    blockQuery = $state(''),
    slash = $state(false),
    selectionVersion = $state(0);
  let options = $state(false),
    viewMenu = $state(false),
    shortcuts = $state(false),
    preferences = $state(false),
    spotlight = $state(false),
    topToolbar = $state(false),
    distraction = $state(false),
    codeMode = $state(false),
    code = $state('');
  let preview = $state(false),
    previewWidth = $state('desktop'),
    publishPanel = $state(false),
    picker = $state<'body' | 'featured' | null>(null),
    revisions = $state<any[] | null>(null),
    editBlock = $state<Block | null>(null),
    editPosition = $state<number | null>(null),
    blockError = $state(''),
    linkOpen = $state(false),
    linkUrl = $state(''),
    blockFocused = $state(false);
  const base = $derived(contentAdminBase(type));
  const singular = $derived(definition?.singular || (type === 'page' ? 'Page' : 'Post'));
  const allBlocks = $derived(doc.content || []);
  const words = $derived(nodeText(doc).trim().split(/\s+/).filter(Boolean).length);
  const canUndo = $derived.by(() => {
    selectionVersion;
    return editor?.can().undo() || false;
  });
  const canRedo = $derived.by(() => {
    selectionVersion;
    return editor?.can().redo() || false;
  });
  const selection = $derived.by(() => {
    selectionVersion;
    if (!editor) return null;
    const { $from: cursor, from } = editor.state.selection;
    const pos = cursor.depth ? cursor.before(1) : from;
    const node = editor.state.doc.nodeAt(pos);
    return node
      ? {
          pos,
          node,
          label:
            node.type.name === 'zeropressBlock'
              ? String(node.attrs.block?.type || 'Block')
              : blockLabel(node.type.name),
        }
      : null;
  });
  const library = [
    { type: 'paragraph', label: 'Paragraph', icon: 'posts', group: 'Text' },
    { type: 'heading', label: 'Heading', icon: 'heading', group: 'Text' },
    { type: 'bulletList', label: 'List', icon: 'list', group: 'Text' },
    {
      type: 'orderedList',
      label: 'Ordered List',
      icon: 'ordered',
      group: 'Text',
    },
    { type: 'blockquote', label: 'Quote', icon: 'quote', group: 'Text' },
    { type: 'codeBlock', label: 'Code', icon: 'code', group: 'Text' },
    { type: 'image', label: 'Image', icon: 'media', group: 'Media' },
    { type: 'Button', label: 'Buttons', icon: 'link', group: 'Design' },
    {
      type: 'horizontalRule',
      label: 'Separator',
      icon: 'divider',
      group: 'Design',
    },
    { type: 'Spacer', label: 'Spacer', icon: 'layers', group: 'Design' },
    { type: 'Hero', label: 'Hero', icon: 'template', group: 'ZeroPress' },
    {
      type: 'Statistics',
      label: 'Statistics',
      icon: 'activity',
      group: 'ZeroPress',
    },
    { type: 'FAQ', label: 'FAQ', icon: 'help', group: 'ZeroPress' },
    {
      type: 'ProductGrid',
      label: 'Product Grid',
      icon: 'layers',
      group: 'ZeroPress',
    },
    {
      type: 'DataTable',
      label: 'Data Table',
      icon: 'database',
      group: 'ZeroPress',
    },
    ...Object.entries(coreBlockRegistry)
      .filter(([type]) => !['core/post-content'].includes(type))
      .map(([type, contract]) => ({
        type,
        label: `${contract.title} (core)`,
        icon: 'layers',
        group: 'Core blocks',
      })),
  ];
  function blockLabel(name: string) {
    return library.find((b) => b.type === name)?.label || name;
  }
  function blocks() {
    return documentToBlocks($state.snapshot(doc));
  }
  function changed() {
    dirty = true;
    saveMessage = 'Unsaved changes';
  }
  function payload(nextStatus = status) {
    return {
      type,
      title,
      slug: slug || slugify(title),
      excerpt,
      status: nextStatus,
      blocks: blocks(),
      customFields,
      featuredImage,
      categories: categories
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      seoTitle,
      seoDescription,
      template,
      parentId: parentId || null,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      version: item?.version,
    };
  }
  function populate(c: Content) {
    item = c;
    title = c.title;
    slug = c.slug;
    excerpt = c.excerpt;
    status = c.status;
    featuredImage = c.featuredImage;
    categories = c.categories.join(', ');
    tags = c.tags.join(', ');
    seoTitle = c.seoTitle;
    seoDescription = c.seoDescription;
    template = c.template || '';
    parentId = c.parentId || '';
    customFields = structuredClone(c.customFields || {});
    scheduledAt = c.scheduledAt
      ? new Date(Date.parse(c.scheduledAt) - new Date(c.scheduledAt).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : '';
    doc = blocksToDocument(c.blocks);
    editor?.commands.setContent($state.snapshot(doc), { emitUpdate: false });
    dirty = false;
    saveMessage = 'Saved';
  }
  async function openBuilder() {
    if (busy || !editor) return;
    if (item && !dirty) { await goto('/builder/' + item.id); return; }
    if (item && item.status!=='draft') { notify('Save your changes in this editor before switching to Visual Builder.',true); return; }
    const current=payload('draft');
    if(!item && editor.isEmpty) current.blocks=[];
    if(!current.title.trim()) { document.querySelector<HTMLInputElement>('.title-input')?.focus(); notify('Give the page a title before opening Visual Builder.',true); return; }
    busy=true;
    try {
      const saved=await send<Content>(item?'content/'+item.id:'content', current, item?'PUT':'POST');
      dirty=false;
      await goto('/builder/'+saved.id);
    } catch(e:any){ notify(e.message,true); } finally { busy=false; }
  }
  async function save(nextStatus: string) {
    if (busy || loadError) return;
    if (codeMode) applyCode();
    const invalid = document.querySelector<HTMLTextAreaElement>(
      '.custom-fields-form textarea:invalid',
    );
    if (invalid) {
      invalid.reportValidity();
      invalid.focus();
      return;
    }
    const fields = fieldValuesSchema(
      definition?.fields || [],
      !['draft', 'trash'].includes(nextStatus),
    ).safeParse(customFields);
    if (!fields.success) {
      notify(fields.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '), true);
      publishPanel = false;
      return;
    }
    const input = payload(nextStatus),
      parsed = contentSchema.safeParse(input);
    if (!parsed.success) {
      notify(parsed.error.issues.map((i) => i.message).join('; '), true);
      return;
    }
    busy = true;
    try {
      const saved = await send<Content>(
        item ? `content/${item.id}` : 'content',
        input,
        item ? 'PUT' : 'POST',
      );
      item = saved;
      status = saved.status;
      dirty = false;
      saveMessage = 'Saved';
      publishPanel = false;
      notify(
        nextStatus === 'published'
          ? 'Published. Your static site build is queued.'
          : nextStatus === 'scheduled'
            ? 'Publication scheduled.'
            : nextStatus === 'trash'
              ? 'Moved to trash.'
              : 'Your draft is saved.',
      );
      onupdate();
      if (nextStatus === 'trash') await goto(base);
      else if (!contentId) await goto(`${base}/${saved.id}`, { replaceState: true });
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  }
  async function showRevisions() {
    revisions = [];
    if (item)
      try {
        revisions = await api(`content/${item.id}/revisions`);
      } catch (e: any) {
        notify(e.message, true);
      }
  }
  async function restore(id: string) {
    if (!item || !confirm('Restore this revision as a draft?')) return;
    try {
      populate(await send<Content>(`content/${item.id}/revisions/${id}/restore`, {}));
      revisions = null;
      notify('Revision restored as a draft.');
      onupdate();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  function toggleLeft(panel: string) {
    leftPanel = leftPanel === panel ? '' : panel;
    slash = false;
    blockQuery = '';
  }
  function insert(name: string) {
    if (!editor) return;
    if (slash) {
      const { $from: cursor, from } = editor.state.selection;
      editor.chain().focus().deleteRange({ from: cursor.start(), to: from }).run();
    }
    slash = false;
    if (name === 'image') {
      picker = 'body';
      return;
    }
    if (
      [
        'paragraph',
        'heading',
        'bulletList',
        'orderedList',
        'blockquote',
        'codeBlock',
        'horizontalRule',
      ].includes(name)
    ) {
      const node: JSONContent = { type: name };
      if (name === 'heading') node.attrs = { level: 2 };
      if (name === 'blockquote') node.content = [{ type: 'paragraph' }];
      if (['bulletList', 'orderedList'].includes(name))
        node.content = [{ type: 'listItem', content: [{ type: 'paragraph' }] }];
      editor.chain().focus().insertContent(node).run();
    } else {
      const defaults: Record<string, any> = {
        Hero: { title: '' },
        Button: { label: '', url: '' },
        Statistics: { items: [] },
        FAQ: { items: [] },
        ProductGrid: { title: '' },
        DataTable: { title: '' },
        Spacer: {},
      };
      const block: Block = Object.hasOwn(coreBlockRegistry, name)
        ? newCoreBlock(name as CoreBlockType, crypto.randomUUID())
        : {
            id: crypto.randomUUID(),
            type: name as LegacyBlock['type'],
            version: 1,
            props: defaults[name] || {},
          };
      editor.chain().focus().insertContent({ type: 'zeropressBlock', attrs: { block } }).run();
      editor.state.doc.forEach((n, pos) => {
        if (n.attrs.block?.id === block.id) {
          editPosition = pos;
          editBlock = structuredClone(block);
        }
      });
    }
  }
  function nodePosition(index: number) {
    let pos = 0;
    if (editor) for (let i = 0; i < index; i++) pos += editor.state.doc.child(i).nodeSize;
    return pos;
  }
  function selectNode(index: number) {
    if (!editor) return;
    blockFocused = true;
    const position = nodePosition(index),
      node = editor.state.doc.child(index);
    if (node.isAtom) editor.commands.setNodeSelection(position);
    else editor.commands.setTextSelection(position + 1);
    editor.commands.scrollIntoView();
    activeTab = 'block';
  }
  function moveBlock(direction: number) {
    if (!editor || !selection) return;
    let index = 0;
    editor.state.doc.forEach((_, pos, i) => {
      if (pos === selection.pos) index = i;
    });
    const target = index + direction;
    if (target < 0 || target >= editor.state.doc.childCount) return;
    const node = editor.state.doc.child(index),
      neighbour = editor.state.doc.child(target),
      current = selection.pos;
    const tr = closeHistory(editor.state.tr.delete(current, current + node.nodeSize));
    tr.insert(direction < 0 ? current - neighbour.nodeSize : current + neighbour.nodeSize, node);
    editor.view.dispatch(tr);
    selectNode(target);
  }
  function duplicateBlock() {
    if (!editor || !selection) return;
    const node = structuredClone(selection.node.toJSON());
    if (node.attrs?.block) node.attrs.block.id = crypto.randomUUID();
    if (node.attrs) node.attrs.sourceId = null;
    const position = selection.pos + selection.node.nodeSize;
    const copy = editor.schema.nodeFromJSON(node);
    editor.view.dispatch(closeHistory(editor.state.tr.insert(position, copy)));
    if (copy.isAtom) editor.commands.setNodeSelection(position);
    else editor.commands.setTextSelection(position + 1);
  }
  function removeBlock() {
    if (editor && selection)
      editor.view.dispatch(
        closeHistory(
          editor.state.tr.delete(selection.pos, selection.pos + selection.node.nodeSize),
        ),
      );
  }
  function transform(name: string) {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (name === 'heading') chain.setHeading({ level: 2 }).run();
    else if (name === 'bulletList') chain.toggleBulletList().run();
    else if (name === 'blockquote') chain.toggleBlockquote().run();
    else if (name === 'codeBlock') chain.toggleCodeBlock().run();
    else chain.setParagraph().run();
  }
  function editSelected() {
    if (selection?.node.attrs.block) {
      editPosition = selection.pos;
      editBlock = structuredClone(selection.node.attrs.block);
      blockError = '';
    }
  }
  function saveBlock() {
    if (!editBlock || editPosition === null || !editor) return;
    const parsed = blockSchema.safeParse($state.snapshot(editBlock));
    if (!parsed.success) {
      blockError = parsed.error.issues.map((i) => i.message).join('; ');
      return;
    }
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(editPosition, undefined, {
        block: parsed.data,
      }),
    );
    editBlock = null;
  }
  function toggleCode() {
    if (!codeMode) code = editor?.getHTML() || '';
    else applyCode();
    codeMode = !codeMode;
    options = false;
  }
  function applyCode() {
    editor?.commands.setContent(code);
  }
  function addLink() {
    if (!/^https?:\/\//i.test(linkUrl) && !/^\/(?!\/)/.test(linkUrl)) {
      notify('Enter an HTTP(S) URL or a local path.', true);
      return;
    }
    editor?.chain().focus().extendMarkRange('link').setLink({ href: linkUrl }).run();
    linkOpen = false;
  }
  onMount(() => {
    api('v1/themes/active')
      .then(async (active) => {
        activeThemeId = active.id;
        templates = await api('v1/themes/active/templates');
      })
      .catch((cause) => notify(cause.message, true));
    if (window.innerWidth < 783) inspector = false;
    let interval: ReturnType<typeof setInterval> | undefined,
      disposed = false;
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save(item?.status === 'published' ? 'published' : 'draft');
      }
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        toggleLeft('list');
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === ',') {
        e.preventDefault();
        inspector = !inspector;
      }
      if (e.key === 'Escape') {
        options = false;
        viewMenu = false;
        linkOpen = false;
        slash = false;
        if (window.innerWidth < 783) leftPanel = '';
      }
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('beforeunload', unload);
    void (async () => {
      try {
        const [all, images, data, settings, types, terms] = await Promise.all([
          api<Content[]>('content'),
          api<any[]>('media'),
          api<Dataset[]>('datasets'),
          api<Settings>('settings'),
          api<ContentType[]>('content-types'),
          api<any[]>('taxonomies'),
        ]);
        if (disposed) return;
        knownContent = all;
        media = images;
        datasets = data;
        siteSettings = settings;
        contentTypes = types;
        taxonomies = terms;
        if (contentId) {
          const c = await api<Content>(`content/${contentId}`);
          if (c.type !== type) throw new Error('This entry belongs to a different content type');
          populate(c);
        }
        try {
          const saved = JSON.parse(localStorage.getItem('zp-editor-preferences') || '{}');
          if (typeof saved.fullscreen === 'boolean') editorUi.fullscreen = saved.fullscreen;
          if (typeof saved.topToolbar === 'boolean') topToolbar = saved.topToolbar;
        } catch {}
      } catch (e: any) {
        loadError = e.message;
      } finally {
        loading = false;
      }
      await tick();
      if (disposed || loadError || !element) return;
      const embed = TiptapNode.create({
        name: 'zeropressBlock',
        group: 'block',
        atom: true,
        draggable: true,
        addAttributes: () => ({
          block: {
            default: null,
            parseHTML: (el) => {
              try {
                return JSON.parse(el.getAttribute('data-block') || 'null');
              } catch {
                return null;
              }
            },
            renderHTML: (attrs) => ({
              'data-block': JSON.stringify(attrs.block),
            }),
          },
        }),
        parseHTML: () => [
          {
            tag: 'div[data-zeropress-block]',
            getAttrs: (element) => {
              try {
                const parsed = blockSchema.safeParse(
                  JSON.parse(element.getAttribute('data-block') || 'null'),
                );
                return parsed.success ? { block: parsed.data } : false;
              } catch {
                return false;
              }
            },
          },
        ],
        renderHTML: ({ HTMLAttributes }) => [
          'div',
          { ...HTMLAttributes, 'data-zeropress-block': '' },
        ],
        addNodeView:
          () =>
          ({ node, getPos, editor: currentEditor }) => {
            const dom = document.createElement('section');
            dom.className = 'zp-embed';
            dom.contentEditable = 'false';
            const content = document.createElement('div');
            dom.append(content);
            const block = node.attrs.block as Block;
            let component: ReturnType<typeof mount> | undefined;
            if (block)
              component = mount(BlockRenderer, {
                target: content,
                props: { blocks: [block], datasets },
              });
            const button = document.createElement('button');
            button.className = 'btn embed-edit';
            button.textContent = `Edit ${block?.type || 'block'}`;
            button.setAttribute('aria-label', 'Edit block');
            button.onclick = () => {
              const pos = getPos();
              if (typeof pos === 'number') {
                currentEditor.commands.setNodeSelection(pos);
                editPosition = pos;
                editBlock = structuredClone(block);
                blockError = '';
              }
            };
            dom.append(button);
            return {
              dom,
              stopEvent: (event) =>
                event.target instanceof HTMLElement && !!event.target.closest('button'),
              destroy: () => {
                if (component) void unmount(component);
              },
            };
          },
      });
      const source = Extension.create({
        name: 'sourceBlockId',
        addGlobalAttributes: () => [
          {
            types: [
              'paragraph',
              'heading',
              'bulletList',
              'orderedList',
              'blockquote',
              'codeBlock',
              'horizontalRule',
              'image',
            ],
            attributes: { sourceId: { default: null, rendered: false }, sourceAppearance: { default: null, rendered: false, parseHTML: () => null } },
          },
        ],
      });
      editor = new Editor({
        element,
        extensions: [
          StarterKit.configure({ trailingNode: false, link: { openOnClick: false } }),
          Placeholder.configure({ placeholder: 'Type / to choose a block' }),
          Image.configure({ allowBase64: false }),
          source,
          embed,
        ],
        content: $state.snapshot(doc),
        onTransaction: () => selectionVersion++,
        onFocus: () => {
          blockFocused = true;
        },
        onUpdate: ({ editor: current }) => {
          doc = current.getJSON();
          changed();
          const text = current.state.selection.$from.parent.textContent;
          slash = /^\/\w*$/.test(text);
          if (slash) blockQuery = text.slice(1);
        },
        editorProps: {
          attributes: {
            'aria-label': 'Post body',
            role: 'textbox',
            'aria-multiline': 'true',
          },
        },
      });
      interval = setInterval(async () => {
        if (item && dirty && !busy)
          try {
            const result = await send(`content/${item.id}/autosave`, payload('draft'));
            saveMessage = `Autosaved at ${new Date(result.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
          } catch (e: any) {
            saveMessage = e.message;
          }
      }, 15000);
    })();
    return () => {
      disposed = true;
      editor?.destroy();
      clearInterval(interval);
      window.removeEventListener('keydown', key);
      window.removeEventListener('beforeunload', unload);
    };
  });
  beforeNavigate(({ cancel }) => {
    if (dirty && !confirm('Leave this editor? Unsaved changes may be lost.')) cancel();
  });
  function persistPreferences() {
    try {
      localStorage.setItem(
        'zp-editor-preferences',
        JSON.stringify({ fullscreen: editorUi.fullscreen, topToolbar }),
      );
    } catch {}
  }
  const blockFields: Record<string, string[]> = {
    Hero: ['title', 'description', 'label', 'url'],
    Heading: ['text', 'level'],
    Paragraph: ['text'],
    Image: ['src', 'alt'],
    Quote: ['text', 'author'],
    Button: ['label', 'url'],
    ProductGrid: ['title'],
    DataTable: ['title'],
  };
  const fieldLabels: Record<string, string> = {
    title: 'Title',
    description: 'Description',
    label: 'Button text',
    url: 'Link destination',
    text: 'Content',
    level: 'Heading level',
    src: 'Image URL',
    alt: 'Alternative Text',
    author: 'Attribution',
    question: 'Question',
    answer: 'Answer',
    value: 'Value',
  };
</script>

<div class="editor-shell" class:spotlight class:distraction>
  <header class="edit-header" aria-label="Editor toolbar">
    <a
      class="edit-site-icon"
      href={base}
      aria-label={`All ${definition?.label.toLowerCase() || (type === 'page' ? 'pages' : 'posts')}`}
      title="View all content"><Icon name="back" size={18} /><span>ZeroPress</span></a
    >
    <div class="editor-tools">
      <button
        class="icon-btn inserter-toggle"
        class:active={leftPanel === 'insert'}
        aria-label="Toggle block inserter"
        aria-expanded={leftPanel === 'insert'}
        onclick={() => toggleLeft('insert')}
        ><Icon name="plus" size={18} /><span class="tool-label">Add block</span></button
      ><button
        class="icon-btn"
        aria-label="Undo"
        disabled={!canUndo}
        onclick={() => editor?.chain().focus().undo().run()}><Icon name="undo" size={22} /></button
      ><button
        class="icon-btn"
        aria-label="Redo"
        disabled={!canRedo}
        onclick={() => editor?.chain().focus().redo().run()}><Icon name="redo" size={22} /></button
      ><button
        class="icon-btn"
        class:active={leftPanel === 'list'}
        aria-label="Document Overview"
        aria-expanded={leftPanel === 'list'}
        onclick={() => toggleLeft('list')}><Icon name="list" size={23} /></button
      >
    </div>
    <button
      class="editor-document-title"
      onclick={() => document.querySelector<HTMLInputElement>('.title-input')?.focus()}
      >{title || `Untitled ${singular.toLowerCase()}`}
      <span>· {singular}</span></button
    >
    <div class="editor-actions">
      {#if type==='page'}<button class="btn" disabled={busy || !editor || !!loadError} onclick={openBuilder}>Visual Builder</button>{/if}
      <button
        class="icon-btn fullscreen-toggle"
        aria-label={editorUi.fullscreen ? 'Exit full screen' : 'Full screen'}
        aria-pressed={editorUi.fullscreen}
        title={editorUi.fullscreen ? 'Exit full screen' : 'Full screen'}
        onclick={() => {
          editorUi.fullscreen = !editorUi.fullscreen;
          persistPreferences();
        }}><Icon name={editorUi.fullscreen ? 'minimize' : 'maximize'} /></button
      >
      {#if item?.status !== 'published'}<button
          class="save-draft"
          disabled={busy || loading}
          onclick={() => save('draft')}>{busy ? 'Saving…' : 'Save draft'}</button
        >{:else}<span class="saved-indicator" aria-live="polite">{dirty ? 'Unsaved' : 'Saved'}</span
        >{/if}
      <div class="editor-dropdown">
        <button
          class="icon-btn preview-toggle"
          aria-label="View"
          aria-expanded={viewMenu}
          onclick={() => (viewMenu = !viewMenu)}
          ><Icon
            name={previewWidth === 'mobile'
              ? 'mobile'
              : previewWidth === 'tablet'
                ? 'tablet'
                : 'monitor'}
            size={22}
          /><span class="preview-label">Preview</span></button
        >{#if viewMenu}<div class="editor-menu view-menu">
            {#each ['desktop', 'tablet', 'mobile'] as device}<button
                class:checked={previewWidth === device}
                onclick={() => {
                  previewWidth = device;
                  viewMenu = false;
                }}
                >{device[0].toUpperCase() + device.slice(1)}
                {previewWidth === device ? '✓' : ''}</button
              >{/each}
            <hr />
            <button
              onclick={() => {
                preview = true;
                viewMenu = false;
              }}>Preview</button
            >
          </div>{/if}
      </div>
      <button
        class="icon-btn settings-toggle"
        class:active={inspector}
        aria-label="Settings"
        aria-expanded={inspector}
        onclick={() => {
          inspector = !inspector;
          publishPanel = false;
        }}><Icon name="inspector" size={23} /></button
      >
      <button
        class="btn primary publish-button"
        disabled={busy || loading || !!loadError}
        onclick={() => {
          if (session.user?.role === 'contributor') void save('pending');
          else if (item?.status === 'published') void save('published');
          else {
            publishPanel = true;
            inspector = true;
          }
        }}
        >{busy
          ? 'Saving…'
          : session.user?.role === 'contributor'
            ? 'Submit for review'
            : item?.status === 'published'
              ? 'Save'
              : status === 'scheduled'
                ? 'Schedule'
                : 'Publish'}</button
      >
      <div class="editor-dropdown">
        <button
          class="icon-btn"
          aria-label="Options"
          aria-expanded={options}
          onclick={() => (options = !options)}><span class="vertical-dots">⋮</span></button
        >{#if options}<div class="editor-menu options-menu">
            <button
              class="mobile-only"
              disabled={busy}
              onclick={() => {
                options = false;
                void save(item?.status === 'published' ? 'published' : 'draft');
              }}>Save draft</button
            >
            <button
              class="mobile-only"
              disabled={!canUndo}
              onclick={() => editor?.chain().focus().undo().run()}>Undo</button
            >
            <button
              class="mobile-only"
              disabled={!canRedo}
              onclick={() => editor?.chain().focus().redo().run()}>Redo</button
            >
            <button
              class="mobile-only"
              onclick={() => {
                preview = true;
                options = false;
              }}>Preview</button
            >
            <h3>VIEW</h3>
            <ThemeToggle showLabel />
            <button
              onclick={() => {
                topToolbar = !topToolbar;
                persistPreferences();
              }}>{topToolbar ? '✓ ' : ''}Top toolbar</button
            ><button onclick={() => (spotlight = !spotlight)}
              >{spotlight ? '✓ ' : ''}Spotlight mode</button
            ><button
              onclick={() => {
                distraction = !distraction;
                options = false;
              }}>{distraction ? '✓ ' : ''}Distraction free</button
            ><button
              onclick={() => {
                editorUi.fullscreen = !editorUi.fullscreen;
                persistPreferences();
              }}>{editorUi.fullscreen ? '✓ ' : ''}Fullscreen mode</button
            >
            <hr />
            <h3>EDITOR</h3>
            <button onclick={toggleCode}>{codeMode ? 'Visual editor' : 'Code editor'}</button>
            <hr />
            <button
              onclick={() => {
                shortcuts = true;
                options = false;
              }}>Keyboard shortcuts</button
            ><button
              onclick={() => {
                preferences = true;
                options = false;
              }}>Preferences</button
            ><a href="/ai">AI Studio</a>
          </div>{/if}
      </div>
    </div>
  </header>
  {#if loading}<div class="loading-panel">
      <span class="spinner"></span>
    </div>{:else if loadError}<div class="form-error" role="alert">
      {loadError}. <a href={base}>Return to your content.</a>
    </div>{:else}
    <div class="edit-body">
      {#if leftPanel}<aside
          class="editor-left"
          aria-label={leftPanel === 'insert' ? 'Block inserter' : 'Document overview'}
        >
          <header>
            {#if leftPanel === 'insert'}<strong>Blocks</strong>{:else}<div class="left-tabs">
                <button class:active={!outline} onclick={() => (outline = false)}>List View</button
                ><button class:active={outline} onclick={() => (outline = true)}>Outline</button>
              </div>{/if}<button
              class="icon-btn"
              aria-label="Close sidebar"
              onclick={() => (leftPanel = '')}><Icon name="close" /></button
            >
          </header>
          {#if leftPanel === 'insert'}<div class="inserter-search">
              <input
                type="search"
                aria-label="Search blocks"
                placeholder="Search"
                bind:value={blockQuery}
              />
            </div>
            {#each ['Text', 'Media', 'Design', 'ZeroPress', 'Core blocks'] as group}{#if library.some((b) => b.group === group && b.label
                    .toLowerCase()
                    .includes(blockQuery.toLowerCase()))}<h3 class="block-group-title">
                  {group.toUpperCase()}
                </h3>
                <div class="block-grid">
                  {#each library.filter((b) => b.group === group && b.label
                        .toLowerCase()
                        .includes(blockQuery.toLowerCase())) as block}<button
                      onclick={() => insert(block.type)}
                      ><Icon name={block.icon} size={24} /><span>{block.label}</span></button
                    >{/each}
                </div>{/if}{/each}
          {:else if outline}<div class="document-outline">
              <dl>
                <div>
                  <dt>Words</dt>
                  <dd>{words}</dd>
                </div>
                <div>
                  <dt>Characters</dt>
                  <dd>{nodeText(doc).length}</dd>
                </div>
                <div>
                  <dt>Blocks</dt>
                  <dd>{allBlocks.length}</dd>
                </div>
              </dl>
              <h3>Document Outline</h3>
              {#each allBlocks as node, index}{#if node.type === 'heading'}<button
                    style:padding-left={`${(node.attrs?.level || 2) * 8}px`}
                    onclick={() => selectNode(index)}>{nodeText(node) || '(Empty heading)'}</button
                  >{/if}{/each}
            </div>
          {:else}<div class="list-view">
              {#each allBlocks as node, index}<button
                  class:selected={selection?.pos === nodePosition(index)}
                  onclick={() => selectNode(index)}
                  ><Icon
                    name={library.find((b) => b.type === node.type)?.icon || 'layers'}
                    size={18}
                  /><span
                    >{node.type === 'zeropressBlock'
                      ? node.attrs?.block?.type
                      : blockLabel(node.type || '')}</span
                  ><small>{nodeText(node).slice(0, 32)}</small></button
                >{/each}
            </div>{/if}
        </aside>{/if}
      <section class="editor-canvas" aria-label="Content area">
        {#if codeMode}<div class="code-editor">
            <div>
              <h2>Editing code</h2>
              <button class="btn" onclick={toggleCode}>Exit code editor</button>
            </div>
            <label
              >Title<input
                aria-label="Title"
                bind:value={title}
                oninput={changed}
                maxlength="200"
              /></label
            ><label
              >HTML content<textarea
                aria-label="HTML content"
                rows="24"
                bind:value={code}
                oninput={changed}
                onblur={applyCode}
              ></textarea></label
            >
          </div>{/if}
        <div
          class="visual-editor"
          class:code-hidden={codeMode}
          style:max-width={previewWidth === 'mobile'
            ? '390px'
            : previewWidth === 'tablet'
              ? '768px'
              : undefined}
        >
          <div class="writing-surface">
            <textarea
              class="title-input"
              aria-label="Title"
              placeholder="Add title"
              rows="1"
              bind:value={title}
              maxlength="200"
              onfocus={() => (blockFocused = false)}
              oninput={() => {
                if (!item) slug = slugify(title);
                changed();
              }}
            ></textarea>
            {#if selection && blockFocused && !codeMode}<div
                class="block-toolbar"
                class:floating={!topToolbar}
                role="toolbar"
                aria-label="Block tools"
              >
                <select
                  aria-label="Transform block"
                  value={selection.node.type.name}
                  onchange={(e) => transform(e.currentTarget.value)}
                  disabled={selection.node.isAtom}
                  ><option value="paragraph">Paragraph</option><option value="heading"
                    >Heading</option
                  ><option value="bulletList">List</option><option value="blockquote">Quote</option
                  ><option value="codeBlock">Code</option></select
                ><button class="icon-btn" aria-label="Move block up" onclick={() => moveBlock(-1)}
                  >↑</button
                ><button class="icon-btn" aria-label="Move block down" onclick={() => moveBlock(1)}
                  >↓</button
                ><span class="tool-separator"></span><button
                  class="icon-btn"
                  aria-label="Bold"
                  aria-pressed={editor?.isActive('bold')}
                  onclick={() => editor?.chain().focus().toggleBold().run()}
                  ><Icon name="bold" /></button
                ><button
                  class="icon-btn"
                  aria-label="Italic"
                  aria-pressed={editor?.isActive('italic')}
                  onclick={() => editor?.chain().focus().toggleItalic().run()}
                  ><Icon name="italic" /></button
                ><button
                  class="icon-btn"
                  aria-label="Add link"
                  onclick={() => {
                    linkOpen = !linkOpen;
                    linkUrl = editor?.getAttributes('link').href || '';
                  }}><Icon name="link" /></button
                ><button class="icon-btn" aria-label="Duplicate block" onclick={duplicateBlock}
                  ><Icon name="copy" /></button
                ><button class="icon-btn" aria-label="Remove block" onclick={removeBlock}
                  ><Icon name="trash" /></button
                >
              </div>{/if}
            {#if linkOpen}<form
                class="link-popover"
                onsubmit={(e) => {
                  e.preventDefault();
                  addLink();
                }}
              >
                <label>Link<input placeholder="Paste or type URL" bind:value={linkUrl} /></label
                ><button class="btn primary">Apply</button><button
                  type="button"
                  class="btn"
                  onclick={() => {
                    editor?.chain().focus().unsetLink().run();
                    linkOpen = false;
                  }}>Unlink</button
                >
              </form>{/if}
            <div class="tiptap-host" bind:this={element}></div>
            {#if slash}<div class="slash-menu" role="listbox" aria-label="Choose a block">
                {#each library.filter((b) => b.label
                    .toLowerCase()
                    .includes(blockQuery.toLowerCase())) as b}<button
                    role="option"
                    aria-selected="false"
                    onclick={() => insert(b.type)}><Icon name={b.icon} />{b.label}</button
                  >{/each}
              </div>{/if}
            <button
              class="append-block"
              aria-label="Add a block"
              onclick={() => toggleLeft('insert')}><Icon name="plus" size={20} /></button
            >
          </div>
        </div>
        {#if definition?.fields.length}<section class="custom-fields-metabox">
            <h2>{definition.singular} details</h2>
            {#key item?.version}<CustomFieldsEditor
                fields={definition.fields}
                values={customFields}
                {media}
                content={knownContent}
                onchange={(values) => {
                  customFields = values;
                  changed();
                }}
              />{/key}
          </section>{/if}
      </section>
      {#if publishPanel}<aside
          class="editor-inspector publish-panel"
          aria-label="Pre-publish checks"
        >
          <div class="prepublish-actions">
            <button
              class="btn primary"
              disabled={busy}
              onclick={() => save(status === 'scheduled' ? 'scheduled' : 'published')}
              >{status === 'scheduled' ? 'Schedule' : 'Publish'}</button
            ><button class="btn" onclick={() => (publishPanel = false)}>Cancel</button>
          </div>
          <div class="inspector-section">
            <h2>Are you ready to publish?</h2>
            <p>Double-check your settings before publishing.</p>
            <dl class="publish-summary">
              <dt>Visibility</dt>
              <dd>Public</dd>
              <dt>Publish</dt>
              <dd>
                {status === 'scheduled' && scheduledAt
                  ? new Date(scheduledAt).toLocaleString()
                  : 'Immediately'}
              </dd>
            </dl>
            <p>Your content will be included in the next static site build.</p>
          </div>
        </aside>
      {:else if inspector}<aside class="editor-inspector" aria-label="Editor settings">
          <header class="inspector-tabs">
            <button class:active={activeTab === 'document'} onclick={() => (activeTab = 'document')}
              >{singular}</button
            ><button class:active={activeTab === 'block'} onclick={() => (activeTab = 'block')}
              >Block</button
            ><button
              class="icon-btn"
              aria-label="Close settings"
              onclick={() => (inspector = false)}><Icon name="close" /></button
            >
          </header>
          {#if activeTab === 'block'}<div class="inspector-section">
              <h2>{selection?.label || 'No block selected'}</h2>
              <p>
                {selection
                  ? 'Settings for the selected block.'
                  : 'Select a block in the content area to change its settings.'}
              </p>
              {#if selection?.node.type.name === 'heading'}<label
                  >Heading level<select
                    value={selection.node.attrs.level}
                    onchange={(e) =>
                      editor
                        ?.chain()
                        .focus()
                        .setHeading({
                          level: Number(e.currentTarget.value) as 1 | 2 | 3 | 4 | 5 | 6,
                        })
                        .run()}
                    >{#each [1, 2, 3, 4, 5, 6] as level}<option value={level}>H{level}</option
                      >{/each}</select
                  ></label
                >{:else if selection?.node.type.name === 'image'}<label
                  >Alternative Text<textarea
                    value={selection.node.attrs.alt || ''}
                    oninput={(e) =>
                      editor
                        ?.chain()
                        .focus()
                        .updateAttributes('image', {
                          alt: e.currentTarget.value,
                        })
                        .run()}
                  ></textarea></label
                ><button class="btn" onclick={() => (picker = 'body')}>Insert image</button
                >{:else if selection?.node.attrs.block}<button class="btn" onclick={editSelected}
                  >Edit block settings</button
                >{/if}
            </div>
          {:else}<div class="inspector-section document-summary">
              <h2>
                <Icon name={type === 'page' ? 'pages' : 'posts'} />{title ||
                  `Untitled ${singular.toLowerCase()}`}
              </h2>
              <button class="featured-image-button" onclick={() => (picker = 'featured')}
                >{#if featuredImage}<img
                    src={featuredImage}
                    alt="Featured cover"
                    width="240"
                    height="120"
                  />{:else}Set featured image{/if}</button
              >{#if featuredImage}<button
                  class="text-link"
                  onclick={() => {
                    featuredImage = '';
                    changed();
                  }}>Remove featured image</button
                >{/if}
              <details class="excerpt-panel">
                <summary>Add an excerpt…</summary><label
                  >Excerpt<textarea rows="4" bind:value={excerpt} maxlength="1000" oninput={changed}
                  ></textarea></label
                >
              </details>
              <p class="last-edited">
                {item ? `Last edited ${date(item.updatedAt)}.` : 'Not saved yet.'}
              </p>
              <details class="excerpt-panel">
                <summary>Template & layout</summary><label
                  >Template<select bind:value={template} onchange={changed}
                    ><option value="">Automatic hierarchy</option
                    >{#each templates as document}<option value={document.id}
                        >{document.name}</option
                      >{/each}</select
                  ></label
                >{#if ['administrator', 'designer'].includes(session.user?.role || '')}<a
                    href={`/appearance?tab=editor&theme=${activeThemeId}&document=${template || (type === 'page' ? 'page' : 'single')}`}
                    >Edit this template</a
                  >{/if}
              </details>
              <div class="document-meta">
                <label
                  >Status<select bind:value={status} onchange={changed}
                    ><option value="draft">Draft</option><option value="pending"
                      >Pending review</option
                    >{#if session.user?.role !== 'contributor'}<option value="published"
                        >Published</option
                      ><option value="scheduled">Scheduled</option>{/if}</select
                  ></label
                ><label
                  >Publish<select
                    value={status === 'scheduled' ? 'scheduled' : 'now'}
                    onchange={(e) => {
                      status = e.currentTarget.value === 'scheduled' ? 'scheduled' : 'draft';
                      changed();
                    }}
                    ><option value="now">Immediately</option><option value="scheduled"
                      >Schedule</option
                    ></select
                  ></label
                >{#if status === 'scheduled'}<label class="full-meta"
                    >Publication date<input
                      type="datetime-local"
                      bind:value={scheduledAt}
                      oninput={changed}
                      required
                    /></label
                  >{/if}<label
                  >Slug<input bind:value={slug} oninput={changed} placeholder="post-slug" /></label
                ><span class="permalink"
                  >{contentPath({ type, slug: slug || 'post-slug' }, contentTypes)}</span
                >
                <div class="meta-row">
                  <span>Author</span><span>{item?.author || session.user?.name}</span>
                </div>
                <button class="revision-link" onclick={showRevisions}
                  ><span>Revisions</span><span>{item ? `Version ${item.version}` : '0'}</span
                  ></button
                >{#if type === 'page'}<label
                    >Parent<select bind:value={parentId} onchange={changed}
                      ><option value="">None</option
                      >{#each knownContent.filter((p) => p.type === 'page' && p.id !== contentId) as p}<option
                          value={p.id}>{p.title}</option
                        >{/each}</select
                    ></label
                  >{/if}
              </div>
              {#if item}<button
                  class="btn trash-button"
                  onclick={() => {
                    if (confirm('Move this content to the trash?')) void save('trash');
                  }}>Move to trash</button
                >{/if}
            </div>
            {#if type === 'post'}<details class="inspector-accordion" open>
                <summary>Categories</summary>
                <div class="category-choices">
                  {#each taxonomies.filter((t) => t.kind === 'category') as term}<label
                      class="check-label"
                      ><input
                        type="checkbox"
                        checked={categories
                          .split(',')
                          .map((t) => t.trim())
                          .includes(term.name)}
                        onchange={(e) => {
                          const list = categories
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean);
                          categories = (
                            e.currentTarget.checked
                              ? [...new Set([...list, term.name])]
                              : list.filter((t) => t !== term.name)
                          ).join(', ');
                          changed();
                        }}
                      />{term.name}</label
                    >{/each}<label
                    >Categories<input
                      bind:value={categories}
                      oninput={changed}
                      placeholder="Separate with commas"
                    /></label
                  ><a href="/categories">Manage categories</a>
                </div>
              </details>
              <details class="inspector-accordion">
                <summary>Tags</summary>
                <div>
                  <label>Add tags<input bind:value={tags} oninput={changed} /></label>
                  <p>Separate with commas.</p>
                </div>
              </details>{/if}
            <details class="inspector-accordion">
              <summary>SEO</summary>
              <div>
                <label
                  >SEO title<input bind:value={seoTitle} oninput={changed} maxlength="120" /></label
                ><label
                  >Meta description<textarea
                    rows="3"
                    bind:value={seoDescription}
                    oninput={changed}
                    maxlength="320"
                  ></textarea></label
                ><label
                  >Featured image URL<input
                    type="url"
                    bind:value={featuredImage}
                    oninput={changed}
                  /></label
                >
              </div>
            </details>{/if}
        </aside>{/if}
    </div>
    <footer class="editor-statusbar">
      <span>{singular} <span>›</span> {selection?.label || 'Document'}</span><span
        aria-live="polite">{saveMessage}</span
      ><span>{words} words</span>
    </footer>{/if}
</div>
{#if picker}<MediaPicker
    featured={picker === 'featured'}
    onclose={() => (picker = null)}
    onselect={(url, alt) => {
      if (picker === 'featured') {
        featuredImage = url;
        changed();
      } else editor?.chain().focus().setImage({ src: url, alt }).run();
    }}
  />{/if}
{#if preview}<div class="modal-backdrop preview-backdrop">
    <div
      class="preview-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Content preview"
      use:modal={() => (preview = false)}
    >
      <header>
        <strong>Preview</strong>
        <div>
          {#each ['desktop', 'tablet', 'mobile'] as device}<button
              class="icon-btn"
              class:active={previewWidth === device}
              aria-label={`${device} preview`}
              onclick={() => (previewWidth = device)}
              ><Icon name={device === 'desktop' ? 'monitor' : device} /></button
            >{/each}
        </div>
        <button class="icon-btn" aria-label="Close preview" onclick={() => (preview = false)}
          ><Icon name="close" /></button
        >
      </header>
      <div class="preview-scroll">
        <article class="preview-page">
          {#if activeThemeId}<ThemePreview
              themeId={activeThemeId}
              draft={false}
              content={payload()}
              contentId={item?.id}
              width={previewWidth}
              fill
              trapFocus
              onescape={() => (preview = false)}
            />{/if}
        </article>
      </div>
    </div>
  </div>{/if}
{#if revisions !== null}<div class="modal-backdrop">
    <div
      class="modal wide"
      role="dialog"
      aria-modal="true"
      aria-label="Revisions"
      use:modal={() => (revisions = null)}
    >
      <div class="modal-heading">
        <h2>Revisions</h2>
        <button class="icon-btn" aria-label="Close revisions" onclick={() => (revisions = null)}
          ><Icon name="close" /></button
        >
      </div>
      <p>Restore a previous revision as a draft.</p>
      {#each revisions as revision}<div class="revision">
          <span
            ><strong>{revision.autosave ? 'Autosave' : `Version ${revision.version}`}</strong>
            · {new Date(revision.createdAt).toLocaleString()}</span
          ><button class="btn" onclick={() => restore(revision.id)}>Restore This Revision</button>
        </div>{:else}<p>No revisions found.</p>{/each}
    </div>
  </div>{/if}
{#if shortcuts || preferences}<div class="modal-backdrop">
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-label={shortcuts ? 'Keyboard shortcuts' : 'Preferences'}
      use:modal={() => {
        shortcuts = false;
        preferences = false;
      }}
    >
      <div class="modal-heading">
        <h2>{shortcuts ? 'Keyboard shortcuts' : 'Preferences'}</h2>
        <button
          class="icon-btn"
          aria-label="Close dialog"
          onclick={() => {
            shortcuts = false;
            preferences = false;
          }}><Icon name="close" /></button
        >
      </div>
      {#if shortcuts}<dl class="shortcuts-list">
          <dt>Save</dt>
          <dd>Ctrl / ⌘ + S</dd>
          <dt>Undo</dt>
          <dd>Ctrl / ⌘ + Z</dd>
          <dt>Redo</dt>
          <dd>Ctrl / ⌘ + Shift + Z</dd>
          <dt>Document overview</dt>
          <dd>Ctrl / ⌘ + Alt + O</dd>
          <dt>Settings sidebar</dt>
          <dd>Ctrl / ⌘ + Shift + ,</dd>
          <dt>Command search</dt>
          <dd>Ctrl / ⌘ + K</dd>
        </dl>{:else}<div class="form-grid">
          <label class="check-label"
            ><input
              type="checkbox"
              bind:checked={editorUi.fullscreen}
              onchange={persistPreferences}
            />Fullscreen mode</label
          ><label class="check-label"
            ><input type="checkbox" bind:checked={topToolbar} onchange={persistPreferences} />Top
            toolbar</label
          ><label class="check-label"
            ><input type="checkbox" bind:checked={spotlight} />Spotlight mode</label
          ><label class="check-label"
            ><input type="checkbox" bind:checked={inspector} />Show settings sidebar</label
          >
        </div>{/if}
    </div>
  </div>{/if}
{#if editBlock}<div class="modal-backdrop">
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${editBlock.type}`}
      use:modal={() => (editBlock = null)}
    >
      <div class="modal-heading">
        <h2>Edit {editBlock.type}</h2>
        <button
          class="icon-btn"
          aria-label="Close block settings"
          onclick={() => (editBlock = null)}><Icon name="close" /></button
        >
      </div>
      {#if Object.hasOwn(coreBlockRegistry, editBlock.type)}<CoreBlockSettings
          block={editBlock as CoreBlock}
          {datasets}
          onchange={(block) => (editBlock = block)}
        />{/if}
      <div class="form-grid">
        {#each blockFields[editBlock.type] || [] as key}<label
            >{fieldLabels[key]}{#if key === 'level'}<input
                type="number"
                min="1"
                max="6"
                value={Number(editBlock.props[key] || 2)}
                oninput={(e) => (editBlock!.props[key] = e.currentTarget.valueAsNumber)}
              />{:else if ['description', 'text'].includes(key)}<textarea
                rows="3"
                value={String(editBlock.props[key] || '')}
                oninput={(e) => (editBlock!.props[key] = e.currentTarget.value)}
              ></textarea>{:else}<input
                value={String(editBlock.props[key] || '')}
                oninput={(e) => (editBlock!.props[key] = e.currentTarget.value)}
              />{/if}</label
          >{/each}
        {#if ['Statistics', 'FAQ'].includes(editBlock.type)}{#each (editBlock.props.items as Record<string, string>[]) || [] as row, i}<div
              class="form-grid"
            >
              {#each editBlock.type === 'FAQ' ? ['question', 'answer'] : ['label', 'value'] as key}<label
                  >{fieldLabels[key] || 'Label'}<input
                    value={row[key]}
                    oninput={(e) => (row[key] = e.currentTarget.value)}
                  /></label
                >{/each}<button
                class="btn danger"
                onclick={() =>
                  (editBlock!.props.items = (editBlock!.props.items as unknown[]).filter(
                    (_, index) => index !== i,
                  ))}>Remove item</button
              >
            </div>{/each}<button
            class="btn"
            onclick={() =>
              (editBlock!.props.items = [
                ...((editBlock!.props.items as unknown[]) || []),
                editBlock!.type === 'FAQ' ? { question: '', answer: '' } : { label: '', value: '' },
              ])}>Add item</button
          >{/if}
        {#if ['ProductGrid', 'DataTable'].includes(editBlock.type)}<label
            >Dataset<select
              aria-label="Block dataset"
              value={editBlock.binding?.datasetId || ''}
              onchange={(e) =>
                (editBlock!.binding = e.currentTarget.value
                  ? { datasetId: e.currentTarget.value, limit: 12 }
                  : undefined)}
              ><option value="">Choose a dataset</option>{#each datasets as d}<option value={d.id}
                  >{d.name}</option
                >{/each}</select
            ></label
          >{#if editBlock.binding}<label
              >Number of rows<input
                type="number"
                min="1"
                max="100"
                bind:value={editBlock.binding.limit}
              /></label
            >{/if}{/if}
        {#if ['Divider', 'Spacer'].includes(editBlock.type)}<p>
            Spacing follows the active theme.
          </p>{/if}
      </div>
      {#if blockError}<p class="form-error" role="alert">{blockError}</p>{/if}
      <div class="modal-actions">
        <button class="btn" onclick={() => (editBlock = null)}>Cancel</button><button
          class="btn primary"
          onclick={saveBlock}>Apply changes</button
        >
      </div>
    </div>
  </div>{/if}

<style>
  .editor-shell {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 72px);
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
  }
  .edit-header {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    height: 72px;
    padding: 0 18px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    z-index: 35;
    position: relative;
  }
  .edit-site-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    flex-shrink: 0;
    padding: 0 20px 0 4px;
    margin-right: 8px;
    border-right: 1px solid var(--border);
    height: 34px;
    color: var(--ink);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.6px;
  }
  .edit-site-icon:hover {
    color: var(--accent);
  }
  .edit-site-icon > :global(svg) {
    color: var(--muted);
  }
  .editor-tools {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .editor-tools .inserter-toggle {
    display: flex;
    gap: 6px;
    color: var(--muted);
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 8px;
    width: auto;
    height: 36px;
    padding: 0 10px;
    margin-right: 6px;
  }
  .editor-tools .inserter-toggle.active {
    color: var(--accent);
    background: var(--mint);
    border-color: var(--accent);
  }
  .tool-label {
    font-size: 12px;
    font-weight: 500;
  }
  .editor-tools > .icon-btn:not(.inserter-toggle) {
    width: 30px;
    height: 34px;
  }
  .editor-tools :global(svg) {
    width: 17px;
    height: 17px;
    stroke-width: 1.7;
  }
  .editor-document-title {
    flex: 1;
    min-width: 0;
    max-width: 440px;
    text-align: left;
    padding: 8px 14px;
    border: 0;
    background: none;
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
  }
  .editor-document-title > span {
    font-weight: 400;
    color: var(--muted);
    font-size: 12px;
  }
  .editor-actions {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 0 0 8px;
    margin-left: auto;
  }
  .save-draft {
    padding: 8px 11px;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
    border: 1px solid transparent;
    border-radius: 7px;
    white-space: nowrap;
    min-height: 36px;
  }
  .save-draft:hover {
    background: var(--hover);
  }
  .saved-indicator {
    font-size: 12px;
    color: var(--muted);
  }
  .editor-actions .icon-btn {
    color: var(--muted);
    width: 34px;
    height: 36px;
  }
  .editor-actions :global(svg) {
    width: 17px;
    height: 17px;
  }
  .editor-actions .preview-toggle {
    width: auto;
    padding: 0 9px;
    gap: 7px;
  }
  .preview-label {
    font-size: 12px;
  }
  .publish-button {
    min-height: 36px;
    padding: 8px 16px;
    font-size: 12px;
  }
  .editor-dropdown {
    position: relative;
  }
  .editor-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 12px);
    width: 245px;
    max-height: 80dvh;
    overflow: auto;
    border: 1px solid var(--border);
    background: var(--elevated);
    border-radius: 12px;
    box-shadow: 0 12px 35px #252b2418;
    padding: 7px;
    z-index: 60;
  }
  .editor-menu button,
  .editor-menu a {
    display: block;
    width: 100%;
    text-align: left;
    border: 0;
    background: none;
    padding: 10px 12px;
    font-size: 12px;
    color: var(--ink);
    border-radius: 7px;
  }
  .editor-menu button:hover,
  .editor-menu a:hover {
    background: var(--hover);
    color: var(--accent);
  }
  .editor-menu button.checked {
    color: var(--accent);
    background: var(--mint);
  }
  .editor-menu h3 {
    font-size: 10px;
    font-weight: 500;
    color: var(--muted);
    padding: 10px 12px 5px;
    margin: 0;
    letter-spacing: 0;
  }
  .editor-menu hr {
    border: 0;
    border-top: 1px solid var(--border);
    margin: 8px;
  }
  .vertical-dots {
    font-size: 24px;
    line-height: 1;
  }
  .edit-body {
    display: flex;
    min-height: 0;
    flex: 1;
    position: relative;
    background: var(--background);
  }
  .editor-canvas {
    position: relative;
    flex: 1;
    overflow: auto;
    min-width: 0;
    background: var(--background);
    padding: 28px 24px;
  }
  .visual-editor {
    max-width: 920px;
    margin: 0 auto;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    min-height: calc(100% - 1px);
    box-shadow: 0 5px 20px #3c402b04;
  }
  .writing-surface {
    position: relative;
    max-width: 850px;
    margin: auto;
    padding: 54px 54px 65px;
    min-height: 100%;
  }
  .writing-surface .title-input {
    font:
      400 43px/1.18 Georgia,
      serif;
    letter-spacing: -1.2px;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    background: none;
    color: var(--ink);
    padding: 0;
    margin: 0 0 37px;
    width: 100%;
    min-height: 60px;
    field-sizing: content;
    resize: none;
    overflow: hidden;
    outline: none;
  }
  .writing-surface .title-input::placeholder {
    color: var(--muted);
    opacity: 1;
  }
  .writing-surface .title-input:focus {
    outline: 2px solid var(--accent);
    outline-offset: 7px;
    box-shadow: none;
  }
  .tiptap-host :global(.tiptap) {
    min-height: 280px;
    outline: none;
    font-family: Georgia, serif;
    font-size: 19px;
    line-height: 1.8;
    color: var(--ink);
  }
  .tiptap-host :global(.tiptap:focus-visible) {
    outline: 1px solid var(--accent);
    outline-offset: 9px;
  }
  .tiptap-host :global(.tiptap > *) {
    position: relative;
    margin: 0 0 26px;
  }
  .tiptap-host :global(.tiptap > p) {
    min-height: 34px;
  }
  .tiptap-host :global(h2) {
    font:
      400 31px/1.3 Georgia,
      serif;
    color: var(--ink);
    letter-spacing: -0.6px;
  }
  .tiptap-host :global(h3) {
    font:
      400 25px/1.3 Georgia,
      serif;
    color: var(--ink);
  }
  .tiptap-host :global(blockquote) {
    border-left: 2px solid var(--muted);
    padding-left: 24px;
    margin-left: 0;
    color: var(--muted);
    font-style: italic;
  }
  .tiptap-host :global(pre) {
    padding: 20px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    border-radius: 9px;
    font: 13px/1.7 monospace;
    white-space: pre-wrap;
    color: var(--ink);
  }
  .tiptap-host :global(img) {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
  }
  .tiptap-host :global(p.is-editor-empty:first-child:before) {
    content: attr(data-placeholder);
    float: left;
    color: var(--muted);
    pointer-events: none;
    height: 0;
    font-size: 17px;
  }
  .tiptap-host :global(.ProseMirror-selectednode) {
    outline: 2px solid var(--accent);
    outline-offset: 5px;
    border-radius: 5px;
  }
  .tiptap-host :global(.zp-embed) {
    position: relative;
    border: 1px dashed var(--border);
    border-radius: 9px;
    padding: 18px;
    margin-block: 22px;
    min-height: 70px;
    font-family: inherit;
  }
  .tiptap-host :global(.embed-edit) {
    display: block;
    margin: 14px 0 0;
    font-family: inherit;
  }
  .tiptap-host :global(.zp-embed img) {
    width: 100%;
    height: auto;
  }
  .append-block {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 1px dashed var(--border);
    background: var(--surface-soft);
    color: var(--muted);
    border-radius: 7px;
    margin: 14px 0 0 auto;
  }
  .append-block:hover {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--mint);
  }
  .block-toolbar {
    position: sticky;
    top: 4px;
    display: flex;
    align-items: center;
    gap: 2px;
    background: var(--elevated);
    border: 1px solid var(--border);
    border-radius: 9px;
    margin: 0 0 23px;
    width: max-content;
    max-width: 100%;
    z-index: 10;
    overflow-x: auto;
    box-shadow: 0 4px 14px #2a38131a;
    font-family: inherit;
    padding: 3px;
  }
  .block-toolbar.floating {
    top: 12px;
  }
  .block-toolbar select {
    border: 0;
    font-size: 11px;
    width: 95px;
    min-height: 35px;
    padding: 5px 7px;
    background: transparent;
    box-shadow: none;
    color: var(--muted);
  }
  .block-toolbar .icon-btn {
    width: 30px;
    height: 35px;
    color: var(--muted);
    border-radius: 6px;
  }
  .block-toolbar :global(svg) {
    width: 16px;
    height: 16px;
  }
  .block-toolbar button[aria-pressed='true'] {
    color: var(--accent);
    background: var(--mint);
  }
  .tool-separator {
    width: 1px;
    height: 21px;
    background: var(--border);
    margin: 0 3px;
  }
  .editor-left {
    width: 260px;
    flex-shrink: 0;
    overflow: auto;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    z-index: 25;
    margin: 20px 0 20px 20px;
    box-shadow: 0 2px 3px #35432703;
  }
  .editor-left > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 59px;
    border-bottom: 1px solid var(--border);
    padding: 0 14px;
  }
  .editor-left > header > strong {
    font-size: 12px;
    font-weight: 550;
    color: var(--ink);
  }
  .inserter-search {
    padding: 16px;
  }
  .inserter-search input {
    min-height: 37px;
    background: var(--field);
    border-color: var(--border);
    font-size: 12px;
  }
  .block-group-title {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--muted);
    padding: 14px 18px 8px;
    margin: 0;
  }
  .block-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    padding: 0 10px 12px;
  }
  .block-grid button {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 11px;
    padding: 17px 4px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    font-size: 12px;
    color: var(--muted);
  }
  .block-grid button:hover {
    background: var(--mint);
    border-color: var(--border);
    color: var(--accent);
  }
  .block-grid :global(svg) {
    width: 22px;
    height: 22px;
    stroke-width: 1.6;
  }
  .left-tabs {
    display: flex;
    align-self: stretch;
    gap: 4px;
  }
  .left-tabs button {
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    font-size: 11px;
    color: var(--muted);
    padding: 0 8px;
  }
  .left-tabs button.active {
    border-color: var(--accent);
    color: var(--accent);
  }
  .list-view {
    padding: 10px;
  }
  .list-view button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 12px 9px;
    border: 1px solid transparent;
    background: none;
    border-radius: 7px;
    font-size: 12px;
    color: var(--muted);
    text-align: left;
  }
  .list-view button.selected {
    background: var(--mint);
    border-color: var(--border);
    color: var(--accent);
  }
  .list-view button:not(.selected):hover {
    background: var(--hover);
  }
  .list-view small {
    max-width: 65px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
    font-size: 11px;
  }
  .document-outline {
    padding: 20px;
  }
  .document-outline dl {
    display: flex;
    justify-content: space-between;
    margin: 0 0 28px;
  }
  .document-outline dl div {
    display: flex;
    flex-direction: column-reverse;
    gap: 6px;
  }
  .document-outline dt {
    color: var(--muted);
    font-size: 12px;
  }
  .document-outline dd {
    margin: 0;
    font-size: 24px;
    color: var(--ink);
  }
  .document-outline h3 {
    font-size: 12px;
    color: var(--muted);
  }
  .document-outline > button {
    display: block;
    background: none;
    border: 0;
    padding: 11px;
    color: var(--accent);
    font-size: 12px;
    text-align: left;
  }
  .editor-inspector {
    flex-shrink: 0;
    width: 300px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: auto;
    z-index: 25;
    margin: 20px 20px 20px 0;
  }
  .inspector-tabs {
    display: flex;
    align-items: center;
    height: 58px;
    border-bottom: 1px solid var(--border);
    padding: 0 10px;
  }
  .inspector-tabs > button:not(.icon-btn) {
    height: 100%;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    font-size: 12px;
    font-weight: 500;
    padding: 0 16px;
    color: var(--muted);
  }
  .inspector-tabs > button.active:not(.icon-btn) {
    border-color: var(--accent);
    color: var(--accent);
  }
  .inspector-tabs > .icon-btn {
    margin-left: auto;
    width: 28px;
    height: 32px;
    color: var(--muted);
  }
  .inspector-section {
    padding: 23px 21px;
    border-bottom: 1px solid var(--border);
  }
  .inspector-section h2 {
    font-size: 12px;
    font-weight: 550;
    display: flex;
    align-items: center;
    gap: 9px;
    overflow-wrap: anywhere;
    margin: 0 0 20px;
    color: var(--ink);
  }
  .inspector-section h2 :global(svg) {
    width: 15px;
    height: 15px;
    color: var(--muted);
  }
  .inspector-section p {
    font-size: 12px;
    color: var(--muted);
  }
  .featured-image-button {
    display: block;
    width: 100%;
    min-height: 49px;
    background: var(--surface-soft);
    border: 1px dashed var(--border);
    border-radius: 8px;
    font-size: 12px;
    color: var(--muted);
    padding: 10px;
    margin-bottom: 16px;
  }
  .featured-image-button:hover {
    border-color: var(--accent);
    background: var(--mint);
    color: var(--accent);
  }
  .featured-image-button img {
    width: 100%;
    max-height: 150px;
    object-fit: cover;
    display: block;
    border-radius: 6px;
  }
  .excerpt-panel {
    margin: 17px 0;
  }
  .excerpt-panel summary {
    color: var(--muted);
    cursor: pointer;
    font-size: 12px;
  }
  .excerpt-panel label {
    margin-top: 13px;
    font-size: 11px;
    color: var(--muted);
  }
  .last-edited {
    margin: 22px 0;
  }
  .document-meta {
    display: grid;
    gap: 19px;
  }
  .document-meta > label,
  .meta-row,
  .revision-link {
    display: grid;
    grid-template-columns: 65px minmax(0, 1fr);
    gap: 10px;
    align-items: center;
    font-size: 12px;
    font-weight: 400;
    color: var(--muted);
  }
  .document-meta input,
  .document-meta select {
    min-height: 31px;
    font-size: 12px;
    background: var(--field);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 5px 7px;
    color: var(--muted);
  }
  .document-meta .full-meta {
    display: flex;
  }
  .permalink {
    font-size: 12px;
    overflow-wrap: anywhere;
    color: var(--muted);
  }
  .revision-link {
    padding: 0;
    text-align: left;
    border: 0;
    background: none;
  }
  .revision-link > span:last-child {
    color: var(--accent);
  }
  .trash-button {
    width: 100%;
    margin-top: 24px;
    color: var(--danger);
    border-color: var(--border);
    background: transparent;
    font-size: 11px;
    min-height: 35px;
    box-shadow: none;
  }
  .inspector-accordion {
    border-bottom: 1px solid var(--border);
  }
  .inspector-accordion:last-child {
    border: 0;
  }
  .inspector-accordion summary {
    padding: 18px 21px;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    color: var(--muted);
  }
  .inspector-accordion > div {
    padding: 0 21px 22px;
    display: grid;
    gap: 17px;
  }
  .inspector-accordion p {
    margin: 0;
    font-size: 12px;
    color: var(--muted);
  }
  .inspector-accordion input,
  .inspector-accordion textarea {
    font-size: 12px;
    border-color: var(--border);
    border-radius: 7px;
    color: var(--muted);
  }
  .category-choices .check-label {
    font-size: 12px;
    color: var(--muted);
  }
  .category-choices > a {
    font-size: 10px;
    color: var(--accent);
  }
  .editor-statusbar {
    display: flex;
    align-items: center;
    gap: 20px;
    justify-content: space-between;
    flex-shrink: 0;
    height: 34px;
    padding: 0 22px;
    border-top: 1px solid var(--border);
    font-size: 11px;
    color: var(--muted);
    background: var(--surface);
  }
  .editor-statusbar > span:first-child {
    color: var(--muted);
    margin-right: auto;
  }
  .editor-statusbar > span:first-child > span {
    padding: 0 10px;
    color: var(--muted);
  }
  .prepublish-actions {
    display: flex;
    justify-content: space-between;
    padding: 20px;
    border-bottom: 1px solid var(--border);
  }
  .publish-panel h2 {
    font-size: 18px;
    font-family: Georgia, serif;
    color: var(--ink);
    letter-spacing: -0.4px;
  }
  .publish-summary {
    display: grid;
    grid-template-columns: 1fr 1fr;
    row-gap: 22px;
    font-size: 12px;
    margin: 28px 0;
    color: var(--muted);
  }
  .publish-summary dd {
    margin: 0;
  }
  .custom-fields-metabox {
    max-width: 920px;
    margin: 24px auto 0;
    border: 1px solid var(--border);
    padding: 26px;
    border-radius: 12px;
    background: var(--field);
  }
  .custom-fields-metabox > h2 {
    font-size: 14px;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
    padding-bottom: 17px;
  }
  .slash-menu {
    border: 1px solid var(--border);
    background: var(--elevated);
    border-radius: 10px;
    box-shadow: 0 10px 25px #3b48271c;
    max-height: 300px;
    overflow: auto;
    position: absolute;
    left: 54px;
    width: 240px;
    z-index: 30;
    padding: 5px;
  }
  .slash-menu button {
    display: flex;
    gap: 12px;
    align-items: center;
    background: none;
    border: 0;
    border-radius: 6px;
    width: 100%;
    padding: 12px;
    text-align: left;
    color: var(--muted);
    font-size: 12px;
  }
  .slash-menu button:hover {
    background: var(--mint);
    color: var(--accent);
  }
  .link-popover {
    display: flex;
    align-items: end;
    gap: 8px;
    background: var(--elevated);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 16px;
    margin-bottom: 20px;
    flex-wrap: wrap;
    box-shadow: 0 4px 12px #3b48270c;
  }
  .link-popover label {
    flex: 1;
    font-size: 12px;
  }
  .code-hidden {
    display: none;
  }
  .code-editor {
    padding: 28px;
    max-width: 1000px;
    margin: auto;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
  }
  .code-editor > div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }
  .code-editor h2 {
    font-size: 17px;
    color: var(--ink);
    margin: 0;
  }
  .code-editor label {
    margin-bottom: 24px;
    font-size: 12px;
    color: var(--muted);
  }
  .code-editor textarea {
    font-family: monospace;
    font-size: 13px;
    background: var(--hover);
    border-color: var(--border);
  }
  .spotlight .tiptap-host :global(.tiptap > *:not(:focus-within):not(.ProseMirror-selectednode)) {
    opacity: 0.55;
  }
  .spotlight .tiptap-host :global(.tiptap:focus > *) {
    opacity: 1;
  }
  .distraction .editor-left,
  .distraction .editor-inspector,
  .distraction .editor-statusbar {
    display: none;
  }
  .distraction .edit-header {
    opacity: 0.25;
  }
  .distraction .edit-header:hover,
  .distraction .edit-header:focus-within {
    opacity: 1;
  }
  .preview-modal {
    width: 100%;
    height: 94dvh;
    background: var(--background);
    display: flex;
    flex-direction: column;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid var(--border);
    box-shadow: 0 25px 60px #2c352424;
  }
  .preview-modal > header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 20px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    color: var(--ink);
  }
  .preview-scroll {
    overflow: hidden;
    min-height: 0;
    flex: 1;
    padding: 30px;
  }
  .preview-page {
    background: white;
    margin: auto;
    padding: 0;
    height: 100%;
    min-height: 0;
    color: var(--theme-text, #272b27);
    font-family: var(--theme-font, inherit);
    border: 1px solid #e3e5d8;
    border-radius: 8px;
  }
  .revision {
    display: flex;
    gap: 20px;
    justify-content: space-between;
    align-items: center;
    padding: 17px 0;
    border-bottom: 1px solid var(--border);
  }
  .shortcuts-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }
  .shortcuts-list dd {
    margin: 0;
    color: var(--muted);
  }
  .mobile-only {
    display: none;
  }
  :global(.editor-route.fullscreen) .editor-shell {
    height: 100dvh;
  }
  @media (max-width: 1250px) {
    .editor-document-title {
      max-width: 230px;
    }
    .editor-tools {
      gap: 1px;
    }
    .editor-actions {
      gap: 3px;
    }
    .editor-left {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      margin: 18px;
      box-shadow: 0 5px 25px #3b482714;
    }
    .editor-canvas {
      padding: 22px 18px;
    }
    .writing-surface {
      padding: 45px 36px;
    }
    .tool-label {
      display: none;
    }
    .editor-tools .inserter-toggle {
      padding: 0;
      width: 34px;
    }
    .edit-site-icon {
      padding-right: 14px;
      font-size: 16px;
    }
    .editor-actions .preview-toggle {
      padding-inline: 6px;
    }
  }
  @media (max-width: 1000px) {
    .editor-document-title {
      display: none;
    }
    .editor-actions {
      margin-left: auto;
    }
    .writing-surface {
      padding: 40px 30px;
    }
    .writing-surface .title-input {
      font-size: 37px;
    }
    .preview-label {
      display: none;
    }
    .editor-actions .preview-toggle {
      width: 34px;
    }
  }
  @media (max-width: 782px) {
    .fullscreen-toggle {
      display: none;
    }
    .editor-shell {
      height: calc(100dvh - 64px);
    }
    .edit-header {
      height: 64px;
      padding: 0 10px;
      gap: 3px;
    }
    .edit-site-icon {
      width: 44px;
      min-width: 44px;
      height: 44px;
      margin-right: 4px;
      padding: 0;
      border: 0;
    }
    .edit-site-icon > span {
      display: none;
    }
    .editor-tools {
      gap: 0;
    }
    .editor-tools > .icon-btn:not(.inserter-toggle) {
      width: 44px;
      min-width: 44px;
      min-height: 44px;
    }
    .editor-tools > .icon-btn:nth-child(2),
    .editor-tools > .icon-btn:nth-child(3) {
      display: none;
    }
    .editor-tools .inserter-toggle {
      width: 44px;
      min-width: 44px;
      min-height: 44px;
      margin-right: 0;
    }
    .editor-actions {
      gap: 0;
      padding: 0;
    }
    .editor-actions > .save-draft {
      display: none;
    }
    .editor-actions .icon-btn {
      min-width: 44px;
      width: 44px;
      min-height: 44px;
    }
    .publish-button {
      font-size: 11px;
      padding: 0 12px;
      min-height: 44px;
      margin-inline: 3px;
    }
    .mobile-only {
      display: block;
    }
    .editor-left {
      max-width: 85vw;
      margin: 12px;
    }
    .editor-inspector {
      position: absolute;
      right: 0;
      top: 0;
      bottom: 0;
      max-width: calc(100vw - 32px);
      margin: 12px;
      box-shadow: 0 5px 25px #3b482714;
    }
    .editor-canvas {
      padding: 18px 12px;
    }
    .visual-editor {
      border-radius: 10px;
    }
    .writing-surface {
      padding: 32px 24px 55px;
    }
    .writing-surface .title-input {
      font-size: 34px;
      margin-bottom: 27px;
      min-height: 44px;
    }
    .tiptap-host :global(.tiptap) {
      font-size: 18px;
      min-height: 260px;
    }
    .block-toolbar {
      max-width: 100%;
      overflow-x: auto;
      padding: 2px;
    }
    .block-toolbar .icon-btn {
      min-width: 44px;
      min-height: 44px;
    }
    .block-toolbar select {
      width: 83px;
      font-size: 11px;
      min-height: 44px;
    }
    .editor-statusbar {
      height: 32px;
      padding-inline: 16px;
    }
    .editor-statusbar > span:nth-child(2) {
      display: none;
    }
    .preview-scroll {
      padding: 12px;
    }
    .preview-page {
      padding: 0;
    }
    .revision {
      flex-wrap: wrap;
    }
    .code-editor {
      padding: 20px;
    }
    .custom-fields-metabox {
      margin: 18px 0 0;
      padding: 20px;
    }
    .slash-menu {
      left: 24px;
      max-width: calc(100% - 48px);
    }
    .document-meta input,
    .document-meta select {
      font-size: 14px;
      min-height: 44px;
    }
  }
  @media (max-width: 360px) {
    .editor-actions .preview-toggle {
      display: none;
    }
  }
</style>
