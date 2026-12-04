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
  if (metadata.id === 'atlas') {
    const front = bundle.templates['front-page'].blocks;
    const main = front.find(block => block.id === 'intro')!;
    main.children = main.children?.filter(block => !['title','tagline'].includes(block.id));
    front.splice(1, 0, {
      id: 'atlas-cover', type: 'core/group', version: 1, className: 'atlas-cover', props: {},
      children: [
        { id: 'atlas-site-name', type: 'core/site-title', version: 1, props: {heading:true} },
        { id: 'atlas-tagline', type: 'core/site-tagline', version: 1, props: {} },
      ],
    });
    for (const id of ['page', 'single', 'singular']) {
      const template = bundle.templates[id];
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
