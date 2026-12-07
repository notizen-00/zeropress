export function initializeCarousel(root: HTMLElement) {
  if (root.dataset.zpCarouselReady) return;
  let settings: {
    autoplay: boolean; interval: number; loop: boolean;
    pauseOnHover: boolean; effect: 'slide' | 'fade';
  };
  try { settings = JSON.parse(root.dataset.zpCarousel || '{}'); } catch { return; }
  const track = root.querySelector<HTMLElement>(':scope > .zp-carousel-track');
  if (!track) return;
  const slides = [...track.children].filter((node): node is HTMLElement => node instanceof HTMLElement);
  if (!slides.length) return;
  root.dataset.zpCarouselReady = 'true';
  const controller = new AbortController();
  const signal = controller.signal;
  const controls = [...root.querySelectorAll<HTMLButtonElement>('[data-zp-carousel-control]')]
    .filter(button => button.closest('[data-zp-carousel]') === root);
  const previous = controls.find(button => button.dataset.zpCarouselControl === 'previous');
  const next = controls.find(button => button.dataset.zpCarouselControl === 'next');
  const toggle = controls.find(button => button.dataset.zpCarouselControl === 'toggle');
  const indicators = controls.filter(button => !['previous','next','toggle'].includes(button.dataset.zpCarouselControl || ''));
  const status = root.querySelector<HTMLElement>(':scope > [data-zp-carousel-status]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, hovered = false, focused = false, userPaused = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pointerStart: {id: number; x: number} | null = null;
  let editing = document.documentElement.hasAttribute('data-zpb-editing');
  let motionPaused = motion.matches;
  const canRun = () => settings.autoplay && slides.length > 1 && !editing &&
    !userPaused && !motionPaused && !hovered && !focused && !document.hidden &&
    (settings.loop || current < slides.length - 1);
  function render() {
    slides.forEach((slide,index) => {
      const active = index === current;
      slide.classList.toggle('active',active);
      slide.setAttribute('aria-hidden',String(!active));
      slide.inert = !active;
    });
    if (settings.effect !== 'fade') track!.style.transform = 'translateX(-'+current*100+'%)';
    if (previous) previous.disabled = !settings.loop && current === 0;
    if (next) next.disabled = !settings.loop && current === slides.length - 1;
    indicators.forEach(button => {
      const active = Number(button.dataset.zpCarouselControl) === current;
      button.classList.toggle('active',active);
      if (active) button.setAttribute('aria-current','true'); else button.removeAttribute('aria-current');
    });
    if (toggle) toggle.textContent = userPaused || motionPaused || (!settings.loop && current === slides.length-1) ? 'Play slideshow' : 'Pause slideshow';
    if (status) {
      status.setAttribute('aria-live',canRun() ? 'off' : 'polite');
      const label = (current+1)+' of '+slides.length;
      if (status.textContent !== label) status.textContent = label;
    }
    clearTimeout(timer);
    if (canRun()) timer = setTimeout(() => goTo(current+1),settings.interval);
  }
  function goTo(index: number) {
    if (!Number.isInteger(index)) return;
    current = settings.loop ? (index+slides.length)%slides.length : Math.max(0,Math.min(slides.length-1,index));
    render();
  }
  root.addEventListener('click',event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('[data-zp-carousel-control]');
    if (!button || button.closest('[data-zp-carousel]') !== root) return;
    event.preventDefault();
    const action = button.dataset.zpCarouselControl;
    if (action === 'previous') goTo(current-1);
    else if (action === 'next') goTo(current+1);
    else if (action === 'toggle') {
      if (userPaused || motionPaused || (!settings.loop && current === slides.length-1)) {
        userPaused = false; motionPaused = false; hovered = false; focused = false;
        if (current === slides.length-1 && !settings.loop) current = 0;
      } else userPaused = true;
      render();
    } else goTo(Number(action));
  }, {signal});
  root.addEventListener('keydown',event => {
    if (!(event.target instanceof Element) || event.target.closest('[data-zp-carousel]') !== root ||
      event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    const destinations: Record<string,number> = {ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:slides.length-1};
    if (!(event.key in destinations)) return;
    event.preventDefault();
    goTo(destinations[event.key]);
  }, {signal});
  root.addEventListener('mouseenter',() => { hovered = settings.pauseOnHover; render(); }, {signal});
  root.addEventListener('mouseleave',() => { hovered = false; render(); }, {signal});
  root.addEventListener('focusin',() => { focused = true; render(); }, {signal});
  root.addEventListener('focusout',event => {
    if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
    focused = false; render();
  }, {signal});
  root.addEventListener('pointerdown',event => {
    if (!(event.target instanceof Element) || event.target.closest('[data-zp-carousel]') !== root || event.pointerType === 'mouse' ||
      event.target.closest('button,input,textarea,select,[contenteditable="true"]')) return;
    pointerStart = {id:event.pointerId,x:event.clientX};
  }, {signal});
  root.addEventListener('pointerup',event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const distance = event.clientX-pointerStart.x;
    pointerStart = null;
    if (Math.abs(distance)>45) { event.preventDefault(); goTo(current+(distance<0?1:-1)); }
  }, {signal});
  root.addEventListener('pointercancel',() => { pointerStart = null; }, {signal});
  motion.addEventListener('change',event => { motionPaused = event.matches; render(); }, {signal});
  document.addEventListener('visibilitychange',render, {signal});
  document.addEventListener('zp-builder-selection',event => {
    const detail = (event as CustomEvent<{selected:string;active:boolean}>).detail;
    if (!detail) return;
    editing = detail.active;
    focused = root.contains(document.activeElement) && document.hasFocus();
    if (editing) {
      const selected = [...root.querySelectorAll('[data-zp-block]')]
        .find(node => node.getAttribute('data-zp-block') === detail.selected);
      const index = slides.findIndex(slide => selected && slide.contains(selected));
      if (index >= 0) current = index;
    }
    render();
  }, {signal});
  render();
  return () => {
    controller.abort();
    clearTimeout(timer);
    delete root.dataset.zpCarouselReady;
  };
}
