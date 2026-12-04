<script lang="ts">
  import { api } from '$lib/api.svelte';
  import { onMount } from 'svelte';
  import { focusableElements } from '$lib/modal';
  import builderBridge from '$lib/builder-bridge.js?raw';
  import type { ThemeDraft } from '@zeropress/shared/theme';
  let {
    themeId,
    version,
    draft = true,
    customization,
    content,
    contentId,
    path,
    templateId,
    width = 'desktop',
    refresh = 0,
    fill = false,
    onescape,
    trapFocus = false,
    builder,
    zoom = 1,
  }: {
    themeId: string;
    version?: string;
    draft?: boolean;
    customization?: ThemeDraft;
    content?: unknown;
    contentId?: string;
    path?: string;
    templateId?: string;
    width?: string;
    refresh?: number;
    fill?: boolean;
    onescape?: () => void;
    trapFocus?: boolean;
    zoom?: number;
    builder?: {template?:boolean;active:boolean;selected:string;modules:[string,string][];xray:boolean;viewport:number;sheet:string;replay:number;oncomputed:(id:string,values:Record<string,string>)=>void;onaction:(action:string,id:string,text?:string,point?:{x:number;y:number})=>void};
  } = $props();
  let html = $state(''),
    loading = $state(true),
    error = $state('');
  let available = $state(1200);
  let availableHeight = $state(640);
  let scrollPosition = 0;
  let pendingAnchor = '';
  let channel = $state('');
  let previewMedia = $state('');
  let frameElement = $state<HTMLIFrameElement>(),
    navigation = $state<string>();
  function syncFocusMode() {
    frameElement?.contentWindow?.postMessage(
      { type: 'zp-preview-focus-mode', enabled: trapFocus },
      '*',
    );
  }
  $effect(syncFocusMode);
  function syncBuilder() {
    if(!builder || !channel)return;
    const sheet=navigation?'':builder.sheet.replace(/url\("\/uploads\/([\w.-]+)"\)/g,(_,file)=>`url("${previewMedia}${file}")`);
    frameElement?.contentWindow?.postMessage({type:'zp-builder-state', token:channel, template:!!builder.template, active:builder.active, selected:builder.selected, xray:builder.xray, sheet, replay:builder.replay, modules:Array.from(builder.modules, ([id,type])=>[id,type])}, '*');
  }
  $effect(syncBuilder);
  const withBuilder = $derived(!!builder);
  $effect(() => {
    JSON.stringify({ themeId, version, contentId, path, templateId });
    navigation = undefined;
    pendingAnchor = '';
    scrollPosition = 0;
  });
  onMount(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== frameElement?.contentWindow) return;
      if (event.data?.type === 'zp-preview-ready') {
        syncFocusMode();
        syncBuilder();
        return;
      }
      if(event.data?.type==='zp-builder' && builder?.active && event.origin==='null' && channel && event.data.token===channel && builder.modules.some(([id])=>id===event.data.id)) {
        if(event.data.action==='computed' && event.data.id===builder.selected && event.data.values && typeof event.data.values==='object'){
          builder.oncomputed(event.data.id,event.data.values);
        }else if(event.data.action==='menu' && frameElement && Number.isFinite(event.data.x) && Number.isFinite(event.data.y)){
          const bounds=frameElement.getBoundingClientRect();
          builder.onaction('menu',event.data.id,undefined,{x:bounds.left+event.data.x*scale,y:bounds.top+event.data.y*scale});
        }else if(['select','duplicate','insert','delete'].includes(event.data.action) || (event.data.action==='drop' && builder.modules.some(([id])=>id===event.data.text)) || (event.data.action==='text' && typeof event.data.text==='string' && event.data.text.length<=20000)) builder.onaction(event.data.action,event.data.id,event.data.text);
        return;
      }
      if (event.data?.type === 'zp-preview-tab' && trapFocus && frameElement) {
        const root = frameElement.closest<HTMLElement>('[aria-modal="true"]');
        if (root) {
          const controls = focusableElements(root),
            index = controls.indexOf(frameElement);
          controls[
            (index + (event.data.backward ? -1 : 1) + controls.length) % controls.length
          ]?.focus();
        }
        return;
      }
      if (event.data?.type === 'zp-preview-escape') {
        onescape?.();
        return;
      }
      if (event.data?.type === 'zp-preview-scroll' && Number.isFinite(event.data.y)) {
        scrollPosition = Math.max(0, event.data.y);
        return;
      }
      if (
        event.data?.type === 'zp-preview-path' &&
        typeof event.data.path === 'string' &&
        /^\/(?!\/)/.test(event.data.path) &&
        !/^\/(api|preview)(\/|$)/.test(event.data.path)
      ) {
        scrollPosition = 0;
        pendingAnchor = typeof event.data.hash === 'string' && /^#[\w.:%-]{1,160}$/.test(event.data.hash) ? event.data.hash.slice(1) : '';
        navigation = event.data.path;
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  });
  const viewport = $derived(builder?.viewport ?? (width === 'mobile' ? 390 : width === 'tablet' ? 768 : 1200));
  const scale = $derived(Math.min(1, available / viewport) * zoom);
  const viewportHeight = $derived(scale > 0 ? Math.max(1, availableHeight / scale) : 900);
  const previewBody = $derived(JSON.stringify({
        version,
        draft,
        customization,
        content,
        contentId,
        path: navigation || path,
        templateId,
      }));
  $effect(() => {
    const body = previewBody,
      tick = refresh, interactive = withBuilder;
    let aborted = false;
    const timer = setTimeout(async () => {
      loading = true;
      error = '';
      try {
        const ticket = await api(`v1/themes/${themeId}/preview`, { method: 'POST', body });
        const response = await fetch(ticket.url, { cache: 'no-store' });
        if (!response.ok) throw new Error('Preview could not be rendered');
        const document = new DOMParser().parseFromString(await response.text(), 'text/html');
        const nonce = crypto.randomUUID().replaceAll('-', '');
        for (const script of document.querySelectorAll('script')) {
          if (script.hasAttribute('data-zp-interactions') || script.hasAttribute('data-zp-material-interactions')) script.setAttribute('nonce', nonce);
          else if (script.type !== 'application/json') script.remove();
        }
        for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
          const css = await fetch(new URL(link.getAttribute('href')!, location.origin)).then(
            (response) => {
              if (!response.ok) throw new Error('Preview stylesheet is unavailable');
              return response.text();
            },
          );
          const style = document.createElement('style');
          style.textContent = css;
          link.replaceWith(style);
        }
        for (const link of document.querySelectorAll('link')) link.remove();
        const base = document.createElement('base');
        base.href = location.origin;
        document.head.prepend(base);
        const csp = document.createElement('meta');
        csp.httpEquiv = 'Content-Security-Policy';
        csp.content = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src http: https: data:; font-src ${location.origin} data:; media-src http: https:; connect-src 'none'; form-action 'none'; base-uri ${location.origin}; object-src 'none'`;
        document.head.prepend(csp);
        const bridge = document.createElement('script');
        bridge.setAttribute('nonce', nonce);
        bridge.textContent = `(() => {
          const origin = ${JSON.stringify(location.origin)};
          let restored = false;
          let trapFocus = false;
          addEventListener('message', event => {
            if (event.source === parent && event.origin === origin && event.data?.type === 'zp-preview-focus-mode') trapFocus = event.data.enabled === true;
          });
          addEventListener('DOMContentLoaded', () => {
            scrollTo(0, ${scrollPosition});
            const anchor = document.getElementById(${JSON.stringify(pendingAnchor)});
            if (anchor) anchor.scrollIntoView();
            restored = true;
            parent.postMessage({ type:'zp-preview-ready' }, origin);
          }, { once: true });
          addEventListener('scroll', () => {
            if (restored) parent.postMessage({ type: 'zp-preview-scroll', y: scrollY }, origin);
          }, { passive: true });
          addEventListener('keydown', event => {
            if (event.key === 'Escape') parent.postMessage({ type: 'zp-preview-escape' }, origin);
            if (event.key === 'Tab' && trapFocus) {
              const controls = [...document.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), audio[controls], video[controls], [tabindex]')].filter(node => node.tabIndex >= 0 && node.getClientRects().length);
              if (!controls.length || document.activeElement === (event.shiftKey ? controls[0] : controls.at(-1))) {
                event.preventDefault();
                parent.postMessage({ type:'zp-preview-tab', backward:event.shiftKey }, origin);
              }
            }
          });
          document.addEventListener('click', event => {
            const link = event.target.closest('a[href]');
            if (event.defaultPrevented || !link) return;
            const url = new URL(link.href);
            const path = document.querySelector('meta[name="zp-preview-path"]')?.content;
            if (link.getAttribute('href').startsWith('#') || (url.origin === origin && url.pathname === path && url.hash)) {
              event.preventDefault();
              document.getElementById(url.hash.slice(1))?.scrollIntoView();
              return;
            }
            if (url.origin === origin && !/^\\/(api|preview)(\\/|$)/.test(url.pathname)) {
              event.preventDefault();
              parent.postMessage({ type: 'zp-preview-path', path: url.pathname, hash: url.hash }, origin);
            }
          });
        })();`;
        document.body.append(bridge);
        if(interactive) {
          const script=document.createElement('script'), style=document.createElement('style');
          const nextChannel=crypto.randomUUID();
          script.dataset.channel=nextChannel; script.dataset.origin=location.origin;
          script.setAttribute('nonce',nonce); script.textContent=builderBridge;
          style.textContent=`
            [data-zpb-item]{cursor:pointer;min-height:14px;--zpb-color:#49566a}
            [data-zpb-item="section"]{--zpb-color:#376be7}
            [data-zpb-item="row"]{--zpb-color:#16805e}
            [data-zpb-xray] [data-zpb-item]{outline:1px dashed var(--zpb-color);outline-offset:-1px}
            [data-zpb-hover],[data-zpb-selected]{outline:2px solid var(--zpb-color)!important;outline-offset:-2px}
            [data-zpb-item] [contenteditable]{cursor:text}
            .zpb-toolbar{position:fixed;z-index:2147483647;display:none;border-radius:3px;overflow:hidden;padding:1px}
            .zpb-toolbar button{all:unset;box-sizing:border-box;display:grid;place-items:center;cursor:pointer;color:white;width:28px;height:28px}
            .zpb-toolbar button:hover,.zpb-toolbar button:focus-visible{background:#0004;box-shadow:inset 0 0 0 2px white}
          `;
          document.head.append(style); document.body.append(script);
          if(!aborted) {channel=nextChannel;previewMedia=`/api/v1/previews/${ticket.token}/media?file=`;}
        }
        if (!aborted) {
          html = '<!doctype html>' + document.documentElement.outerHTML;
          pendingAnchor = '';
        }
      } catch (cause: any) {
        if (!aborted) error = cause.message;
      } finally {
        if (!aborted) loading = false;
      }
    }, 400);
    return () => {
      aborted = true;
      clearTimeout(timer);
    };
  });
</script>

<div
  class="preview-shell"
  class:fill
  aria-busy={loading}
  bind:clientWidth={available}
  bind:clientHeight={availableHeight}
>
  {#if error}<div class="empty-state" role="alert">
      <h3>Preview unavailable</h3>
      <p>{error}</p>
    </div>
  {:else}<div class="preview-stage" style:width={`${viewport * scale}px`}>
      <iframe
        title="Private theme preview"
        bind:this={frameElement}
        sandbox="allow-scripts"
        referrerpolicy="no-referrer"
        srcdoc={html}
        style:width={`${viewport}px`}
        style:height={`${viewportHeight}px`}
        style:transform={`scale(${scale})`}
      ></iframe>
    </div>{/if}
  {#if loading}<span class="preview-status" role="status">Updating preview…</span>{/if}
</div>

<style>
  .preview-shell {
    position: relative;
    height: min(72dvh, 900px);
    min-height: 320px;
    overflow: hidden;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
  }
  .preview-shell.fill {
    height: 100%;
    min-height: 0;
  }
  .preview-stage {
    position: relative;
    height: 100%;
    overflow: hidden;
    margin: auto;
  }
  iframe {
    display: block;
    position: absolute;
    top: 0;
    left: 0;
    max-width: none;
    border: 0;
    background: white;
    transform-origin: top left;
  }
  .preview-status {
    position: absolute;
    top: 12px;
    left: 12px;
    padding: 6px 10px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--border);
    border-radius: 6px;
    font-size: 12px;
  }
</style>
