import { readFileSync } from 'node:fs';
import type { Settings, Content, Dataset, ContentType } from '@zeropress/shared';
import type { ThemeSnapshot, ThemeRenderContext } from '@zeropress/shared/theme';
import { builtinThemes } from '@zeropress/themes';
import { themeDraftSchema } from '@zeropress/shared/theme';
export type Snapshot = {
  settings: Settings;
  content: Content[];
  datasets: Dataset[];
  contentTypes: ContentType[];
  generatedAt: string;
  theme?: ThemeSnapshot;
  redirects?: ThemeRenderContext['redirects'];
  taxonomies?: ThemeRenderContext['taxonomies'];
};
export function snapshot(): Snapshot {
  if (process.env.SNAPSHOT_PATH) {
    const data = JSON.parse(readFileSync(process.env.SNAPSHOT_PATH, 'utf8'));
    return {
      ...data,
      contentTypes: data.contentTypes || [],
      content: data.content.map((c: Content) => ({ ...c, customFields: c.customFields || {} })),
    };
  }
  return {
    settings: {
      title: 'ZeroPress',
      tagline: 'Your next idea starts here.',
      url: 'http://localhost:4173',
      language: 'en',
      timezone: 'Asia/Jakarta',
      postsPerPage: 12,
      theme: 'zeropress-studio',
      accent: '#b5482c',
      description: 'Made with ZeroPress.',
      indexing: true,
      menus: [{ label: 'Journal', url: '/' }],
    },
    content: [],
    datasets: [],
    contentTypes: [],
    generatedAt: new Date().toISOString(),
    theme: {
      ...structuredClone(builtinThemes[0]),
      checksum: 'development',
      draft: themeDraftSchema.parse({}),
      revision: 1,
      assetBase: '',
    },
  };
}
