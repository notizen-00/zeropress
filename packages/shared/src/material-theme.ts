import { materialRoles, type ThemeConfig } from './theme';

const kebab = (value: string) => value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
export function materialThemeCss(config: ThemeConfig) {
  if (!config.settings.material || !config.colorSchemes) return '';
  const { mode, density, corners } = config.settings.material;
  const declarations = (dark: boolean) => {
    const palette = config.colorSchemes![dark ? 'dark' : 'light'];
    return (
      materialRoles.map((role) => `--zp-${kebab(role)}:${palette[role]}`).join(';') +
      `;color-scheme:${dark ? 'dark' : 'light'}`
    );
  };
  const root = '.zp-site[data-zp-material]';
  return (
    `${root}{${declarations(mode === 'dark')};--zp-section-space:${density === 'compact' ? '48px' : '80px'};--zp-expressive-radius:${corners === 'square' ? '0px' : corners === 'rounded' ? '24px' : '36px'};--zp-editorial-radius:${corners === 'square' ? '0px' : '20px'}}` +
    (mode === 'system' ? `@media(prefers-color-scheme:dark){${root}{${declarations(true)}}}` : '')
  );
}

export const materialInteractions = String.raw`
document.querySelectorAll('.zp-site [data-zp-navigation]').forEach(function(root) {
  var open = root.querySelector('[data-zp-drawer-open]');
  var dialog = root.querySelector('dialog');
  var content = root.querySelector('[data-zp-nav-content]');
  if (!open || !dialog || !content || !dialog.showModal) return;
  var marker = document.createComment('navigation');
  content.before(marker);
  root.dataset.enhanced = 'true';
  open.hidden = false;
  var bodyOverflow;
  open.addEventListener('click', function() {
    dialog.append(content);
    dialog.showModal();
    open.setAttribute('aria-expanded', 'true');
    bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  });
  dialog.querySelector('[data-zp-drawer-close]').addEventListener('click', function() { dialog.close(); });
  dialog.addEventListener('keydown', function(event) {
    if (event.key !== 'Tab') return;
    var controls = Array.from(dialog.querySelectorAll('a[href],button,summary,input,select,textarea,[tabindex="0"]')).filter(function(node) { return !node.disabled && node.getClientRects().length; });
    var first = controls[0], last = controls[controls.length-1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  dialog.addEventListener('click', function(event) { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', function() {
    marker.after(content);
    open.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = bodyOverflow || '';
    open.focus();
  });
  window.matchMedia('(min-width:1024px)').addEventListener('change', function(event) {
    if (event.matches && dialog.open) dialog.close();
  });
  root.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
      var details = event.target.closest('details[open]');
      if (details) { event.preventDefault(); event.stopPropagation(); details.open = false; details.querySelector('summary').focus(); }
    }
  });
});
`;
