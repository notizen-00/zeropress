# WordPress administration UI verification

Historical report for the previous visual direction. The current interface uses
the independent ZeroPress editorial design; see [the current QA report](admin-ui-qa.md).
Dimensions, icon assets, test names and screenshot paths below describe that earlier version.

Reference: [WordPress Administration Screens](https://wordpress.org/documentation/article/administration-screens/)
and [WordPress Block Editor](https://wordpress.org/documentation/article/wordpress-block-editor/).
The official editor illustration documents the 6.7/6.8 editor. The administration
reference supplies the common toolbar, navigation, work area, and footer structure.
Direction and visual tokens are recorded in [DESIGN.md](../DESIGN.md).

## Automated coverage

Verified results:

- `npm test`: **PASS**, 12 tests.
- `npm run test:browser`: **PASS**, both workflows, including all 17 mobile sections.
- `npm run check`: **PASS**, API, administration and public application; 0 Svelte errors/warnings.
- `npm run build`: **PASS**, API, administration and static public application.

## Contrast checks

The installed anti-slop contrast checker measured these interface pairs. This
verifies the selected palette pairs, not a full accessibility certification.

| Foreground / background | Ratio | Normal text |
| --- | --- | --- |
| #ffffff / #2271b1 | 5.17:1 | PASS |
| #ffffff / #3858e9 | 5.61:1 | PASS |
| #50575e / #f0f0f1 | 6.43:1 | PASS |
| #646970 / #ffffff | 5.53:1 | PASS |
| #f0f0f1 / #1d2327 | 13.95:1 | PASS |
| #757575 / #ffffff | 4.61:1 | PASS |

## Workflow evidence

`npm test` covers content contracts, ownership, CSRF, revisions, publishing,
snapshot isolation, scheduling, custom fields and data import. Three document
tests preserve mixed RichText/component ordering and bindings and ensure unique
IDs after inserting a component between text nodes or pasting a component copy.

`npm run test:browser` uses an isolated database per test file. It exercises:

| Area | Recorded interaction |
| --- | --- |
| Setup | Account creation, login form validation, dashboard load |
| Navigation | 32px toolbar, 160px menu, collapse to 36px, expand, content search, mobile menu |
| Dashboard | Screen Options hides and restores At a Glance |
| Editing | Open a document containing RichText, Hero and another RichText without losing content |
| Document overview | List View, Outline, select block, move up/down, duplicate, undo/redo, remove |
| Block settings | Edit a Hero, save, reload and verify both surrounding text sections |
| Editor options | HTML editor, return to visual mode, keyboard shortcuts dialog, Escape |
| Persistence | Ctrl+S, reload, saved content and column preferences |
| Media | Upload a PNG, view attachment, edit alternative text, save, dismiss |
| Featured image | Open picker, switch URL tab, reject unsafe URL, Escape |
| Revisions | Open saved history and dismiss; API tests cover restoration |
| Preview | Desktop/mobile preview, content and custom fields, private fields excluded |
| Publishing | Pre-publish confirmation, real static build, canonical URL and public HTML |
| Lists | Search, Quick Edit inline, update, visible column preference after reload |
| Taxonomies | Create category in the inline form and verify its table row |
| Content types | Builder, required fields, repeater, invalid JSON, private fields, static archive/detail |
| Extensions | CSV import, inspect dataset, mocked AI generation, approve as draft, edit generated block |
| Responsive | 390px editor, overlay settings, no document overflow across all 17 administration sections |

Console exceptions are collected and asserted absent. Screenshots are written to
`.data/qa-dashboard.png`, `.data/qa-wp-editor.png`, `.data/qa-wp-editor-mobile.png`,
`.data/qa-wp-posts.png`, `.data/qa-wp-categories.png`, and the settings, appearance,
plugins and users screenshots. All test content stays in `.data/e2e-*`.

## Delivery gate

Gate evidence applies
to the changed administration surfaces and exercised workflows:

- Direction: the user explicitly requested WordPress, including its recognizable
  administration patterns. ENERGY 1 / RHYTHM 1 / MOTION 1.
- Assets: WordPress Dashicons are served locally, with the upstream license in
  `apps/admin/static/fonts/LICENSE-WordPress.txt`. The ZeroPress name is retained.
- Purpose: dark chrome separates navigation from content; blue identifies actions;
  white metaboxes and alternating table rows provide the requested WordPress hierarchy.
- Copy: administration controls describe real actions. Existing content is treated
  as user data. No invented customer counts, testimonials or certification claims.
- Function: the interaction table above records the controls exercised in Chromium.
  Unsupported WordPress services are not exposed as nonfunctional controls.
- Resilience: API validation, error feedback, unsaved-change protection, empty states,
  responsive checks, modal focus trapping and reduced-motion styles remain present.

| Gate | Result | Evidence |
| --- | --- | --- |
| Reference and direction (R-23, R-30, R-37) | PASS | Explicit WordPress request; documented tokens and official references; local licensed icons |
| Copy and claims (R-02, R-17, R-18, R-28, R-36, R-38) | PASS | Concrete control labels, database counts, no invented marketing sections or customer claims |
| Navigation and interaction (R-24, R-26, R-27, R-35) | PASS | Real click-throughs listed above, static HTML verified by workflow and release tests |
| Mobile and keyboard (R-03, R-32, R-39) | PASS | 17 sections checked at 390px after loading; editor overlay controls; Ctrl+S and Escape exercised |
| Selected text contrast (R-25) | PASS | Six measured pairs above; dark-theme preview headings inherit their palette |
| Theme and loading behavior (R-34, R-40) | PASS | Light administration scheme, locally served icons, fixed media-thumbnail dimensions; no invented performance metrics |
| Purpose and liveliness | PASS | WordPress chrome, blue actions, white metaboxes, dense working rhythm; ENERGY 1 / RHYTHM 1 / MOTION 1 |
| Craftsmanship | PASS | 12 unit/API tests, both browser workflows, type checks, production build and inspected screenshots |

## Limits

The implementation uses the ZeroPress API and Tiptap, not the Gutenberg runtime,
WordPress REST API or PHP plugin system. Existing ZeroPress extension screens have
the same administration chrome, but WordPress-only features are not implemented.
This is not a pixel-diff certification against every WordPress release, theme or
plugin. Browser checks use Chromium; Firefox, Safari, real touch devices, live AI
providers and Docker/Redis deployment are outside this verification run.
