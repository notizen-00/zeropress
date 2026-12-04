export {
  themeManifestSchema,
  themeConfigSchema,
  themeOverridesSchema,
  templateSchema,
  coreBlockSchema,
  coreBlockRegistry,
  newCoreBlock,
  mergeThemeConfig,
  validateThemeReferences,
  validateBlockTree,
  type ThemeManifest,
  type ThemeBundle,
  type ThemeTemplate,
  type CoreBlock,
} from './contracts';
export { inspectTheme, publicRoutes } from '../../shared/src/theme-routing';
