<script lang="ts">
  import {z} from 'zod';
  import {send} from '$lib/api.svelte';
  import {coreBlockRegistry,legacyBlockProps,blockAppearanceSchema,blockStyleSchema,type CoreBlock,type Dataset,type Block} from '@zeropress/shared';
  import BuilderDesignField,{designGroups,type DesignField} from './BuilderDesignField.svelte';
  import HeroContentSettings from './HeroContentSettings.svelte';
  import HeroDesignSettings from './HeroDesignSettings.svelte';
  import BackgroundGradientSettings from './BackgroundGradientSettings.svelte';
  import BackgroundMaskSettings from './BackgroundMaskSettings.svelte';
  import {gradientCss,type BackgroundGradient,type BackgroundMask} from '@zeropress/shared/background';
  import {isCore,isContainer,type BuilderNode} from '@zeropress/shared/builder';
  import type {Snippet} from 'svelte';
  import BlockFields from './BlockFields.svelte';
  import Icon from './Icon.svelte';
  import NavigationItems from './NavigationItems.svelte';
  import MediaPicker from './MediaPicker.svelte';
  import {Editor} from '@tiptap/core';
  import StarterKit from '@tiptap/starter-kit';
  import Image from '@tiptap/extension-image';
  let {node,device,datasets,computed,onpatch,onlabel,ondevice,oninsert,onpick,childrenOfNode,index:position,count,onmove,moveTo}:{
    computed:Record<string,string>;
    node:BuilderNode;device:string;datasets:Dataset[];onpatch:(block:Block,field?:string)=>void;onlabel:(label:string)=>void;
    ondevice:(device:string)=>void;oninsert:()=>void;onpick:(id:string)=>void;childrenOfNode:{id:string;title:string}[];
    index:number;count:number;onmove:(delta:number)=>void;moveTo:Snippet;
  }=$props();
  let tab=$state('Content'),pseudo=$state('default'), prop=$state('padding'), cssValue=$state(''), error=$state('');
  let backgroundTab=$state('image'),backgroundPicker=$state(false),logoPicker=$state(false);
  let customCss=$state(''),cssBusy=$state(false);
  const cssSource=$derived.by(()=>{
    const declaration=(values:Record<string,string>)=>Object.entries(values).map(([key,value])=>key+': '+value+';').join('\n');
    const rules=(block.appearance?.rules||[]).filter(rule=>Object.keys(rule.declarations).length).map(rule=>{
      const css=(rule.selector||'.zp-node')+' {\n'+declaration(rule.declarations)+'\n}';
      return (rule.conditions||[]).reduceRight((body,condition)=>'@'+condition.type+' '+condition.query+' {\n'+body+'\n}',css);
    });
    const frames=(block.appearance?.keyframes||[]).map(frame=>'@keyframes '+frame.name+' {\n'+frame.steps.map(step=>step.selector+' {\n'+declaration(step.declarations)+'\n}').join('\n')+'\n}');
    return [...rules,...frames].join('\n\n');
  });
  $effect(()=>{customCss=cssSource;});
  async function applyCss(){
    const target=block.id,previous=JSON.stringify(block.appearance);
    cssBusy=true;error='';
    try{
      const compiled=await send<{scope:string;rules:NonNullable<Block['appearance']>['rules'];keyframes?:NonNullable<Block['appearance']>['keyframes']}>('v1/ai/compile/css',{css:customCss});
      if(block.id!==target||JSON.stringify(block.appearance)!==previous)throw new Error('The selection changed. Apply CSS again.');
      const previousRules=block.appearance?.rules||[];
      const sameRule=(a:typeof previousRules[number],b:typeof previousRules[number])=>a.selector===b.selector&&JSON.stringify(a.conditions||[])===JSON.stringify(b.conditions||[]);
      const next=compiled.rules.map(rule=>{
        const old=previousRules.findLast(item=>sameRule(item,rule));
        return {...rule,...old?.backgroundMedia?{backgroundMedia:old.backgroundMedia}:{},...old?.backgroundMask!==undefined?{backgroundMask:old.backgroundMask}:{},...old?.gradient&&gradientCss(old.gradient)===rule.declarations['background-image']?{gradient:old.gradient}:{}};
      });
      for(const old of previousRules)if((old.backgroundMedia||old.backgroundMask!==undefined)&&!next.some(rule=>sameRule(rule,old)))next.push({...old,declarations:{},gradient:undefined});
      const appearance={...block.appearance,scope:block.appearance?.scope||compiled.scope,rules:next,keyframes:compiled.keyframes};
      const result=blockAppearanceSchema.safeParse(appearance);
      if(!result.success)throw new Error('CSS could not be saved.');
      onpatch({...block,appearance:result.data},'advanced:css');
    }catch(cause:any){error=cause.message;}
    finally{cssBusy=false;}
  }
  let borderSide=$state('all'),radiusLinked=$state(true),marginLinked=$state(false),paddingLinked=$state(true);
  let spacingOpen=$state(false),borderOpen=$state(false);
  const block=$derived(node.block);
  const core=$derived(isCore(block)?block:null);
  const isHero=$derived(block.type==='core/hero'||block.type==='Hero');
  let ruleTarget=$state('');
  const styleContext=$derived(block.id+':'+device+':'+pseudo);
  $effect(()=>{styleContext;ruleTarget='';});
  const contentSelector=$derived((isHero?'> .zp-dynamic-hero':core?.type==='core/accordion-item'?'> details > .zp-accordion-content':'> :not(style)')+(pseudo==='default'?'':':'+pseudo));
  const oldSelector=$derived((pseudo==='default'?'':':'+pseudo+' ')+(core?.type==='core/accordion-item'?'> details > .zp-accordion-content':'> :not(style)'));
  const query=$derived(device==='mobile'?'(max-width: 767px)':device==='tablet'?'(min-width: 768px) and (max-width: 1023px)':'');
  const rules=$derived(block.appearance?.rules||[]);
  type AppearanceRule=typeof rules[number];
  const ruleHasContent=(rule:AppearanceRule)=>!!rule.backgroundMedia||rule.backgroundMask!==undefined||Object.keys(rule.declarations).length>0;
  const ruleKey=(rule:typeof rules[number])=>JSON.stringify([rule.selector,rule.conditions||[]]);
  const sameViewport=(rule:typeof rules[number])=>query
    ? rule.conditions?.length===1 && rule.conditions[0].type==='media' && rule.conditions[0].query.replace(/\s/g,'')===query.replace(/\s/g,'')
    : !rule.conditions?.length;
  const index=$derived.by(()=>{
    if(ruleTarget && ruleTarget!=='content')return rules.findLastIndex(rule=>ruleKey(rule)===ruleTarget);
    const visual=rules.findLastIndex(rule=>(rule.selector===contentSelector||rule.selector===oldSelector)&&sameViewport(rule));
    if(visual>=0 || ruleTarget==='content')return visual;
    const roots=['.zp-node',...(core?.className||'').split(/\s+/).filter(Boolean).map(name=>'.'+name)];
    return rules.findLastIndex(rule=>roots.includes(rule.selector)&&sameViewport(rule));
  });
  const selector=$derived(index>=0?rules[index].selector:contentSelector);
  const override=$derived(index<0?'':rules[index].declarations[prop] || '');
  $effect(()=>{cssValue=override; error='';});
  const tokens=z.toJSONSchema(blockStyleSchema,{target:'draft-7'});
  let search=$state(''),modified=$state(false);
  const term=$derived(search.trim().toLowerCase());
  const matches=(name:string)=>name.toLowerCase().includes(term);
  const contentGroup=$derived(['core/heading','core/paragraph','RichText'].includes(block.type)?'Text':'Module properties');
  const contentSchema=$derived(z.toJSONSchema(isCore(block)?(block.type==='core/navigation'?coreBlockRegistry['core/navigation'].props.omit({items:true}):coreBlockRegistry[block.type].props):legacyBlockProps[block.type],{target:'draft-7'}));
  const linkKeys=['href','target','rel'];
  const contentGroups=$derived.by(()=>{
    if(isHero||block.type==='RichText'||block.type==='core/navigation')return [];
    const defaults:Record<string,unknown>=core?coreBlockRegistry[core.type].defaults:{};
    return [contentGroup,'Link'].map(title=>{
      const fields=Object.entries(contentSchema.properties||{}).filter(([key])=>
        linkKeys.includes(key)===(title==='Link') && (matches(title)||matches(key.replace(/([a-z])([A-Z])/g,'$1 $2'))) &&
        (!modified || JSON.stringify(block.props[key])!==JSON.stringify(defaults[key])));
      return {title,schema:{properties:Object.fromEntries(fields)},visible:fields.length>0};
    }).filter(group=>group.visible);
  });
  type StyleKey=keyof NonNullable<CoreBlock['style']>;
  const styleGroups:{title:string;keys:StyleKey[]}[]=[
    {title:'Text',keys:['color','fontSize','textAlign']},{title:'Sizing',keys:['width']}
  ];
  const fieldLabel=(key:string)=>key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
  const groups=$derived(styleGroups.filter(g=>!isHero||g.title!=='Text').map(g=>({...g,keys:g.keys.filter(key=>(matches(g.title)||matches(fieldLabel(key)))&&(!modified||core?.style?.[key]!==undefined))})).filter(g=>g.keys.length));
  const background=$derived(!!core && matches('Background color') && (!modified||core.style?.background!==undefined));
  const elements=$derived(isContainer(block) && matches('Elements add element') && (!modified||childrenOfNode.length>0));
  const order=$derived(matches('Order move into container') && !modified);
  const meta=$derived(matches('Meta layer name admin label') && (!modified||!!node.label));
  const responsive=$derived(matches('Custom CSS Responsive styles State CSS property CSS value') && (!modified||index>=0));
  const fields=$derived(designGroups.filter(g=>g.title!=='Background'&&(!isHero||g.title!=='Text')).map(g=>({...g,fields:g.fields.filter(f=>(matches(g.title)||matches(f.label)||matches(f.property)) &&
    (!modified || rules[index]?.declarations[f.property] || (f.image && rules[index]?.backgroundMedia)))})).filter(g=>g.fields.length));
  const contentBackground=$derived(fields.find(g=>g.title==='Background'));
  function setStyle(key:StyleKey,value:string){
    if(!core)return;
    const style={...core.style};
    if(value)Object.assign(style,{[key]:value});else delete style[key];
    onpatch({...core,style:Object.keys(style).length?style:undefined});
  }
  function design(property:string,value:string,media?:string){
    designValues({[property]:value},media);
  }
  function designValues(values:Record<string,string>,media?:string,target=selector){
    error='';
    for(const [property,value] of Object.entries(values))
      if(value && !CSS.supports(property,value)){error='Enter a valid value for '+property+'.';return;}
    const next=structuredClone($state.snapshot(rules));
    const targetIndex=target===selector?index:rules.findLastIndex(rule=>rule.selector===target&&sameViewport(rule));
    const rule=next[targetIndex] || {selector:target,declarations:{},...(query?{conditions:[{type:'media' as const,query}]}:{})};
    if('background-image' in values) {if(media)rule.backgroundMedia=media;else delete rule.backgroundMedia;delete rule.gradient;}
    for(const [property,value] of Object.entries(values)){
      if(value)rule.declarations[property]=value;else delete rule.declarations[property];
    }
    if(targetIndex<0){
      if(!media && !Object.values(values).some(Boolean))return;
      const before=query?-1:next.findIndex(r=>r.selector===target && r.conditions?.length);
      next.splice(before<0?next.length:before,0,rule);
    }else if(!ruleHasContent(rule))next.splice(targetIndex,1);
    const appearance={...block.appearance,scope:block.appearance?.scope || 'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules:next};
    if(!blockAppearanceSchema.safeParse(appearance).success){error='This style cannot be saved. Use a supported CSS value or an image from the media library.';return;}
    onpatch({...block,appearance: appearance.backgroundVideo || appearance.advanced || next.length || appearance.keyframes?.length ? appearance : undefined},[device,pseudo,Object.keys(values).join(',')].join(':'));
  }
  const heroSelector=(target:string)=>target+(pseudo==='default'?'':':'+pseudo);
  const heroStyles=(target:string)=>rules.findLast(rule=>rule.selector===heroSelector(target)&&sameViewport(rule))?.declarations||{};
  const heroDesign=(target:string,values:Record<string,string>)=>designValues(values,undefined,heroSelector(target));
  const borderDeclarations=$derived(rules[index]?.declarations||{});
  const spacingDeclarations=$derived(rules[index]?.declarations||{});
  const spacingProperties=['margin','padding','gap','margin-top','margin-right','margin-bottom','margin-left','padding-top','padding-right','padding-bottom','padding-left'];
  const spacingVisible=$derived(matches('Spacing Margin Padding Gap Top Bottom Left Right')&&(!modified||core?.style?.padding!==undefined||core?.style?.gap!==undefined||spacingProperties.some(property=>spacingDeclarations[property])));
  const borderValues={
    radius:(property:string)=>borderDeclarations[property]||computed[property]||'0px',
    property:(property:string,fallback='')=>borderDeclarations[property]||computed[property]||fallback
  };
  const borderStyleProperty=$derived(borderSide==='all'?'border-style':`border-${borderSide}-style`);
  const borderWidthProperty=$derived(borderSide==='all'?'border-width':`border-${borderSide}-width`);
  const borderColorProperty=$derived(borderSide==='all'?'border-color':`border-${borderSide}-color`);
  const borderStyleValue=$derived(borderDeclarations[borderStyleProperty]||borderDeclarations['border-style']||computed[borderStyleProperty]||computed['border-style']||'none');
  const borderWidthValue=$derived(borderDeclarations[borderWidthProperty]||borderDeclarations['border-width']||computed[borderWidthProperty]||computed['border-width']||'0px');
  const borderColorValue=$derived(borderDeclarations[borderColorProperty]||borderDeclarations['border-color']||computed[borderColorProperty]||computed['border-color']||'#202c42');
  function colorInputValue(value:string){
    if(/^#[\da-f]{6}$/i.test(value))return value;
    const rgb=value.match(/^rgba?\(\s*(\d+)\D+(\d+)\D+(\d+)/i);
    return rgb?'#'+rgb.slice(1,4).map(v=>Number(v).toString(16).padStart(2,'0')).join(''):'#202c42';
  }
  function updateRadius(property:string,value:string){
    const corners=['border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius'];
    designValues(radiusLinked?Object.fromEntries(corners.map(corner=>[corner,value])):{[property]:value});
  }
  function updateBorderWidth(value:string){
    const values:Record<string,string>={[borderWidthProperty]:value};
    if(value && parseFloat(value)>0 && borderStyleValue==='none')values[borderStyleProperty]='solid';
    designValues(values);
  }
  function spacingValue(property:string,shorthand:string,fallback='0px'){
    return spacingDeclarations[property]||spacingDeclarations[shorthand]||computed[property]||computed[shorthand]||fallback;
  }
  function updateSpacing(kind:'margin'|'padding',side:string,value:string){
    const linked=kind==='margin'?marginLinked:paddingLinked;
    const sides=['top','right','bottom','left'];
    designValues(linked?Object.fromEntries(sides.map(edge=>[`${kind}-${edge}`,value])):{[`${kind}-${side}`]:value});
  }
  function toggleSpacingLink(kind:'margin'|'padding'){
    if(kind==='margin')marginLinked=!marginLinked;else paddingLinked=!paddingLinked;
  }
  const animationValue=$derived(rules[index]?.declarations['animation-name']||'');
  const animationStyle=$derived(animationValue.startsWith('zp-')?animationValue.slice(3):'none');
  const animationDuration=$derived(parseInt(rules[index]?.declarations['animation-duration']||'1000',10)||1000);
  const animationDelay=$derived(parseInt(rules[index]?.declarations['animation-delay']||'0',10)||0);
  const animationOpacity=$derived(Number(block.appearance?.keyframes?.find(frame=>frame.name===animationValue)?.steps.find(step=>step.selector==='from')?.declarations.opacity??'0')||0);
  const animationPresets:Record<string,{from:Record<string,string>;to:Record<string,string>}> = {
    fade:{from:{opacity:'0'},to:{opacity:'1'}},
    slide:{from:{opacity:'0',transform:'translateX(32px)'},to:{opacity:'1',transform:'translateX(0)'}},
    bounce:{from:{opacity:'0',transform:'translateY(-28px)'},to:{opacity:'1',transform:'translateY(0)'}},
    zoom:{from:{opacity:'0',transform:'scale(.75)'},to:{opacity:'1',transform:'scale(1)'}},
    flip:{from:{opacity:'0',transform:'perspective(600px) rotateY(80deg)'},to:{opacity:'1',transform:'perspective(600px) rotateY(0)'}},
    fold:{from:{opacity:'0',transform:'perspective(600px) rotateX(-75deg)', 'transform-origin':'top'},to:{opacity:'1',transform:'perspective(600px) rotateX(0)', 'transform-origin':'top'}},
    roll:{from:{opacity:'0',transform:'translateX(-32px) rotate(-90deg)'},to:{opacity:'1',transform:'translateX(0) rotate(0)'}},
  };
  function setAnimation(effect:string,duration=animationDuration,delay=animationDelay,opacity=animationOpacity){
    const next=structuredClone($state.snapshot(rules));
    const current=next[index] || {selector,declarations:{},...(query?{conditions:[{type:'media' as const,query}]}:{})};
    for(const property of ['animation-name','animation-duration','animation-delay','animation-timing-function','animation-fill-mode']) delete current.declarations[property];
    let keyframes=structuredClone($state.snapshot(block.appearance?.keyframes||[]));
    if(effect==='none'){
      if(index>=0){if(!ruleHasContent(current))next.splice(index,1);else next[index]=current;}
      keyframes=keyframes.filter(frame=>!frame.name.startsWith('zp-'));
    }else{
      const preset=animationPresets[effect];
      if(!preset){error='Choose a supported animation.';return;}
      const animationName='zp-'+effect;
      current.declarations['animation-name']=animationName;
      current.declarations['animation-duration']=Math.max(0,Math.min(10000,duration))+'ms';
      current.declarations['animation-delay']=Math.max(0,Math.min(10000,delay))+'ms';
      current.declarations['animation-timing-function']=effect==='bounce'?'cubic-bezier(.34,1.56,.64,1)':'ease';
      current.declarations['animation-fill-mode']='both';
      const start={...preset.from,opacity:String(Math.max(0,Math.min(1,opacity)))};
      const end={...preset.to,opacity:'1'};
      const frame={name:animationName,steps:[{selector:'from',declarations:start},{selector:'to',declarations:end}]};
      keyframes=keyframes.filter(item=>!item.name.startsWith('zp-'));
      keyframes.push(frame);
      if(index<0)next.push(current);else next[index]=current;
    }
    const appearance={...block.appearance,scope:block.appearance?.scope||'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules:next,keyframes:keyframes.length?keyframes:undefined};
    if(!blockAppearanceSchema.safeParse(appearance).success){error='Animation settings could not be saved.';return;}
    error='';
    onpatch({...block,appearance:appearance.backgroundVideo||appearance.advanced||next.length||keyframes.length?appearance:undefined},'animation:'+effect);
  }
  const backgroundIndex=$derived(ruleTarget && ruleTarget!=='content'?index:rules.findLastIndex(r=>(r.selector===selector || (pseudo==='default' && r.selector==='')) && sameViewport(r)));
  const backgroundRule=$derived(backgroundIndex<0?undefined:rules[backgroundIndex]);
  const backgroundImage=$derived(backgroundRule?.backgroundMedia||'');
  const backgroundColor=$derived(backgroundRule?.declarations['background-color']||'');
  const backgroundGradient=$derived(backgroundRule?.declarations['background-image']||'');
  const backgroundSize=$derived(backgroundRule?.declarations['background-size']||'cover');
  const backgroundPosition=$derived(backgroundRule?.declarations['background-position']||'center');
  const backgroundRepeat=$derived(backgroundRule?.declarations['background-repeat']||'no-repeat');
  const backgroundBlend=$derived(backgroundRule?.declarations['background-blend-mode']||'normal');
  const backgroundParallax=$derived(backgroundRule?.declarations['background-attachment']==='fixed');
  const backgroundMask=$derived(backgroundRule?.backgroundMask!==undefined?backgroundRule.backgroundMask:rules.findLast(rule=>rule.selector===selector&&!rule.conditions?.length)?.backgroundMask);
  function patchBackground(update:(rule:AppearanceRule)=>void,field:string){
    error='';
    const next=structuredClone($state.snapshot(rules));
    const rule=next[backgroundIndex] || {selector,declarations:{},...(query?{conditions:[{type:'media' as const,query}]}:{})};
    if(!rule.selector && Object.keys(rule.declarations).every(key=>key.startsWith('background')))rule.selector=selector;
    update(rule);
    if(backgroundIndex<0){
      if(!ruleHasContent(rule))return;
      const before=query?-1:next.findIndex(r=>r.selector===selector && r.conditions?.length);
      next.splice(before<0?next.length:before,0,rule);
    }else if(!ruleHasContent(rule))next.splice(backgroundIndex,1);
    const appearance={...block.appearance,scope:block.appearance?.scope||'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules:next};
    if(!blockAppearanceSchema.safeParse(appearance).success){error='Background settings could not be saved.';return;}
    onpatch({...block,appearance:appearance.backgroundVideo||appearance.advanced||next.length||appearance.keyframes?.length?appearance:undefined},'background:'+field);
  }
  function setBackground(property:string,value:string){
    if(value&&!CSS.supports(property,value)){error='Enter a valid value for '+property+'.';return;}
    patchBackground(rule=>{if(value)rule.declarations[property]=value;else delete rule.declarations[property];if(property==='background-image')delete rule.gradient;},property);
  }
  function setBackgroundImage(value:string){patchBackground(rule=>{if(value)rule.backgroundMedia=value;else delete rule.backgroundMedia;},'image');}
  function setGradient(value:BackgroundGradient){patchBackground(rule=>{rule.gradient=value;rule.declarations['background-image']=gradientCss(value);},'gradient');}
  function setMask(value:BackgroundMask|null){patchBackground(rule=>rule.backgroundMask=value,'mask');}
  function clearBackground(){
    const next=structuredClone($state.snapshot(rules));
    if(backgroundIndex>=0){
      const rule=next[backgroundIndex];
      delete rule.backgroundMedia;
      delete rule.backgroundMask;delete rule.gradient;
      for(const key of Object.keys(rule.declarations))if(key.startsWith('background'))delete rule.declarations[key];
      if(!Object.keys(rule.declarations).length)next.splice(backgroundIndex,1);
    }
    const appearance={...block.appearance,backgroundVideo:undefined,scope:block.appearance?.scope||'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules:next};
    onpatch({...block,appearance:appearance.backgroundVideo||appearance.advanced||next.length||appearance.keyframes?.length?appearance:undefined},'background:reset');
  }
  type Advanced = NonNullable<NonNullable<Block['appearance']>['advanced']>;
  function setBackgroundVideo(value:string){
    const appearance={...block.appearance,scope:block.appearance?.scope||'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules,backgroundVideo:value||undefined};
    const result=blockAppearanceSchema.safeParse(appearance);
    if(!result.success){error='Enter a direct MP4 or WebM URL using HTTPS or a local path.';return;}
    error='';
    onpatch({...block,appearance:result.data},'background:video');
  }
  const advanced=$derived(block.appearance?.advanced || {} as Advanced);
  function setAdvanced(key:keyof Advanced,value:unknown){
    const settings={...advanced,[key]:value};
    if(value===undefined)delete settings[key];
    const appearance={...block.appearance,scope:block.appearance?.scope||'zp-custom-'+crypto.randomUUID().replaceAll('-','').slice(0,16),rules,advanced:settings};
    const result=blockAppearanceSchema.safeParse(appearance);
    if(!result.success){error='Enter a value within the supported range.';return;}
    error='';onpatch({...block,appearance:result.data},'advanced:'+key);
  }
  const effects=[
    ['vertical','Vertical motion (vh)',[4,0,-4]],['horizontal','Horizontal motion (vw)',[4,0,-4]],
    ['fade','Fade (%)',[0,100,100]],['scale','Scale (%)',[70,100,100]],
    ['rotate','Rotate (degrees)',[90,0,0]],['blur','Blur (px)',[10,0,0]],
  ] as const;
  function navigationProp(key:string,value:unknown){
    const props={...block.props,builder:true,[key]:value};
    if(value===undefined)delete props[key];
    onpatch({...block,props},'navigation:'+key);
  }
  function rich(element:HTMLElement) {
    const editor=new Editor({element,extensions:[StarterKit.configure({link:{openOnClick:false},trailingNode:false}),Image],content:$state.snapshot(block.props.doc),onUpdate:({editor})=>onpatch({...block,props:{...block.props,doc:editor.getJSON()}})});
    $effect(()=>{const content=block.props.doc; if(content && JSON.stringify(content)!==JSON.stringify(editor.getJSON())) editor.commands.setContent($state.snapshot(content),{emitUpdate:false});});
    return {destroy(){editor.destroy();}};
  }
</script>
{#snippet styleField(key:StyleKey)}
  {@const options=(tokens.properties?.[key] as {enum?:string[]})?.enum??[]}
  <label>{fieldLabel(key)}<select value={core?.style?.[key]??''} onchange={e=>setStyle(key,e.currentTarget.value)}>
    <option value="">Theme default</option>{#each options as value}<option {value}>{value}</option>{/each}
  </select></label>
{/snippet}
{#snippet layerName()}
  <label>Layer name<input value={node.label || ''} maxlength="100" onchange={e=>onlabel(e.currentTarget.value)}/></label>
{/snippet}
{#snippet backgroundSettings()}
  {#if matches('Background Background color Background image Background video Background mask Gradient Gradient Stops Mask Color Mask Transform Mask Aspect Ratio Mask Size Mask Blend Mode Parallax Background image size Background image position Background image repeat Background image blend') }
    <details class="background-editor" open={!!term}>
      <summary>Background <span class="modified-dot">•</span></summary>
      <div class="background-tabs" role="group" aria-label="Background type">
        {#each [{id:'color',label:'Color',icon:'appearance'},{id:'gradient',label:'Gradient',icon:'gradient'},{id:'image',label:'Image',icon:'media'},{id:'video',label:'Video',icon:'play'},{id:'mask',label:'Mask',icon:'mask'}] as item}
          <button type="button" class:active={backgroundTab===item.id} aria-pressed={backgroundTab===item.id} aria-label={item.label} title={item.label} onclick={()=>backgroundTab=item.id}>
            {#if item.id==='gradient'}<svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M1 1h3v16H1z"/><path fill="currentColor" opacity=".65" d="M5 1h3v16H5z"/><path fill="currentColor" opacity=".4" d="M9 1h3v16H9z"/><path fill="currentColor" opacity=".2" d="M13 1h4v16h-4z"/></svg>
            {:else if item.id==='mask'}<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M1 1h7c-4 6 5 10 1 16H1z"/><path fill="none" stroke="currentColor" d="M1 1h16v16H1z"/></svg>
            {:else}<Icon name={item.icon} size={18}/>{/if}
          </button>
        {/each}
      </div>
      {#if backgroundTab==='color'}
        <label>Background Color<div class="unit-input"><input type="color" aria-label="Pick background color" value={/^#[0-9a-f]{6}$/i.test(backgroundColor)?backgroundColor:'#ffffff'} oninput={e=>setBackground('background-color',e.currentTarget.value)}/><input aria-label="Background color value" value={backgroundColor} placeholder="Choose a color" oninput={e=>setBackground('background-color',e.currentTarget.value)}/></div></label>
      {:else if backgroundTab==='gradient'}
        <BackgroundGradientSettings value={backgroundGradient} settings={backgroundRule?.gradient} onchange={setGradient} oncss={css=>setBackground('background-image',css)}/>
      {:else if backgroundTab==='mask'}
        <BackgroundMaskSettings value={backgroundMask} onchange={setMask}/>
      {:else if backgroundTab==='video'}
        <label>Background Video URL<input type="url" value={block.appearance?.backgroundVideo || ''} placeholder="https://example.com/video.mp4" onchange={e=>setBackgroundVideo(e.currentTarget.value.trim())}/></label>
        <p class="hint">Use a direct MP4 or WebM URL. Video plays muted and loops. Applies to all screen sizes.</p>
        {#if block.appearance?.backgroundVideo}<button type="button" onclick={()=>setBackgroundVideo('')}>Remove Video</button>{/if}
      {:else if backgroundTab==='image'}
        <span>Background Image</span>
        {#if backgroundImage}
          <div class="background-preview"><img src={backgroundImage} alt="Background preview"/><div><button type="button" onclick={()=>backgroundPicker=true}>Replace Image</button><button type="button" onclick={()=>setBackgroundImage('')}>Remove</button></div></div>
        {:else}
          <button type="button" class="background-add" onclick={()=>backgroundPicker=true}><Icon name="plus" size={16}/> Add Background Image</button>
        {/if}
        <label class="check-line"><input type="checkbox" checked={backgroundParallax} onchange={e=>setBackground('background-attachment',e.currentTarget.checked?'fixed':'scroll')}/> Use Parallax Effect</label>
        <label>Background Image Size<select aria-label="Background Image Size" value={backgroundSize} onchange={e=>setBackground('background-size',e.currentTarget.value)}><option value="cover">Cover</option><option value="contain">Contain</option><option value="auto">Actual size</option></select></label>
        <label>Background Image Position<select value={backgroundPosition} onchange={e=>setBackground('background-position',e.currentTarget.value)}>{#each ['center','top','bottom','left','right','left top','left center','left bottom','right top','right center','right bottom','center top','center bottom'] as option}<option value={option}>{option.replace(/\b\w/g,c=>c.toUpperCase())}</option>{/each}</select></label>
        <label>Background Image Repeat<select value={backgroundRepeat} onchange={e=>setBackground('background-repeat',e.currentTarget.value)}><option value="no-repeat">No Repeat</option><option value="repeat">Repeat</option><option value="repeat-x">Repeat X (horizontal)</option><option value="repeat-y">Repeat Y (vertical)</option><option value="space">Space</option><option value="round">Round</option></select></label>
        <label>Background Image Blend<select value={backgroundBlend} onchange={e=>setBackground('background-blend-mode',e.currentTarget.value)}>{#each ['normal','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'] as option}<option value={option}>{option.replace(/\b\w/g,c=>c.toUpperCase())}</option>{/each}</select></label>
      {/if}
      <button type="button" class="background-reset" onclick={clearBackground}>Reset Background</button>
    </details>
  {/if}
  {#if backgroundPicker}<MediaPicker libraryOnly onclose={()=>backgroundPicker=false} onselect={url=>{backgroundPicker=false;setBackgroundImage(url);}}/>{/if}
{/snippet}
<div class="settings-tabs">
  {#each ['Content','Design','Advanced'] as name}<button aria-pressed={tab===name} onclick={()=>{tab=name;search='';pseudo='default';}}>{name}</button>{/each}
  <label class="device" title="Responsive view"><Icon name="down" size={10}/><Icon name={device==='desktop'?'monitor':device} size={19}/>
    <select aria-label="Inspector viewport" value={device} onchange={e=>ondevice(e.currentTarget.value)}>
      <option value="desktop">Desktop</option><option value="tablet">Tablet</option><option value="mobile">Phone</option>
    </select>
  </label>
</div>
<div class="search-row"><div class="search">
  <Icon name="search" size={13}/><input aria-label="Search settings" type="search" placeholder="Search settings…" bind:value={search}/>
  <button aria-label="Show modified settings" title="Show modified settings" aria-pressed={modified} onclick={()=>modified=!modified}><Icon name="filter" size={13}/></button>
</div></div>
{#if tab==='Content'}
  {#if block.type==='core/navigation'}
    <details open><summary>Menu</summary>
      <label>Menu source<select value={block.props.items?'custom':'assigned'} onchange={e=>navigationProp('items',e.currentTarget.value==='custom'?[]:undefined)}><option value="assigned">Assigned menu</option><option value="custom">Build custom menu</option></select></label>
      {#if block.props.items}
        <NavigationItems items={block.props.items} onupdate={items=>navigationProp('items',items)}/>
      {:else}
        <label>Navigation location<input value={block.props.location||'primary'} onchange={e=>navigationProp('location',e.currentTarget.value)}/></label>
        <a href="/appearance?tab=menus" target="_blank" rel="noopener">Edit assigned menus</a>
      {/if}
    </details>
    <details open><summary>Position &amp; floating</summary>
      <label>Navigation position<select aria-label="Navigation position" value={block.props.floating||'none'} onchange={e=>navigationProp('floating',e.currentTarget.value)}><option value="none">Normal</option><option value="sticky">Sticky</option><option value="floating">Floating</option></select></label>
      {#if block.props.floating==='floating' || block.props.floating==='sticky'}
        <label>Top offset (px)<input type="number" min="0" max="200" value={block.props.floatTop??16} onchange={e=>navigationProp('floatTop',e.currentTarget.valueAsNumber)}/></label>
      {/if}
      {#if block.props.floating==='floating'}
        <label>Side inset (px)<input type="number" min="0" max="120" value={block.props.floatInset??24} onchange={e=>navigationProp('floatInset',e.currentTarget.valueAsNumber)}/></label>
        <label>Floating background<input type="color" value={block.props.surfaceColor||'#ffffff'} oninput={e=>navigationProp('surfaceColor',e.currentTarget.value)}/></label>
        <label>Corner radius (px)<input type="number" min="0" max="48" value={block.props.radius??28} onchange={e=>navigationProp('radius',e.currentTarget.valueAsNumber)}/></label>
        <label>Shadow<select value={block.props.shadow||'soft'} onchange={e=>navigationProp('shadow',e.currentTarget.value)}><option value="none">None</option><option value="soft">Soft</option><option value="strong">Strong</option></select></label>
      {/if}
    </details>
    <details><summary>Brand</summary>
      <label>Brand name<input value={block.props.brand||''} onchange={e=>navigationProp('brand',e.currentTarget.value)}/></label>
      <label>Logo image URL<input value={block.props.logo||''} onchange={e=>navigationProp('logo',e.currentTarget.value)}/></label>
      <button type="button" onclick={()=>logoPicker=true}>Choose brand image</button>
      <label>Brand link<input value={block.props.logoUrl||'/'} onchange={e=>navigationProp('logoUrl',e.currentTarget.value)}/></label>
      <label>Logo width<input type="number" min="24" max="500" value={block.props.logoWidth||120} onchange={e=>navigationProp('logoWidth',e.currentTarget.valueAsNumber)}/></label>
    </details>
    {#if logoPicker}<MediaPicker onclose={()=>logoPicker=false} onselect={url=>{logoPicker=false;navigationProp('logo',url);}}/>{/if}
  {/if}
  {#if isHero}<HeroContentSettings {block} {matches} {modified} {onpatch}/>{@render backgroundSettings()}{/if}
  {#each contentGroups as group (group.title)}
    <details><summary>{group.title}</summary>
      <BlockFields schema={group.schema} value={block.props} {datasets} prefix={block.id} onchange={props=>onpatch({...block,props})}/>
    </details>
  {/each}
  {#if block.type==='RichText' && !modified && matches(contentGroup)}
    <details><summary>{contentGroup}</summary>
    <div class="rich" use:rich></div>
    </details>
  {/if}
  {#if elements}<details><summary>{core?.type==='core/carousel'?'Slides & content':core?.type==='core/accordion'?'Accordion panels':core?.type==='core/accordion-item'?'Panel content':'Elements'}</summary>
    {#if core?.type==='core/carousel'}<p class="hint">Each module added directly here becomes one slide. Add a Group first when you want several modules (Hero, Image, Heading, Button, etc.) together on one slide.</p>{/if}
    {#if core?.type==='core/accordion'}<p class="hint">Each Accordion Item is one expandable panel. Select a panel to edit its title, then add any modules inside it—text, images, buttons, or layouts.</p>{/if}
    {#if core?.type==='core/accordion-item'}<p class="hint">Add and arrange modules inside this panel. They appear when the visitor expands the accordion item.</p>{/if}
    {#each childrenOfNode as child}<button class="child" onclick={()=>onpick(child.id)}>{child.title}<Icon name="right" size={12}/></button>{/each}
    <button class="child" onclick={oninsert}><Icon name="plus" size={14}/>{core?.type==='core/carousel'?'Add slide content':core?.type==='core/accordion'?'Add accordion panel':core?.type==='core/accordion-item'?'Add panel module':'Add element'}</button>
  </details>{/if}
  {#if core?.type==='core/container' && matches('Section width full page wide content width')}
    <details><summary>Section width</summary>
      <label>Section width<select value={core.style?.width==='full'?'full':core.style?.width==='wide'?'wide':'content'} onchange={e=>setStyle('width',e.currentTarget.value==='content'?'':e.currentTarget.value)}>
        <option value="content">Content width</option><option value="wide">Wide content</option><option value="full">Full page</option>
      </select></label>
    </details>
  {/if}
  {#if order}<details><summary>Order</summary><div class="order">
    <button disabled={position<1} onclick={()=>onmove(-1)}>Move up</button>
    <button disabled={position>=count-1} onclick={()=>onmove(1)}>Move down</button>
  </div>{@render moveTo()}</details>{/if}
  {#if meta}<details><summary>Meta</summary>{@render layerName()}</details>{/if}
  {#if !isHero && !contentGroups.length && (block.type!=='RichText'||modified||!matches(contentGroup)) && !elements && !contentBackground && !order && !meta}<p>No matching settings.</p>{/if}
{:else if tab==='Design'}
  {#if rules.length}
    <label>Style target<select bind:value={ruleTarget}>
      <option value="">Selected module (automatic)</option>
      <option value="content">Module content</option>
      {#each [...new Map(rules.map(rule=>[ruleKey(rule),rule])).entries()] as [key,rule]}
        <option value={key}>{rule.selector}{#each rule.conditions||[] as condition} · @{condition.type} {condition.query}{/each}</option>
      {/each}
    </select></label>
  {/if}
  {#if block.type==='core/navigation'}
    <details open><summary>Menu styling</summary>
      <label>Navigation position<select aria-label="Navigation position" value={block.props.floating||'none'} onchange={e=>navigationProp('floating',e.currentTarget.value)}><option value="none">Normal</option><option value="sticky">Sticky</option><option value="floating">Floating</option></select></label>
      {#if block.props.floating==='floating' || block.props.floating==='sticky'}
        <label>Top offset (px)<input type="number" min="0" max="200" value={block.props.floatTop??16} onchange={e=>navigationProp('floatTop',e.currentTarget.valueAsNumber)}/></label>
      {/if}
      {#if block.props.floating==='floating'}
        <label>Side inset (px)<input type="number" min="0" max="120" value={block.props.floatInset??24} onchange={e=>navigationProp('floatInset',e.currentTarget.valueAsNumber)}/></label>
        <label>Floating background<input type="color" value={block.props.surfaceColor||'#ffffff'} oninput={e=>navigationProp('surfaceColor',e.currentTarget.value)}/></label>
        <label>Corner radius (px)<input type="number" min="0" max="48" value={block.props.radius??28} onchange={e=>navigationProp('radius',e.currentTarget.valueAsNumber)}/></label>
        <label>Shadow<select value={block.props.shadow||'soft'} onchange={e=>navigationProp('shadow',e.currentTarget.value)}><option value="none">None</option><option value="soft">Soft</option><option value="strong">Strong</option></select></label>
      {/if}
      <label>Menu layout<select aria-label="Menu layout" value={block.props.layout||'left'} onchange={e=>navigationProp('layout',e.currentTarget.value)}>{#each ['left','center','right'] as value}<option>{value}</option>{/each}</select></label>
      <label>Link style<select aria-label="Link style" value={block.props.linkStyle||'plain'} onchange={e=>navigationProp('linkStyle',e.currentTarget.value)}>{#each ['plain','underline','underline-hover','pill','outline'] as value}<option>{value}</option>{/each}</select></label>
      {#each [['textColor','Text color','#202c42'],['activeColor','Active link color','#315bc5'],['dropdownColor','Dropdown text color','#202c42'],['dropdownBackground','Dropdown background','#ffffff']] as [key,label,value]}
        <label>{label}<input type="color" value={block.props[key]||value} oninput={e=>navigationProp(key,e.currentTarget.value)}/></label>
      {/each}
      <label>Menu font size<input type="number" min="10" max="48" value={block.props.fontSize||14} onchange={e=>navigationProp('fontSize',e.currentTarget.valueAsNumber)}/></label>
      <label>Menu gap<input type="number" min="0" max="100" value={block.props.gap??12} onchange={e=>navigationProp('gap',e.currentTarget.valueAsNumber)}/></label>
    </details>
  {/if}

  {#if (core||isHero) && matches('Layout Layout Style Flex Grid Horizontal Gap Vertical Gap Layout Direction Justify Content Align Items Layout Wrapping Align Content Grid Columns Justify Items Text Logo Alignment Make Fullscreen')}
    <details class="layout-controls">
      <summary>Layout <span class="modified-dot">•</span></summary>
      {#if isHero}
        <label>Text &amp; Logo Alignment<select value={heroStyles('.zp-hero-copy')['text-align']||core?.style?.textAlign||'center'} onchange={e=>heroDesign('.zp-hero-copy',{'text-align':e.currentTarget.value,'align-items':e.currentTarget.value==='left'?'flex-start':e.currentTarget.value==='right'?'flex-end':'center'})}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select></label>
        <label class="check-line"><input type="checkbox" checked={rules[index]?.declarations['min-height']==='100svh'} onchange={e=>design('min-height',e.currentTarget.checked?'100svh':'')}/> Make Fullscreen</label>
      {/if}
      <label>Layout Style<select value={rules[index]?.declarations.display||'flex'} onchange={e=>designValues({display:e.currentTarget.value,...(e.currentTarget.value==='grid'&&!rules[index]?.declarations['grid-template-columns']?{'grid-template-columns':'repeat(2, minmax(0, 1fr))'}:{})})}>
        <option value="flex">Flex</option><option value="grid">Grid</option>
      </select></label>
      <div class="layout-pair">
        <label>Horizontal Gap<div class="unit-input"><input type="number" min="0" max="500" value={parseFloat(rules[index]?.declarations['column-gap']||rules[index]?.declarations.gap||'30')||0} oninput={e=>design('column-gap',e.currentTarget.value+'px')}/><span>px</span></div></label>
        <label>Vertical Gap<div class="unit-input"><input type="number" min="0" max="500" value={parseFloat(rules[index]?.declarations['row-gap']||rules[index]?.declarations.gap||(isHero?'20':'30'))||0} oninput={e=>design('row-gap',e.currentTarget.value+'px')}/><span>px</span></div></label>
      </div>
      {#if (rules[index]?.declarations.display||'flex')==='flex'}
        <label>Layout Direction<select value={rules[index]?.declarations['flex-direction']||(isHero?'column':'row')} onchange={e=>design('flex-direction',e.currentTarget.value)}>
          <option value="row">Row →</option><option value="column">Column ↓</option><option value="row-reverse">Row reverse ←</option><option value="column-reverse">Column reverse ↑</option>
        </select></label>
        <div class="layout-option"><span>Justify Content</span><div class="option-buttons">
          {#each [{v:'flex-start',t:'Start',g:'align-left'},{v:'center',t:'Center',g:'align-horizontal-center'},{v:'flex-end',t:'End',g:'align-right'},{v:'space-between',t:'Between',g:'align-horizontal-space-between'},{v:'space-around',t:'Around',g:'align-horizontal-space-around'},{v:'space-evenly',t:'Evenly',g:'align-horizontal-distribute-center'}] as o}
            <button type="button" class:active={(rules[index]?.declarations['justify-content']||(isHero?'center':'flex-start'))===o.v} title={o.t} aria-label={o.t} onclick={()=>design('justify-content',o.v)}>{#if o.v==='flex-start'}⇤{:else if o.v==='center'}↔{:else if o.v==='flex-end'}⇥{:else if o.v==='space-between'}⇤　⇥{:else if o.v==='space-around'}↔{:else}⇆{/if}</button>
          {/each}
        </div></div>
        <div class="layout-option"><span>Align Items</span><div class="option-buttons">
          {#each [{v:'flex-start',t:'Start',s:'⌜'},{v:'center',t:'Center',s:'⊞'},{v:'flex-end',t:'End',s:'⌟'},{v:'stretch',t:'Stretch',s:'↕'}] as o}
            <button type="button" class:active={(rules[index]?.declarations['align-items']||(isHero?'center':'stretch'))===o.v} title={o.t} aria-label={o.t} onclick={()=>design('align-items',o.v)}>{o.s}</button>
          {/each}
        </div></div>
        <div class="layout-option"><span>Layout Wrapping</span><div class="option-buttons">
          {#each [{v:'nowrap',t:'No wrap',s:'⊘'},{v:'wrap',t:'Wrap',s:'↩'},{v:'wrap-reverse',t:'Wrap reverse',s:'↪'}] as o}
            <button type="button" class:active={(rules[index]?.declarations['flex-wrap']||'nowrap')===o.v} title={o.t} aria-label={o.t} onclick={()=>design('flex-wrap',o.v)}>{o.s}</button>
          {/each}
        </div></div>
        <div class="layout-option"><span>Align Content</span><div class="option-buttons">
          {#each [{v:'stretch',t:'Stretch',s:'↕'},{v:'flex-start',t:'Start',s:'⇡'},{v:'center',t:'Center',s:'↕'},{v:'flex-end',t:'End',s:'⇣'},{v:'space-between',t:'Between',s:'⇵'},{v:'space-around',t:'Around',s:'↕'}] as o}
            <button type="button" class:active={(rules[index]?.declarations['align-content']||'stretch')===o.v} title={o.t} aria-label={o.t} onclick={()=>design('align-content',o.v)}>{o.s}</button>
          {/each}
        </div></div>
      {:else}
        <label>Grid Columns<input value={rules[index]?.declarations['grid-template-columns']||'repeat(2, minmax(0, 1fr))'} oninput={e=>design('grid-template-columns',e.currentTarget.value)}/></label>
        <label>Justify Items<select value={rules[index]?.declarations['justify-items']||'stretch'} onchange={e=>design('justify-items',e.currentTarget.value)}><option>stretch</option><option>start</option><option>center</option><option>end</option></select></label>
        <label>Align Items<select value={rules[index]?.declarations['align-items']||'stretch'} onchange={e=>design('align-items',e.currentTarget.value)}><option>stretch</option><option>start</option><option>center</option><option>end</option></select></label>
      {/if}
    </details>
  {/if}
  {#if isHero}<HeroDesignSettings {matches} {modified} styles={heroStyles} onstyle={heroDesign}/>{@render designFields()}{/if}
  {#if spacingVisible}
    <details class="spacing-controls" bind:open={spacingOpen}>
      <summary>Spacing <span class="modified-dot">•</span></summary>
      {#each [{kind:'margin',label:'Margin',sides:['top','bottom','left','right']},{kind:'padding',label:'Padding',sides:['top','bottom','left','right']}] as section}
        <section class="spacing-section">
          <div class="border-section-heading">{section.label} <span class="modified-dot">•</span></div>
          <div class="spacing-grid">
            {#each section.sides as side}
              {@const property=`${section.kind}-${side}`}
              <label class={`spacing-side ${side}`}>
                <span class="visually-hidden">{section.label} {side}</span>
                <div class="unit-input"><input aria-label={`${section.label} ${side}`} type="number" min={section.kind==='padding'?0:-500} max="1000" value={parseFloat(spacingValue(property,section.kind))||0} oninput={e=>updateSpacing(section.kind as 'margin'|'padding',side,e.currentTarget.value?e.currentTarget.value+'px':'')}/><span>px</span></div>
                <span class="side-caption">{side[0].toUpperCase()+side.slice(1)}</span>
              </label>
            {/each}
            <button class="spacing-link" type="button" aria-label={`${section.label} sides ${section.kind==='margin'?marginLinked?'linked':'unlinked':paddingLinked?'linked':'unlinked'}`} title="Link all four sides" aria-pressed={section.kind==='margin'?marginLinked:paddingLinked} onclick={()=>toggleSpacingLink(section.kind as 'margin'|'padding')}>
              {#if section.kind==='margin'?marginLinked:paddingLinked}<Icon name="link" size={18}/>{:else}<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.1 0l2.1-2.1a5 5 0 0 0-7.1-7.1l-1.2 1.2M14 11a5 5 0 0 0-7.1 0l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.2-1.2"/><path d="m4 4 16 16"/></svg>{/if}
            </button>
          </div>
        </section>
      {/each}
      <label class="spacing-gap">Gap<div class="unit-input"><input aria-label="Gap" type="number" min="0" max="1000" value={parseFloat(spacingValue('gap','gap'))||0} oninput={e=>design('gap',e.currentTarget.value?e.currentTarget.value+'px':'')}/><span>px</span></div></label>
    </details>
  {/if}
  {#if matches('Border Border Radius Border Styles Border Width Border Color Border Style Top Right Bottom Left All sides') && (!modified || core?.style?.borderRadius!==undefined || ['border-radius','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','border-width','border-style','border-color','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','border-top-color','border-right-color','border-bottom-color','border-left-color'].some(property=>borderDeclarations[property]))}
    <details class="border-controls" bind:open={borderOpen}>
      <summary>Border <span class="modified-dot">•</span></summary>
      <div class="radius-section">
        <div class="border-section-heading"><span>Border Radius <span class="modified-dot">•</span></span></div>
        <div class="radius-editor">
          {#each [
            {property:'border-top-left-radius',label:'Top left radius',corner:'top-left'},
            {property:'border-top-right-radius',label:'Top right radius',corner:'top-right'},
            {property:'border-bottom-left-radius',label:'Bottom left radius',corner:'bottom-left'},
            {property:'border-bottom-right-radius',label:'Bottom right radius',corner:'bottom-right'}
          ] as corner}
            <label class="radius-input" class:top-left={corner.corner==='top-left'} class:top-right={corner.corner==='top-right'} class:bottom-left={corner.corner==='bottom-left'} class:bottom-right={corner.corner==='bottom-right'}>
              <span class="visually-hidden">{corner.label}</span>
              <input aria-label={corner.label} type="number" min="0" max="999" value={parseFloat(borderValues.radius(corner.property))||0} oninput={e=>updateRadius(corner.property,e.currentTarget.value+'px')}/><span>px</span>
            </label>
          {/each}
          <div class="radius-preview" aria-hidden="true" style={`border-radius:${borderValues.radius('border-top-left-radius')} ${borderValues.radius('border-top-right-radius')} ${borderValues.radius('border-bottom-right-radius')} ${borderValues.radius('border-bottom-left-radius')}`}><span class="radius-diagonal one"></span><span class="radius-diagonal two"></span></div>
          <button class="radius-link" type="button" aria-label={radiusLinked?'Unlink corner radii':'Link corner radii'} title={radiusLinked?'Unlink corner radii':'Link corner radii'} aria-pressed={radiusLinked} onclick={()=>radiusLinked=!radiusLinked}>
            {#if radiusLinked}<Icon name="link" size={19}/>{:else}<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.1 0l2.1-2.1a5 5 0 0 0-7.1-7.1l-1.2 1.2M14 11a5 5 0 0 0-7.1 0l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.2-1.2"/><path d="m4 4 16 16"/></svg>{/if}
          </button>
        </div>
      </div>
      <div class="border-section-heading"><span>Border Sides</span></div>
      <div class="border-side-tabs" role="group" aria-label="Border sides">
        {#each ['all','top','right','bottom','left'] as side}
          <button type="button" class:active={borderSide===side} aria-pressed={borderSide===side} aria-label={side==='all'?'All sides':`${side[0].toUpperCase()+side.slice(1)} border`} title={side==='all'?'All sides':`${side[0].toUpperCase()+side.slice(1)} border`} onclick={()=>borderSide=side}>
            <svg class="border-side-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14"/><path class:chosen={side==='all'||side==='top'} d="M5 5h14"/><path class:chosen={side==='all'||side==='right'} d="M19 5v14"/><path class:chosen={side==='all'||side==='bottom'} d="M5 19h14"/><path class:chosen={side==='all'||side==='left'} d="M5 5v14"/></svg>
          </button>
        {/each}
      </div>
      <div class="border-preview" aria-hidden="true" style={`border:0 solid transparent;${borderStyleProperty}:${borderStyleValue};${borderWidthProperty}:${borderWidthValue};${borderColorProperty}:${borderColorValue};border-radius:${borderValues.radius('border-top-left-radius')} ${borderValues.radius('border-top-right-radius')} ${borderValues.radius('border-bottom-right-radius')} ${borderValues.radius('border-bottom-left-radius')}`}></div>
      <label>Border Width<div class="unit-input"><input aria-label="Border width" type="number" min="0" max="100" value={parseFloat(borderWidthValue)||0} oninput={e=>updateBorderWidth(e.currentTarget.value+'px')}/><span>px</span></div></label>
      <label>Border Color<div class="unit-input border-color-control"><input aria-label="Pick border color" type="color" value={colorInputValue(borderColorValue)} oninput={e=>design(borderColorProperty,e.currentTarget.value)}/><input aria-label="Border color value" value={borderColorValue} oninput={e=>design(borderColorProperty,e.currentTarget.value)}/></div></label>
      <label>Border Style<select aria-label="Border style" value={borderStyleValue} onchange={e=>design(borderStyleProperty,e.currentTarget.value)}>
        {#each ['none','solid','dashed','dotted','double','groove','ridge','inset','outset'] as style}<option value={style}>{style[0].toUpperCase()+style.slice(1)}</option>{/each}
      </select></label>
    </details>
  {/if}
  <div class="scope"><strong>{device==='mobile'?'Phone':device==='tablet'?'Tablet':'Desktop'}</strong>
    <label>State<select bind:value={pseudo}>{#each ['default','hover','focus-visible','active'] as s}<option>{s}</option>{/each}</select></label>
  </div>
  {#if isHero}<HeroDesignSettings effects {matches} {modified} styles={heroStyles} onstyle={heroDesign}/>{:else}{@render designFields()}{/if}
  {#if !isHero}{@render backgroundSettings()}{/if}
  {#if core && groups.length}<details><summary>Theme presets (all devices)</summary>
    {#each groups as group}{#each group.keys as key}
        {#if key==='width'}
          <label>Width
            <select value={['content','wide','full'].includes(core?.style?.width||'')?core?.style?.width||'':'custom'} onchange={e=>setStyle('width',e.currentTarget.value==='custom'?'100%':e.currentTarget.value)}>
              <option value="">Theme default</option><option value="full">Full width (100%)</option><option value="wide">Wide</option><option value="content">Content</option><option value="custom">Custom CSS width…</option>
            </select>
            {#if core?.style?.width && !['content','wide','full'].includes(core.style.width)}
              <div class="unit-input"><input aria-label="Custom width" value={core.style.width} placeholder="100%, 1200px, 100vw" onchange={e=>setStyle('width',e.currentTarget.value.trim())}/><span>CSS</span></div>
            {/if}
            <span class="hint">Supports px, %, vw, vh, rem, em, ch and more. Example: 100% or 100vw.</span>
          </label>
        {:else}{@render styleField(key)}{/if}
      {/each}{/each}
  </details>{/if}
  {#if responsive}<details><summary>Custom CSS</summary>
    <label>CSS property<select bind:value={prop}>{#each ['padding','margin','gap','width','height','max-width','min-height','aspect-ratio','display','flex-direction','flex-wrap','flex-grow','flex-shrink','flex-basis','justify-content','align-items','grid-template-columns','grid-column','row-gap','column-gap','background','background-color','color','font-size','font-family','font-weight','line-height','letter-spacing','text-align','border','border-radius','box-shadow','position','top','opacity','transform','transition','filter','overflow'] as p}<option>{p}</option>{/each}</select></label>
    <label>CSS value<input bind:value={cssValue} placeholder="Inherited" /></label>
    <button onclick={()=>design(prop,cssValue)}>Apply value</button><button disabled={!override} onclick={()=>design(prop,'')}>Reset value</button>
  </details>{/if}
  {#if !fields.length && !(core && groups.length) && !responsive}<p>No matching settings.</p>{/if}
  {#if matches('Animation Animation Style Fade Slide Bounce Zoom Flip Fold Roll None Duration Delay Starting Opacity') }
    <details class="layout-controls animation-controls">
      <summary>Animation <span class="modified-dot">•</span></summary>
      <span>Animation Style</span>
      <div class="animation-grid">
        {#each [{value:'none',label:'None',symbol:'⊘'},{value:'fade',label:'Fade',symbol:'▦'},{value:'slide',label:'Slide',symbol:'⇥'},{value:'bounce',label:'Bounce',symbol:'⌁'},{value:'zoom',label:'Zoom',symbol:'⊡'},{value:'flip',label:'Flip',symbol:'◧'},{value:'fold',label:'Fold',symbol:'◩'},{value:'roll',label:'Roll',symbol:'◎'}] as option}
          <button type="button" class:active={animationStyle===option.value} aria-pressed={animationStyle===option.value} onclick={()=>setAnimation(option.value)}><span>{option.symbol}</span>{option.label}</button>
        {/each}
      </div>
      {#if animationStyle!=='none'}
        <button type="button" class="animation-preview-button" onclick={()=>onpatch(block,'animation:replay')}>Preview animation <Icon name="play" size={14}/></button>
        <label>Animation Duration<div class="unit-input"><input type="number" min="0" max="10000" step="50" value={animationDuration} oninput={e=>setAnimation(animationStyle,Number(e.currentTarget.value),animationDelay,animationOpacity)}/><span>ms</span></div></label>
        <label>Animation Delay<div class="unit-input"><input type="number" min="0" max="10000" step="50" value={animationDelay} oninput={e=>setAnimation(animationStyle,animationDuration,Number(e.currentTarget.value),animationOpacity)}/><span>ms</span></div></label>
        <label>Animation Starting Opacity<div class="unit-input"><input type="number" min="0" max="1" step="0.05" value={animationOpacity} oninput={e=>setAnimation(animationStyle,animationDuration,animationDelay,Number(e.currentTarget.value))}/><span>0–1</span></div></label>
      {/if}
      <p class="hint">Animation runs when the element is rendered. Visitors who prefer reduced motion will see the static layout.</p>
    </details>
  {/if}
{:else if tab==='Advanced'}
  {#if matches('Custom CSS')}
    <details><summary>Custom CSS</summary>
      <label>Block CSS<textarea rows="10" bind:value={customCss} spellcheck="false"/></label>
      <p class="hint">CSS is scoped to this block. Use .zp-node for its wrapper and classes for its content.</p>
      <button type="button" disabled={cssBusy} onclick={()=>void applyCss()}>{cssBusy?'Applying CSS…':'Apply CSS'}</button>
    </details>
  {/if}
  {@const classes=core && matches('CSS classes') && (!modified||core.className)}
  {#if matches('Visibility Disable On Horizontal overflow Vertical overflow')}
    <details><summary>Visibility</summary>
      <fieldset><legend>Disable on</legend>{#each ['phone','tablet','desktop'] as const as d}
        <label><input type="checkbox" checked={advanced.hidden?.includes(d)} onchange={e=>setAdvanced('hidden',e.currentTarget.checked?[...(advanced.hidden||[]),d]:advanced.hidden?.filter(item=>item!==d))}/>{fieldLabel(d)}</label>
      {/each}</fieldset>
      {#each ['overflowX','overflowY'] as const as k}
        <label>{k==='overflowX'?'Horizontal':'Vertical'} overflow<select value={advanced[k]||''} onchange={e=>setAdvanced(k,e.currentTarget.value||undefined)}><option value="">Default</option>{#each ['visible','hidden','scroll','auto'] as v}<option>{v}</option>{/each}</select></label>
      {/each}
    </details>
  {/if}
  {#if matches('Position Location Origin Offset Z Index')}
    <details><summary>Position</summary><label>Position<select aria-label="Position" value={advanced.position||''} onchange={e=>setAdvanced('position',e.currentTarget.value||undefined)}><option value="">Default</option>{#each ['relative','absolute','fixed'] as v}<option>{v}</option>{/each}</select></label>
      {#if advanced.position}<label>Offset origin<select value={advanced.origin||'top left'} onchange={e=>setAdvanced('origin',e.currentTarget.value)}>{#each ['top','center','bottom'] as v}{#each ['left','center','right'] as h}<option>{v} {h}</option>{/each}{/each}</select></label>
      {#each ['x','y'] as const as k}<label>{k==='x'?'Horizontal':'Vertical'} offset (px)<input type="number" value={advanced[k]??0} onchange={e=>setAdvanced(k,e.currentTarget.valueAsNumber||0)}/></label>{/each}{/if}
      <label>Z index<input type="number" value={advanced.zIndex??''} onchange={e=>setAdvanced('zIndex',e.currentTarget.value?e.currentTarget.valueAsNumber:undefined)}/></label>
    </details>
  {/if}
  {#if matches('Scroll Effects Sticky Position Motion Effect Trigger Vertical Horizontal Fade Scale Rotate Blur')}
    <details><summary>Scroll Effects</summary>
      <label>Sticky position<select value={advanced.sticky||''} onchange={e=>setAdvanced('sticky',e.currentTarget.value||undefined)}><option value="">None</option><option value="top">Top</option><option value="bottom">Bottom</option><option value="both">Top and bottom</option></select></label>
      {#if advanced.sticky}{#each ['stickyTop','stickyBottom'] as const as k}{#if advanced.sticky==='both'||(k==='stickyTop')===(advanced.sticky==='top')}<label>{fieldLabel(k)} offset (px)<input type="number" value={advanced[k]??0} onchange={e=>setAdvanced(k,e.currentTarget.valueAsNumber||0)}/></label>{/if}{/each}{/if}
      {#each effects as [key,label,defaults]}
        <label><input type="checkbox" checked={!!advanced[key]} onchange={e=>setAdvanced(key,e.currentTarget.checked?[...defaults]:undefined)}/>{label}</label>
        {#if advanced[key]}{#each ['Start','Middle','End'] as phase,i}<label>{phase}<input type="number" value={advanced[key]?.[i]} onchange={e=>setAdvanced(key,advanced[key]?.map((v,j)=>i===j?e.currentTarget.valueAsNumber:v))}/></label>{/each}
          {@const stops=advanced.timeline?.[key]||[0,50,50,100]}
          <fieldset><legend>Viewport timeline (%)</legend>
            {#each ['Start','Middle starts','Middle ends','End'] as phase,i}
              <label>{phase}<input type="number" min="0" max="100" value={stops[i]} onchange={e=>setAdvanced('timeline',{...advanced.timeline,[key]:stops.map((v,j)=>i===j?e.currentTarget.valueAsNumber:v)})}/></label>
            {/each}
          </fieldset>
        {/if}
      {/each}
      <label>Motion effect trigger<select value={advanced.trigger||'middle'} onchange={e=>setAdvanced('trigger',e.currentTarget.value)}>{#each ['top','middle','bottom'] as v}<option>{v}</option>{/each}</select></label>
    </details>
  {/if}
  {#if classes && core}<details><summary>CSS classes</summary><label>CSS classes<input value={core.className||''} onchange={e=>onpatch({...core,className:e.currentTarget.value})}/></label></details>{/if}
  {#if meta}<details><summary>Meta</summary>{@render layerName()}</details>{/if}
  {#if matches('Module ID') && !modified}<p>Module ID <code>{block.id}</code></p>{/if}
{:else}<p>This classic block uses the active theme’s styles.</p>{/if}
{#if error}<p role="alert">{error}</p>{/if}
{#snippet designField(field: DesignField)}
  <BuilderDesignField {field} value={rules[index]?.declarations[field.property]||''} inherited={computed[field.property]} media={field.image?rules[index]?.backgroundMedia:undefined}
    onchange={(v,media)=>design(field.property,v,media)}/>
{/snippet}
{#snippet designFields()}
  {#each fields as group (group.title)}
    <details><summary>{group.title}</summary>
      {#each group.fields as field (field.property)}{@render designField(field)}{/each}
    </details>
  {/each}
{/snippet}
<style>
  .settings-tabs,.search-row,details{margin-inline:-16px;border-bottom:1px solid var(--border)}
  .settings-tabs{display:flex;align-items:stretch;padding:0 7px;min-height:40px}
  button{font:inherit;color:var(--ink);background:var(--field);border:1px solid var(--border);border-radius:3px;cursor:pointer}
  button:hover{background:var(--surface-soft)}button:disabled{cursor:not-allowed}
  .settings-tabs button{border:0;border-radius:0;padding:8px;font-size:12px;font-weight:600;background:transparent;color:var(--muted)}
  .settings-tabs button[aria-pressed=true]{box-shadow:inset 0 -3px var(--accent);color:var(--accent)}
  label.device{position:relative;display:flex;align-items:center;gap:3px;margin:0 4px 0 auto;color:var(--ink)}
  .device select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.device:focus-within{outline:2px solid var(--accent)}
  .search-row{padding:15px 16px}.search{display:flex;align-items:center;gap:4px;height:29px;padding-left:8px;border:1px solid var(--border);border-radius:3px;color:var(--muted);background:var(--field)}
  .search:focus-within{outline:2px solid var(--accent);outline-offset:1px}
  .search input[type=search]{flex:1;min-width:0;height:26px;min-height:0;border:0;padding:0 3px;outline:0;box-shadow:none;background:transparent;color:var(--ink)}
  .search button{display:grid;place-items:center;align-self:stretch;width:27px;border:0;border-radius:0;background:transparent}
  .search button[aria-pressed=true]{background:var(--accent);color:var(--surface)}
  details{padding:0 16px}details[open]{padding-bottom:16px}
  summary{display:flex;align-items:center;gap:8px;min-height:45px;font-size:12px;font-weight:650;cursor:pointer;list-style:none}
  summary::-webkit-details-marker{display:none}summary::before{content:'';border:4px solid transparent;border-left-color:currentColor;border-right-width:0}
  details[open]>summary{color:var(--accent)}details[open]>summary::before{transform:rotate(90deg)}
  label{display:grid;gap:5px;margin:8px 0;font-size:12px}input,select{width:100%;min-width:0}
  .scope,.scope label{display:flex;align-items:center;gap:8px}.scope{justify-content:space-between;font-size:12px}
  .background-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;border-bottom:1px solid var(--border);margin:4px 0 10px}
  .background-tabs button{display:grid;place-items:center;min-width:0;min-height:36px;height:36px;padding:4px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);line-height:1}
  .background-tabs button.active{border-bottom-color:var(--accent);color:var(--accent)}
  .background-add{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:125px;border:1px solid var(--border);border-radius:4px;background:var(--field);color:var(--ink)}
  .background-preview{display:grid;gap:8px}.background-preview img{width:100%;height:140px;object-fit:cover;border:1px solid var(--border);border-radius:4px}
  .background-preview>div{display:flex;gap:8px}.background-preview button,.background-reset{padding:6px 9px;color:var(--accent)}
  .background-reset{margin-top:10px;border:1px solid var(--border);border-radius:4px}
  .check-line{display:flex;flex-direction:row;align-items:center;gap:8px}.check-line input{width:auto}
  .animation-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0 14px}
  .animation-grid button{display:grid;justify-items:center;align-content:center;gap:4px;min-width:0;min-height:58px;padding:6px 3px;border:1px solid transparent;background:transparent;color:var(--muted);font-size:11px}
  .animation-grid button span{font-size:19px;line-height:1.2}
  .animation-grid button.active{border-color:var(--accent);background:var(--surface-soft);color:var(--accent)}
  .animation-grid button:hover{border-color:var(--border)}
  .animation-preview-button{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:34px;margin:0 0 10px;border:1px solid var(--accent);color:var(--accent)}
  .layout-controls{margin-top:8px}
  .layout-controls>label{margin:12px 0}
  .layout-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .unit-input{display:flex;align-items:center;border:1px solid var(--border);border-radius:4px;background:var(--field);padding-right:8px}
  .unit-input input{min-width:0;border:0;background:transparent;padding:7px 8px;outline:0}
  .unit-input span{color:var(--muted);font-size:11px}
  .layout-option{display:grid;gap:7px;margin:14px 0}
  .layout-option>span{font-size:12px;color:var(--muted)}
  .option-buttons{display:flex;flex-wrap:wrap;gap:5px}
  .option-buttons button{display:grid;place-items:center;min-width:29px;height:29px;padding:0 5px;font-size:15px;color:var(--muted)}
  .option-buttons button.active{border-color:var(--accent);background:var(--surface-soft);color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
  .spacing-controls{padding-bottom:16px}
  .spacing-section{margin:12px 0 22px}
  .spacing-grid{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:34px 14px}
  .spacing-side{display:grid;gap:5px;min-width:0;margin:0!important}
  .spacing-side .unit-input{height:36px;padding-right:8px}
  .spacing-side .unit-input input{padding:7px 8px}
  .spacing-side .side-caption{text-align:center;color:var(--muted);line-height:1.2}
  .spacing-link{position:absolute;z-index:1;left:50%;top:50%;display:grid;place-items:center;width:30px;height:30px;transform:translate(-50%,-50%);border:0;border-radius:50%;background:var(--surface);color:var(--accent)}
  .spacing-gap{margin:8px 0 0!important}
  .border-controls{padding-bottom:16px}
  .border-controls label{margin:13px 0}
  .border-section-heading{margin:4px 0 10px;color:var(--muted);font-size:12px}
  .radius-section{margin-bottom:18px}
  .radius-editor{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:36px 36px;gap:112px 24px;align-items:center;padding:10px 25px;border:1px solid var(--border);border-radius:4px}
  .radius-input{z-index:1;display:flex!important;align-items:center;gap:5px;height:36px;margin:0!important;padding:0 10px;border:1px solid var(--border);border-radius:4px;background:var(--field);color:var(--muted)}
  .radius-input input{width:100%;min-width:0;padding:0;border:0;background:transparent;outline:0;color:var(--ink);font-size:13px}
  .radius-input span{font-size:11px}.radius-input.top-left{grid-area:1/1}.radius-input.top-right{grid-area:1/2}.radius-input.bottom-left{grid-area:2/1}.radius-input.bottom-right{grid-area:2/2}
  .radius-preview{position:absolute;inset:50% 8% auto;height:86px;transform:translateY(-50%);overflow:hidden;border:2px solid var(--accent);border-radius:24px;background:var(--surface);pointer-events:none}
  .radius-diagonal{position:absolute;top:50%;left:-8%;width:116%;height:1px;background:var(--border);transform:rotate(24deg)}.radius-diagonal.two{transform:rotate(-24deg)}
  .radius-link{position:absolute;z-index:2;left:50%;top:50%;display:grid;place-items:center;width:34px;height:34px;transform:translate(-50%,-50%);border:0;border-radius:50%;background:var(--surface);color:var(--accent)}
  .border-side-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border-bottom:1px solid var(--border);margin:0 0 14px}
  .border-side-tabs button{display:grid;place-items:center;min-width:0;height:34px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted)}
  .border-side-tabs button.active{border-bottom-color:var(--accent);color:var(--accent)}
  .border-side-icon{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6}.border-side-icon path{stroke:#aeb9ce;stroke-width:2.4}.border-side-icon path.chosen{stroke:currentColor;stroke-width:3.5}
  .border-preview{display:grid;place-items:center;min-height:132px;margin:0 0 20px;border:0 solid transparent;border-radius:4px;background:var(--surface-soft)}
  .border-color-control{padding:4px 8px;gap:8px}.border-color-control input[type=color]{width:24px;height:24px;padding:0;border:0;background:transparent;cursor:pointer}.border-color-control input:not([type=color]){width:auto;flex:1;border:0;background:transparent;outline:0;color:var(--muted)}
  .visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
  .modified-dot{color:var(--accent);font-size:14px}
  details :global(.block-fields){gap:6px}
  details :global(.block-fields textarea){min-height:54px;height:54px;resize:vertical}
  .order{display:flex;gap:6px}.order button,.child{padding:5px 8px}
  .hint{margin:0 0 8px;color:var(--muted);font-size:12px;line-height:1.5}
  .child{display:flex;align-items:center;justify-content:space-between;width:100%;margin:4px 0}
  code{overflow-wrap:anywhere}.rich{border:1px solid var(--border);padding:10px}.rich :global(.tiptap){min-height:100px;outline-offset:3px}
</style>

