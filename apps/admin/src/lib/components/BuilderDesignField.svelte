<script lang="ts" module>
  export type DesignField = {
    property: string; label: string; options?: Record<string,string>; color?: boolean;
    range?: [number,number,number,string]; image?: boolean;
  };
  export const designGroups: {title:string; fields:DesignField[]}[] = [
    {title:'Text',fields:[
      {property:'font-family',label:'Font family',options:{
        'var(--zp-font-body)':'Theme body font','var(--zp-font-heading)':'Theme heading font',
        'system-ui, sans-serif':'System sans','Georgia, serif':'Georgia','Arial, sans-serif':'Arial',
        'Verdana, sans-serif':'Verdana','Tahoma, sans-serif':'Tahoma','"Trebuchet MS", sans-serif':'Trebuchet MS',
        '"Times New Roman", serif':'Times New Roman','"Courier New", monospace':'Courier New'
      }},
      {property:'font-size',label:'Font size',range:[8,120,1,'px']},
      {property:'font-weight',label:'Font weight',options:{'300':'Light','400':'Regular','500':'Medium','600':'Semibold','700':'Bold','800':'Extra bold'}},
      {property:'color',label:'Text color',color:true},
      {property:'text-align',label:'Alignment',options:{left:'Left',center:'Center',right:'Right',justify:'Justify'}},
      {property:'line-height',label:'Line height',range:[0.8,3,0.05,'']},
      {property:'letter-spacing',label:'Letter spacing',range:[-4,12,0.1,'px']},
    ]},
    {title:'Background',fields:[
      {property:'background-color',label:'Background color',color:true},
      {property:'background-image',label:'Background image',image:true}
    ]},
    {title:'Sizing',fields:[
      {property:'width',label:'Width',range:[0,1600,1,'px']},{property:'max-width',label:'Maximum width',range:[0,1600,1,'px']},
      {property:'height',label:'Height',range:[0,1000,1,'px']},{property:'min-height',label:'Minimum height',range:[0,1000,1,'px']}
    ]},
    {title:'Spacing',fields:[
      {property:'padding',label:'Padding',range:[0,160,1,'px']},{property:'margin',label:'Margin',range:[-80,160,1,'px']},
      {property:'gap',label:'Gap',range:[0,96,1,'px']}
    ]},
    {title:'Border',fields:[{property:'border-radius',label:'Corner radius',range:[0,100,1,'px']}]}
  ];
</script>
<script lang="ts">
  import MediaPicker from './MediaPicker.svelte';
  let {field,value,inherited='',media,onchange}:{
    field:DesignField;value:string;inherited?:string;media?:string;onchange:(value:string,media?:string)=>void
  }=$props();
  let picking=$state(false);
  const id=$props.id();
  const displayed=$derived(value || inherited);
  const slider=$derived(field.range);
  const numeric=$derived(displayed.match(/^(-?[\d.]+)(px|%|rem|em)?$/));
  const gradient=$derived(value.match(/^linear-gradient\((\d+)deg, (#[\da-f]{6}), (#[\da-f]{6})\)$/i));
  const imageMode=$derived.by(()=>{
    if(media)return 'image';
    if(gradient)return 'gradient';
    if(!value || value==='none')return value;
    return 'custom';
  });
  function colorHex(color:string) {
    if(/^#[a-f0-9]{6}$/i.test(color))return color;
    if(/^#[a-f0-9]{3}$/i.test(color))return '#'+[...color.slice(1)].map(c=>c+c).join('');
    const rgb=(color.startsWith('rgb')?color:inherited).match(/^rgba?\((\d+), (\d+), (\d+)/);
    return rgb?'#'+rgb.slice(1,4).map(v=>Number(v).toString(16).padStart(2,'0')).join(''):'#000000';
  }
  function setGradient(angle=gradient?.[1]||'90', start=gradient?.[2]||'#254563', end=gradient?.[3]||'#edf3f7'){
    onchange(`linear-gradient(${angle}deg, ${start}, ${end})`);
  }
</script>
<div class="field">
  <div class="heading"><label for={id}>{field.label}</label>
    {#if value || media}<button type="button" aria-label={'Reset '+field.label.toLowerCase()} onclick={()=>onchange('')}>Reset</button>{/if}
  </div>
  {#if field.options}
    <select {id} {value} onchange={e=>onchange(e.currentTarget.value)}>
      <option value="">Inherit</option>
      {#if value && !Object.hasOwn(field.options,value)}<option {value}>{value}</option>{/if}
      {#each Object.entries(field.options) as [key,title]}<option value={key}>{title}</option>{/each}
    </select>
  {:else if field.image}
    <select {id} value={imageMode} onchange={e=>{
      if(e.currentTarget.value==='image'){picking=true;e.currentTarget.value=imageMode;}
      else if(e.currentTarget.value==='gradient')setGradient();
      else onchange(e.currentTarget.value==='none'?'none':'');
    }}>
      <option value="">Inherit</option><option value="none">None</option><option value="image">Media library</option><option value="gradient">Linear gradient</option>
      {#if value && !gradient && value!=='none'}<option value="custom">Custom CSS</option>{/if}
    </select>
    {#if media}<button class="media" onclick={()=>picking=true}><img src={media} width="50" height="32" alt=""/>Replace image</button>{/if}
    {#if gradient}<div class="stops">
      <label>Start color<input type="color" value={gradient[2]} oninput={e=>setGradient(gradient?.[1],e.currentTarget.value)}/></label>
      <label>End color<input type="color" value={gradient[3]} oninput={e=>setGradient(gradient?.[1],gradient?.[2],e.currentTarget.value)}/></label>
    </div><label>Angle · {gradient[1]}°<input type="range" min="0" max="360" value={gradient[1]} oninput={e=>setGradient(e.currentTarget.value)}/></label>{/if}
  {:else}
    <div class="controls">
      {#if field.color}<input type="color" aria-label={'Pick '+field.label.toLowerCase()} value={colorHex(displayed)} oninput={e=>onchange(e.currentTarget.value)}/>{/if}
      <input {id} type="text" {value} placeholder={inherited || 'Inherit'} spellcheck="false"
        onchange={e=>{const raw=e.currentTarget.value.trim();onchange(slider && /^-?(?:\d+|\d*\.\d+)$/.test(raw)?raw+slider[3]:raw);}}/>
    </div>
    {#if slider}
      <input type="range" aria-label={field.label+' slider'+(slider[3]?' ('+slider[3]+')':'')} min={slider[0]} max={slider[1]} step={slider[2]}
        value={numeric && (numeric[2]||'')===slider[3]?Number(numeric[1]):Math.max(0,slider[0])} oninput={e=>onchange(e.currentTarget.value+slider[3])}/>
    {/if}
  {/if}
</div>
{#if picking}<MediaPicker libraryOnly onclose={()=>picking=false} onselect={url=>{picking=false;onchange('',url);}}/>{/if}
<style>
  .field{display:grid;gap:5px;margin-block:12px;font-size:12px}
  .heading,.controls,.stops,.media{display:flex;align-items:center;gap:8px}
  .heading{justify-content:space-between;min-height:24px}.heading label{font-weight:600}
  button{font:inherit;cursor:pointer;color:var(--accent);background:transparent;border:0;padding:4px}
  input,select{width:100%;min-width:0}input[type=color]{width:42px;height:32px;padding:2px;flex:none;cursor:pointer}
  input[type=range]{min-height:24px;padding:0;accent-color:var(--accent);cursor:pointer}
  .stops label{display:grid;gap:4px;flex:1}.stops input{width:100%}.media img{width:50px;height:32px;object-fit:cover}
</style>
