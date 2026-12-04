import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { builtinThemes } from '../themes';
import { coreBlockSchema } from '../packages/theme-sdk/src/contracts';
import { validateThemeFiles } from '../apps/api/src/theme-package';
import { validateThemeCss, scopeThemeCss } from '../apps/api/src/theme-css';
import { compileThemeSource, readThemeDirectory } from '../scripts/theme-source';

test('official themes own their source folders and compiled contracts', async () => {
  for (const [index, name] of [
    'studio',
    'evergreen',
    'editorial',
    'midnight',
    'materialyou',
  ].entries()) {
    const { bundle } = await validateThemeFiles(readThemeDirectory(`themes/${name}`));
    assert.equal(bundle.manifest.id, builtinThemes[index].manifest.id);
    assert.deepEqual(JSON.parse(JSON.stringify(bundle)), builtinThemes[index]);
    assert.ok(existsSync(`themes/${name}/compiled/contract.json`));
  }
  assert.ok(!existsSync('packages/shared/src/builtin-themes.ts'));
  assert.ok(!existsSync('packages/shared/src/materialyou-theme.ts'));
});

test('Tailwind compiles responsive hover utilities, variables, layers and keyframes into scoped CSS', async () => {
  const classes =
    "p-6 md:p-12 rounded-2xl hover:-translate-y-1 animate-pulse bg-violet-100 after:content-['→'] shadow-lg rotate-3";
  coreBlockSchema.parse({
    id: 'tailwind',
    type: 'core/group',
    version: 1,
    props: {},
    className: classes,
  });
  const files = await compileThemeSource(
    '.',
    new Map([
      ['src/theme.css', Buffer.from('@import "tailwindcss"; @theme { --color-brand: #6750a4; }')],
      ['templates/page.json', Buffer.from(JSON.stringify({ className: classes }))],
    ]),
  );
  const css = files.get('assets/css/tailwind.css')!.toString();
  assert.ok(!files.has('src/theme.css'));
  assert.match(css, /hover\\:/);
  assert.match(css, /@media \(min-width: 48rem\)/);
  assert.match(css, /padding:.*!important/);
  assert.match(css, /@keyframes zp-[a-f0-9]+-pulse/);
  assert.match(css, /--zp-[a-f0-9]+-tw-/);
  assert.match(css, /prefers-reduced-motion/);
  assert.equal(validateThemeCss(css), css);
  for (const source of [
    '@import "https://example.test/x.css";',
    '@plugin "./attack.js";',
    '@config "./config.js";',
    '@source "../../.env";',
  ])
    await assert.rejects(
      compileThemeSource('.', new Map([['src/theme.css', Buffer.from(source)]])),
    );
});

test('public CSS allows visual effects and local media but rejects executable and escaping rules', () => {
  const css = scopeThemeCss(
    '.card{position:relative;z-index:2;transition:transform 160ms;filter:blur(0);opacity:1;clip-path:inset(0);background:url(assets/images/campus.webp)}.card:hover{transform:translateY(-3px)}@keyframes rise{from{opacity:0}to{opacity:1}}',
  );
  assert.match(css, /\.zp-site .card/);
  assert.match(css, /@keyframes zp-/);
  const literal = scopeThemeCss(
    '.card{--offset:2px;transform:translateY(var(--offset));font-family:pulse;content:"pulse --offset";background:url(assets/images/--offset.webp);animation:pulse 1s}@keyframes pulse{to{opacity:1}}',
  );
  assert.match(literal, /content:"pulse --offset"/);
  assert.match(literal, /font-family:pulse/);
  assert.match(literal, /url\(assets\/images\/--offset.webp\)/);
  assert.match(literal, /var\(--zp-[a-f0-9]+-offset\)/);
  assert.match(literal, /animation:zp-[a-f0-9]+-pulse 1s/);
  for (const bad of [
    'body{color:red}',
    '.zp-site + body{color:red}',
    '.zp-site~*{display:none}',
    '.zp-site{background:url(https://example.test/t)}',
    String.raw`.zp-site{background:\75rl(/api/auth/me)}`,
    '@import "x.css";',
    '.zp-site{behavior:url(x)}',
    '.zp-site{color:red}</style><script>bad()</script>',
  ])
    assert.throws(() => validateThemeCss(bad));
});
