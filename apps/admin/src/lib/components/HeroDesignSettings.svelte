<script lang="ts">
  import BuilderDesignField,{designGroups,type DesignField} from './BuilderDesignField.svelte';
  let {matches,modified,styles,onstyle,effects=false}: {
    matches:(name:string)=>boolean;modified:boolean;
    styles:(target:string)=>Record<string,string>;
    onstyle:(target:string,values:Record<string,string>)=>void;
    effects?:boolean;
  }=$props();
  const text=designGroups[0].fields;
  const groups:{title:string;target:string;fields:DesignField[]}[]=[
    {title:'Scroll Down Icon',target:'.zp-hero-scroll',fields:[{property:'color',label:'Icon color',color:true},{property:'font-size',label:'Icon size',range:[16,96,1,'px']},{property:'bottom',label:'Bottom offset',range:[0,200,1,'px']}]},
    {title:'Image',target:'.zp-hero-image',fields:[{property:'width',label:'Image width',range:[0,1600,1,'px']},{property:'max-width',label:'Image maximum width',range:[0,1600,1,'px']},{property:'height',label:'Image height',range:[0,1000,1,'px']},{property:'object-fit',label:'Image fit',options:{contain:'Contain',cover:'Cover',fill:'Fill'}},{property:'border-radius',label:'Image corner radius',range:[0,200,1,'px']}]},
    {title:'Logo Image',target:'.zp-hero-logo',fields:[{property:'width',label:'Logo width',range:[0,600,1,'px']},{property:'height',label:'Logo height',range:[0,600,1,'px']}]},
    {title:'Overlay',target:'.zp-hero-overlay',fields:[{property:'background-color',label:'Overlay color',color:true},{property:'opacity',label:'Overlay opacity',range:[0,1,0.05,'']}]},
    {title:'Text',target:'.zp-hero-copy',fields:[...text,{property:'gap',label:'Text gap',range:[0,200,1,'px']}]},
    {title:'Title Text',target:'.zp-hero-title',fields:text},
    {title:'Body Text',target:'.zp-hero-body',fields:text},
    {title:'Subtitle Text',target:'.zp-hero-subtitle',fields:text},
    ...[{title:'Button One',target:'.zp-hero-button-one'},{title:'Button Two',target:'.zp-hero-button-two'}].map(group=>({...group,fields:[...text,
      {property:'background-color',label:'Button background',color:true},{property:'padding',label:'Button padding'},{property:'border',label:'Button border'},{property:'border-radius',label:'Button corner radius',range:[0,100,1,'px'] as [number,number,number,string]}
    ]})),
    {title:'Box Shadow',target:'> .zp-dynamic-hero',fields:[{property:'box-shadow',label:'Box shadow'}]},
    {title:'Filters',target:'> .zp-dynamic-hero',fields:[{property:'filter',label:'Filter'},{property:'opacity',label:'Opacity',range:[0,1,0.05,'']}]},
    {title:'Transform',target:'> .zp-dynamic-hero',fields:[{property:'transform',label:'Transform'},{property:'transform-origin',label:'Transform origin'}]},
  ];
</script>

{#each groups.filter(group=>effects===['Box Shadow','Filters','Transform'].includes(group.title)) as group (group.title)}
  {@const values=styles(group.target)}
  {@const fields=group.fields.filter(field=>matches(group.title+' '+field.label) && (!modified||!!values[field.property]))}
  {#if fields.length}
    <details><summary>{group.title}</summary>
      {#each fields as field (field.property)}
        <BuilderDesignField {field} value={values[field.property]||''} onchange={value=>onstyle(group.target,{[field.property]:value})}/>
      {/each}
    </details>
  {/if}
{/each}

<style>
  details{margin-inline:-16px;border-bottom:1px solid var(--border);padding:0 16px}details[open]{padding-bottom:16px}
  summary{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;font-weight:650;min-height:45px;list-style:none}summary::-webkit-details-marker{display:none}summary::before{content:'';border:4px solid transparent;border-left-color:currentColor;border-right-width:0}details[open]>summary{color:var(--accent)}details[open]>summary::before{transform:rotate(90deg)}
  summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
</style>
