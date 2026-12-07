<script lang="ts">
  import {onMount,tick} from 'svelte';
  import {beforeNavigate,goto} from '$app/navigation';
  import {api,send,session} from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  import ThemePreview from './ThemePreview.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import BuilderInspector from './BuilderInspector.svelte';
  import BuilderInsert from './BuilderInsert.svelte';
  import { themeDraftSchema, type ThemeDraft, type ThemeTemplate, type CoreBlock } from '@zeropress/shared/theme';
  import {coreBlockRegistry,newCoreBlock,canPublish,type CoreBlockType,type Dataset,type Content,type Block} from '@zeropress/shared';
  import {fromBlocks,toBlocks,parseBuilder,isCore,isContainer,copyBranch,insertBranch,moveNode,parentOf,siblings,renderBlockCss,type BuilderDocument} from '@zeropress/shared/builder';
  let {contentId='',themeSource}:{contentId?:string;themeSource?:{themeId:string;initial:any;startKind:'templates'|'parts'|'patterns'|'widgets';onpublished:(jobId:string)=>void}}=$props();
  let themeDraft=$state.raw<ThemeDraft>();
  let kind=$state<'templates'|'parts'|'patterns'|'widgets'>('templates'),documentId=$state('front-page');
  const packaged=$derived(themeSource?.initial.packaged || themeSource?.initial.theme);
  const documents=$derived<Record<string,ThemeTemplate>>(themeDraft ? kind==='widgets'
    ? Object.fromEntries([...new Set(['sidebar',...Object.keys(themeDraft.widgets)])].map(id=>[id,{id,name:id,type:'part',blocks:themeDraft?.widgets[id]||[],synced:false,locked:false}]))
    : {...packaged[kind],...themeDraft[kind]} : {});
  const templateNames = [
    ['front-page','Homepage'], ['single','Single content'], ['page','Single page'], ['search','Search'], ['404','Page not found'],
  ];
  const documentOptions=$derived(kind==='templates'
    ? templateNames.filter(([id])=>documents[id]).map(([id,name])=>({...documents[id],name}))
    : Object.values(documents));
  const customization=$derived.by(()=>{
    if(!themeDraft)return;
    const draft=structuredClone(themeDraft);
    if(kind==='widgets')draft.widgets[documentId]=body as CoreBlock[];
    else draft[kind][documentId]={...documents[documentId],name:title,blocks:body as CoreBlock[]};
    return draft;
  });
  const previewTemplate=$derived(themeSource && kind==='templates' ? documentId : undefined);
  const previewCustomization=$derived.by(()=>{
    if(!customization || kind==='templates')return customization;
    return {...customization,templates:{...customization.templates,'builder-preview':{
      id:'builder-preview',name:title,type:'template' as const,synced:false,locked:false,
      blocks:[{id:'builder-document',version:1 as const,type:kind==='parts'?'core/template-part' as const:kind==='patterns'?'core/pattern' as const:'core/widget-area' as const,props:kind==='widgets'?{name:documentId}:{slug:documentId}}],
    }}};
  });
  let doc=$state.raw<BuilderDocument>(fromBlocks([])), item=$state.raw<Content>(), title=$state(''),revision=$state(0),version=$state(0);
  const ready=$derived(!!item || !!themeDraft);
  let theme=$state(''),datasets=$state.raw<Dataset[]>([]),pages=$state.raw<Content[]>([]);
  let selected=$state(''),panel=$state(''),width=$state('desktop'),zoom=$state(1),wire=$state(false),preview=$state(false),inspect=$state(true),animationReplay=$state(0);
  let xray=$state(false), canvasWidth=$state(1200), mobileInspector=$state(false);
  let customWidth=$state<number>();
  const viewport=$derived(customWidth ?? (width==='desktop'?Math.max(1024,canvasWidth):width==='tablet'?768:390));
  function resizeCanvas(input:HTMLInputElement){
    if(input.value && input.validity.valid){
      customWidth=input.valueAsNumber;
      width=customWidth<768?'mobile':customWidth<1024?'tablet':'desktop';
    }else input.value=String(viewport);
  }
  let search=$state(''),dragged=$state(''),folded=$state<string[]>([]),destination=$state('');
  let contextMenu=$state<HTMLDivElement>();
  function closeAfterAction(element:HTMLDivElement){
    const dismiss=(e:MouseEvent)=>{if(e.target instanceof Element && e.target.closest('button'))element.hidePopover();};
    element.addEventListener('click',dismiss);
    return {destroy:()=>element.removeEventListener('click',dismiss)};
  }
  async function openActions(id:string,x:number,y:number){
    pick(id);await tick();
    if(!contextMenu)return;
    contextMenu.showPopover();
    contextMenu.style.left=Math.max(4,Math.min(x,innerWidth-contextMenu.offsetWidth-4))+'px';
    contextMenu.style.top=Math.max(4,Math.min(y,innerHeight-contextMenu.offsetHeight-4))+'px';
    contextMenu.querySelector('button')?.focus();
  }
  let dirty=$state(false),busy=$state(false),conflict=$state(false),error=$state(''),message=$state('Opening page…'),sequence=0, timer:ReturnType<typeof setTimeout>|undefined,disposed=false;
  let clipboard=$state.raw<BuilderDocument>(),styles=$state.raw<Pick<Extract<Block,{type:CoreBlockType}>,'appearance'|'style'|'className'>>(), history=$state<any[]>([]), recovery=$state<any>();
  type Step={doc:BuilderDocument;title:string;label:string};
  let past=$state.raw<Step[]>([]),future=$state.raw<Step[]>([]),lastEdit='',lastAt=0;
  let library=$state.raw<{name:string;doc:BuilderDocument}[]>([]), cloneId=$state('');
  const node=$derived(doc.nodes[selected]),parent=$derived(node?parentOf(doc,selected):null);
  const parents=$derived.by(()=>{const result:string[]=[];for(let p=parent;p;p=parentOf(doc,p)) result.unshift(p);return result;});
  const computed=$state<{id:string;values:Record<string,string>}>({id:'',values:{}});
  const sheet=$derived(Object.values(doc.nodes).map(n=>n.block.appearance?renderBlockCss(n.block.appearance):'').join('\n'));
  const body=$derived.by(()=>{
    const nodes={...doc.nodes};
    for(const [id,node] of Object.entries(nodes)){
      const appearance=node.block.appearance;
      if(!appearance)continue;
      // The preview ticket needs the media references. Ordinary design edits stay in the live stylesheet.
      const rules=appearance.rules.filter(rule=>rule.backgroundMedia).map(rule=>({...rule,declarations:{}}));
      nodes[id]={...node,block:{...node.block,appearance:{scope:appearance.scope,rules,backgroundVideo:appearance.backgroundVideo}}};
    }
    return toBlocks({...doc,nodes});
  });
  const content=$derived(item?{...item,blocks:body,title:title.trim()||item.title}:undefined);
  const modules=$derived(Object.entries(doc.nodes).map(([id,n]):[string,string]=>[id,n.block.type]));
  const route=$derived('builder/documents/'+contentId);
  const cache=$derived('zp-builder:'+session.user?.id+':'+(themeSource ? themeSource.themeId+':'+kind+':'+documentId : contentId));
  const libKey=$derived('zp-layout-library:'+session.user?.id);
  const publishable=$derived(!!session.user && (themeSource ? session.user.role==='administrator' : canPublish(session.user)));
  const catalog=$derived(Object.entries(coreBlockRegistry).filter(([key,contract])=>(!!themeSource || (!['Theme','Dynamic','Data'].includes(contract.category) && !key.startsWith('core/post-') && !['core/query','core/data-filter','core/dataset-chart','core/card-grid','core/data-grid','core/data-table'].includes(key))) && contract.props.safeParse(contract.defaults).success));
  function label(id:string){
    const n=doc.nodes[id];
    if(!n)return 'Page';
    if(n.label)return n.label;
    if(n.block.type==='core/container' && (n.block.props.tag??'section')==='section')return 'Section';
    if(n.block.type==='core/columns')return 'Row';
    if(n.block.type==='core/group' && doc.nodes[parentOf(doc,id)??'']?.block.type==='core/columns')return 'Column';
    return isCore(n.block)?coreBlockRegistry[n.block.type].title:n.block.type;
  }
  const adjacent=$derived(node?siblings(doc,parent):[]);
  function changeDevice(device:string){width=device;customWidth=undefined;}
  function pick(id:string){
    selected=id;contextMenu?.hidePopover();inspect=true;mobileInspector=true;
    if(panel==='Modules'||panel==='Layouts')panel='';
    destination=parentOf(doc,id)||'';
  }
  function pageSettings(){selected='';panel='';inspect=true;mobileInspector=true;}
  function toggleInspector(){if(matchMedia('(max-width: 900px)').matches && (panel || !mobileInspector)) {panel='';mobileInspector=true;inspect=true;} else {inspect=!inspect;mobileInspector=inspect;}}
  function stage(label:string,fn:(next:BuilderDocument)=>void,coalesce=''){
    try{
      const next=structuredClone(doc);fn(next);parseBuilder(next,!!themeSource);
      checkpoint(label,coalesce);doc=next;
      if(!doc.nodes[selected]) selected='';
      change();
    }catch(e:any){error=e.message;}
  }
  function checkpoint(label:string,key=''){
    if(!key || key!==lastEdit || Date.now()-lastAt>1000)past=[...past.slice(-39),{doc,title,label}];
    lastEdit=key;lastAt=Date.now();future=[];
  }
  function travel(redo=false){
    const pile=redo?future:past,s=pile.at(-1);if(!s)return;
    const back={doc,title,label:s.label};
    if(redo){future=future.slice(0,-1);past=[...past,back];}else{past=past.slice(0,-1);future=[...future,back];}
    doc=s.doc;title=s.title;if(!doc.nodes[selected])selected='';lastEdit='';change();
  }
  function change(){dirty=true;sequence++;if(!conflict)error='';message='Unsaved changes';
    try{sessionStorage.setItem(cache,JSON.stringify({doc,title,revision,version}));}catch{}
    schedule();
  }
  function schedule(){clearTimeout(timer);if(!conflict)timer=setTimeout(()=>void save('autosave'),1100);}
  async function save(action:'save'|'publish'|'review'|'autosave'){
    if(!ready || busy || conflict || (!dirty && action==='autosave')) return;
    if(!title.trim()){error='Give the page a title before saving.';return;}
    clearTimeout(timer);busy=true;const sent=sequence;message='Saving…';
    try{
      if(themeSource && customization){
        const draft=themeDraftSchema.parse({
          ...customization,
          [kind]: {...customization[kind], [documentId]: kind==='widgets' ? toBlocks(doc) : {...documents[documentId],name:title,blocks:toBlocks(doc)}},
        });
        const r=await send('v1/themes/'+themeSource.themeId+'/settings',{revision,draft},'PATCH');
        revision=r.revision;themeDraft=draft;
        if(action==='publish'){
          const job=await send('v1/themes/'+themeSource.themeId+'/activate',{revision,idempotencyKey:crypto.randomUUID()});
          themeSource.onpublished(job.jobId);
        }
      }else if(item){
      const r=await send(route,{revision,version,title,document:doc,mutation:crypto.randomUUID(),action},'PUT');
      if(disposed)return;
      revision=r.revision;version=r.version;
      item={...item,version,...(action==='publish'?{status:'published'}:action==='review'?{status:'pending'}:{})};
      }
      error='';message=action==='publish'?'Publication queued':action==='review'?'Submitted for review':'Draft saved';
      if(sequence===sent){dirty=false;try{sessionStorage.removeItem(cache);}catch{}}else change();
    }catch(e:any){conflict=e.status===409;error=e.message;message=navigator.onLine?'Changes unsaved':'Offline · changes in this tab';}
    finally{busy=false;}
  }
  async function load(){
    try{
      if(themeSource){
        const [state,d,list]=await Promise.all([api('v1/themes/'+themeSource.themeId+'/settings'),api('datasets'),api<Content[]>('content')]);
        if(disposed)return;
        themeDraft=themeDraftSchema.parse(state.draft);revision=state.revision;theme=themeSource.themeId;
        datasets=d;pages=list.filter(p=>p.type==='page'&&p.status!=='trash');
        kind=themeSource.startKind;
        documentId=documents['front-page']?'front-page':Object.keys(documents)[0];
        openDocument();
        return;
      }
      const [r,t,d,list]=await Promise.all([api(route),api('v1/themes/active'),api('datasets'),api<Content[]>('content')]);
      if(disposed)return;
      doc=parseBuilder(r.document);item=r.item;title=r.title;revision=r.revision;version=r.item.version;theme=t.id;datasets=d;pages=list.filter(p=>p.type==='page'&&p.status!=='trash');
      dirty=false;conflict=false;past=[];future=[];selected='';error='';message=r.classicChanged?'Classic editor revision loaded':'Saved';
      try{recovery=JSON.parse(sessionStorage.getItem(cache)||'null');library=JSON.parse(localStorage.getItem(libKey)||'[]').slice(0,50);}catch{}
    }catch(e:any){error=e.message;}
  }
  function openDocument(){
    const current=documents[documentId];
    if(!current){doc=fromBlocks([]);title=documentId||'Document';return;}
    doc=fromBlocks($state.snapshot(current.blocks));title=current.name;
    dirty=false;conflict=false;past=[];future=[];selected='';error='';message='Saved';
    try{recovery=JSON.parse(sessionStorage.getItem(cache)||'null');library=JSON.parse(localStorage.getItem(libKey)||'[]').slice(0,50);}catch{}
  }
  async function switchDocument(nextKind:typeof kind,nextId?:string){
    await save('autosave');
    if(dirty || busy || conflict)return;
    kind=nextKind;documentId=nextId||(nextKind==='templates'?'front-page':Object.keys(documents)[0]);openDocument();
  }
  function guard(){return !dirty || confirm('Leave with unsaved changes? A recovery copy stays in this tab.');}
  beforeNavigate(({cancel})=>{if(!guard())cancel();});
  onMount(()=>{
    void load(); const unload=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};
    const online=()=>{if(dirty)schedule();};window.addEventListener('beforeunload',unload);window.addEventListener('online',online);
    return ()=>{disposed=true;clearTimeout(timer);window.removeEventListener('beforeunload',unload);window.removeEventListener('online',online);};
  });
  function add(branch:BuilderDocument,where:'default'|'before'|'after'|'inside'='default'){
    let added='';const p=node && (where==='inside'||(where==='default' && isContainer(node.block)))?selected:parent;
    const list=siblings(doc,p),at=p===selected||!node?list.length:list.indexOf(selected)+(where==='before'?0:1);
    stage('Insert module',next=>{added=insertBranch(next,branch,p,at,!!themeSource);});if(doc.nodes[added]) pick(added);
  }
  async function generateBlocks(prompt:string){
    const targetDocument=themeSource?theme+':'+kind+':'+documentId:contentId;
    const brief=[
      'Generate a reusable component for the ZeroPress Visual Builder.',
      'Use only registered core/* block types and their supported props. Prefer semantic structure such as core/container, core/group, core/stack, core/row, core/grid, core/heading, core/paragraph, core/image, core/button, core/icon and core/separator.',
      'Return a compact block tree, not a full page. Do not use legacy blocks, core/custom, raw HTML, scripts, event handlers, external stylesheets or invented image URLs.',
      'Use meaningful Indonesian copy unless the request explicitly asks for another language. Use active theme design tokens and accessible semantic structure.',
      'For visual styling, provide CSS in the supported block props.css field. The server compiles this into the block appearance.rules scoped CSS system. Style the root and its descendants with a unique className; include responsive layout, spacing, typography, border, shadow and hover/focus states when appropriate. Never use global selectors or styles that leak outside this block.',
      'Do not invent institutional facts, statistics, testimonials, prices, contact details or URLs. Use clearly editable placeholder copy when details are missing.',
      'Component request: '+prompt,
      'Editor theme: '+(theme||'active theme')+'. Current document: '+(title||documentId)+'.'
    ].join('\\n');
    const queued=await send('ai/generate',{prompt:brief});
    let generation:any;
    for(let attempt=0;attempt<100;attempt++){
      await new Promise(resolve=>setTimeout(resolve,2000));
      const list=await api<any[]>('ai/generations');
      generation=list.find(item=>item.id===queued.id);
      if(generation?.status==='completed')break;
      if(generation?.status==='failed')throw new Error(generation.error||'AI block generation failed.');
    }
    if(generation?.status!=='completed'||!Array.isArray(generation.result?.blocks))
      throw new Error('AI generation did not finish within 200 seconds. Check the provider status in AI Studio and try again.');
    if(targetDocument!==(themeSource?theme+':'+kind+':'+documentId:contentId))
      throw new Error('The document changed while AI was generating. Open the original document before inserting the result.');
    const blocks=generation.result.blocks;
    if(!blocks.length)throw new Error('AI did not return any supported ZeroPress Core Blocks.');
    if(blocks.length>30)throw new Error('Generated component exceeds the 30-block limit.');
    const branch=parseBuilder(fromBlocks(blocks),!!themeSource);
    if(Object.values(branch.nodes).some(node=>!isCore(node.block)||node.block.type==='core/custom'))
      throw new Error('AI must return registered native Core Blocks.');
    if(Object.keys(branch.nodes).length>30)throw new Error('Generated component exceeds the 30-block limit.');
    add(branch);
    panel='';
    mobileInspector=true;
  }
  function insert(type:CoreBlockType){
    const block=newCoreBlock(type,crypto.randomUUID());
    if(type==='core/navigation')block.props={...block.props,builder:true,responsive:true};
    if(type==='core/container')block.style={...block.style,width:'wide'};
    if(type==='core/accordion'){
      const create=(kind:CoreBlockType)=>newCoreBlock(kind,crypto.randomUUID());
      block.props={...block.props,allowMultiple:false};
      block.children=Array.from({length:3},(_,index)=>{
        const item=create('core/accordion-item');
        item.props={...item.props,title:['First item','Second item','Third item'][index],content:''};
        item.children=[create('core/paragraph')];
        return item;
      });
    }
    add(fromBlocks([block]));
  }
  function createLayoutPreset(preset:string):BuilderDocument{
    const [kind,shapeText]=preset.split(':');
    const shape=shapeText?.split('-').map(Number) || [];
    if(!['flex-row','flex-column','grid-row','grid-column'].includes(kind)||!shape.length||shape.some(n=>!Number.isInteger(n)||n<1||n>6))throw new Error('Invalid built-in layout preset');
    const create=(type:CoreBlockType)=>newCoreBlock(type,crypto.randomUUID());
    const cell=()=>({...create('core/group'),children:[create('core/paragraph')]});
    let layout:CoreBlock;
    if(kind==='flex-column'||kind==='grid-column'){
      const columns=create('core/columns');
      columns.props.columns=shape.length;
      columns.children=shape.map(rows=>({...create('core/group'),children:[{...create('core/stack'),children:Array.from({length:rows},cell)}]}));
      layout=columns;
    }else{
      const stack=create('core/stack');
      stack.children=shape.map(count=>{
        if(kind==='grid-row'){
          const grid=create('core/grid');grid.props.columns=count;grid.children=Array.from({length:count},cell);return grid;
        }
        const row=create('core/row');row.children=Array.from({length:count},cell);return row;
      });
      layout=stack;
    }
    const section=create('core/container');section.style={width:'wide'};section.children=[layout];
    return fromBlocks([section]);
  }
  function layoutPreset(preset:string){try{add(createLayoutPreset(preset));}catch(e:any){error=e.message;}}
  function downloadPreset(data:BuilderDocument,name:string,scope:'preset'|'page'='preset'){
    try{
      const validated=parseBuilder(data,!!themeSource);
      const payload={format:'zeropress-layout',version:1,scope,name:name.slice(0,100),sourceTheme:theme||undefined,exportedAt:new Date().toISOString(),document:validated};
      const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download=(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'layout')+'.zplayout';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e:any){error=e.message;}
  }
  function exportBuiltinPreset(preset:string){const [kind,shape]=preset.split(':');downloadPreset(createLayoutPreset(preset),kind+' '+shape.replaceAll('-', ' by '));}
  function exportLibraryPreset(item:{name:string;doc:BuilderDocument}){downloadPreset(item.doc,item.name);}
  function remove(){if(!node)return;stage('Remove module',next=>{const list=siblings(next,parent);list.splice(list.indexOf(selected),1);for(const id of Object.keys(copyBranch(next,selected).nodes))delete next.nodes[id];});}
  function duplicate(){if(node)add(copyBranch(doc,selected),'after');}
  function shift(delta:number){const list=siblings(doc,parent),index=list.indexOf(selected);if(index+delta<0||index+delta>=list.length)return;stage('Move module',next=>moveNode(next,selected,parent,index+(delta>0?2:-1)));}
  function patch(block:Block,field='props'){if(field.startsWith('animation:'))animationReplay++;stage('Edit '+label(block.id),next=>{next.nodes[block.id].block=structuredClone($state.snapshot(block));},block.id+':'+field);}
  function copyStyles(block:Block){
    styles=structuredClone({appearance:block.appearance,...isCore(block)?{style:block.style,className:block.className}:{}});
  }
  function pasteStyles(block:Block){
    if(!styles)return;
    const copy=structuredClone(styles);
    if(copy.appearance)copy.appearance.scope='zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16);
    patch(isCore(block)?{...block,...copy}:{...block,appearance:copy.appearance});
  }
  function canvas(action:string,id:string,text?:string,point?:{x:number;y:number}){
    if(!Object.hasOwn(doc.nodes,id))return;
    if(action==='menu' && point){void openActions(id,point.x,point.y);return;}
    pick(id);
    if(action==='duplicate') duplicate();
    if(action==='insert'){panel='Modules';mobileInspector=false;}
    if(action==='delete'){remove();return;}
    if(action==='drop' && text && Object.hasOwn(doc.nodes,text)){
      const target=doc.nodes[text],p=isContainer(target.block)?text:parentOf(doc,text);
      stage('Move module',next=>moveNode(next,id,p,isContainer(target.block)?target.children.length:siblings(doc,p).indexOf(text)));
    }
    const b=doc.nodes[id].block;
    if(action==='text' && typeof text==='string'){
      const key=({'core/heading':'content','core/paragraph':'content','core/button':'label',Heading:'text',Paragraph:'text',Button:'label'} as Record<string,string>)[b.type];
      if(key)patch({...b,props:{...b.props,[key]:text}});
    }
  }
  async function show(name:string){panel=panel===name?'':name;mobileInspector=false;search='';if(panel==='History'&&!themeSource)try{history=await api(route+'/revisions');}catch(e:any){error=e.message;}}
  function takeLayout(data:BuilderDocument,name:string,replace=false){stage(name,next=>{if(replace){next.nodes={};next.roots=[];}insertBranch(next,data,null,next.roots.length,!!themeSource);});}
  function keep(){if(!node)return;const name=prompt('Name this reusable layout',label(selected))?.trim();if(!name)return;try{const next=[{name:name.slice(0,100),doc:copyBranch(doc,selected)},...library].slice(0,50);localStorage.setItem(libKey,JSON.stringify(next));library=next;message='Saved to layout library';}catch{error='This browser could not save the layout.';}}
  function exportLayout(){downloadPreset(doc,item?.slug||title||'page','page');}
  async function importLayout(file?:File){
    if(!file)return;
    try{
      if(file.size>1000000)throw new Error('Layout exceeds 1 MB');
      const raw=JSON.parse(await file.text());
      const packaged=raw?.format==='zeropress-layout';
      if(packaged&&raw.version!==1)throw new Error('Unsupported ZeroPress layout package version.');
      const imported=parseBuilder(packaged?raw.document:raw,!!themeSource);
      const name=String(packaged?raw.name||file.name.replace(/\.(zplayout|json)$/i,''):file.name.replace(/\.(zplayout|json)$/i,'')).slice(0,100);
      const next=[{name,doc:imported},...library.filter(entry=>entry.name!==name)].slice(0,50);
      localStorage.setItem(libKey,JSON.stringify(next));library=next;
      add(imported);message='Preset imported and added to Layout Library';
    }catch(e:any){error=e.message;}
    finally{fileInputReset();}
  }
  function fileInputReset(){const input=document.getElementById('layout-preset-import') as HTMLInputElement|null;if(input)input.value='';}
  async function restore(r:number){try{const old=await api(route+'/revisions/'+r);stage('Restore revision',next=>{Object.assign(next,parseBuilder(old.document));});title=old.title;change();}catch(e:any){error=e.message;}}
  function keys(e:KeyboardEvent){
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void save('save');return;}
    if((e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable=true]'))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(e.shiftKey);}
    if(e.key==='Escape'){preview=false;contextMenu?.hidePopover();}
  }
</script>
<svelte:window onkeydown={keys}/>
<svelte:head><title>{title||'Page'} · Visual Builder | ZeroPress</title></svelte:head>
{#snippet icon(name:string,text:string,action:()=>void,disabled=false,pressed=false)}
<button class="tool" aria-label={text} title={text} aria-pressed={pressed} {disabled} onclick={action}><Icon {name} size={18}/></button>
{/snippet}
{#snippet tree(ids:string[],depth=0)}
{#each ids as id (id)}
  {@const n=doc.nodes[id]}
  <div class="layer" class:chosen={id===selected} style:padding-left={Math.min(depth,6)*10+'px'}>
    {#if n.children.length}<button aria-label={'Toggle '+label(id)} aria-expanded={!folded.includes(id)} onclick={()=>folded=folded.includes(id)?folded.filter(x=>x!==id):[...folded,id]}><Icon name={folded.includes(id)?'right':'down'} size={13}/></button>{/if}
    <button class="layer-name" draggable="true" ondragstart={e=>{dragged=id;e.dataTransfer?.setData('text/plain',id);}} ondragend={()=>dragged=''} ondragover={e=>e.preventDefault()} ondrop={e=>{e.preventDefault();if(dragged){const p=isContainer(n.block)?id:parentOf(doc,id);stage('Move module',next=>moveNode(next,dragged,p,isContainer(n.block)?n.children.length:siblings(doc,p).indexOf(id)));dragged='';}}}
      onclick={()=>pick(id)} oncontextmenu={e=>{e.preventDefault();void openActions(id,e.clientX,e.clientY);}}><Icon name={isContainer(n.block)?'layers':'file'} size={14}/>{label(id)}</button>
  </div>
  {#if !folded.includes(id)}{@render tree(n.children,depth+1)}{/if}
{/each}
{/snippet}
{#snippet actions()}
<div class="actions"><button onclick={duplicate}>Duplicate</button><button onclick={()=>{clipboard=copyBranch(doc,selected);message='Module copied';}}>Copy</button>
{#each ['before','after','inside'] as const as place}<button disabled={!clipboard||(place==='inside'&&!isContainer(node.block))} onclick={()=>clipboard&&add(clipboard,place)}>Paste {place}</button>{/each}
<button onclick={()=>shift(-1)}>Move up</button><button onclick={()=>shift(1)}>Move down</button><button onclick={keep}>Save to library</button>
<button onclick={()=>copyStyles(node.block)}>Copy styles</button><button disabled={!styles} onclick={()=>pasteStyles(node.block)}>Paste styles</button><button class="danger" onclick={remove}>Delete module</button></div>
{/snippet}
<div class="builder" class:preview>
<header>
  <div class="page-controls">
    {@render icon('settings','Page settings',()=>{preview=false;pageSettings();},!ready)}
    {#if themeSource && themeDraft}
      <select aria-label="Document collection" value={kind} onchange={e=>void switchDocument(e.currentTarget.value as typeof kind)}><option value="templates">Templates</option><option value="parts">Header &amp; footer</option><option value="patterns">Patterns</option><option value="widgets">Widgets</option></select>
      <select aria-label="Document" value={documentId} onchange={e=>void switchDocument(kind,e.currentTarget.value)}>{#each documentOptions as document}<option value={document.id}>{document.name}</option>{/each}</select>
    {:else if item}<select class="pages"  aria-label="Switch page" title={title} value={contentId} onchange={e=>{const input=e.currentTarget;void goto('/builder/'+input.value);input.value=contentId;}}>{#each pages as p}<option value={p.id}>{p.id===contentId?'Main Canvas':p.title}</option>{/each}</select>{/if}
    {@render icon('template','Layouts',()=>{preview=false;void show('Layouts');},!item,panel==='Layouts'&&!preview)}
  </div>
  <div class="view-controls"><div class="devices">{#each ['desktop','tablet','mobile'] as d}{@render icon(d==='desktop'?'monitor':d,d+' viewport',()=>changeDevice(d),false,width===d)}{/each}</div>
    <label class="size" title="Canvas width in pixels"><Icon name="monitor" size={14}/><input aria-label="Canvas width in pixels" type="number" min="240" max="7680" value={viewport} onchange={e=>resizeCanvas(e.currentTarget)} onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>px</label>
    <select aria-label="Canvas zoom" bind:value={zoom}>{#each [1,.85,.7,.5] as n}<option value={n}>{n*100}%</option>{/each}</select>
  </div>
  <div class="page-actions">
    <span class="status" role="status">{message}</span>
    <div class="undo">{@render icon('undo','Undo',()=>travel(),!past.length)}{@render icon('redo','Redo',()=>travel(true),!future.length)}</div>
    <a href={themeSource?'/appearance':'/pages/'+contentId} title={themeSource?"Exit to Appearance":"Exit to page editor"} aria-label={themeSource?"Exit to Appearance":"Exit to page editor"}>Exit</a>
    <button aria-label={preview?'Exit preview':'Preview page'} aria-pressed={preview} onclick={()=>preview=!preview}>{preview?'Exit preview':'Preview'}</button>
    <div class="save-group"><button aria-label="Save draft" disabled={!ready||busy||conflict} onclick={()=>save('save')}>Save</button><button aria-label="Save options" popovertarget="builder-save-menu" disabled={!ready||busy||conflict}><Icon name="down" size={13}/></button>
    <div popover="auto" id="builder-save-menu"><button disabled={!ready||busy||conflict} onclick={e=>{e.currentTarget.parentElement?.hidePopover();void save(publishable?'publish':'review');}}>{publishable?'Publish':'Submit for review'}</button></div></div>
  </div>
</header>
{#if error}<div class="notice" role="alert">{error} {#if conflict}<button onclick={exportLayout}>Download my layout</button><button onclick={load}>Reload latest</button>{:else if dirty}<button onclick={()=>save('save')}>Retry save</button>{/if}</div>{/if}
{#if recovery}<div class="notice">Unsaved layout found in this tab. <button onclick={()=>{try{const restored=parseBuilder(recovery.doc,!!themeSource);checkpoint('Recover layout');doc=restored;title=recovery.title;recovery=null;change();}catch(e:any){error=e.message;}}}>Recover layout</button><button onclick={()=>{recovery=null;sessionStorage.removeItem(cache);}}>Dismiss</button></div>{/if}
{#if ready}
<div class="builder-body">
{#if !preview}<nav aria-label="Builder tools">
  {#each [['plus','Modules'],['layers','Layers'],['template','Layouts'],['pages','Pages'],['clock','History']] as pair}
    {@render icon(pair[0],pair[1]==='Layouts'?'Layout library':pair[1],()=>void show(pair[1]),false,panel===pair[1])}
  {/each}
  <hr/>{@render icon('inspector','Toggle inspector',toggleInspector,false,inspect)}{@render icon('list','Wireframe',()=>wire=!wire,false,wire)}{@render icon('maximize','X-ray',()=>xray=!xray,wire,xray)}
  <hr/>{@render icon('settings','Open page settings',pageSettings)}<ThemeToggle/>
</nav>
{#if panel==='Modules'}<BuilderInsert {catalog} {library} oninsert={insert} onrow={layoutPreset} onreuse={doc=>add(doc)} onai={generateBlocks} onclose={()=>panel=''} onexportrow={exportBuiltinPreset} onimportpreset={importLayout}/>
{:else if panel}<aside class="library"><div class="panel-head"><h2>{panel}</h2>{@render icon('close','Close panel',()=>panel='')}</div>
{#if panel==='Layers'}
<input aria-label="Search layers" placeholder="Find a layer" bind:value={search}/>{#if search}{#each Object.keys(doc.nodes).filter(id=>label(id).toLowerCase().includes(search.toLowerCase())) as id}<button class="entry" onclick={()=>pick(id)}>{label(id)}</button>{/each}{:else}{@render tree(doc.roots)}{/if}
<button class="add" onclick={()=>{selected='';panel='Modules';search='';}}>Add to page</button>
{:else if panel==='Pages'}<input type="search" aria-label="Search pages" placeholder="Search pages…" bind:value={search}/>
{#each pages.filter(p=>(p.id===contentId?title:p.title).toLowerCase().includes(search.trim().toLowerCase())) as p}
<a class="page-link" aria-current={p.id===contentId?'page':undefined} href={'/builder/'+p.id}><Icon name="file" size={14}/>{p.id===contentId?title:p.title}</a>
{:else}<p>No matching pages.</p>{/each}
{:else if panel==='Layouts'}<h3>Section layout</h3><div class="layout-options">{#each [1,2,3,4] as n}<button onclick={()=>layoutPreset('flex-row:'+n)} aria-label={'Insert '+n+' column section'}><span class="diagram">{#each Array(n) as _}<i></i>{/each}</span>{n} col</button>{/each}</div>
<h3>Reusable layouts</h3>{#if !library.length}<p>Save a module or section from its actions to reuse it in this browser.</p>{/if}
{#each library as l}<div class="entry-row"><button class="entry" onclick={()=>add(l.doc)}>{l.name}</button><button aria-label={'Export '+l.name} title="Export preset" onclick={()=>exportLibraryPreset(l)}><Icon name="download" size={15}/></button></div>{/each}
<label>Copy a page layout<select bind:value={cloneId}><option value="">Choose page</option>{#each pages.filter(p=>p.id!==contentId) as p}<option value={p.id}>{p.title}</option>{/each}</select></label>
<button disabled={!cloneId} onclick={()=>{const p=pages.find(p=>p.id===cloneId);if(p)takeLayout(fromBlocks(p.blocks),'Copy page layout');}}>Insert page layout</button>
<h3>Layout file</h3><button onclick={exportLayout}>Export current layout</button><label>Import preset or layout<input id="layout-preset-import" type="file" accept=".zplayout,.json,application/json" onchange={e=>void importLayout(e.currentTarget.files?.[0])}/></label>
<a href="/ai">Open AI Studio</a>
{:else}<h3>Session history</h3>{#if !past.length}<p>No edits in this session.</p>{/if}{#each past.toReversed() as s,i}<button class="entry" onclick={()=>{for(let step=0;step<=i;step++)travel();}}>Undo {s.label}</button>{/each}
<h3>Saved revisions</h3>{#each history as h}<button class="entry" onclick={()=>restore(h.revision)}>Restore r{h.revision} · {h.action}</button>{/each}{/if}
</aside>{/if}{/if}
<main aria-label="Page canvas" bind:clientWidth={canvasWidth}>
{#if wire && !preview}<section class="wire"><h2>Page wireframe</h2>{@render tree(doc.roots)}</section>
{:else if ready && theme}{#key themeSource ? kind+":"+documentId : contentId}<ThemePreview themeId={theme} draft={!!themeSource} customization={previewCustomization} templateId={themeSource ? previewTemplate || 'builder-preview' : undefined} content={themeSource ? undefined : content} contentId={themeSource ? undefined : contentId} {width} {zoom} fill builder={{template:!!themeSource,active:!preview,selected,modules,xray,viewport,sheet,replay:animationReplay,onaction:canvas,oncomputed:(id,values)=>{computed.id=id;computed.values=values;}}} onescape={()=>{preview=false;contextMenu?.hidePopover();}}/>{/key}{/if}
{#if !preview && !doc.roots.length}<button class="first-section" onclick={()=>void show('Layouts')}><Icon name="plus" size={16}/> Add section</button>{/if}
</main>
{#if !preview && inspect}<aside class="inspector" class:mobile-open={mobileInspector} aria-label="Settings panel">
<div class="panel-head"><div class="crumb"><button onclick={pageSettings}>Page</button>{#each parents as p}<Icon name="right" size={11}/><button onclick={()=>pick(p)}>{label(p)}</button>{/each}</div>{@render icon('close','Close inspector',()=>{inspect=false;mobileInspector=false;})}</div>
{#if node}
<div class="subject"><h2><Icon name="undo" size={12}/>{label(selected)}</h2>
<button class="action-trigger" aria-label="Module actions" title="Module actions" onclick={e=>{const b=e.currentTarget.getBoundingClientRect();void openActions(selected,b.right-188,b.bottom);}}><Icon name="more" size={15}/></button></div>
{#key selected}<BuilderInspector {node} device={width} {datasets} computed={computed.id===selected?computed.values:{}} ondevice={changeDevice} onpatch={patch}
  onlabel={label=>stage('Rename layer',next=>{next.nodes[selected].label=label;})}
  oninsert={()=>{panel='Modules';mobileInspector=false;}} childrenOfNode={node.children.map(id=>({id,title:label(id)}))} onpick={pick}
  index={adjacent.indexOf(selected)} count={adjacent.length} onmove={shift}>
{#snippet moveTo()}
<label>Move into<select bind:value={destination}><option value="">Page</option>{#each Object.entries(doc.nodes).filter(([id,n])=>id!==selected && isContainer(n.block)) as [id]}<option value={id}>{label(id)}</option>{/each}</select></label><button onclick={()=>stage('Move module',n=>moveNode(n,selected,destination||null,siblings(n,destination||null).length))}>Move to container</button>
{/snippet}
</BuilderInspector>{/key}
{:else}<h2 class="subject"><Icon name="settings" size={14}/>Page Settings</h2>
<details class="page-fields" open><summary>Page details</summary><label>Page title<input value={title} maxlength="200" oninput={e=>{checkpoint('Edit page title','title');title=e.currentTarget.value;change();}}/></label></details>{/if}
</aside>{/if}
{#if !preview && node}
<div class="context-menu" popover="auto" aria-label="Module actions" role="group" bind:this={contextMenu}
  use:closeAfterAction><strong>{label(selected)}</strong>{@render actions()}</div>
{/if}
</div>{/if}</div>
<style>
  .builder {
    --background:#eef1f5; --surface:#fff; --surface-soft:#f2f5fa; --field:#fff;
    --border:#d9dee5; --muted:#52627a; --ink:#263344; --accent:#315bc5;
    height:100dvh; display:flex; flex-direction:column; overflow:hidden;
    background:var(--background); color:var(--ink); font:13px/1.45 'Segoe UI',system-ui,sans-serif;
  }
  :global(:root[data-theme='dark']) .builder {
    --background:#18212c; --surface:#232e3c; --surface-soft:#2d394a; --field:#192330;
    --border:#465263; --muted:#b0bed2; --ink:#edf2fa; --accent:#9cb8ff;
  }
  .builder button {cursor:pointer; color:var(--ink); background:var(--surface); border:1px solid var(--border); border-radius:3px; padding:5px 9px}
  .builder button:hover {background:var(--surface-soft)}
  .builder button:active {filter:brightness(.91)}
  .builder button:disabled {opacity:.45;cursor:not-allowed}
  .builder .tool {display:grid; place-items:center; width:32px; height:32px; padding:0; background:transparent; border-color:transparent; color:var(--muted)}
  .builder .tool[aria-pressed=true] {color:var(--accent); background:var(--surface-soft)}
  header {position:relative;z-index:6;min-height:48px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding-right:10px;background:#202a37;color:#f4f7ff;color-scheme:dark;font-size:12px;font-weight:600}
  .page-controls,.view-controls,.page-actions,.save-group,.devices,.undo {display:flex;align-items:center;gap:4px;min-width:0}
  .page-actions {justify-content:flex-end;gap:8px}
  .builder header :is(a,button,select),.size {min-height:29px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border-radius:3px;border:1px solid #435063;background:#202a37;color:#f4f7ff;padding:3px 9px;font:inherit;white-space:nowrap}
  .builder header .tool {padding:0;border-color:transparent;width:28px;color:#b8c5d6}
  .builder header .tool[aria-pressed=true],.builder header button:hover,.builder header a:hover {background:#38485b;color:#fff}
  .builder header :focus-visible {outline:2px solid white;outline-offset:1px}
  .builder .page-controls>.tool:first-child {width:48px;height:48px;border-right:1px solid #435063;border-radius:0;margin-right:6px;color:#fff}
  .builder header select {width:auto;cursor:pointer}
  .pages {max-width:150px}
  .devices {margin-right:8px}
  .size {color:#c3ccda;min-width:80px;flex-direction:row;gap:1px;font-variant-numeric:tabular-nums}
  .builder header .size input {width:4ch;min-height:22px;padding:0;border:0;background:transparent;color:inherit;font:inherit;text-align:right;appearance:textfield}
  .size input::-webkit-inner-spin-button {appearance:none}
  .status {color:#c6cfdb;font-weight:400;font-size:11px;white-space:nowrap}
  .save-group {gap:0}
  .builder .save-group>button {background:#37485d;border-radius:3px 0 0 3px}
  .builder .save-group>button+button {border-left:0;border-radius:0 3px 3px 0;padding:3px 5px}
  #builder-save-menu {position:fixed;inset:44px 8px auto auto;margin:0;padding:4px;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:4px;box-shadow:0 4px 12px #0002}
  .builder #builder-save-menu button {width:100%;min-width:130px;background:var(--surface);color:var(--ink);border:0;justify-content:flex-start}
  .builder-body {display:flex;min-height:0;flex:1;position:relative}
  nav {width:48px;flex:none;display:flex;align-items:center;flex-direction:column;gap:4px;padding:8px 0;overflow:auto;background:var(--surface);border-right:1px solid var(--border)}
  .builder nav>.tool:first-child {background:#396beb;color:white;width:30px;height:30px;margin:2px 0 4px}
  nav hr {border:0;border-top:1px solid var(--border);width:26px;margin:5px 0}
  main {flex:1;min-width:0;position:relative;display:flex;flex-direction:column;overflow:hidden;background:var(--background)}
  main :global(.preview-shell) {flex:1;border:0;border-radius:0;background:var(--background)}
  .first-section {position:absolute;bottom:18px;align-self:center;display:flex;align-items:center;gap:4px}
  aside {flex:none;width:280px;max-width:35vw;min-height:0;padding:12px 16px;overflow:auto;background:var(--surface);border-right:1px solid var(--border)}
  aside.inspector {border:0;border-left:1px solid var(--border);padding:8px 16px}
  .panel-head,.crumb,.subject {display:flex;align-items:center;gap:6px}
  .panel-head {justify-content:space-between;margin-bottom:6px}
  .panel-head .tool {width:24px;height:24px}
  .crumb {flex-wrap:wrap;gap:2px}
  .builder .crumb button {background:transparent;border:0;font-size:11px;color:var(--muted);padding:3px 0}
  .builder .crumb button:hover {text-decoration:underline}
  h2 {font-size:14px;margin:0} h3 {font-size:13px;margin:18px 0 8px}
  .subject {min-height:30px;font-size:13px}
  .subject h2{margin:0;display:flex;align-items:center;gap:7px;font-size:13px}
  .builder .action-trigger{margin-left:auto;display:grid;place-items:center;padding:0;width:22px;height:22px}
  .page-link{display:flex;align-items:center;gap:8px;padding:9px 4px;color:var(--ink);overflow-wrap:anywhere}
  .page-link:is(:hover,[aria-current=page]){background:var(--surface-soft);color:var(--accent)}
  nav :global(.theme-toggle){position:relative;display:flex;align-items:center;width:30px;min-height:16px;height:16px;padding:0 2px;margin-top:7px;border:1px solid var(--border);border-radius:10px;background:var(--surface-soft)}
  nav :global(.theme-toggle svg){width:11px;height:11px}
  nav :global(.theme-toggle)::after{content:'';margin-left:auto;width:9px;height:9px;border-radius:50%;background:var(--muted)}
  aside :global(:where(input:not([type=checkbox]),select,textarea)) {width:100%;max-width:100%;min-width:0;min-height:30px;color:var(--ink);background:var(--field);border:1px solid var(--border);border-radius:3px;padding:5px 8px;font:inherit}
  aside label {display:grid;gap:5px;margin:9px 0}
  summary {cursor:pointer;font-weight:600;margin:10px 0}
  .builder .entry,.builder .layer-name {background:transparent;border:0;text-align:left;padding:8px 5px;display:flex;align-items:center;gap:6px;flex:1;min-width:0;overflow-wrap:anywhere}
  .builder .entry {width:100%;justify-content:space-between;border-bottom:1px solid var(--border);border-radius:0}
  .entry-row{display:flex;align-items:center;border-bottom:1px solid var(--border)}.entry-row .entry{border:0}.entry-row>button:last-child{padding:7px;color:var(--muted)}
  .layer {display:flex;align-items:center;border-radius:3px}
  .layer.chosen {background:var(--surface-soft);box-shadow:inset 2px 0 var(--accent)}
  .layer>button:not(.layer-name) {border:0;background:transparent;padding:3px}
  .wire {overflow:auto;flex:1;background:var(--surface);padding:24px}
  .wire .layer {border:1px solid var(--border);margin-top:5px}
  .add {margin-top:12px}
  .layout-options,.actions {display:flex;flex-wrap:wrap;gap:5px}
  .diagram {display:flex;gap:2px;height:14px;margin:3px 0}.diagram i {background:var(--muted);flex:1;border-radius:2px}
  .actions button {font-size:12px}.builder .danger {color:var(--danger)}
  .context-menu {position:fixed;inset:auto;margin:0;padding:5px;width:188px;max-height:90dvh;overflow:auto;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--ink);box-shadow:0 4px 16px #16233433}
  .context-menu strong {display:block;padding:5px 9px;border-bottom:1px solid var(--border)}
  .context-menu .actions {display:grid;gap:0}.context-menu .actions button {text-align:left;border:0}
  .notice {padding:8px 16px;background:var(--surface);border-bottom:1px solid var(--border);max-height:18dvh;overflow:auto;overflow-wrap:anywhere}.notice button {margin-left:6px}
  @media(max-width:1150px) {.status {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
  @media(max-width:900px) {
    .library,.inspector {position:absolute;z-index:2;top:0;bottom:0;max-width:calc(100% - 48px);box-shadow:0 3px 12px #0002}
    .library {left:48px}.inspector {right:0;z-index:3}.inspector:not(.mobile-open) {display:none}
  }
  @media(max-width:680px) {
    header {grid-template-columns:1fr auto;padding:0 6px 0 0;gap:0;row-gap:2px}
    .view-controls {grid-row:2;grid-column:1/-1;justify-content:center;padding:3px;border-top:1px solid #435063}
    .builder .page-controls>.tool:first-child {width:35px;height:38px;margin:0}
    .page-actions,.page-controls {gap:2px}
    .builder header :is(a,button,select) {padding:3px 5px}
    .pages {max-width:99px}
    .undo {position:absolute;bottom:4px;left:4px;gap:0}
    .size {min-width:65px}.devices {gap:0;margin:0}
  }
  @media(max-width:380px) {.size {display:none}}
</style>

