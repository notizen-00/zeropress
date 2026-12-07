<script lang="ts">
  import { Editor } from '@tiptap/core';
  import StarterKit from '@tiptap/starter-kit';
  import Image from '@tiptap/extension-image';
  import { coreBlockRegistry, legacyBlockProps, type Block } from '@zeropress/shared';
  import MediaPicker from './MediaPicker.svelte';

  let { block, matches, modified, onpatch }: {
    block:Block; matches:(name:string)=>boolean; modified:boolean;
    onpatch:(block:Block,field?:string)=>void;
  }=$props();
  let picker=$state(''),error=$state(''),editor=$state<Editor>(),revision=$state(0);
  const defaults:Record<string,unknown>=$derived(block.type==='core/hero'?coreBlockRegistry['core/hero'].defaults:{});
  function visible(title:string, keys:string[]) {
    return matches(title+' '+keys.join(' ')) && (!modified||keys.some(key=>block.props[key]!==undefined && JSON.stringify(block.props[key])!==JSON.stringify(defaults[key])));
  }
  function patch(values:Record<string,unknown>) {
    const props={...block.props,...values};
    const result=(block.type==='core/hero'?coreBlockRegistry['core/hero'].props:legacyBlockProps.Hero).safeParse(props);
    if(!result.success){error=result.error.issues[0]?.message||'Check the Hero settings.';return;}
    error='';onpatch({...block,props:result.data},'hero:'+Object.keys(values).join(','));
  }
  function body() {
    return block.props.body || {type:'doc',content:[{type:'paragraph',...(block.props.description?{content:[{type:'text',text:block.props.description}]}:{})}]};
  }
  function rich(element:HTMLElement) {
    const instance=new Editor({element,extensions:[StarterKit.configure({link:{openOnClick:false},trailingNode:false}),Image],content:$state.snapshot(body()),
      editorProps:{attributes:{'aria-label':'Hero body','role':'textbox','aria-multiline':'true'}},
      onUpdate:({editor})=>patch({body:editor.getJSON()}),onTransaction:()=>revision++});
    editor=instance;
    $effect(()=>{const content=body();if(JSON.stringify(content)!==JSON.stringify(instance.getJSON()))instance.commands.setContent($state.snapshot(content),{emitUpdate:false});});
    return {destroy(){instance.destroy();editor=undefined;}};
  }
  const active=$derived.by(()=>{revision;return {bold:editor?.isActive('bold'),italic:editor?.isActive('italic'),bullet:editor?.isActive('bulletList'),ordered:editor?.isActive('orderedList'),undo:editor?.can().undo(),redo:editor?.can().redo()};});
</script>

{#if visible('Text Title Subtitle Button Body',['title','subtitle','label','secondaryLabel','body','description'])}
  <details open><summary>Text</summary>
    {#each [{key:'title',label:'Title',max:block.type==='Hero'?200:500},{key:'subtitle',label:'Subtitle',max:500},{key:'label',label:'Button #1',max:block.type==='Hero'?100:500},{key:'secondaryLabel',label:'Button #2',max:500}] as field}
      <label>{field.label}<input value={block.props[field.key]||''} maxlength={field.max} onchange={e=>patch({[field.key]:e.currentTarget.value})}/></label>
    {/each}
    <span class="body-label">Body</span>
    <div class="toolbar" role="group" aria-label="Hero body formatting">
      <button type="button" onclick={()=>picker='body'}>Add Media</button>
      <button type="button" aria-label="Bold" aria-pressed={!!active.bold} onclick={()=>editor?.chain().focus().toggleBold().run()}><b>B</b></button>
      <button type="button" aria-label="Italic" aria-pressed={!!active.italic} onclick={()=>editor?.chain().focus().toggleItalic().run()}><i>I</i></button>
      <button type="button" aria-label="Bullet list" aria-pressed={!!active.bullet} onclick={()=>editor?.chain().focus().toggleBulletList().run()}>• List</button>
      <button type="button" aria-label="Numbered list" aria-pressed={!!active.ordered} onclick={()=>editor?.chain().focus().toggleOrderedList().run()}>1. List</button>
      <button type="button" aria-label="Undo body edit" disabled={!active.undo} onclick={()=>editor?.chain().focus().undo().run()}>↶</button>
      <button type="button" aria-label="Redo body edit" disabled={!active.redo} onclick={()=>editor?.chain().focus().redo().run()}>↷</button>
    </div>
    <div class="rich" use:rich></div>
  </details>
{/if}
{#if visible('Images Logo Image Header Image',['logo','logoAlt','image','imageAlt'])}
  <details><summary>Images</summary>
    {#each [{key:'logo',alt:'logoAlt',label:'Logo Image'},{key:'image',alt:'imageAlt',label:'Header Image'}] as field}
      <label>{field.label} URL<input value={block.props[field.key]||''} onchange={e=>patch({[field.key]:e.currentTarget.value.trim()})}/></label>
      <button class="add-image" type="button" onclick={()=>picker=field.key}>+ {block.props[field.key]?'Replace':'Add'} {field.label}</button>
      {#if block.props[field.key]}<button type="button" onclick={()=>patch({[field.key]:'',[field.alt]:''})}>Remove {field.label}</button>{/if}
      <label>{field.label} alt text<input value={block.props[field.alt]||''} maxlength="500" onchange={e=>patch({[field.alt]:e.currentTarget.value})}/></label>
    {/each}
  </details>
{/if}
{#if visible('Link Button URL',['href','url','secondaryHref'])}
  <details><summary>Link</summary>
    <label>Button #1 URL<input value={block.props.href||block.props.url||''} placeholder="/contact/" onchange={e=>patch({[block.type==='Hero'?'url':'href']:e.currentTarget.value.trim()})}/></label>
    <label>Button #2 URL<input value={block.props.secondaryHref||''} placeholder="#features" onchange={e=>patch({secondaryHref:e.currentTarget.value.trim()})}/></label>
  </details>
{/if}
{#if visible('Elements Scroll Down Icon',['showScrollIcon','scrollTarget'])}
  <details><summary>Scroll Down Icon</summary>
    <label class="check"><input type="checkbox" checked={!!block.props.showScrollIcon} onchange={e=>patch({showScrollIcon:e.currentTarget.checked})}/> Show Scroll Down Icon</label>
    {#if block.props.showScrollIcon}<label>Scroll target<input value={block.props.scrollTarget||''} placeholder="Next section or #section-id" onchange={e=>patch({scrollTarget:e.currentTarget.value.trim()})}/></label>{/if}
  </details>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
{#if picker}<MediaPicker onclose={()=>picker=''} onselect={(url,alt)=>{
  if(picker==='body')editor?.chain().focus().setImage({src:url,alt:alt||''}).run();
  else patch({[picker]:url,[picker==='logo'?'logoAlt':'imageAlt']:alt||''});
  picker='';
}}/>{/if}

<style>
  details{margin-inline:-16px;border-bottom:1px solid var(--border);padding:0 16px}details[open]{padding-bottom:16px}
  summary{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;font-weight:650;min-height:45px;list-style:none}summary::-webkit-details-marker{display:none}summary::before{content:'';border:4px solid transparent;border-left-color:currentColor;border-right-width:0}details[open]>summary{color:var(--accent)}details[open]>summary::before{transform:rotate(90deg)}
  label{display:grid;gap:6px;margin:8px 0;font-size:12px}input{width:100%;min-width:0}.check{display:flex;align-items:center}.check input{width:auto}
  button{font:inherit;cursor:pointer;padding:7px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--ink)}
  button:hover{background:var(--surface-soft)}button:disabled{opacity:.5;cursor:not-allowed}button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  .add-image{width:100%;min-height:72px;color:var(--accent)}.body-label{font-size:12px}.toolbar{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}
  .toolbar button{min-width:44px;min-height:44px;font-size:12px}.toolbar button[aria-pressed=true]{background:var(--accent);color:var(--surface)}
  .rich{border:1px solid var(--border);padding:10px;font-size:13px;margin-top:5px}.rich :global(.tiptap){min-height:150px;outline:none}.rich :global(img){max-width:100%;height:auto}
  .rich:focus-within{outline:2px solid var(--accent);outline-offset:2px}p[role=alert]{color:var(--danger,#b42318);font-size:12px}
</style>
