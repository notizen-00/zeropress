# Kampus verification

Local verification: 2026-12-02, Windows / Node 24 / installed Google Chrome via
Playwright. All content below refers to an isolated test database, not the user's
live institution. Test records are labeled Demo. The optional photo test is a
solid-color WebP fixture, not campus photography and not a shipped theme asset.

## Evidence

- `npm run check`: API TypeScript and both Svelte workspaces pass with zero
  Svelte errors and warnings.
- `theme:package` and Theme CLI `validate`: `zeropress-kampus@1.0.0`, 15 templates.
  Package CSS passes the actual theme sandbox; no transition/property exemptions.
- `tests/browser/kampus.spec.ts`: real registration in Appearance, production
  activation/build, page/article/archive/search/404 routes, standard/full-width
  difference, CMS hero media priority, maroon customization, empty records, absent
  menus/logo, keyboard disclosure/drawer, restored focus, synthesized touch, and
  no-JavaScript navigation.
- Five viewport widths: 320, 390, 768, 1024, 1440px. No document overflow in the
  tested fixture. Full-page captures: `.data/kampus-{width}.png`.
- Axe tagged WCAG 2/2.1/2.2 AA checks: zero violations at 390/1440px default and
  390px maroon with media. Machine-readable result: `.data/kampus-browser-qa.json`.
- Optional media captures: `.data/kampus-media-desktop.png` and
  `.data/kampus-media-mobile.png`. Empty optional media uses the complete text
  composition rather than a fabricated photo or institutional claim.
- `tests/theme-contracts.test.ts` and `tests/materialyou.test.ts`: five tests pass.
  The final paired browser run passes both Kampus and MaterialYou (2/2).
  MaterialYou browser regression also passes on an isolated rerun. A prior run
  failed at a Windows EPERM rename of a candidate directory; the log showed no
  renderer error. This environmental failure was not hidden as a theme pass.

## Delivery gate: new Kampus scope

### Hard gate

- R-02 PASS: new theme UI copy contains no em dash.
- R-03 PASS: the five captured widths have no document overflow; columns reflow.
- R-17 PASS: no invented statistics ship; the metric pattern starts empty.
- R-18 PASS: no testimonials ship.
- R-23 PASS: the user approved structure and chose CMS-owned photo/logo slots.
- R-24 PASS: theme menus contain no invented destinations; fixture links target
  real page/archive routes.
- R-25 PASS: tagged Axe checks find no contrast violation in the tested default
  and maroon views; this is limited automated evidence, not WCAG certification.
- R-26 PASS: search, disclosure, drawer, navigation links and CMS variation paths
  were exercised; the full-width template demonstrably widens normal content.
- R-27 PASS: queries show localized empty messages, missing routes render a real
  404, and optional media/menu controls disappear when absent. Static pages have
  no asynchronous theme-owned loading state to simulate.
- R-28 PASS: no irrelevant FAQ is inserted.
- R-32 PASS: Tab cycling, Enter disclosure, Escape close and focus return tested.
- R-33 PASS: implementation is in the source modules, not CSS/source rewrite scripts.
- R-34 PASS: the approved theme is light; no nonfunctional light/dark toggle ships.
- R-35 PASS: production build and browser navigation/state checks ran against CMS
  records, with no pageerror in the Kampus fixture.
- R-36 PASS: no security, accreditation, performance or customer claims are supplied.
- R-37 PASS: direction, audience, navigation, media policy and palette were approved
  before implementation; see brief.md and PRODUCT.md.
- R-38 PASS: synthetic content exists only in labeled test fixtures; none is imported
  into the user's site.
- R-39 PASS within the new theme's controls: native links, buttons, forms, details
  and dialog have names, labels, focus behavior and states. No zoom restriction or
  animation is introduced. Existing engine language limitations remain below.
- R-40 PASS: hero uses eager/high priority and dimensions; nonhero images are lazy
  and sized. No remote font, third-party render-blocking script or unmeasured metric
  is added.

### Purpose gate

- R-01 PASS: green identifies the institution; gold identifies admission actions
  and reading separators. No decorative gradient or glow.
- R-04 PASS: the new theme's disclosure indicator is an aria-hidden SVG whose shape
  represents closed/open navigation. No decorative AI icon system is added.
- R-06 PASS: Georgia is the university-publication heading voice; system sans keeps
  operational navigation and long reading familiar and available offline.
- R-07 PASS: no decorative grid or pattern background.
- R-08 PASS: no decorative arrows are repeated on actions.
- R-09 PASS: no pill eyebrow above the title.
- R-10 PASS: no glass effects.
- R-12 PASS: no page-wide card shadow system.
- R-13 PASS: no glow effects.
- R-14 PASS: lead news, compact notices, flat program entries and research have
  different compositions based on content priority.
- R-19 PASS: no entrance choreography or continuous motion; disclosure states swap
  immediately. The declarative sandbox disallows transitions.
- R-22 PASS: no generic illustration replaces campus media.

### Liveliness

- PASS: ENERGY 2 / RHYTHM 3 / MOTION 1 is recorded in brief.md.
- PASS: the green institution field is the first focal point; section headings and
  lead news establish subsequent priorities in the inspected captures.
- PASS: section space distinguishes newsroom, programs, research and agenda; it is
  not a repeated equal-card page.
- PASS: gold is reserved for admission and reading orientation.
- PASS: institutional serif headings and the green field/footer form a repeatable
  theme identity, including the honest media-empty state.
- PASS: the direction read and user-approved layout are recorded before build.

### Craft and consistency

- C-1 PASS: palette, type, composition and media choices have written reasons.
- C-2 PASS: the tested controls have actual behavior; empty menu locations omit links.
- C-3 PASS: each section corresponds to a campus information need the user approved.
- C-4 PASS within the tested matrix: default/maroon, media present/absent, narrow
  through desktop, keyboard and emulated touch hold up.
- C-5 PASS: institutional truth stays with the user's CMS.
- R-05 PASS: density varies between lead news, notices, programs, research and agenda.
- R-11 PASS: theme surfaces use 4/12/16px roles; inherited navigation uses compact
  rounded hit targets rather than making every surface a pill.
- R-15 PASS: labels identify search, programs and admissions rather than generic CTAs.
- R-16 PASS: no AI marketing claim is inserted.
- R-20 PASS: the approved university information hierarchy, heading voice, green
  field and restrained gold give the general-purpose theme a coherent identity.
- R-21 PASS: light was chosen for the approved daytime reading scene.
- R-29 PASS: one institutional color, neutrals and gold roles are documented.
- R-30 PASS: no unrelated SaaS-product aesthetic or full reference-site clone.
- R-31 PASS: source-backed system is recorded in DESIGN.md and .impeccable/design.json.

## Impeccable finish review

The fresh finish reviewer found the approved composition, palette, reading order,
media policy and visitor path consistent with the direction contract. Its one
material correction was the new theme's inherited text disclosure indicator.
Kampus now opts into an aria-hidden, nonfocusable SVG chevron, with an immediate
open-state rotation. MaterialYou retains its existing indicator path.

The reviewer inspected the regenerated evidence and returned `disposition: ship`:
the scored disclosure finding is resolved. This verdict closes that correction;
it is not presented as an additional unrestricted full-surface audit. All seven
captures remain valid. The documenter refreshed DESIGN.md and its sidecar after
the correction. The final 28-file ZIP matches the current theme source exactly.

## Limits

The Impeccable engine was unavailable in this session: context loading failed
because the binary/cache was absent and the initial cache write was denied.
The fallback used direct source reading, existing Playwright infrastructure, and
a fresh finish-reviewer handoff. No engine detector, concept roll, catalog QUALITY
BAR card, or Impeccable first-viewport result is claimed. The complete direction
was explicitly approved by the user; the implementation is code-led.

The existing public renderer declares the document language as English, and its
no-JavaScript search fallback does not filter by query. Those findings were already
reported in the separate MaterialYou audit and were not fixed as an unrelated side
effect of this new theme. Navigation remains usable without JavaScript; search is
verified with JavaScript. No manual screen-reader certification, physical-device
touch test, Firefox/Safari result, field performance metric, or Lighthouse score is
claimed. Photo/logo quality and the accuracy of actual institutional copy depend
on material entered by the user's editors.

The live FKG reference and browser Pascasarjana were blocked by their firewalls.
FKM was visually inspected; Pascasarjana text structure was available. No UNEJ
photography or logos are distributed.
