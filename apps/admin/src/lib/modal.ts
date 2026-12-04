export function focusableElements(node: HTMLElement) {
  return Array.from(
    node.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), iframe, [tabindex="0"]',
    ),
  ).filter((e) => e.getClientRects().length);
}
export function modal(node: HTMLElement, close?: () => void) {
  if (!close) return;
  const previous = document.activeElement as HTMLElement | null;
  const elements = () => focusableElements(node);
  node.tabIndex = -1;
  queueMicrotask(() => {
    (
      node.querySelector<HTMLElement>('input:not([type=checkbox])') ||
      elements()[0] ||
      node
    ).focus();
  });
  function key(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close?.();
    }
    if (event.key === 'Tab') {
      const focusable = elements(),
        first = focusable[0],
        last = focusable.at(-1);
      if (!first) {
        event.preventDefault();
        node.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === node)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  node.addEventListener('keydown', key);
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return {
    destroy() {
      node.removeEventListener('keydown', key);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    },
  };
}
