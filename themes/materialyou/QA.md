# MaterialYou verification

Verified on 2026-12-02, Windows native / Node 24.19.0 / local Chromium.

- ZIP validated through `theme:package` and Theme CLI: `zeropress-materialyou@1.0.1`, 20 templates.
- Production activation/build completed from a fresh test database. A deliberately unregistered `/sdm` menu destination no longer causes prerender failure; compatibility warns about it. Missing destinations still return HTTP 404.
- Homepage, profile, faculty, program, admissions, research, community, campus, directory, report, search and 404 routes checked in a browser. Article/archive output uses the same engine contracts covered by the publishing suite.
- Viewports 320, 390, 768, 1024 and 1440px checked in light/dark with no document overflow. Screenshots are `.data/qa-materialyou-{width}-{mode}.png`; mobile dark and desktop light inspected visually.
- Axe WCAG 2/2.1/2.2 AA checks: no violations on homepage at 390/1440px in both modes, and on a custom-seed private preview. This is automated evidence, not screen-reader certification.
- Six seeds (`#6750a4`, teal, red, yellow, black, white) checked for AA text role contrast in both palettes; outline/surface checked at 3:1. Real hover/focus states are covered separately in browser tests.
- Keyboard drawer opening, focus cycling, Escape, restored focus and desktop disclosure checked. System palettes and navigation work without JavaScript; no-JS program navigation checked at 320px.
- Staff fixture: 14 synthetic rows, first static page contains 8 and second 6. The first page does not serialize the final record. Initials, absent profile links, page-local search and unit filter checked. Dataset permissions remain enforced by the publication projection.
- Import idempotency, all-or-nothing collision rollback, preservation of settings/homepage and refusal to remove changed demo records checked in unit/integration tests. No demo media is imported or deleted.

## Delivery gate

- Hard gate: real routes and controls exercised; missing optional content is omitted, demo identity is explicit, text and URLs are validated, focus/reflow/reduced motion checked. No invented institutional claims or media.
- Purpose gate: tonal surfaces distinguish admissions and quick access; pill actions differ from editorial corners; paired research/community and leading news vary the reading rhythm. No decorative animation or external font requests.
- Liveliness: ENERGY 2 / RHYTHM 3 / MOTION 1 follows design.md. Masthead and institutional headline anchor the page; actual campus photos remain optional until supplied.
- Craft: production build, typecheck, 32 unit/integration tests and all six browser flows passed across the full run plus two focused reruns. Browser hover tests cover both native dataset-card styling and custom markup; reduced motion disables their transforms.

## Limits

Measured initial homepage asset potential gzip sizes: JavaScript 796 bytes (one
inline enhancement script), CSS 6,336 bytes (three linked stylesheets plus the
inline palette). Inline style attributes and JSON-LD are excluded. These use the
synthetic production fixture, not a live institution. Lighthouse could not connect
to Chromium's debugging WebSocket in this environment, so no Lighthouse score,
LCP, INP or CLS result is claimed. Evidence: `.data/materialyou-asset-budget.json`.

No authorized campus photos/crest were supplied. The solid-color image in screenshots is a test fixture, is not campus imagery and is not part of the theme/demo package. Dates on post lists are publication dates; editors supply real event dates and venue in event content. Directory search/filter is explicitly page-local. Manual screen-reader testing, Firefox/Safari, live provider/model compatibility, field INP and p75 performance were not measured.

The project dependency audit still reports advisories in its existing SvelteKit 2 dependency line; a framework major upgrade was outside this theme/generator change.
