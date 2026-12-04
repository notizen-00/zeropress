import {
  coreThemeConfig,
  mergeThemeConfig,
  type CoreBlock,
  type CoreBlockType,
  type ThemeBundle,
  type ThemeTemplate,
} from './theme';
import { materialYouTheme } from '../../../themes';
import { kampusTheme } from './kampus-theme';

const block = (
  id: string,
  type: CoreBlockType,
  props: Record<string, unknown> = {},
  children?: CoreBlock[],
): CoreBlock => {
  const attributes = { ...props };
  if (
    type === 'core/container' &&
    ['main', 'intro', 'latest', 'archive', 'search', 'missing', 'article', 'body'].includes(id)
  )
    attributes.tag = 'main';
  if (type === 'core/post-grid' && attributes.limit === 12) delete attributes.limit;
  return { id, type, version: 1, props: attributes, ...(children ? { children } : {}) };
};
const doc = (
  id: string,
  name: string,
  type: ThemeTemplate['type'],
  blocks: CoreBlock[],
): ThemeTemplate => ({ id, name, type, blocks, synced: false, locked: false });
const part = (slug: string) => block(`${slug}-part`, 'core/template-part', { slug });
const article = [
  part('header'),
  block('article', 'core/container', { tag: 'main' }, [
    block('post-title', 'core/post-title'),
    block('post-meta', 'core/post-meta'),
    block('cover', 'core/featured-image'),
    block('body', 'core/post-content'),
  ]),
  part('footer'),
];
const templates = {
  index: doc('index', 'Fallback', 'template', [
    part('header'),
    block('main', 'core/container', {}, [
      block('title', 'core/post-title'),
      block('body', 'core/post-content'),
      block('latest', 'core/post-grid', { postType: 'post', limit: 12, offset: 0 }),
    ]),
    part('footer'),
  ]),
  'front-page': doc('front-page', 'Homepage', 'template', [
    part('header'),
    block('intro', 'core/container', {}, [
      block('title', 'core/post-title'),
      block('tagline', 'core/site-tagline', { heading: true }),
      block('body', 'core/post-content'),
      block('latest', 'core/post-grid', { postType: 'post', limit: 12, offset: 0 }),
      block('pages', 'core/pagination'),
    ]),
    part('footer'),
  ]),
  home: doc('home', 'Blog index', 'template', [
    part('header'),
    block('latest', 'core/container', {}, [
      block('heading', 'core/heading', { content: 'Latest articles', level: 1 }),
      block('posts', 'core/post-grid', { postType: 'post', limit: 12, offset: 0 }),
      block('pages', 'core/pagination'),
    ]),
    part('footer'),
  ]),
  single: doc('single', 'Single post', 'template', article),
  singular: doc('singular', 'Single content', 'template', article),
  page: doc('page', 'Page', 'template', article),
  archive: doc('archive', 'Archive', 'template', [
    part('header'),
    block('archive', 'core/container', {}, [
      block('heading', 'core/post-title'),
      block('posts', 'core/post-grid', { postType: 'current', limit: 12, offset: 0 }),
      block('pages', 'core/pagination'),
    ]),
    part('footer'),
  ]),
  search: doc('search', 'Search', 'template', [
    part('header'),
    block('search', 'core/container', {}, [
      block('heading', 'core/heading', { content: 'Search this site', level: 1 }),
      block('form', 'core/search', { placeholder: 'Search articles and pages' }),
    ]),
    part('footer'),
  ]),
  '404': doc('404', 'Page not found', 'template', [
    part('header'),
    block('missing', 'core/container', {}, [
      block('heading', 'core/heading', { content: 'Page not found', level: 1 }),
      block('text', 'core/paragraph', { content: 'The page may have moved or been removed.' }),
      block('home', 'core/button', { label: 'Return home', href: '/' }),
    ]),
    part('footer'),
  ]),
  'landing-page': doc('landing-page', 'Landing page', 'template', [
    part('header'),
    block('body', 'core/post-content'),
    part('footer'),
  ]),
  'full-width': doc('full-width', 'Full width', 'template', [
    part('header'),
    {
      ...block('body', 'core/container', {}, [
        block('title', 'core/post-title'),
        block('content', 'core/post-content'),
      ]),
      style: { width: 'wide' },
    },
    part('footer'),
  ]),
  'blank-page': doc('blank-page', 'Blank page', 'template', [block('body', 'core/post-content')]),
  'product-catalogue': doc('product-catalogue', 'Product catalogue', 'template', article),
  'company-profile': doc('company-profile', 'Company profile', 'template', article),
  documentation: doc('documentation', 'Documentation', 'template', article),
  'news-article': doc('news-article', 'News article', 'template', article),
};
const parts = {
  header: doc('header', 'Header', 'part', [
    block('header', 'core/header', {}, [
      block('brand', 'core/row', {}, [
        block('logo', 'core/site-logo'),
        block('name', 'core/site-title'),
      ]),
      block('primary', 'core/navigation', { location: 'primary' }),
    ]),
  ]),
  footer: doc('footer', 'Footer', 'part', [
    block('footer', 'core/footer', {}, [
      block('name', 'core/site-title'),
      block('tagline', 'core/site-tagline'),
      block('links', 'core/navigation', { location: 'footer' }),
    ]),
  ]),
  sidebar: doc('sidebar', 'Sidebar', 'part', [
    block('widgets', 'core/widget-area', { name: 'sidebar' }),
  ]),
};
const patterns = {
  'hero-centered': doc('hero-centered', 'Centered introduction', 'pattern', [
    block('hero', 'core/hero', {
      title: 'Introduce your work',
      description: 'Explain what you do and who you work with.',
      label: '',
      href: '',
    }),
  ]),
  'card-grid': doc('card-grid', 'Article cards', 'pattern', [
    block('cards', 'core/post-grid', { postType: 'post', limit: 6, offset: 0 }),
  ]),
  'about-section': doc('about-section', 'About section', 'pattern', [
    block('about', 'core/container', {}, [
      block('title', 'core/heading', { content: 'About us', level: 2 }),
      block('text', 'core/paragraph', {
        content: 'Add your background, approach, and contact details.',
      }),
    ]),
  ]),
  'pricing-table': doc('pricing-table', 'Pricing table', 'pattern', [
    block('pricing', 'core/pricing', { items: [] }),
  ]),
  'contact-section': doc('contact-section', 'Contact section', 'pattern', [
    block('contact', 'core/cta', {
      title: 'Contact us',
      description: 'Add your contact details before publishing.',
      label: 'Send an email',
      href: '/contact/',
    }),
  ]),
  faq: doc('faq', 'Frequently asked questions', 'pattern', [
    block('faq', 'core/faq', { items: [] }),
  ]),
  'landing-page': doc('landing-page', 'Landing page', 'pattern', [
    block('intro', 'core/hero', {
      title: 'Introduce your work',
      description: 'Add your introduction.',
      label: '',
      href: '',
    }),
    block('about', 'core/paragraph', { content: 'Describe your services and approach.' }),
  ]),
};
export const builtinThemes: ThemeBundle[] = [
  {
    id: 'zeropress-studio',
    name: 'ZeroPress Studio',
    description: 'Editorial layouts for articles, company pages, catalogues, and documentation.',
    primary: '#b5482c',
    surface: '#f1efe8',
    background: '#fdfcf9',
    foreground: '#272b27',
    body: 'system-ui, sans-serif',
    heading: 'Georgia, serif',
  },
  {
    id: 'zeropress-default',
    name: 'Evergreen',
    description: 'A quiet publishing theme with green accents.',
    primary: '#0e7663',
    surface: '#e7f0ec',
    background: '#fcfcfa',
    foreground: '#263930',
    body: 'system-ui, sans-serif',
    heading: 'system-ui, sans-serif',
  },
  {
    id: 'zeropress-editorial',
    name: 'The Editorial',
    description: 'Serif typography with warm neutral surfaces.',
    primary: '#885936',
    surface: '#f0e9df',
    background: '#fcfcfa',
    foreground: '#263930',
    body: 'Georgia, serif',
    heading: 'Georgia, serif',
  },
  {
    id: 'zeropress-midnight',
    name: 'After Hours',
    description: 'A dark reading theme with restrained violet accents.',
    primary: '#9d9af8',
    surface: '#242537',
    background: '#191b25',
    foreground: '#eeeff5',
    body: 'system-ui, sans-serif',
    heading: 'system-ui, sans-serif',
  },
].map((theme) => ({
  manifest: {
    schemaVersion: 1,
    id: theme.id,
    name: theme.name,
    description: theme.description,
    version: theme.id === 'zeropress-editorial' ? '1.0.1' : '1.0.0',
    author: 'ZeroPress',
    license: 'MIT',
    requires: { zeropress: '>=0.1.0 <2.0.0', themeApi: '1' },
    type: 'block',
    permissions: [],
    navigationLocations: ['primary', 'footer', 'mobile'],
    supports: {
      customLogo: true,
      customColors: true,
      customTypography: true,
      customTemplates: true,
      siteEditor: true,
      styleVariations: true,
      childTheme: false,
      aiPageBuilder: true,
      staticExport: true,
    },
  },
  config: mergeThemeConfig(coreThemeConfig, {
    settings: {
      colors: {
        primary: theme.primary,
        muted: theme.surface,
        background: theme.background,
        foreground: theme.foreground,
        secondary: theme.id === 'zeropress-midnight' ? '#b8bbce' : '#686b61',
      },
      typography: { fontFamily: { body: theme.body, heading: theme.heading } },
    },
  }),
  templates: structuredClone(templates),
  parts: structuredClone(parts),
  patterns: structuredClone(patterns),
  variations: {
    dark: {
      settings: {
        colors: {
          primary: '#eaa88e',
          secondary: '#a8b2a2',
          background: '#191d1b',
          foreground: '#e8ece5',
          muted: '#222824',
          border: '#3b443b',
        },
      },
    },
    minimal: {
      settings: {
        colors: {
          primary: '#343f35',
          secondary: '#626a60',
          background: '#ffffff',
          foreground: '#242b25',
          muted: '#f4f5f1',
          border: '#dadfd5',
        },
        radius: { small: '0', medium: '0', large: '0' },
      },
    },
  },
  assets: [],
  css: '',
}));
builtinThemes.push(materialYouTheme);
builtinThemes.push(kampusTheme);
