# MaterialYou Theme

Public university portal adapted to ZeroPress Theme API 1. Material Design inspiration is not Google affiliation. ENERGY 2 / RHYTHM 3 / MOTION 1.

## Content mapping

| Requirement | Existing contract |
| --- | --- |
| Profile, faculty, program, admissions, campus life | Pages with named templates; editable blocks and custom fields |
| News, announcements, research, publications, community, events | Posts and categories; existing archive routes and pagination |
| Staff | Dataset with explicitly public columns; bounded directory pages |
| Metrics and reports | Statistics, chart and table blocks; empty until verified data is supplied |
| Branding and campus photographs | Theme identity and Media Library references |
| Utility, main, quick access, admissions and footer links | Assigned navigation locations; no invented destinations |
| Homepage sections | Editable, reorderable template blocks and patterns |
| Search and 404 | Existing static search index and routing/status contract |

No new content tables, executable theme components or public API privileges. Material settings extend validated configuration; HCT roles are generated on the server and persisted in draft overrides and release snapshots. No browser palette library.

## Visual direction

Neutral tonal surfaces carry reading; the seed identifies primary actions. A large institutional masthead, asymmetric editorial sections and compact dated lists create the university identity. Corners distinguish a hero (36px), editorial cards (16–24px) and pill actions. No decorative shadows, fabricated metrics, contact information or remote fonts. System sans is the bundled font fallback.

Light and dark semantic palettes use the official Material Color Utilities tonal-spot scheme. System mode is CSS driven before JavaScript. Mode is site configuration, so HTML never varies by a visitor cookie.

## Media and demo policy

The brief supplies no authorized campus photographs, crest or licensed image files. The theme ships a neutral text layout with optional media slots and imports no image files or hotlinks. Add campus photographs through Media Library and Site Editor. No placeholder is presented as a campus photograph.

Demo content is fictional, explicitly labeled and imported only on request. It must preserve existing pages, settings and menus. Assigning a demo homepage is a separate explicit choice. Theme removal preserves content and media; rollback refuses edited or referenced demo records.

## Customization

Seed, system/light/dark mode, typography, density, corners, navigation, motion and widths use validated settings. Sections can be deleted or reordered in Site Editor. Reusable patterns expose faculty, program, admissions, directory and report layouts. Missing optional sections remain absent until configured.

## Sources

- [Material Color Utilities](https://github.com/material-foundation/material-color-utilities/tree/main/typescript), Apache-2.0; server-only dependency.
- [Material 3](https://m3.material.io/).
- User-supplied “ZeroPress — Material You University”, version 1.0, 2026-12-02.

Performance and accessibility numbers in the brief are targets. Actual evidence and limitations belong in QA.md.
