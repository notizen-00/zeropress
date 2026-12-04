import { createHash } from 'node:crypto';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

const decode = (value: string) =>
  value.replace(
    /\\([0-9a-f]{1,6})(?:\r\n|[ \n\r\t\f])?|\\([^\n\r\f0-9a-f])/gi,
    (_, hex, literal) =>
      hex ? String.fromCodePoint(Math.min(parseInt(hex, 16) || 0xfffd, 0x10ffff)) : literal,
  );
const motion =
  '@layer zp-motion{@media(prefers-reduced-motion:reduce){.zp-site,.zp-site *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}}';

export function validateThemeCss(css: string): string {
  if (css.length > 500000 || /<\/(?:style|script)\b|\u0000/i.test(css))
    throw new Error('Theme CSS exceeds its limit or contains markup');
  const root = postcss.parse(css);
  let rules = 0;
  root.walkAtRules((rule) => {
    if (
      ![
        'media',
        'supports',
        'container',
        'layer',
        'keyframes',
        '-webkit-keyframes',
        'property',
        'starting-style',
        'font-face',
      ].includes(rule.name)
    )
      throw new Error(`Unsupported CSS at-rule: ${rule.name}`);
    if (rule.name === 'property' && !/^--zp-[a-zA-Z0-9_-]+$/.test(rule.params))
      throw new Error('Register properties in the --zp- namespace');
    if (/[{};\\]|(?:url|expression)\s*\(/i.test(rule.params))
      throw new Error('Unsafe CSS condition');
  });
  root.walkRules((rule) => {
    if (++rules > 5000) throw new Error('Theme CSS exceeds 5000 rules');
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) {
      if (!/^(?:(?:from|to|\d+(?:\.\d+)?%)\s*,?\s*)+$/.test(rule.selector))
        throw new Error('Invalid keyframe step');
      return;
    }
    selectorParser((selectors) => {
      selectors.each((selector) => {
        const first = selector.nodes.find((node) => node.type !== 'comment');
        const combinator = selector.nodes.find((node) => node.type === 'combinator');
        if (
          first?.type !== 'class' ||
          first.value !== 'zp-site' ||
          (combinator && ['+', '~'].includes(combinator.value.trim()))
        )
          throw new Error('Scope every CSS selector inside .zp-site');
      });
    }).processSync(rule.selector);
  });
  root.walkDecls((declaration) => {
    const prop = decode(declaration.prop).toLowerCase(),
      value = decode(declaration.value);
    const propertySyntax =
      prop === 'syntax' &&
      declaration.parent?.type === 'atrule' &&
      declaration.parent.name === 'property';
    if (
      /^(?:behavior|-moz-binding)$/i.test(prop) ||
      /(?:expression|image-set|paint)\s*\(|(?:https?|data|javascript):|\u0000/i.test(value) ||
      (!propertySyntax && /[<>]/.test(value))
    )
      throw new Error(`CSS cannot load external resources or executable values: ${prop}`);
    if (prop.startsWith('--') && !prop.startsWith('--zp-'))
      throw new Error('Custom CSS variables must use the --zp- namespace');
    for (const match of value.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
      if (
        !/^(?:assets\/(?:images|fonts)\/[a-zA-Z0-9_.-]+|\/uploads\/[a-zA-Z0-9_.-]+|#[a-zA-Z][a-zA-Z0-9_-]*)$/.test(
          match[2],
        )
      )
        throw new Error('CSS URLs must reference packaged assets or local uploads');
    }
  });
  if (!css.includes('@layer zp-motion')) root.prepend(postcss.parse(motion).nodes);
  return root.toString();
}

export function scopeThemeCss(css: string) {
  const root = postcss.parse(css),
    prefix = 'zp-' + createHash('sha256').update(css).digest('hex').slice(0, 12);
  const variable = (text: string) =>
    text.replace(
      /url\([^)]*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|--(?!zp-)[a-zA-Z0-9_-]+/gi,
      (token) => (token.startsWith('--') ? `--${prefix}-${token.slice(2)}` : token),
    );
  const animations = new Map<string, string>();
  root.walkAtRules((rule) => {
    if (/keyframes$/.test(rule.name)) {
      const name = `${prefix}-${rule.params}`;
      animations.set(rule.params, name);
      rule.params = name;
    } else rule.params = variable(rule.params);
  });
  root.walkDecls((declaration) => {
    declaration.prop = variable(declaration.prop);
    declaration.value = variable(declaration.value);
    if (
      declaration.prop.startsWith('--') ||
      /^(?:-webkit-)?animation(?:-name)?$/.test(declaration.prop)
    )
      declaration.value = declaration.value.replace(
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[a-zA-Z][a-zA-Z0-9_-]*/g,
        (word) => animations.get(word) || word,
      );
  });
  root.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    rule.selector = selectorParser((selectors) => {
      selectors.each((selector) => {
        const first = selector.nodes[0];
        if (first?.type === 'class' && first.value === 'zp-site') return;
        if (
          (first?.type === 'pseudo' && [':root', ':host'].includes(first.value)) ||
          (first?.type === 'tag' && ['html', 'body'].includes(first.value))
        )
          first.replaceWith(selectorParser.className({ value: 'zp-site' }));
        else {
          selector.prepend(selectorParser.combinator({ value: ' ' }));
          selector.prepend(selectorParser.className({ value: 'zp-site' }));
        }
      });
    }).processSync(rule.selector);
  });
  return validateThemeCss(root.toString());
}
