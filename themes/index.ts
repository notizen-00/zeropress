import studio from './studio/compiled/contract.json';
import evergreen from './evergreen/compiled/contract.json';
import editorial from './editorial/compiled/contract.json';
import midnight from './midnight/compiled/contract.json';
import materialyou from './materialyou/compiled/contract.json';
import type { ThemeBundle } from '../packages/theme-sdk/src/contracts';
import { localThemes } from './local/catalog';
import { configureStudyCenter } from './local/study-center/defaults';

export const builtinThemes = [studio, evergreen, editorial, midnight, materialyou] as ThemeBundle[];
export const materialYouTheme = builtinThemes[4];
for (const metadata of localThemes) {
  const bundle = structuredClone(builtinThemes[0]);
  bundle.manifest = { ...bundle.manifest, ...metadata };
  if (metadata.id === 'study-center') configureStudyCenter(bundle);
  builtinThemes.push(bundle);
}
