# ZeroPress editorial interface

The user accepted the existing features and requested an improved interface with
its own identity. [DESIGN.md](../DESIGN.md) records the current direction:
ivory or warm charcoal surfaces, terracotta actions, a compact workspace sidebar, local system fonts,
and a paper writing canvas with Georgia titles. ENERGY 2 / RHYTHM 2 / MOTION 1.

## Scope

- Navigation is grouped into Content, Publishing and Workspace, with the existing
  routes, permissions, account menu, search, creation menu and collapsible sidebar.
  Desktop rows are 30px; group spacing, site card and branding are shorter.
  Submenus open beside the sidebar on hover or focus instead of adding height.
  Built-in navigation fits at both 1366x768 and 1366x720. Very short viewports and
  extra content types can still scroll by wheel, touch or keyboard with no visible
  scrollbar. Collapse remains available outside the scrolling area.
- Dashboard presents the actual site title, live release state, content counts,
  recent documents, activity, Quick Draft and publishing links.
- Tables, forms, tabs, media dialogs, theme previews, AI Studio and management
  screens share the same warm surfaces, borders and action colors.
- The editor preserves insertion, List View/Outline, block manipulation,
  settings, HTML editing, revisions, preview, custom fields and publishing.
- Narrow screens use a navigation overlay and editor panels. At 320px the View
  action is available from Options so touch targets fit without horizontal overflow.
- Existing SVG icons are reused for their functional meanings. The old WordPress
  icon font is no longer part of the interface. There are no external font requests.
- API behavior, data contracts, user content and the public site are unchanged.
- Administration light/dark mode starts with the OS preference and saves an
  explicit choice in local storage. A head script applies it before the first
  paint; the workspace, login and editor options expose the same switch.
  Colors cover tables, inputs, dialogs, the editor, media and custom fields.
  Public theme thumbnails, generated pages and document previews retain their
  own palettes. Mobile navigation keeps 44px targets, including when collapsed
  navigation was saved on desktop.

The continuation brings the supporting screens into the same direction:

- AI Studio puts the brief and composer first, with readable provider and dataset
  context. Prompt examples describe concrete page structures and avoid invented
  client claims. Mobile dataset selection and generation controls stack vertically.
- Theme thumbnails, the theme dialog and the accent sample use the saved site
  title and tagline. Theme previews reuse `themeStyles` from the public renderer,
  keeping readable body text separate from accent colors.
- Media selection distinguishes loading, unavailable, empty and filtered results.
  A failed request has an inline reload action. Upload, URL insertion, selection
  and alternative text retain their existing behavior.
- Publishing keeps a persistent refresh error with a retry action. An unavailable
  release list is not presented as an empty history; previously loaded releases
  remain available after a later refresh fails. Build logs use readable light text
  on a dark surface.
- Tools, profile, metadata and module descriptions use direct task names.

## Verification

Run `npm run check -w @zeropress/admin`, `npm run test:browser` and
`npm run build -w @zeropress/admin`.

Final results:

- Administration type check: **PASS**, 0 errors and 0 warnings.
- Browser verification: **PASS**, both workflows; 17 sections at 390px and editor/preview at 320px. Additional coverage checks 12 desktop sections in dark mode, decoded media images, persisted appearance, and sidebar geometry/access at 720px, 768px and 480px heights.
- Administration production build: **PASS**. Existing Zod annotation warnings are emitted by the bundler.
- Selected contrast pairs: **PASS**, all nineteen measured pairs meet 4.5:1 for normal text.
- `git diff --check`: **PASS**.

No API/data-contract changes or runtime dependencies were needed for this visual update.

`tests/browser/admin-ui.spec.ts` checks the new header/sidebar dimensions,
collapsed submenu access, Screen Options persistence, mixed-block content,
move/duplicate/delete, undo/redo, save/reload, HTML editing, revisions, media upload,
alternative text, inline taxonomy creation, Quick Edit, settings navigation,
390px layouts across 17 sections, and the editor/preview at 320px.
It also simulates media and release failures, exercises both recovery actions,
checks that theme preview does not save settings, and selects an uploaded image
in the mobile picker. Image assertions wait for the decoded 24px fixture before
taking screenshots, covering both the library thumbnail and attachment preview.
Appearance checks emulate a dark OS, switch to light, reload to verify the saved
choice takes precedence, switch from workspace and editor options, compare public
theme colors across administration modes, and return to light after mobile use.
Sidebar checks compare scroll height with available height at laptop sizes,
exercise keyboard access to side-opening submenus, and focus the Settings link
in a 480px viewport. A saved collapsed sidebar is also exercised on mobile.

`tests/browser/workflow.spec.ts` checks the full setup, edit, draft, preview and
publish flow, actual public HTML, dataset import, mocked AI approval, content
types, required fields, private fields and mobile navigation.

Both workflows collect browser exceptions and assert that none occurred. Each
test file uses a disposable database and services, without editing the user's data.

Screenshots are in `.data/qa-admin-dashboard.png`, `.data/qa-admin-editor.png`,
`.data/qa-admin-editor-mobile.png`, `.data/qa-admin-posts.png`, and the categories,
settings, appearance, plugins and users images with the same prefix.
Additional screenshots cover AI Studio, datasets, tools, metadata, publishing,
theme preview, both request failures, and the mobile media picker. Mobile AI,
appearance and publishing screenshots use the `-mobile` suffix.
Compact navigation is recorded in `.data/qa-admin-sidebar-compact.png`; dark
screens use `.data/qa-admin-dark-*.png`, with separate login and editor/media
dialog screenshots. These are ignored QA artifacts, not user content.

## Delivery gate evidence

The anti-slop contrast checker measured the selected interface pairs below. These
results cover the listed palette roles, not a full accessibility certification.

| Text / background | Ratio | Normal text |
| --- | --- | --- |
| White / terracotta action (#ffffff / #b5482c) | 5.35:1 | PASS |
| Ink / paper (#272b27 / #f6f5f1) | 13.17:1 | PASS |
| Secondary text / surface (#686b61 / #fdfcf9) | 5.30:1 | PASS |
| Secondary text / sidebar (#686b61 / #efeee7) | 4.67:1 | PASS |
| Draft status (#5f6858 / #f1f1eb) | 5.13:1 | PASS |
| Published status (#426b46 / #eaf2e9) | 5.37:1 | PASS |
| Secondary text / information surface (#686b61 / #f4f2e9) | 4.85:1 | PASS |
| Build log text / background (#f6f5f1 / #272b27) | 13.17:1 | PASS |
| Evergreen preview (#263930 / #e7f0ec) | 10.57:1 | PASS |
| Editorial preview (#263930 / #f0e9df) | 10.19:1 | PASS |
| After Hours preview (#eeeff5 / #242537) | 13.12:1 | PASS |
| Dark body text / surface (#e8ece5 / #222824) | 12.57:1 | PASS |
| Dark secondary text / surface (#a8b2a2 / #222824) | 6.84:1 | PASS |
| Dark accent / surface (#eaa88e / #222824) | 7.51:1 | PASS |
| Dark button text / accent (#251b16 / #eaa88e) | 8.41:1 | PASS |
| Dark published status (#a4d4aa / #263a2c) | 7.29:1 | PASS |
| Dark warning status (#dec58a / #3c3420) | 7.31:1 | PASS |
| Dark error status (#f2b0a6 / #452c2a) | 7.01:1 | PASS |
| Dark neutral status (#c2cbb8 / #2e352e) | 7.53:1 | PASS |

- Direction: the independent editorial identity replaces the earlier WordPress
  reference, as explicitly requested by the user.
- Purpose: navigation stays quiet, terracotta indicates decisions, the serif
  document title anchors writing, and neutral table dividers support scanning.
- Liveliness: actual site identity leads the dashboard; different proportions
  distinguish site overview, comparable counts, document list and draft composer.
- Honesty: counts and release state come from the API. No testimonials,
  fabricated metrics, new logo/image assets or inert feature controls were added.
- Resilience: state handling, API validation, keyboard shortcuts, modal focus
  trapping, unsaved-change protection and reduced-motion behavior remain intact.

| Gate | Result | Evidence |
| --- | --- | --- |
| Direction and purpose | PASS | Own editorial direction, documented palette and typography; ENERGY 2 / RHYTHM 2 / MOTION 1 |
| Honest content | PASS | Site identity, counts and release state come from the API; no invented claims or new portrait/logo assets |
| Working controls | PASS | Both click-through workflows cover search, sidebar, editor tools, drafts, Quick Edit, media, revisions, preview and publishing |
| Mobile and keyboard | PASS | 17 loaded sections checked at 390px; 320px editor preview; collapsed submenu, Ctrl+S, Escape and overlay settings exercised |
| Selected text contrast | PASS | Nineteen measured palette pairs listed above; theme thumbnails use public body colors |
| Craftsmanship | PASS | Type check, production build, browser exception assertions and inspected screenshots |

Continuation gate, scoped to the changed screens and controls:

| Item | Result | Evidence |
| --- | --- | --- |
| R-02, text | PASS | Source search found no em dashes in the five changed components |
| R-03, layout | PASS | Browser checks cover 17 sections at 390px, editor preview at 320px and the mobile media dialog; inspected screenshots show bounded content |
| R-17, R-18, R-23, R-36, R-38, evidence and assets | PASS | Counts come from API results, previews show saved site identity, examples do not request invented clients or statistics, and no visual assets were created |
| R-24, R-26, R-35, controls | PASS | Existing routes and handlers retained; browser exercises provider setup, generation, approval, media selection, theme preview dismissal, both retry actions and real static publishing |
| R-25, contrast | PASS | Nineteen measured text/background pairs are recorded above |
| R-27, states | PASS | Media and release loading, empty and error markup reviewed; simulated 503 responses recover in the browser without false empty messages |
| R-28, FAQ | PASS | No FAQ section added to the administration interface |
| R-32, R-39, access | PASS | Native controls, visible prompt label, image alternatives, modal focus trap and focus styles retained; keyboard shortcuts and Escape exercised |
| R-33, source changes | PASS | Components and CSS edited directly; Prettier only formats source |
| R-34, themes | PASS | Working light/dark switch, OS default, persisted explicit choice, editor switch, desktop/mobile screenshots and unchanged public preview colors verified in the browser |
| R-37, direction | PASS | `DESIGN.md` declares the publishing desk identity and ENERGY 2 / RHYTHM 2 / MOTION 1 before this continuation |
| R-40, media and loading | PASS | Library images retain explicit dimensions; final browser checks verify decoded thumbnails; loading and errors occupy the existing panel area; no performance scores claimed |
| R-01, R-07, R-10, R-13, effects | PASS | No gradients, background patterns, glass or glow introduced; the composer ring communicates keyboard focus |
| R-04, R-06, R-08, typography and icons | PASS | Existing functional icons reused; serif brief heading connects to document typography, and the generation arrow marks the submit action |
| R-09, R-11, R-12, surfaces | PASS | Promotional AI badge removed; publication badges convey actual state, control/surface radii differ, and dialog shadows mark elevation |
| R-05, R-14, R-19, composition and motion | PASS | Brief/composer/context serve separate tasks; equal prompt choices are comparable alternatives; no entrance animation or moving hover card added |
| Liveliness, all seven checks | PASS | Declared 2/2/1 dials, focal brief heading, structural spacing, terracotta action, repeated editorial typography and the documented design read are visible in the inspected screenshots |
| C-1 through C-5, craft | PASS | Source review and browser evidence connect layout to actual editing tasks, use working controls and real data, and cover desktop, mobile and request recovery |
| R-15, R-16, R-20, R-21, R-29, R-30, R-31, consistency | PASS | Concrete action names replace promotional copy; palette and proofreading theme follow the documented editorial identity; supporting screens share the same spacing and controls |

Verification is performed in local Chromium. Firefox, Safari, physical touch
devices, Docker/Redis and live paid AI providers are outside this UI pass.
