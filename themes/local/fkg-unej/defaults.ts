import type { CoreBlock, NavigationItem, ThemeBundle } from '../../../packages/theme-sdk/src/contracts';

const faculty = 'https://fkg.unej.ac.id/';

function link(id: string, label: string, url = faculty + id + '/'): NavigationItem {
  return { id, label, url };
}

function menu(id: string, label: string, children: NavigationItem[]): NavigationItem {
  return { id, label, url: '', children };
}

const navigation = [
  menu('profil', 'Profil', [link('prakata', 'Prakata'), link('sejarah', 'Sejarah'), link('visi-dan-misi', 'Visi dan Misi')]),
  menu('akademik', 'Akademik', [link('program-studi', 'Program Studi'), link('program-sarjana', 'Program Sarjana'), link('program-profesi', 'Program Profesi')]),
  menu('mutu', 'Penjaminan Mutu', [link('struktur-penjaminan-mutu', 'Struktur Penjaminan Mutu'), link('dokumen-spmi', 'Dokumen Mutu')]),
  menu('alumni', 'Kemahasiswaan & Alumni', [link('prestasi-mahasiswa', 'Prestasi Mahasiswa'), link('tracer-study', 'Tracer Study')]),
  menu('riset', 'Penelitian & Pengabdian', [link('roadmap-penelitian', 'Roadmap Penelitian'), link('kelompok-riset', 'Kelompok Riset')]),
  menu('integritas', 'ZIWBK-WBBM', [link('berita-ziwbk-wbbm', 'Berita ZIWBK-WBBM'), link('tim-task-force-ziwbk-wbbm', 'Tim Task Force ZIWBK-WBBM'), link('survei-ziwbk-wbbm', 'Survei ZIWBK-WBBM')]),
  menu('seminar', 'Seminar', [link('icode', 'ICoDE', 'https://icode.fkg.unej.ac.id/'), link('jdfest', 'JDFEST', 'https://jdfest.fkg.unej.ac.id/')]),
  menu('jurnal', 'Jurnal', [link('dental-agromedis', 'Dental Agromedis', 'https://journal.unej.ac.id/dentalagromedis'), link('stomatognatik', 'Stomatognatik', 'https://jurnal.unej.ac.id/index.php/stoma')]),
  link('internasionalisasi', 'Internasionalisasi'),
];

function block(id: string, type: CoreBlock['type'], props: CoreBlock['props'] = {}, children?: CoreBlock[]): CoreBlock {
  return { id, type, version: 1, props, ...(children && { children }) };
}

export function configureFaculty(bundle: ThemeBundle) {
  Object.assign(bundle.config.settings.colors, { primary: '#087d73', foreground: '#121c30', background: '#ffffff' });
  bundle.config.settings.typography.fontFamily = { body: 'system-ui, sans-serif', heading: 'system-ui, sans-serif' };
  bundle.manifest.screenshot = 'assets/images/preview.webp';
  bundle.manifest.license = 'MIT (code). Faculty imagery and logos belong to their respective owners.';
  bundle.assets = ['assets/images/kampus.webp', 'assets/images/gedung.webp', 'assets/images/identitas.png', bundle.manifest.screenshot];
  bundle.parts.header.blocks = [block('faculty-header', 'core/header', {}, [
    block('utility', 'core/row', {}, [
      block('identity', 'core/image', { src: 'asset:assets/images/identitas.png', alt: 'Fakultas Kedokteran Gigi Universitas Jember', width: 384, height: 70, priority: true }),
      block('language', 'core/accordion-item', { title: 'ID', content: '' }, [
        block('indonesian', 'core/button', { label: 'Bahasa Indonesia', href: '/' }),
        block('english', 'core/button', { label: 'English · FKG UNEJ', href: 'https://translate.google.com/translate?sl=id&tl=en&u=https%3A%2F%2Ffkg.unej.ac.id%2F' }),
      ]),
      block('search-link', 'core/button', { label: 'Cari di situs', href: '/search/' }),
    ]),
    block('primary', 'core/navigation', {
      location: 'primary', builder: true, items: navigation, textColor: '#ffffff', activeColor: '#60dac8',
      dropdownBackground: '#10192c', dropdownColor: '#ffffff', gap: 4, fontSize: 15,
    }),
  ])];
  bundle.templates['front-page'].blocks = [
    block('header-part', 'core/template-part', { slug: 'header' }),
    block('faculty-hero', 'core/container', { tag: 'main' }, [
      block('campus-photo', 'core/image', { src: 'asset:assets/images/kampus.webp', alt: '', width: 1280, height: 720, priority: true }),
      block('hero-copy', 'core/stack', {}, [
        block('intro', 'core/paragraph', { content: 'Membangun Senyum Sehat Bersama FKG UNEJ' }),
        block('headline', 'core/heading', { level: 1, content: 'Mencetak Dokter Gigi Profesional, Berintegritas & Berdaya Saing Global' }),
        block('description', 'core/paragraph', { content: 'FKG UNEJ menghadirkan pendidikan berkualitas, didukung riset inovatif dan pengabdian masyarakat untuk menghasilkan lulusan unggul dalam pengembangan ipteksdokgi di bidang agromedis yang berwawasan green dentistry dan berdaya saing internasional.' }),
      ]),
    ]),
    block('body', 'core/post-content'),
    block('footer-part', 'core/template-part', { slug: 'footer' }),
  ];
  bundle.templates.page.blocks = [
    block('header-part', 'core/template-part', { slug: 'header' }),
    block('page-banner', 'core/group', {}, [
      block('page-photo', 'core/image', { src: 'asset:assets/images/gedung.webp', alt: '', width: 1536, height: 864, priority: true }),
      block('page-title', 'core/post-title'),
      block('page-breadcrumb', 'core/row', {}, [
        block('breadcrumb-home', 'core/button', { label: 'Home', href: '/' }),
        block('breadcrumb-current', 'core/post-title', { level: 2 }),
      ]),
    ]),
    block('page-article', 'core/container', { tag: 'main' }, [
      block('body', 'core/post-content'),
    ]),
    block('footer-part', 'core/template-part', { slug: 'footer' }),
  ];
}
