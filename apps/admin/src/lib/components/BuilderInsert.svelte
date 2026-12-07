<script lang="ts">
  import {coreBlockRegistry,type CoreBlockType} from '@zeropress/shared';
  import type {BuilderDocument} from '@zeropress/shared/builder';
  import Icon from './Icon.svelte';

  let {catalog,library,oninsert,onrow,onreuse,onai,onclose,onexportrow,onimportpreset}:{
    catalog:[string,(typeof coreBlockRegistry)[CoreBlockType]][];
    library:{name:string;doc:BuilderDocument}[];
    oninsert:(type:CoreBlockType)=>void;onrow:(preset:string)=>void;
    onreuse:(doc:BuilderDocument)=>void;onai:(prompt:string)=>Promise<void>;onclose:()=>void;
    onexportrow:(preset:string)=>void;onimportpreset:(file?:File)=>void;
  }=$props();
  let aiPrompt=$state(''),aiBusy=$state(false),aiError=$state('');
  async function generate(){
    if(aiPrompt.trim().length<10){aiError='Describe the block you want in at least 10 characters.';return;}
    aiBusy=true;aiError='';
    try{await onai(aiPrompt.trim());}
    catch(error:any){aiError=error?.message||'Could not generate this block.';}
    finally{aiBusy=false;}
  }
  const rowPresets=[
    [2],[2,2],[3,3],[2,1],[1,2],[3,2],[2,3],[3,1],[1,3],[3,3,3],[4,4],[2,2,2],
  ];
  const columnPresets=[
    [2,2],[2,1],[1,2],[3,2],[2,3],[3,1],[1,3],[2,2,2],[3,3],[4,2],[2,4],[1,1,2],
  ];
  const presetGroups=[
    {title:'Flex',subtitle:'Multi-Row',kind:'flex-row',items:rowPresets},
    {title:'Flex',subtitle:'Multi-Column',kind:'flex-column',items:columnPresets},
    {title:'Grid',subtitle:'Multi-Row',kind:'grid-row',items:rowPresets},
    {title:'Grid',subtitle:'Multi-Column',kind:'grid-column',items:columnPresets},
  ];
  const presetKey=(kind:string,shape:number[])=>kind+':'+shape.join('-');
  let tab=$state('New Module'),search=$state(''),category=$state('All');
  const icons:Record<string,string>={
    paragraph:'list',heading:'heading',list:'ordered',quote:'quote',code:'code',
    image:'media',gallery:'imageplus',video:'play',audio:'activity',file:'file',embed:'link',
    container:'template',group:'layers',row:'divider',columns:'template',grid:'dashboard',
    button:'external',separator:'divider',spacer:'maximize',accordion:'list',search:'search',
    faq:'help', 'accordion-item':'list',testimonials:'comments',pricing:'list',cta:'up',hero:'template',table:'dashboard',
  };
  const results=$derived(catalog.filter(([,v])=>(category==='All'||category===v.category)&&v.title.toLowerCase().includes(search.trim().toLowerCase())));
  function open(dialog:HTMLDialogElement){
    dialog.showModal();
    dialog.querySelector('input')?.focus();
  }
</script>

<dialog use:open oncancel={onclose} aria-labelledby="insert-title">
  <div class="heading"><h2 id="insert-title">Insert Module Or Row</h2><button class="close" aria-label="Close insert dialog" onclick={onclose}><Icon name="close" size={16}/></button></div>
  <div class="insert-tabs">{#each ['New Module','New Row','Add From Library','AI Generator'] as name}<button aria-pressed={name===tab} onclick={()=>tab=name}>{name}</button>{/each}</div>
  <div class="choices">
    {#if tab==='New Module'}
      <div class="filters"><label><Icon name="search" size={14}/><input aria-label="Search modules" placeholder="Search for a module" bind:value={search}/></label>
      <select aria-label="Module category" bind:value={category}>{#each ['All',...new Set(catalog.map(([,v])=>v.category))] as c}<option>{c}</option>{/each}</select></div>
      <div class="grid">{#each results as [type,v]}<button onclick={()=>oninsert(type as CoreBlockType)}><Icon name={icons[type.slice(5)]||'file'} size={21}/>{v.title}</button>{/each}</div>
      {#if !results.length}<p>No matching modules.</p>{/if}
    {:else if tab==='New Row'}
      <div class="preset-import">
        <div><strong>Layout presets</strong><p>Insert a preset or export it as a portable .zplayout file.</p></div>
        <label class="import-button"><Icon name="upload" size={15}/> Import preset<input type="file" accept=".zplayout,.json,application/json" onchange={e=>{onimportpreset(e.currentTarget.files?.[0]);e.currentTarget.value="";}}/></label>
      </div>
      <div class="preset-list">
        {#each presetGroups as group}
          <section class="preset-group">
            <h3><span class:badge-grid={group.title==='Grid'}>{group.title}</span> {group.subtitle}</h3>
            <div class="preset-grid">
              {#each group.items as shape}
                {@const key=presetKey(group.kind,shape)}
                <div class="preset-tile">
                  <button class="insert-preset" type="button" aria-label={'Insert '+group.title+' '+group.subtitle+' layout '+shape.join(' by ')} onclick={()=>onrow(key)}>
                    <span class="layout-preview" class:layout-grid={group.title==='Grid'}>
                      {#each shape as count}<span class="preview-row">{#each Array(count) as _}<i></i>{/each}</span>{/each}
                    </span>
                  </button>
                  <button class="export-preset" type="button" title="Export preset" aria-label={'Export '+group.title+' '+group.subtitle+' '+shape.join(' by ')} onclick={()=>onexportrow(key)}><Icon name="download" size={14}/></button>
                </div>
              {/each}
            </div>
          </section>
        {/each}
      </div>
    {:else if tab==='Add From Library'}
      {#each library as item}<button class="saved" onclick={()=>onreuse(item.doc)}><Icon name="layers" size={16}/>{item.name}</button>{:else}<p>Save a module or section to your library to use it here.</p>{/each}
    {:else}
      <section class="ai-generator">
        <div class="ai-intro"><Icon name="sparkles" size={22}/><div><h3>Generate with AI</h3><p>Describe the component you need. ZeroPress will build it from registered Core Blocks.</p></div></div>
        <label for="ai-block-prompt">Describe your block</label>
        <textarea id="ai-block-prompt" bind:value={aiPrompt} rows="5" maxlength="4000" placeholder="Create a responsive feature card with an icon, title, short description and a button. Use a modern editorial style, subtle shadow, rounded corners and a hover effect."></textarea>
        <p class="ai-hint">AI uses the CMS block registry and theme tokens. Custom styling is compiled into scoped block CSS, so it remains editable and does not affect other modules.</p>
        {#if aiError}<p class="ai-error" role="alert">{aiError}</p>{/if}
        <button class="ai-submit" type="button" disabled={aiBusy||aiPrompt.trim().length<10} onclick={()=>void generate()}><Icon name={aiBusy?'clock':'sparkles'} size={16}/>{aiBusy?'Generating block…':'Generate block'}</button>
      </section>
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
  .ai-generator{display:grid;gap:10px}.ai-intro{display:flex;align-items:flex-start;gap:10px;padding:10px;border:1px solid var(--border);border-radius:5px;background:var(--surface-soft)}.ai-intro>svg{flex:none;color:var(--accent)}.ai-intro h3{margin:0 0 3px;font-size:14px;color:var(--ink)}.ai-intro p,.ai-hint{margin:0;color:var(--muted);font-size:12px;line-height:1.5}.ai-generator>label{font-weight:600}.ai-generator textarea{width:100%;min-height:112px;resize:vertical;padding:9px;border:1px solid var(--border);border-radius:4px;background:var(--field);color:var(--ink);font:inherit}.ai-submit{display:flex;align-items:center;justify-content:center;gap:8px;min-height:38px;background:var(--accent);color:white;border-color:var(--accent)}.ai-submit:disabled{opacity:.5;cursor:not-allowed}.ai-error{margin:0;color:#c33;font-size:12px}
  .preset-list{display:block;width:100%}
  .preset-group{display:block;padding:2px 0 14px;margin:0 0 14px;border-bottom:1px solid var(--border)}
  .preset-group:last-child{border-bottom:0;margin-bottom:0}
  .preset-group h3{display:flex;align-items:center;gap:5px;margin:0 0 10px;font-size:12px;font-weight:500;color:var(--muted)}
  .preset-group h3>span{display:inline-block;padding:1px 4px;border:1px solid #4776d7;border-radius:3px;color:#4776d7;line-height:1.2}
  .preset-group h3>span.badge-grid{border-color:#d18b3d;color:#d18b3d}
  .preset-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 12px;width:100%}
  .preset-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
  .preset-tile{display:flex;min-width:0;height:52px;border:1px solid var(--border);border-radius:3px;overflow:hidden;background:var(--surface)}
  .preset-tile button{border-radius:0}.preset-tile .insert-preset{display:flex;flex:1;min-width:0;align-items:stretch;padding:4px}
  .preset-tile .export-preset{display:grid;place-items:center;width:27px;flex:none;border-left:1px solid var(--border);color:var(--muted)}
  .preset-tile:hover,.preset-tile:focus-within{border-color:var(--accent);background:var(--surface-soft)}
  .preset-import{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;padding:10px;border:1px solid var(--border);border-radius:4px;background:var(--surface-soft)}
  .preset-import strong{font-size:12px}.preset-import p{margin:2px 0 0;color:var(--muted);font-size:11px}
  .import-button{position:relative;display:flex;align-items:center;gap:5px;flex:none;padding:7px 9px;border:1px solid var(--border);border-radius:4px;background:var(--surface);cursor:pointer;font-weight:600}
  .import-button input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
  .layout-preview{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0;min-height:0;width:100%;height:100%;overflow:hidden}
  .preview-row{display:flex;flex:1;gap:3px;min-width:0;min-height:0}
  .preview-row i{display:block;flex:1;min-width:0;min-height:0;background:#d2d7e1;border-radius:1px}
  .layout-preview.layout-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:3px}
  .layout-preview.layout-grid .preview-row{display:contents}
  .layout-preview.layout-grid .preview-row i{min-width:0;min-height:0}
  @media(max-width:680px){.preset-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.preset-tile{height:48px}}
  @media(max-width:680px){dialog{inset:85px 12px auto;max-height:calc(100dvh - 100px)}.preset-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.preset-tile{height:48px}}
</style>
