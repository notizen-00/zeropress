import { mergeThemeConfig, type CoreBlock, type CoreBlockType, type ThemeBundle, type ThemeTemplate } from './theme';
import { kampusCss } from './kampus-styles';

const block = (id: string, type: CoreBlockType, props: Record<string, unknown> = {}, children?: CoreBlock[]): CoreBlock =>
  ({ id: `kp-${id}`, type, version: 1, props, ...(children ? { children } : {}) });
const doc = (id: string, name: string, type: ThemeTemplate['type'], blocks: CoreBlock[]): ThemeTemplate =>
  ({ id, name, type, blocks, synced: false, locked: false });
const part = (slug: string) => block(`${slug}-part`, 'core/template-part', { slug });
const title = (id: string, key: string, level = 2) => block(id, 'core/heading', { content: `i18n:${key}`, level });
const nav = (id: string, location: string, responsive = false) => block(id, 'core/navigation', { location, responsive });
const main = (children: CoreBlock[]) => block('main', 'core/container', { tag: 'main' }, children);
const query = (id: string, key: string, category: string, limit: number) => block(id, 'core/group', {}, [
  title(`${id}-title`, key),
  block(`${id}-posts`, 'core/post-list', { postType: 'post', category, limit, offset: 0 }),
]);
const page = (id: string, name: string, wide = false) => doc(id, name, 'template', [
  part('header'), main([
    block('breadcrumb', 'core/button', { label: 'i18n:home', href: '/' }),
    block('page-title', 'core/post-title'), block('page-meta', 'core/post-meta'),
    block('page-cover', 'core/featured-image'),
    block(wide ? 'wide-body' : 'body', 'core/post-content'),
  ]), part('footer'),
]);
const home = doc('front-page', 'Campus homepage', 'template', [
  part('header'), main([
    block('hero', 'core/group', {}, [
      block('hero-copy', 'core/group', {}, [
        block('institution', 'core/site-title', { heading: true }),
        block('tagline', 'core/site-tagline'), nav('hero-admissions', 'admissions'),
      ]),
      block('hero-photo', 'core/featured-image', { priority: true }),
    ]),
    nav('services', 'services'),
    block('home-content', 'core/post-content'),
    block('newsroom', 'core/columns', { columns: 2 }, [
      query('news', 'news', 'berita', 4), query('notices', 'notices', 'pengumuman', 5),
    ]),
    block('programs', 'core/group', {}, [
      title('programs-title', 'programs'),
      block('programs-list', 'core/post-grid', { postType: 'page', template: 'campus-program', limit: 6, offset: 0 }),
    ]),
    block('research', 'core/group', {}, [
      title('research-title', 'research'),
      block('research-posts', 'core/post-list', { postType: 'post', category: 'riset', limit: 2, offset: 0 }),
    ]),
    block('bottom', 'core/columns', { columns: 2 }, [
      query('events', 'events', 'agenda', 3),
      block('admissions', 'core/group', {}, [title('admissions-title', 'admissions'), nav('admissions-links', 'admissions'),
        block('admissions-content', 'core/widget-area', { name: 'admissions-information' })]),
    ]),
  ]), part('footer'),
]);
const archive = doc('archive', 'Campus archive', 'template', [part('header'), main([
  block('archive-title', 'core/post-title'),
  block('archive-posts', 'core/post-grid', { postType: 'current', limit: 12, offset: 0 }),
  block('archive-pagination', 'core/pagination'),
]), part('footer')]);

export const kampusTheme: ThemeBundle = {
  manifest: {
    schemaVersion: 1, id: 'zeropress-kampus', name: 'Kampus', version: '1.0.0',
    description: 'Portal kampus putih, hijau tua dan emas. Berita, pengumuman, program studi, riset dan agenda dari CMS, dengan identitas serta media milik institusi.',
    author: 'ZeroPress', license: 'MIT', requires: { zeropress: '>=0.1.0 <2.0.0', themeApi: '1' },
    type: 'block', permissions: [], navigationLocations: ['primary', 'utility', 'services', 'admissions', 'footer', 'social'],
    supports: { customLogo: true, customColors: true, customTypography: true, customTemplates: true,
      siteEditor: true, styleVariations: true, childTheme: true, aiPageBuilder: true, staticExport: true },
  },
  config: mergeThemeConfig({
    settings: {
      colors: { primary: '#163e35', secondary: '#825b13', background: '#ffffff', foreground: '#192e29', muted: '#f2f5f2', border: '#ced9d1' },
      typography: { fontFamily: { body: 'system-ui, sans-serif', heading: 'Georgia, serif' },
        fontSize: { small: '14px', body: '16px', large: '20px', h1: '64px', h2: '36px', h3: '24px' } },
      spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '48px' },
      radius: { small: '4px', medium: '12px', large: '16px' },
      layout: { contentWidth: '1240px', wideWidth: '1360px' },
    },
    styles: { button: { borderRadius: 'small', background: 'primary' }, card: { borderRadius: 'medium', background: 'background' } },
  }),
  parts: {
    header: doc('header', 'Campus masthead', 'part', [
      block('utility', 'core/row', {}, [nav('utility-links', 'utility'), block('search', 'core/search', { compact: true, placeholder: 'i18n:search.placeholder' })]),
      block('masthead', 'core/header', {}, [
        block('brand', 'core/row', {}, [block('logo', 'core/site-logo'), block('name', 'core/site-title')]),
        nav('primary', 'primary', true),
      ]),
    ]),
    footer: doc('footer', 'Campus footer', 'part', [block('footer', 'core/footer', {}, [
      block('footer-identity', 'core/group', {}, [block('footer-name', 'core/site-title'), block('footer-tagline', 'core/site-tagline'), block('contact', 'core/widget-area', { name: 'institutional-contact' })]),
      nav('footer-links', 'footer'), nav('social', 'social'),
    ])]),
  },
  templates: {
    'front-page': home, index: { ...home, id: 'index', name: 'Campus fallback' },
    home: { ...archive, id: 'home', name: 'News archive' }, archive,
    page: page('page', 'Page'), single: page('single', 'Article'), singular: page('singular', 'Content'),
    'campus-profile': page('campus-profile', 'Institution profile'),
    'campus-program': page('campus-program', 'Study program'),
    'campus-directory': page('campus-directory', 'Staff directory', true),
    'campus-admissions': page('campus-admissions', 'Admissions'),
    'campus-report': page('campus-report', 'Institutional report', true),
    'full-width': page('full-width', 'Full width', true),
    search: doc('search', 'Search', 'template', [part('header'), main([title('search-title', 'search.title', 1), block('search-form', 'core/search', { placeholder: 'i18n:search.placeholder' })]), part('footer')]),
    '404': doc('404', 'Page not found', 'template', [part('header'), main([title('missing-title', 'missing.title', 1), block('missing-body', 'core/paragraph', { content: 'i18n:missing.body' }), block('return', 'core/button', { label: 'i18n:home', href: '/' })]), part('footer')]),
  },
  patterns: {
    'campus-introduction': doc('campus-introduction', 'Institution introduction', 'pattern', [title('profile-heading', 'profile'), block('profile-body', 'core/paragraph', { content: 'i18n:profile.prompt' })]),
    'verified-metrics': doc('verified-metrics', 'Verified institution statistics', 'pattern', [block('metrics', 'core/statistics', { items: [] })]),
    'admissions-information': doc('admissions-information', 'Admissions information', 'pattern', [title('admissions-heading', 'admissions'), block('admissions-prompt', 'core/paragraph', { content: 'i18n:admissions.prompt' }), nav('apply', 'admissions')]),
  },
  variations: {
    'forest': { settings: { colors: { primary: '#163e35', secondary: '#825b13' } } },
    'ocean': { settings: { colors: { primary: '#193e58', secondary: '#825b13' } } },
    'maroon': { settings: { colors: { primary: '#662c3d', secondary: '#825b13' } } },
  },
  locales: {
    id: { home: 'Beranda', news: 'Kabar kampus', notices: 'Pengumuman', programs: 'Program studi', research: 'Riset dan pengabdian', events: 'Agenda kampus', admissions: 'Penerimaan mahasiswa', profile: 'Mengenal kampus', 'profile.prompt': 'Isi profil resmi institusi melalui editor konten.', 'admissions.prompt': 'Isi persyaratan, jadwal, biaya, serta tautan pendaftaran yang telah disetujui.', search: 'Cari', 'search.title': 'Pencarian', 'search.placeholder': 'Cari informasi kampus', 'search.results': 'hasil', 'navigation.menu': 'Menu', 'navigation.close': 'Tutup menu', 'navigation.primary': 'Navigasi utama', skip: 'Lewati ke konten', 'content.empty': 'Belum ada konten yang diterbitkan.', 'missing.title': 'Halaman tidak ditemukan', 'missing.body': 'Alamat halaman mungkin berubah. Kembali ke beranda atau gunakan pencarian.', 'pagination.label': 'Navigasi halaman', 'pagination.previous': 'Halaman sebelumnya', 'pagination.next': 'Halaman berikutnya' },
    en: { home: 'Home', news: 'Campus news', notices: 'Announcements', programs: 'Study programs', research: 'Research and community', events: 'Campus events', admissions: 'Admissions', profile: 'About the institution', 'profile.prompt': 'Add the official institution profile in the content editor.', 'admissions.prompt': 'Add approved entry requirements, dates, tuition and application links.', search: 'Search', 'search.title': 'Search', 'search.placeholder': 'Search campus information', 'search.results': 'results', 'navigation.menu': 'Menu', 'navigation.close': 'Close menu', 'navigation.primary': 'Main navigation', skip: 'Skip to content', 'content.empty': 'No published content yet.', 'missing.title': 'Page not found', 'missing.body': 'This address may have changed. Return home or use search.', 'pagination.label': 'Page navigation', 'pagination.previous': 'Previous page', 'pagination.next': 'Next page' },
  },
  assets: [], css: kampusCss,
};
