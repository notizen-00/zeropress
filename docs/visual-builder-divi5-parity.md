# ZeroPress Visual Builder — Divi 5 Parity Audit

Audit baseline: `master` as inspected on 2026-12-04. This is a capability audit, not a claim of pixel-identical implementation. Divi 5 is a product reference; ZeroPress should reproduce the relevant workflows using its own SvelteKit, NestJS, theme SDK, renderer, and persistence model.

## Current implementation verified in source

- Live preview in a sandboxed iframe using the same theme renderer as the published site.
- Hierarchical block document with ordered roots, nested children, validation, copy/duplicate/move/delete, and a layer tree.
- Insert catalog and predefined row/column layouts.
- Content, Design, and Advanced inspector tabs; schema-driven content fields; custom CSS appearance rules; background color/gradient/media; typography, sizing, spacing, borders, animation presets.
- Desktop/tablet/mobile canvas modes, custom canvas width, zoom, per-device CSS media rules.
- Canvas hover toolbar, selection, inline text editing for selected legacy/core text types, context menu, wireframe and X-ray.
- Session undo/redo, autosave, recovery, revision history, conflict handling, JSON layout export/import, browser-local reusable layout library.
- Page draft/save/publish/review flow and theme template/part/pattern/widget editing.
- Core block registry includes layout, text, media, form, interactive, data and query-related blocks; carousel supports nested slide content and settings.

## Gap matrix against Divi 5

| Area | ZeroPress now | Divi 5 reference capability | Gap / required work |
|---|---|---|---|
| Builder workspace | Top bar, left tools, canvas, right inspector | Dockable/customizable workspace, panel groups/tabs/floating panels | Workspace docking, resizing, panel persistence and workspace profiles |
| Element model | Container/group/row/stack/columns/grid plus modules | Section/row/column/group/nested modules and slots | Explicit first-class column semantics and robust nested module slot rules |
| Canvas interaction | Hover toolbar, click select, inline text edit | One-click settings, parent action controls, contextual menus, drag/drop, content drill-down | Reliable drag handles/drop indicators, nested target highlighting, keyboard navigation, selection model |
| Layers | Searchable tree, rename, fold, drag | Full synchronized Layers tree, multi-select, lock, grouping and contextual actions | Multi-select, range select, lock/unlock, group, bulk move and bulk actions |
| Inspector | Content/Design/Advanced; schema-driven fields | Rich option groups, responsive/state controls, presets, variables, search/filter | Normalize inspector into reusable option groups; field-level state and inheritance indicators |
| Responsive | Desktop/tablet/mobile and custom viewport; media-query overrides | Up to seven configurable breakpoints and per-field responsive editor | Global breakpoint manager, custom breakpoints, per-field responsive editor, inheritance/reset |
| States | Default/hover CSS selector support in design field | Hover and additional state editing across settings | Unified state picker and state-aware values across all option groups |
| Layout engine | Basic row/columns/grid and style properties | Flexbox, CSS Grid, nested rows, responsive ordering, visual grid editor | Full flex controls, grid tracks/placement/spans, grid editor, responsive order |
| Design system | Theme tokens and theme presets | Global design variables for colors, fonts, numbers, strings, images, links, gradients; relative colors | Persisted typed variables, field bindings, variable manager, reference-safe updates |
| Presets | Theme presets only; local layout library is structural | Element presets, option-group presets, nested/stacked presets, centralized manager | Global style presets, option-group presets, defaults, inheritance and preset manager |
| Dynamic content | CMS query/data blocks and some bindings | Dynamic values available in content and design fields | Unified field-level dynamic source binding, preview fallback and validation |
| Loop builder | Dedicated query/list/grid blocks | Any eligible element can be looped with nested template and query controls | Generic loop capability for containers/modules and scoped loop context |
| Interactions | Module-specific interactions and carousel behavior | Trigger/effect/target interaction builder | Declarative interaction schema, editor UI, safe runtime, event and viewport triggers |
| Bulk editing | Single selected node | Multi-select and mixed-value bulk editing | Multi-select across canvas/layers, common option intersection, mixed values, bulk patch |
| Advanced | CSS class, scoped CSS and animation presets | Attributes, visibility, transitions, custom CSS, semantic wrappers, conditions | HTML attributes, visibility rules, sticky/scroll options, semantic tag controls, conditions |
| Reusable content | Browser-local layout library and JSON import/export | Site-wide library/cloud, reusable synced components | Server-side library, synced components/slots, dependency/version handling |
| Productivity | Undo/redo, session history, autosave, revisions | Full history, command center, keyboard shortcut discovery, find/replace | Persistent history checkpoints, command center, shortcut map, find/replace |
| Theme builder | Theme templates, parts, patterns, widgets are editable | Theme Builder layouts and template assignment controls | Template condition rules, assignment UI, global header/body/footer editing consistency |
| Collaboration | No real-time multi-user editing | Notes/collaboration and team workflows | Comments/notes, presence, locking/conflict resolution |
| AI | Separate AI Studio | AI actions scoped to selected element(s) | Contextual AI actions on current selection and safe patch preview |

## Priority implementation sequence

### P0 — Make current builder dependable
1. Add browser tests for every core layout/module insertion, nested move/drop, carousel editing, responsive styles, background image, save/reload/publish.
2. Fix and verify the carousel renderer and slide editing in both page builder and theme editor.
3. Make canvas selection, toolbar positioning, nested drag/drop and keyboard actions deterministic.
4. Ensure preview and published output are identical for all appearance rules and media references.
5. Add lock/visibility/semantic HTML controls and robust empty-state behavior.

### P1 — Divi-like editing workflow
1. Multi-select in canvas and Layers; synchronized selection and bulk actions.
2. Field-level responsive editor, configurable breakpoints, hover/state picker and inheritance/reset UI.
3. Complete Flexbox and CSS Grid controls, including visual Grid Editor and responsive order.
4. Full option-group inspector with search, modified filters and mixed values.
5. Server-backed reusable layout library and synced components/slots.

### P2 — Global design system
1. Typed Design Variables and field-level dynamic bindings.
2. Element Presets and Option Group Presets with inheritance and centralized manager.
3. Preset import/export, preview and dependency-aware updates.
4. Dynamic content bindings for text, media, links, and design values.

### P3 — Advanced builder
1. Generic Loop Builder for nested elements.
2. Trigger/effect/target Interactions.
3. Visibility/conditions, attributes, sticky/scroll effects, semantic wrappers and advanced CSS.
4. Command Center, keyboard shortcut reference, find/replace, notes/collaboration and contextual AI.

## Acceptance gates

- A feature is not complete merely because a control appears in the inspector. It must persist, reload, render in preview, render after publish, and work at each supported breakpoint/state.
- All structural operations must preserve valid parent-child relationships, stable IDs for moves, fresh IDs for copies, and undo/redo correctness.
- Every feature must have unit coverage for its schema/transform and browser coverage for its real canvas workflow.
- The builder preview and public renderer must use the same rendering behavior; no preview-only visual hacks.
- Build and test commands must pass in CI before a feature is marked verified.

## Reference

- Divi 5 Visual Builder interface: https://help.elegantthemes.com/en/articles/12991185-divi-5-visual-builder-interface
- Divi 5 responsive editor: https://help.elegantthemes.com/en/articles/13002269-responsive-editor-in-divi-5-visual-builder
- Divi 5 multi-select and bulk editing: https://help.elegantthemes.com/en/articles/17633664-multi-select-and-bulk-editing-in-divi-5
- Divi 5 Grid Editor: https://help.elegantthemes.com/en/articles/15847488-the-grid-editor-in-divi-5
- Divi 5 Design Variables: https://help.elegantthemes.com/en/articles/11027601-design-variables-in-divi-5
- Divi 5 Preset Manager: https://help.elegantthemes.com/en/articles/13427552-preset-manager-and-preset-preview-systems-in-divi-5
- Divi 5 Loop Builder: https://help.elegantthemes.com/en/articles/11863867-loop-builder-in-divi-5
- Divi 5 Interactions: https://help.elegantthemes.com/en/articles/11666517-interactions-in-divi-5
