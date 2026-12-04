import { z } from 'zod';
import type { ThemeSnapshot, ThemeRenderContext } from './theme';
import {
  components,
  type Block,
  type Content,
  type Settings,
  type ContentType,
  type Dataset,
} from './index';
export { themeManifestSchema } from './theme';
export const pluginManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  compatibility: z.object({ zeropress: z.string() }),
  capabilities: z.array(z.enum(['content:read', 'content:write', 'media:read', 'build:transform'])),
  description: z.string().max(1000),
});
export type BuildSnapshot = {
  settings: Settings;
  content: Content[];
  contentTypes: ContentType[];
  datasets: Dataset[];
  generatedAt: string;
  theme?: ThemeSnapshot;
  redirects?: ThemeRenderContext['redirects'];
  taxonomies?: ThemeRenderContext['taxonomies'];
};
export type ComponentContract = {
  type: Block['type'];
  version: 1;
  validate: (props: unknown) => boolean;
};
