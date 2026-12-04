import type { CoreBlock, ThemeBundle } from '../../../packages/theme-sdk/src/contracts';

export function configureStudyCenter(bundle: ThemeBundle) {
  const settings = bundle.config.settings;
  Object.assign(settings.colors, {
    primary: '#246cf5',
    foreground: '#202c42',
    background: '#ffffff',
    muted: '#f3f7ff',
    border: '#dce3ec',
  });
  settings.typography.fontFamily = { body: 'Arial, sans-serif', heading: 'Arial, sans-serif' };
  bundle.css = '';
  bundle.parts.header.blocks = [];
  bundle.parts.footer.blocks = [];

  const hero: CoreBlock = {
    id: 'study-intro', type: 'core/group', version: 1, props: {},
    children: [
      { id: 'subject', type: 'core/paragraph', version: 1, className: 'subject', props: { content: 'Online learning center' } },
      { id: 'headline', type: 'core/heading', version: 1, props: { level: 1, content: 'Build new skills, one lesson at a time.' } },
      { id: 'description', type: 'core/paragraph', version: 1, props: { content: 'Explore practical lessons and find a learning path that fits your goals.' } },
      { id: 'actions', type: 'core/row', version: 1, props: {}, children: [
        { id: 'browse', type: 'core/button', version: 1, props: { label: 'Browse programs', href: '/#programs' } },
        { id: 'guides', type: 'core/button', version: 1, className: 'secondary', props: { label: 'Learning guide', href: '/#guide' } },
      ] },
    ],
  };
  const paths: Array<[string, string, string, string]> = [
    ['design', 'Design studio', 'Study how layout, type and color work together.', 'Choose a printed page. Sketch its grid, then try the same layout with a different typeface.'],
    ['technology', 'Technology lab', 'Take an idea from a sketch to a working prototype.', 'Pick one everyday task. Outline the input and result, then build the smallest working version.'],
    ['business', 'Business school', 'Practice making decisions with real constraints.', 'Interview one prospective customer. Write down the problem in their words before proposing a solution.'],
    ['teaching', 'Teaching practice', 'Turn a skill you know into a lesson others can use.', 'Write a single learning objective. Design a five-minute activity that lets someone demonstrate it.'],
  ];
  const programs: CoreBlock = {
    id: 'study-programs', type: 'core/container', version: 1, className: 'study-programs', props: { tag: 'section' },
    children: [
      { id: 'programs-title', type: 'core/heading', version: 1, props: { level: 2, content: 'Explore our learning paths' } },
      { id: 'programs-grid', type: 'core/grid', version: 1, className: 'path-grid', props: { columns: 4 },
        children: paths.map(([id, title, description, exercise]) => ({
          id: `path-${id}`, type: 'core/group' as const, version: 1, className: 'path', props: {},
          children: [
            { id: `${id}-title`, type: 'core/heading' as const, version: 1, props: { level: 3, content: title } },
            { id: `${id}-description`, type: 'core/paragraph' as const, version: 1, props: { content: description } },
            { id: `${id}-exercise`, type: 'core/paragraph' as const, version: 1, className: 'path-exercise', props: { content: exercise } },
          ],
        })),
      },
    ],
  };
  const library: CoreBlock = {
    id: 'study-library', type: 'core/container', version: 1, className: 'study-library', props: { tag: 'section' },
    children: [
      { id: 'library-title', type: 'core/heading', version: 1, props: { level: 2, content: 'From the library' } },
      { id: 'library-posts', type: 'core/related-posts', version: 1, props: { postType: 'post', limit: 3, offset: 0 } },
    ],
  };
  const guide: CoreBlock = {
    id: 'study-guide', type: 'core/container', version: 1, className: 'study-guide', props: { tag: 'section' },
    children: [
      { id: 'guide-copy', type: 'core/group', version: 1, props: {}, children: [
        { id: 'guide-title', type: 'core/heading', version: 1, props: { level: 2, content: 'Plan your first lesson' } },
        { id: 'guide-description', type: 'core/paragraph', version: 1, props: { content: 'Choose a learning path, open its first exercise, and set aside time to practice.' } },
      ] },
      { id: 'guide-action', type: 'core/button', version: 1, props: { label: 'Choose a path →', href: '/#programs' } },
    ],
  };

  const home = bundle.templates['front-page'];
  const header = home.blocks.find((block) => block.type === 'core/template-part' && block.props.slug === 'header');
  const footer = home.blocks.find((block) => block.type === 'core/template-part' && block.props.slug === 'footer');
  home.blocks = [header, hero, programs, library, guide, footer].filter((block): block is CoreBlock => !!block);
}
