export const appearance = $state({ mode: 'light' as 'light' | 'dark' });

export function toggleTheme() {
  const mode = appearance.mode === 'dark' ? 'light' : 'dark';
  appearance.mode = mode;
  document.documentElement.dataset.theme = mode;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', mode === 'dark' ? '#191d1b' : '#f6f5f1');
  try {
    localStorage.setItem('zp-theme', mode);
  } catch {}
}
