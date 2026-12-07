import { initializeCarousel } from './carousel';

export const themeInteractions = `(() => {
  document.querySelectorAll('[data-zp-carousel]').forEach(${initializeCarousel.toString()});
  document.querySelectorAll('[data-zp-filter]').forEach(select => {
    select.addEventListener('change', () => {
      const grid = document.getElementById(select.dataset.zpFilter);
      if (!grid) return;
      let visible = 0;
      grid.querySelectorAll('[data-category]').forEach(card => {
        card.hidden = !!select.value && card.dataset.category !== select.value;
        if (!card.hidden) visible++;
      });
      const status = select.closest('.zp-node').querySelector('[aria-live]');
      if (status) status.textContent = visible + ' results';
      grid.dispatchEvent(new Event('zp-filter', { bubbles: true }));
    });
  });
  document.querySelectorAll('[data-zp-tabs]').forEach(tabs => {
    const links = [...tabs.querySelectorAll(':scope > nav > a')];
    const activate = index => links.forEach((link, i) => {
      link.setAttribute('role', 'tab'); link.setAttribute('aria-selected', String(i === index));
      link.tabIndex = i === index ? 0 : -1;
      const panel = document.getElementById(link.hash.slice(1));
      if (panel) { panel.hidden = i !== index; panel.setAttribute('role', 'tabpanel'); }
    });
    tabs.querySelector('nav').setAttribute('role', 'tablist');
    links.forEach((link, i) => {
      link.addEventListener('click', e => { e.preventDefault(); activate(i); });
      link.addEventListener('keydown', e => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + links.length) % links.length;
        activate(next); links[next].focus();
      });
    });
    activate(0);
  });
  document.querySelectorAll('[data-zp-dataset]').forEach(root => {
    const rows = [...root.querySelectorAll('[data-zp-row]')].map((node,index) => ({node,index,values:JSON.parse(node.dataset.zpValues || '{}')}));
    const search=root.querySelector('[data-zp-row-search]'),sort=root.querySelector('[data-zp-row-sort]'),direction=root.querySelector('[data-zp-row-direction]'),previous=root.querySelector('[data-zp-row-previous]'),next=root.querySelector('[data-zp-row-next]'),status=root.querySelector('[data-zp-row-status]');
    if(!search||!sort||!direction||!previous||!next||!status)return;
    root.querySelector('.zp-data-controls').hidden=false;
    let page=1;const size=Number(root.dataset.zpDataset)||12;
    const apply=()=>{
      const query=search.value.toLowerCase().trim(),grid=root.querySelector('.zp-data-grid');
      const filter=root.querySelector('[data-zp-page-category]')||(grid?[...document.querySelectorAll('[data-zp-filter]')].find(select=>select.dataset.zpFilter===grid.id):undefined);
      const matches=rows.filter(row=>(!filter?.value||row.node.dataset.category===filter.value)&&(!query||Object.values(row.values).some(value=>String(value??'').toLowerCase().includes(query))));
      matches.sort((a,b)=>!sort.value?a.index-b.index:((typeof a.values[sort.value]==='number'&&typeof b.values[sort.value]==='number'?a.values[sort.value]-b.values[sort.value]:String(a.values[sort.value]??'').localeCompare(String(b.values[sort.value]??''),undefined,{numeric:true}))*Number(direction.value)));
      const pages=Math.max(1,Math.ceil(matches.length/size));page=Math.max(1,Math.min(page,pages));rows.forEach(row=>row.node.hidden=true);
      matches.forEach((row,index)=>{row.node.parentElement.append(row.node);row.node.hidden=index<(page-1)*size||index>=page*size;});
      previous.disabled=page<=1;next.disabled=page>=pages;status.textContent=status.dataset.zpResultsLabel?matches.length+' '+status.dataset.zpResultsLabel+(previous.hidden?'':' · '+page+' / '+pages):matches.length+(matches.length===1?' result · Page ':' results · Page ')+page+' of '+pages;
    };
    [search,sort,direction,root.querySelector('[data-zp-page-category]')].filter(Boolean).forEach(control=>control.addEventListener('input',()=>{page=1;apply();}));
    previous.addEventListener('click',()=>{page--;apply();});next.addEventListener('click',()=>{page++;apply();});root.addEventListener('zp-filter',()=>{page=1;apply();});apply();
  });
  const data = document.querySelector('[data-zp-search-index]');
  const entries = data ? JSON.parse(data.textContent) : [];
  document.querySelectorAll('[data-zp-search]').forEach(form => {
    const input = form.querySelector('input'), output = form.nextElementSibling;
    let page = Math.max(1, Number(new URLSearchParams(location.search).get('page')) || 1);
    const search = () => {
      const query = input.value.toLowerCase().trim();
      const found = entries.filter(item => !query || (item.title + ' ' + item.excerpt).toLowerCase().includes(query));
      page = Math.min(Math.max(1,Math.ceil(found.length/20)),page);
      output.replaceChildren();
      const count = document.createElement('p'); count.textContent = found.length + ' ' + (output.dataset.zpResultsLabel || 'results'); output.append(count);
      found.slice((page-1)*20,page*20).forEach(item => { const paragraph = document.createElement('p'), link = document.createElement('a'); link.href = item.url; link.textContent = item.title; paragraph.append(link); output.append(paragraph); });
      const nav = document.createElement('nav'); nav.className = 'zp-pagination';
      const url = new URL(location.href); url.searchParams.set('q',input.value);
      const add = (label,next) => { const a = document.createElement('a'); url.searchParams.set('page',next); a.href = url.pathname + url.search; a.textContent = label; nav.append(a); };
      if(page > 1) add(output.dataset.zpPreviousLabel || 'Previous page',page-1);
      if(found.length > page*20) add(output.dataset.zpNextLabel || 'Next page',page+1);
      output.append(nav);
    };
    input.value = new URLSearchParams(location.search).get('q') || '';
    form.addEventListener('submit', e => { e.preventDefault(); page=1; const url=new URL(location.href); url.searchParams.set('q',input.value); url.searchParams.delete('page'); history.replaceState(null,'',url); search(); });
    input.addEventListener('input', () => { page=1; search(); }); search();
  });
})();`;
