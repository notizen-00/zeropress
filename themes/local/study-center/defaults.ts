import type { CoreBlock, ThemeBundle } from '../../../packages/theme-sdk/src/contracts';

export function configureStudyCenter(bundle: ThemeBundle) {
  const settings = bundle.config.settings;
  Object.assign(settings.colors, { primary: '#246cf5', foreground: '#202c42', background: '#ffffff', muted: '#f3f7ff', border: '#dce3ec' });
  settings.typography.fontFamily = { body: 'Arial, sans-serif', heading: 'Arial, sans-serif' };
  bundle.css = '';
  bundle.parts.header.blocks = [];
  bundle.parts.footer.blocks = [];
  const hero: CoreBlock = {
    id: 'study-intro', type: 'core/group', version: 1, props: {}, children: [
      { id: 'subject', type: 'core/paragraph', version: 1, className: 'subject', props: { content: 'Online learning center' } },
      { id: 'headline', type: 'core/heading', version: 1, props: { level: 1, content: 'Build new skills, one lesson at a time.' } },
      { id: 'description', type: 'core/paragraph', version: 1, props: { content: 'Explore practical lessons and find a learning path that fits your goals.' } },
      { id: 'actions', type: 'core/row', version: 1, props: {}, children: [
        { id: 'browse', type: 'core/button', version: 1, props: { label: 'Browse programs', href: '/#programs' } },
        { id: 'guides', type: 'core/button', version: 1, className: 'secondary', props: { label: 'Learning guide', href: '/#guide' } },
      ] },
    ],
  };
  const home = bundle.templates['front-page'];
  home.blocks = [
    home.blocks[0], hero,
    { id: 'page-content', type: 'core/post-content', version: 1, props: {} },
    home.blocks[home.blocks.length - 1],
  ];
}
