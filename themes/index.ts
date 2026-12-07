import type { CoreBlock, ThemeBundle } from '../packages/theme-sdk/src/contracts';
import { builtinThemes as baseThemes } from '../packages/shared/src/builtin-themes';
import { localThemes } from './local/catalog';
import { configureStudyCenter } from './local/study-center/defaults';
import { configureFaculty } from './local/fkg-unej/defaults';

export const builtinThemes: ThemeBundle[] = [];
const atlasBlock = (
  id: string,
  type: CoreBlock['type'],
  props: Record<string, unknown> = {},
  children?: CoreBlock[],
  className?: string,
): CoreBlock => ({
  id,
  type,
  version: 1,
  props,
  ...(children ? { children } : {}),
  ...(className ? { className } : {}),
});
const baseTheme = baseThemes[0];
if (!baseTheme) throw new Error('ZeroPress core theme base is unavailable');

for (const metadata of localThemes) {
  const bundle = structuredClone(baseTheme);
  bundle.manifest = { ...bundle.manifest, ...metadata };
  if (metadata.id === 'study-center') configureStudyCenter(bundle);
  if (metadata.id === 'fkg-unej') configureFaculty(bundle);
  if (metadata.id === 'atlas') {
    const front = bundle.templates['front-page'].blocks;
    const main = front.find(block => block.id === 'intro')!;
    main.children = main.children?.filter(block => !['title','tagline'].includes(block.id));
    front.splice(1, 0, {
      id: 'atlas-cover', type: 'core/group', version: 1, className: 'atlas-cover', props: {},
      children: [
        { id: 'atlas-site-name', type: 'core/site-title', version: 1, props: {heading:true} },
        { id: 'atlas-tagline', type: 'core/site-tagline', version: 1, props: {} },
        atlasBlock('atlas-cover-copy', 'core/group', {}, [
          atlasBlock('atlas-cover-heading', 'core/heading', {
            content: 'Tulis pengantar beranda Anda', level: 2,
          }),
          atlasBlock('atlas-cover-description', 'core/paragraph', {
            content: 'Ganti teks contoh ini dengan kalimat singkat tentang sekolah, studio, atau komunitas Anda.',
          }),
        ], 'atlas-cover-copy'),
      ],
    });
    main.children = [
      ...(main.children || []).filter(block => block.id === 'body'),
      atlasBlock('atlas-showcase', 'core/group', {}, [
        atlasBlock('atlas-showcase-copy', 'core/group', {}, [
          atlasBlock('atlas-showcase-title', 'core/heading', {
            content: 'Bagian beranda yang bisa Anda susun', level: 2,
          }),
          atlasBlock('atlas-showcase-description', 'core/paragraph', {
            content: 'Contoh kartu ini memakai blok inti ZeroPress. Pilih teks, gambar, atau kolomnya di Visual Builder untuk menggantinya.',
          }),
        ], 'atlas-section-copy'),
        atlasBlock('atlas-feature-grid', 'core/grid', { columns: 3 }, [
          atlasBlock('atlas-card-program', 'core/group', {}, [
            atlasBlock('atlas-art-program', 'core/group', {}, [
              atlasBlock('atlas-art-program-label', 'core/paragraph', { content: 'Gambar contoh 01' }),
            ], 'atlas-art atlas-art-paper'),
            atlasBlock('atlas-card-program-title', 'core/heading', { content: 'Contoh program', level: 3 }),
            atlasBlock('atlas-card-program-copy', 'core/paragraph', {
              content: 'Tambahkan ringkasan singkat tentang program atau layanan yang ingin ditampilkan.',
            }),
          ], 'atlas-feature-card'),
          atlasBlock('atlas-card-story', 'core/group', {}, [
            atlasBlock('atlas-art-story', 'core/group', {}, [
              atlasBlock('atlas-art-story-label', 'core/paragraph', { content: 'Gambar contoh 02' }),
            ], 'atlas-art atlas-art-window'),
            atlasBlock('atlas-card-story-title', 'core/heading', { content: 'Contoh cerita', level: 3 }),
            atlasBlock('atlas-card-story-copy', 'core/paragraph', {
              content: 'Isi dengan cerita, kabar, atau catatan yang ingin dibaca pengunjung.',
            }),
          ], 'atlas-feature-card'),
          atlasBlock('atlas-card-event', 'core/group', {}, [
            atlasBlock('atlas-art-event', 'core/group', {}, [
              atlasBlock('atlas-art-event-label', 'core/paragraph', { content: 'Gambar contoh 03' }),
            ], 'atlas-art atlas-art-notes'),
            atlasBlock('atlas-card-event-title', 'core/heading', { content: 'Contoh kegiatan', level: 3 }),
            atlasBlock('atlas-card-event-copy', 'core/paragraph', {
              content: 'Tuliskan informasi kegiatan dan detail yang perlu diketahui pengunjung.',
            }),
          ], 'atlas-feature-card'),
        ], 'atlas-feature-grid'),
      ], 'atlas-showcase'),
      atlasBlock('atlas-story', 'core/columns', { columns: 2 }, [
        atlasBlock('atlas-story-art', 'core/group', {}, [
          atlasBlock('atlas-story-art-label', 'core/paragraph', { content: 'Gambar contoh' }),
        ], 'atlas-art atlas-art-wide'),
        atlasBlock('atlas-story-copy', 'core/group', {}, [
          atlasBlock('atlas-story-title', 'core/heading', {
            content: 'Satu ruang untuk cerita pilihan', level: 2,
          }),
          atlasBlock('atlas-story-description', 'core/paragraph', {
            content: 'Gunakan bagian ini untuk memperkenalkan satu hal yang penting. Ganti judul, teks, dan panel gambar lewat Visual Builder.',
          }),
        ], 'atlas-story-copy'),
      ], 'atlas-story'),
      atlasBlock('atlas-latest-title', 'core/heading', { content: 'Tulisan terbaru', level: 2 }),
      ...(main.children || []).filter(block => ['latest', 'pages'].includes(block.id)),
    ];
    for (const id of ['page', 'single', 'singular']) {
      const template = bundle.templates[id];
      template.blocks = structuredClone(template.blocks);
      const article = template.blocks.find(block => block.id === 'article');
      if (!article?.children) continue;
      article.children = article.children.filter(block => block.type !== 'core/post-title');
      template.blocks.splice(1, 0, {
        id: 'atlas-breadcrumb', type: 'core/group', version: 1, className: 'atlas-cover', props: {},
        children: [
          { id: 'atlas-home', type: 'core/button', version: 1, props: { label: 'Home', href: '/' } },
          { id: 'atlas-title', type: 'core/post-title', version: 1, props: {} },
        ],
      });
    }
  }
  builtinThemes.push(bundle);
}
