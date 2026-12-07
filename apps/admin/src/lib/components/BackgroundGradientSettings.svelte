<script lang="ts">
  import {defaultGradient,gradientCss,parseGradient,gradientSchema,type BackgroundGradient} from '@zeropress/shared/background';
  import Icon from './Icon.svelte';
  let {value,settings,onchange,oncss}: {value:string;settings?:BackgroundGradient;onchange:(value:BackgroundGradient)=>void;oncss:(css:string)=>void}=$props();
  let selected=$state(0),custom=$state(false),error=$state('');
  const parsed=$derived(settings&&gradientCss(settings)===value?settings:parseGradient(value));
  const gradient=$derived(parsed||defaultGradient);
  const stopIndex=$derived(Math.min(selected,gradient.stops.length-1));
  const stop=$derived(gradient.stops[stopIndex]);
  const opacity=$derived(stop.color.length===9?Math.round(parseInt(stop.color.slice(7),16)/255*100):100);
  function update(values:Partial<BackgroundGradient>) {
    const result=gradientSchema.safeParse({...gradient,...values});
    if(!result.success){error='Check the gradient values.';return;}
    error='';onchange(result.data);
  }
  function changeStop(values:Partial<BackgroundGradient['stops'][number]>) {
    update({stops:gradient.stops.map((item,i)=>i===stopIndex?{...item,...values}:item)});
  }
  function addStop() {
    const stops=[...gradient.stops,{color:stop.color,position:Math.min(100,stop.position+10)}];
    selected=stops.length-1;update({stops});
  }
</script>

{#if !value}<button class="add" type="button" onclick={()=>update({})}><Icon name="plus" size={14}/> Add Gradient</button>{/if}
{#if value && !parsed}
  <p class="hint">This CSS uses a custom gradient. Keep editing its CSS, or start a visual gradient.</p>
  <button type="button" onclick={()=>onchange(structuredClone(defaultGradient))}>Use visual gradient</button>
{:else}
  <div class="preview" aria-label="Gradient preview" style:background-image={gradientCss(gradient)}></div>
  <div class="stop-track" style:background-image={gradientCss({...gradient,type:'linear',angle:90,length:100,repeat:false})} role="group" aria-label="Gradient stops">
    {#each gradient.stops as item,i}<button type="button" class:selected={i===stopIndex} style:left={item.position+'%'} style:--stop-color={item.color} aria-label={'Select gradient stop '+(i+1)} aria-pressed={i===stopIndex} onclick={()=>selected=i}></button>{/each}
  </div>
  <div class="row">
    <label class="stop-select">Gradient stop<select aria-label="Gradient stop" value={stopIndex} onchange={e=>selected=Number(e.currentTarget.value)}>{#each gradient.stops as item,i}<option value={i}>Stop {i+1} · {item.position}%</option>{/each}</select></label>
    <button type="button" aria-label="Add gradient stop" title="Add gradient stop" disabled={gradient.stops.length>=12} onclick={addStop}><Icon name="plus" size={15}/></button>
    <button type="button" aria-label="Remove gradient stop" title="Remove gradient stop" disabled={gradient.stops.length<=2} onclick={()=>{const stops=gradient.stops.filter((_,i)=>i!==stopIndex);selected=Math.max(0,stopIndex-1);update({stops});}}><Icon name="trash" size={15}/></button>
  </div>
  <label>Stop color<div class="row"><input class="color" type="color" aria-label="Pick gradient stop color" value={stop.color.slice(0,7)} oninput={e=>changeStop({color:e.currentTarget.value+(stop.color.length===9?stop.color.slice(7):'')})}/><input aria-label="Gradient stop color value" value={stop.color} onchange={e=>changeStop({color:e.currentTarget.value.trim()})}/></div></label>
  <div class="pair">
    <label>Stop position (%)<input type="number" min="0" max="100" value={stop.position} onchange={e=>changeStop({position:e.currentTarget.valueAsNumber})}/></label>
    <label>Stop opacity (%)<input type="number" min="0" max="100" value={opacity} onchange={e=>{const alpha=e.currentTarget.valueAsNumber;if(Number.isFinite(alpha)&&alpha>=0&&alpha<=100)changeStop({color:stop.color.slice(0,7)+Math.round(alpha*255/100).toString(16).padStart(2,'0')});else error='Opacity must be between 0 and 100.';}}/></label>
  </div>
  <label>Gradient Type<select aria-label="Gradient Type" value={gradient.type} onchange={e=>update({type:e.currentTarget.value as BackgroundGradient['type']})}><option value="linear">Linear</option><option value="radial">Radial</option><option value="conic">Conic</option></select></label>
  {#if gradient.type!=='radial'}<label>Gradient Direction (deg)<input type="number" min="0" max="360" value={gradient.angle} onchange={e=>update({angle:e.currentTarget.valueAsNumber})}/></label>{/if}
  {#if gradient.type!=='linear'}<label>Gradient Position<select aria-label="Gradient Position" value={gradient.position} onchange={e=>update({position:e.currentTarget.value as BackgroundGradient['position']})}>{#each ['center','top','bottom','left','right','left top','right top','left bottom','right bottom'] as position}<option>{position}</option>{/each}</select></label>{/if}
  <label class="check"><input type="checkbox" checked={gradient.repeat} onchange={e=>update({repeat:e.currentTarget.checked})}/> Repeat Gradient</label>
  <label>Gradient Length (%)<input type="number" min="1" max="200" value={gradient.length} onchange={e=>update({length:e.currentTarget.valueAsNumber})}/></label>
  <label class="check"><input type="checkbox" checked={gradient.aboveImage} onchange={e=>update({aboveImage:e.currentTarget.checked})}/> Place Gradient Above Background Image</label>
{/if}
<button class="css-toggle" type="button" aria-expanded={custom} onclick={()=>custom=!custom}>Edit Gradient CSS</button>
{#if custom}<label>Gradient CSS<textarea value={value} placeholder="linear-gradient(180deg, #315bc5 0%, #29bfa6 100%)" onchange={e=>oncss(e.currentTarget.value.trim())}></textarea></label>{/if}
{#if value}<button class="remove" type="button" onclick={()=>oncss('')}>Remove Gradient</button>{/if}
{#if error}<p role="alert">{error}</p>{/if}

<style>
  label{display:grid;gap:5px;margin:12px 0;font-size:12px}button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:32px;padding:5px 7px;cursor:pointer;border:1px solid var(--border);border-radius:3px;background:var(--field);color:var(--ink);font:inherit;font-size:12px}button:hover{background:var(--surface-soft)}button:disabled{opacity:.45;cursor:not-allowed}button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  .add{width:100%;margin:8px 0}.preview{height:130px;border:1px solid var(--border);border-radius:4px;margin:10px 0 14px}.stop-track{position:relative;height:8px;margin:0 16px 24px;border-radius:4px}.stop-track button{position:absolute;top:50%;transform:translate(-50%,-50%);min-height:28px;width:28px;padding:5px;background:var(--surface);border:1px solid var(--border)}.stop-track button::after{content:'';width:16px;height:16px;background:var(--stop-color);border:1px solid var(--border)}.stop-track button.selected{outline:2px solid var(--accent);outline-offset:1px}
  .row{display:flex;align-items:center;gap:6px;min-width:0}.row>input:not(.color){flex:1;width:0}.row button{width:32px;padding:4px;flex:none}.stop-select{flex:1;margin:0}.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.pair input{width:100%}.color{width:38px!important;min-width:38px;min-height:32px;padding:3px!important;cursor:pointer}.check{display:flex;flex-direction:row;align-items:center;gap:7px}.check input{width:auto;flex:none}.css-toggle,.remove{margin:6px 4px 0 0}.hint,[role=alert]{font-size:12px;line-height:1.5}[role=alert]{color:var(--danger,#b42318)}textarea{width:100%;resize:vertical;min-height:64px}
</style>
