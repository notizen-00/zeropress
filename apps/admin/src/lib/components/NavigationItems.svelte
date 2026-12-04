<script lang="ts">
  import type {NavigationItem} from '@zeropress/shared/theme';
  import MediaPicker from './MediaPicker.svelte';
  let {items=$bindable(),onupdate}: {items:NavigationItem[];onupdate?:(items:NavigationItem[])=>void}=$props();
  let picking=$state<NavigationItem>();
  let tree=$state<NavigationItem[]>([]);
  $effect(()=>{tree=structuredClone($state.snapshot(items));});
  function changed(){
    const next=structuredClone($state.snapshot(tree));
    if(onupdate)onupdate(next);else items=next;
  }
  function add(nodes:NavigationItem[]){nodes.push({id:crypto.randomUUID(),label:'New link',url:'/',children:[]});changed();}
  function reorder(nodes:NavigationItem[],index:number,direction:number){
    const target=index+direction;
    if(target<0||target>=nodes.length)return;
    [nodes[index],nodes[target]]=[nodes[target],nodes[index]];changed();
  }
</script>
{#snippet links(nodes: NavigationItem[], depth: number)}
  <ol class="menu-tree">
    {#each nodes as item, index (item.id)}<li>
        <div class="menu-row">
          <label>Label<input bind:value={item.label} maxlength="100" /></label><label
            >URL<input bind:value={item.url} placeholder="/about/" /></label
          >
          <div class="menu-actions">
            <button
              class="button small"
              disabled={index === 0}
              onclick={() => reorder(nodes, index, -1)}
              aria-label={`Move ${item.label} up`}>↑</button
            ><button
              class="button small"
              disabled={index === nodes.length - 1}
              onclick={() => reorder(nodes, index, 1)}
              aria-label={`Move ${item.label} down`}>↓</button
            ><button
              class="button small"
              disabled={depth >= 7}
              onclick={() => add((item.children ||= []))}>Add child</button
            >{#if index > 0}<button
                class="button small"
                onclick={() => {
                  const [node] = nodes.splice(index, 1);
                  (nodes[index - 1].children ||= []).push(node);changed();
                }}>Indent</button
              >{/if}<button class="text-danger" onclick={() => {nodes.splice(index, 1);changed();}}
              >Remove</button
            >
          </div>
        </div>
        <details><summary>Icon, image &amp; mega menu</summary>
          <label>Icon / symbol
            <select bind:value={item.icon}>
              <option value="">No icon</option><option value="⌂">⌂ Home</option><option value="⌕">⌕ Search</option><option value="✉">✉ Email</option><option value="☎">☎ Phone</option><option value="⌖">⌖ Location</option><option value="★">★ Star</option><option value="↗">↗ External link</option><option value="☰">☰ Menu</option><option value="⚙">⚙ Settings</option><option value="♡">♡ Favorite</option><option value="▣">▣ Service</option><option value="🎓">🎓 Education</option>
            </select>
            <input bind:value={item.icon} maxlength="12" placeholder="Or paste an emoji / symbol"/>
          </label>
          <label>Image URL<input bind:value={item.image}/></label>
          <button type="button" onclick={()=>picking=item}>Choose image</button>
          <label>Description<input bind:value={item.description} maxlength="200"/></label>
          <label><input type="checkbox" bind:checked={item.mega}/>Mega menu</label>
          {#if item.mega}<label>Columns<select bind:value={item.columns}>{#each [2,3,4,5,6] as n}<option value={n}>{n}</option>{/each}</select></label>{/if}
        </details>
        {#if item.children?.length}{@render links(item.children, depth + 1)}{/if}
      </li>{/each}
  </ol>
{/snippet}
<div onchange={changed} role="group" aria-label="Navigation links">
{@render links(tree,0)}
<button type="button" onclick={()=>add(tree)}>Add link</button>
</div>
{#if picking}<MediaPicker onclose={()=>picking=undefined} onselect={url=>{if(picking)picking.image=url;changed();picking=undefined;}}/>{/if}
<style>
  ol{list-style:none;padding:0}ol ol{padding-left:12px;border-left:1px solid var(--border)}
  li{border:1px solid var(--border);padding:10px;margin:8px 0}
  label{display:grid;gap:4px;margin:8px 0}
  input,select{width:100%;min-width:0}input[type=checkbox]{width:auto}
  .menu-actions{display:flex;flex-wrap:wrap;gap:6px}
  details{margin-top:10px}
</style>
