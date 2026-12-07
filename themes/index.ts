import type { ThemeBundle } from '../packages/theme-sdk/src/contracts';
import { builtinThemes as baseThemes } from '../packages/shared/src/builtin-themes';
import { localThemes } from './local/catalog';
import { configureStudyCenter } from './local/study-center/defaults';
import { configureFaculty } from './local/fkg-unej/defaults';
import { configureMaterialYou } from './local/material-you/defaults';

export const builtinThemes: ThemeBundle[] = [];
const baseTheme = baseThemes[0];
if (!baseTheme) throw new Error('ZeroPress core theme base is unavailable');

for (const metadata of localThemes) { 
  const bundle = structuredClone(baseTheme);
  bundle.manifest = { ...bundle.manifest, ...metadata };
  if (metadata.id === 'study-center') configureStudyCenter(bundle);
  if (metadata.id === 'fkg-unej') configureFaculty(bundle);
  if (metadata.id === 'material-you') configureMaterialYou(bundle);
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
