<script lang="ts">
  import {coreBlockRegistry,type CoreBlockType} from '@zeropress/shared';
  import type {BuilderDocument} from '@zeropress/shared/builder';
  import Icon from './Icon.svelte';

  let {catalog,library,oninsert,onrow,onreuse,onclose}:{
    catalog:[string,(typeof coreBlockRegistry)[CoreBlockType]][];
    library:{name:string;doc:BuilderDocument}[];
    oninsert:(type:CoreBlockType)=>void;onrow:(columns:number)=>void;
    onreuse:(doc:BuilderDocument)=>void;onclose:()=>void;
  }=$props();
  let tab=$state('New Module'),search=$state(''),category=$state('All');
  const icons:Record<string,string>={
    paragraph:'list',heading:'heading',list:'ordered',quote:'quote',code:'code',
    image:'media',gallery:'imageplus',video:'play',audio:'activity',file:'file',embed:'link',
    container:'template',group:'layers',row:'divider',columns:'template',grid:'dashboard',
    button:'external',separator:'divider',spacer:'maximize',accordion:'list',search:'search',
    faq:'help',testimonials:'comments',pricing:'list',cta:'up',hero:'template',table:'dashboard',
  };
  const results=$derived(catalog.filter(([,v])=>(category==='All'||category===v.category)&&v.title.toLowerCase().includes(search.trim().toLowerCase())));
  function open(dialog:HTMLDialogElement){
    dialog.showModal();
    dialog.querySelector('input')?.focus();
  }
</script>

<dialog use:open oncancel={onclose} aria-labelledby="insert-title">
  <div class="heading"><h2 id="insert-title">Insert Module Or Row</h2><button class="close" aria-label="Close insert dialog" onclick={onclose}><Icon name="close" size={16}/></button></div>
  <div class="insert-tabs">{#each ['New Module','New Row','Add From Library'] as name}<button aria-pressed={name===tab} onclick={()=>tab=name}>{name}</button>{/each}</div>
  <div class="choices">
    {#if tab==='New Module'}
      <div class="filters"><label><Icon name="search" size={14}/><input aria-label="Search modules" placeholder="Search for a module" bind:value={search}/></label>
      <select aria-label="Module category" bind:value={category}>{#each ['All',...new Set(catalog.map(([,v])=>v.category))] as c}<option>{c}</option>{/each}</select></div>
      <div class="grid">{#each results as [type,v]}<button onclick={()=>oninsert(type as CoreBlockType)}><Icon name={icons[type.slice(5)]||'file'} size={21}/>{v.title}</button>{/each}</div>
      {#if !results.length}<p>No matching modules.</p>{/if}
    {:else if tab==='New Row'}
      <div class="rows">{#each [1,2,3,4] as n}<button aria-label={'Insert row with '+n+' columns'} onclick={()=>onrow(n)}><span class="diagram">{#each Array(n) as _}<i></i>{/each}</span>{n} {n===1?'column':'columns'}</button>{/each}</div>
    {:else}
      {#each library as item}<button class="saved" onclick={()=>onreuse(item.doc)}><Icon name="layers" size={16}/>{item.name}</button>{:else}<p>Save a module or section to your library to use it here.</p>{/each}
    {/if}
  </div>
</dialog>

<style>
  dialog{position:fixed;inset:72px 24px auto auto;margin:0;width:450px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 88px);padding:0;color:var(--ink);background:var(--surface);border:1px solid var(--border);border-radius:5px;box-shadow:0 8px 32px #17223830;font-size:13px}
  dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:transparent}
  .heading,.insert-tabs,.filters{display:flex;align-items:center}.heading{padding:9px 13px;justify-content:space-between}.heading h2{font-size:14px;margin:0}
  button{background:transparent;color:inherit;border:0;border-radius:3px;font:inherit;cursor:pointer}button:hover{background:var(--surface-soft)}button:active{filter:brightness(.9)}
  .close{width:28px;height:28px}.insert-tabs{border-block:1px solid var(--border)}.insert-tabs button{min-height:40px;padding:0 10px;font-weight:600;color:var(--muted)}.insert-tabs button[aria-pressed=true]{box-shadow:inset 0 -3px var(--accent);color:var(--accent)}
  .choices{overflow:auto;padding:14px}.filters{gap:6px}.filters label{flex:1;min-width:0;position:relative}.filters :global(svg){position:absolute;left:8px;top:50%;transform:translateY(-50%);color:var(--muted)}
  .filters input,.filters select{min-height:30px;padding:4px 6px;width:100%;border-radius:3px}.filters input{padding-left:28px}.filters select{width:auto;max-width:32%;cursor:pointer}
  .grid,.rows{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:12px}.grid button,.rows button{min-height:74px;display:grid;place-content:center;justify-items:center;gap:8px;padding:5px;overflow-wrap:anywhere}
  .rows{grid-template-columns:repeat(2,1fr)}.diagram{display:flex;gap:3px;width:68px;height:20px}.diagram i{flex:1;background:#16805e;border-radius:2px}.saved{display:flex;align-items:center;gap:8px;padding:9px;width:100%}
  @media(max-width:680px){dialog{inset:85px 12px auto;max-height:calc(100dvh - 100px)}}
</style>
