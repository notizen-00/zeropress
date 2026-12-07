(() => {
  const script = document.currentScript;
  if (!(script instanceof HTMLScriptElement) || !script.dataset.origin) return;
  const token = script.dataset.channel, origin = script.dataset.origin;
  let selected = '', modules = new Map(), active = false, template = false, replay = 0;
  /** @type {HTMLElement | null} */
  let editing = null;
  let originalText = '';
  const designSheet=document.createElement('style');
  document.body.append(designSheet);
  /** @param {string} action @param {{id:string,text?:string,x?:number,y?:number,values?:Record<string,string>}} data */
  const post = (action, data) => parent.postMessage({type:'zp-builder',token,action,...data}, origin);
  /** @param {EventTarget | null} target */
  const find = target => {
    const el = target instanceof Element && target.closest('[data-zpb-item]');
    return el instanceof HTMLElement && modules.has(el.dataset.zpBlock) ? el : null;
  };
  const toolbar=document.createElement('div');
  toolbar.setAttribute('role','toolbar'); toolbar.setAttribute('aria-label','Selected module');
  toolbar.className='zpb-toolbar';
  document.body.append(toolbar);
  const addButton=document.createElement('button');
  addButton.type='button';addButton.className='zpb-add';
  addButton.textContent='+';
  addButton.title='Add module or row';
  addButton.setAttribute('aria-label','Add module or row');
  addButton.style.cssText='position:fixed;z-index:2147483646;display:none;left:0;top:0;transform:translate(-50%,-50%);width:38px;height:26px;border:0;border-radius:4px;background:#263445;color:#fff;font:700 20px/1 system-ui;cursor:pointer;box-shadow:0 2px 8px #0003';
  document.body.append(addButton);
  addButton.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(targetId)post('insert',{id:targetId});});
  let dragging='', targetId='';
  /** @type {HTMLElement | null} */
  let hovered=null;
  for(const [caption,action,path] of [
    ['Move','move','M8 1v14M1 8h14M5 4l3-3 3 3M5 12l3 3 3-3M4 5L1 8l3 3M12 5l3 3-3 3'],
    ['Settings','select','M2 4h12M2 8h12M2 12h12M5 2v4M11 6v4M6 10v4'],
    ['Duplicate','duplicate','M6 6h8v8H6zM10 4V2H2v8h2'],
    ['Add module','insert','M8 2v12M2 8h12'],
    ['Delete','delete','M2 4h12M5 4V2h6v2M4 4l1 10h6l1-10'],
    ['Actions','menu','M3 7v2M8 7v2M13 7v2']
  ]){
    const button=document.createElement('button');
    button.type='button';button.title=caption;button.setAttribute('aria-label',caption);
    button.innerHTML='<svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    button.onclick=()=>{const box=button.getBoundingClientRect();post(action,{id:targetId,x:box.left,y:box.bottom});};
    if(action==='move'){
      button.draggable=true;
      button.onclick=()=>{const box=button.getBoundingClientRect();post('menu',{id:targetId,x:box.left,y:box.bottom});};
      button.ondragstart=e=>{dragging=targetId;e.dataTransfer?.setData('text/plain',targetId);};
      button.ondragend=()=>{dragging='';};
    }
    toolbar.append(button);
  }
  function place(){
    const el=hovered || document.querySelector('[data-zpb-selected]');
    const box=el?.getBoundingClientRect();
    if(!active || editing || !(el instanceof HTMLElement) || !box || box.bottom<0 || box.top>innerHeight){toolbar.style.display='none';addButton.style.display='none';return;}
    targetId=el.dataset.zpBlock || '';
    toolbar.style.background=getComputedStyle(el).getPropertyValue('--zpb-color');
    toolbar.style.display='flex';
    toolbar.style.left=Math.max(0,Math.min(innerWidth-toolbar.offsetWidth,box.left))+'px';
    toolbar.style.top=Math.max(0,(box.top>=toolbar.offsetHeight?box.top-toolbar.offsetHeight:box.bottom))+'px';
    addButton.style.display='grid';
    addButton.style.left=Math.max(22,Math.min(innerWidth-22,box.left+box.width/2))+'px';
    addButton.style.top=Math.max(18,Math.min(innerHeight-18,box.bottom+14+(box.top<toolbar.offsetHeight?toolbar.offsetHeight:0)))+'px';
  }
  addEventListener('scroll',place,{passive:true});addEventListener('resize',place);
  document.addEventListener('pointerover',e=>{
    if(!active || dragging || editing || (e.target instanceof Node && (toolbar.contains(e.target)||addButton.contains(e.target))))return;
    const next=find(e.target);
    if(next===hovered)return;
    hovered?.removeAttribute('data-zpb-hover');
    hovered=next;hovered?.setAttribute('data-zpb-hover','');place();
  });
  document.documentElement.addEventListener('pointerleave',()=>{
    hovered?.removeAttribute('data-zpb-hover');hovered=null;place();
  });
  document.addEventListener('dragover',e=>{if(active && dragging && find(e.target))e.preventDefault();});
  document.addEventListener('drop',e=>{const target=find(e.target)?.dataset.zpBlock;if(active && dragging && target){e.preventDefault();post('drop',{id:dragging,text:target});dragging='';}});
  function mark() {
    for(const el of document.querySelectorAll(template?'[data-zp-block]':'[data-zp-body] .zp-blocks [data-zp-block]')) {
      if (!(el instanceof HTMLElement)) continue;
      const reference=el.parentElement?.closest('[data-zp-reference]');
      const editable=!template || !reference || reference.getAttribute('data-zp-block')==='builder-document';
      const type=editable && modules.get(el.dataset.zpBlock);
      if(active && type) el.dataset.zpbItem=type==='core/container'?'section':type==='core/columns'?'row':'module';
      else el.removeAttribute('data-zpb-item');
      el.toggleAttribute('data-zpb-selected', active && !!type && selected===el.dataset.zpBlock);
    }
    place();
  }
  function reportStyle(){
    const el=document.querySelector('[data-zpb-selected]');
    if(!el || !active)return;
    const target=modules.get(selected)?.startsWith('core/')?el.querySelector(':scope > :not(style)'):el;
    if(!target)return;
    const style=getComputedStyle(target);
    const keys=['color','font-size','line-height','letter-spacing','background-color','width','max-width','height','min-height','padding','padding-top','padding-right','padding-bottom','padding-left','margin','margin-top','margin-right','margin-bottom','margin-left','gap','border-radius','border-width','border-style','border-color','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','border-top-color','border-right-color','border-bottom-color','border-left-color','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius'];
    const values=Object.fromEntries(keys.map(k=>[k,style.getPropertyValue(k)]));
    if(style.lineHeight.endsWith('px') && parseFloat(style.fontSize)>0)
      values['line-height']=String(Number((parseFloat(style.lineHeight)/parseFloat(style.fontSize)).toFixed(3)));
    post('computed',{id:selected,values});
  }
  function replayAnimation(){
    if(!active || !selected)return;
    const root=[...document.querySelectorAll('[data-zp-block]')].find(el=>el.getAttribute('data-zp-block')===selected);
    if(!root)return;
    for(const target of [root,...root.querySelectorAll('*')]){
      if(!(target instanceof HTMLElement || target instanceof SVGElement))continue;
      const style=getComputedStyle(target);
      if(style.animationName==='none' || style.animationDuration==='0s')continue;
      target.style.setProperty('animation-name','none','important');
      target.getBoundingClientRect();
      target.style.removeProperty('animation-name');
    }
  }
  addEventListener('resize',reportStyle);
  addEventListener('message',event=>{
    if(event.source!==parent || event.origin!==origin || event.data?.token!==token || event.data.type!=='zp-builder-state') return;
    const selectionChanged=selected!==event.data.selected, animationChanged=replay!==event.data.replay;
    template=event.data.template===true; selected=event.data.selected; modules=new Map(event.data.modules); active=event.data.active; replay=event.data.replay;
    if(designSheet.textContent!==event.data.sheet)designSheet.textContent=event.data.sheet;
    document.documentElement.toggleAttribute('data-zpb-editing',active);
    document.documentElement.toggleAttribute('data-zpb-xray',active && event.data.xray===true);
    if(!active){hovered?.removeAttribute('data-zpb-hover');hovered=null;}
    document.dispatchEvent(new CustomEvent('zp-builder-selection',{detail:{selected,active}}));
    mark();
    if(selectionChanged || animationChanged)requestAnimationFrame(replayAnimation);
    reportStyle();
  });
  document.addEventListener('click', event=>{
    if(!active || (event.target instanceof Node && (editing?.contains(event.target) || toolbar.contains(event.target) || addButton.contains(event.target)))) return;
    if(event.target instanceof Element && event.target.closest('[data-zp-carousel-control]'))return;
    event.preventDefault(); event.stopImmediatePropagation();
    const el=find(event.target);
    if(el?.dataset.zpBlock) post('select',{id:el.dataset.zpBlock});
  },true);
  document.addEventListener('contextmenu',event=>{
    const el=find(event.target);
    if(active && el?.dataset.zpBlock){event.preventDefault();post('menu',{id:el.dataset.zpBlock,x:event.clientX,y:event.clientY});}
  });
  document.addEventListener('dblclick', event=>{
    const el=find(event.target), id=el?.dataset.zpBlock;
    if(!active || !el || !id || !['core/paragraph','core/heading','core/button','Paragraph','Heading','Button'].includes(modules.get(id))) return;
    const type=modules.get(id);
    const field=type==='Heading'||type==='Paragraph'?el:type==='Button'?(el.querySelector('a')||el):el.querySelector(':scope > :not(style)');
    if(!(field instanceof HTMLElement) || editing) return;
    const before=field.textContent;
    originalText=before; editing=field; place(); field.contentEditable='plaintext-only'; field.focus();
    field.addEventListener('blur',()=>{
      field.removeAttribute('contenteditable'); editing=null;place();
      if(field.textContent!==before) post('text',{id,text:field.innerText});
    },{once:true});
  });
  document.addEventListener('keydown',event=>{
    if(editing && (event.key==='Escape' || (event.key==='Enter' && !event.isComposing))){
      event.preventDefault();event.stopImmediatePropagation();
      if(event.key==='Escape')editing.textContent=originalText;
      editing.blur();
    }
  },true);
})();

