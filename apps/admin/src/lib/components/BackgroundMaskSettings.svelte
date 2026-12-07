<script lang="ts">
  import {defaultMask,maskShapes,maskImage,type BackgroundMask} from '@zeropress/shared/background';
  import Icon from './Icon.svelte';
  let {value,onchange}:{value?:BackgroundMask|null;onchange:(value:BackgroundMask|null)=>void}=$props();
  function update(values:Partial<BackgroundMask>){onchange({...value||defaultMask,...values});}
</script>

<label>Background Mask<select aria-label="Background Mask" value={value?.shape||''} onchange={e=>e.currentTarget.value?update({shape:e.currentTarget.value as BackgroundMask['shape']}):onchange(null)}><option value="">None</option>{#each Object.entries(maskShapes) as [key,shape]}<option value={key}>{shape.label}</option>{/each}</select></label>
<div class="mask-grid" role="group" aria-label="Mask shapes">
  {#each Object.entries(maskShapes) as [key,shape]}
    <button type="button" class:active={value?.shape===key} aria-label={shape.label+' mask'} aria-pressed={value?.shape===key} title={shape.label} onclick={()=>update({shape:key as BackgroundMask['shape']})}><span style:mask-image={maskImage({...defaultMask,shape:key as BackgroundMask['shape']})}></span></button>
  {/each}
</div>
{#if value}
  <div class="checker"><div class="mask-preview" aria-label="Mask preview" style:mask-image={maskImage(value)} style:background-color={value.color} style:opacity={value.opacity}></div></div>
  <label>Mask Color<div class="row"><input class="color" type="color" aria-label="Pick mask color" value={value.color.slice(0,7)} oninput={e=>update({color:e.currentTarget.value})}/><input aria-label="Mask color value" value={value.color} onchange={e=>update({color:e.currentTarget.value.trim()})}/></div></label>
  <label>Mask Opacity (%)<input type="number" min="0" max="100" value={Math.round(value.opacity*100)} onchange={e=>update({opacity:e.currentTarget.valueAsNumber/100})}/></label>
  <span class="caption">Mask Transform</span><div class="transforms" role="group" aria-label="Mask transform">
    <button type="button" class:active={value.flipX} aria-pressed={value.flipX} aria-label="Flip mask horizontally" title="Flip horizontally" onclick={()=>update({flipX:!value?.flipX})}>↔</button>
    <button type="button" class:active={value.flipY} aria-pressed={value.flipY} aria-label="Flip mask vertically" title="Flip vertically" onclick={()=>update({flipY:!value?.flipY})}>↕</button>
    <button type="button" aria-label="Rotate mask" title="Rotate 90 degrees" onclick={()=>update({rotate:((value?.rotate||0)+90)%360})}><Icon name="refresh" size={16}/></button>
    <button type="button" class:active={value.invert} aria-pressed={value.invert} aria-label="Invert mask" title="Invert mask" onclick={()=>update({invert:!value?.invert})}>◐</button>
  </div>
  <label>Mask Aspect Ratio<select aria-label="Mask Aspect Ratio" value={value.aspect} onchange={e=>update({aspect:e.currentTarget.value as BackgroundMask['aspect']})}><option value="landscape">Landscape</option><option value="square">Square</option><option value="portrait">Portrait</option></select></label>
  <label>Mask Size<select aria-label="Mask Size" value={value.size} onchange={e=>update({size:e.currentTarget.value as BackgroundMask['size']})}><option value="stretch">Stretch to Fill</option><option value="cover">Cover</option><option value="contain">Contain</option></select></label>
  <label>Mask Blend Mode<select aria-label="Mask Blend Mode" value={value.blend} onchange={e=>update({blend:e.currentTarget.value as BackgroundMask['blend']})}>{#each ['normal','multiply','screen','overlay','darken','lighten','difference','exclusion','hue','saturation','color','luminosity'] as blend}<option>{blend}</option>{/each}</select></label>
  <button class="remove" type="button" onclick={()=>onchange(null)}><Icon name="trash" size={14}/> Remove Mask</button>
{/if}

<style>
  label{display:grid;gap:5px;font-size:12px;margin:12px 0}button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:36px;cursor:pointer;padding:5px 8px;background:var(--field);color:var(--ink);border:1px solid var(--border);border-radius:3px;font:inherit;font-size:12px}button:hover{background:var(--surface-soft)}button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button.active{border-color:var(--accent);background:var(--surface-soft);box-shadow:inset 0 0 0 1px var(--accent)}
  .mask-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}.mask-grid button{min-width:0;min-height:44px}.mask-grid span{display:block;width:100%;height:30px;background:var(--accent);mask-size:100% 100%;mask-repeat:no-repeat;mask-position:center}
  .checker{height:110px;border:1px solid var(--border);border-radius:4px;background:repeating-conic-gradient(var(--border) 0% 25%,var(--surface) 0% 50%) 0 0/12px 12px}.mask-preview{height:100%;mask-size:100% 100%;mask-repeat:no-repeat;mask-position:center}.row{display:flex;gap:6px;align-items:center}.row input:not(.color){min-width:0;flex:1;width:0}.color{width:38px!important;min-width:38px;padding:3px!important;cursor:pointer}.caption{font-size:12px}.transforms{display:flex;gap:6px;margin:6px 0}.transforms button{width:40px;font-size:18px}.remove{margin-top:6px}
</style>
