<script lang="ts">
  import { onMount } from 'svelte';
  import { Editor } from '@tiptap/core';
  import StarterKit from '@tiptap/starter-kit';
  import Icon from './Icon.svelte';
  let {
    value,
    label,
    onchange,
  }: { value: unknown; label: string; onchange: (value: unknown) => void } = $props();
  let host = $state<HTMLDivElement>(),
    editor: Editor | undefined;
  onMount(() => {
    if (!host) return;
    editor = new Editor({
      element: host,
      extensions: [StarterKit],
      content: (value as any) || { type: 'doc', content: [{ type: 'paragraph' }] },
      editorProps: {
        attributes: { 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' },
      },
      onUpdate: ({ editor }) => onchange(editor.getJSON()),
    });
    return () => editor?.destroy();
  });
</script>

<div class="rich-field">
  <div class="rich-tools">
    <button
      type="button"
      class="icon-btn"
      aria-label={`Bold in ${label}`}
      onclick={() => editor?.chain().focus().toggleBold().run()}
    >
      <Icon name="bold" size={16} />
    </button><button
      type="button"
      class="icon-btn"
      aria-label={`Italic in ${label}`}
      onclick={() => editor?.chain().focus().toggleItalic().run()}
    >
      <Icon name="italic" size={16} />
    </button><button
      type="button"
      class="icon-btn"
      aria-label={`List in ${label}`}
      onclick={() => editor?.chain().focus().toggleBulletList().run()}
    >
      <Icon name="list" size={16} />
    </button>
  </div>
  <div bind:this={host}></div>
</div>

<style>
  .rich-field {
    border: 1px solid var(--border);
    border-radius: 7px;
    overflow: hidden;
    background: var(--field);
  }
  .rich-tools {
    display: flex;
    gap: 5px;
    padding: 6px 9px;
    background: var(--surface-soft);
    border-bottom: 1px solid var(--border);
  }
  .rich-field :global(.tiptap) {
    min-height: 130px;
    padding: 16px;
    outline: none;
    font-size: 1rem;
    line-height: 1.8;
  }
  .rich-field :global(.tiptap p) {
    margin: 0 0 0.75rem;
  }
</style>
