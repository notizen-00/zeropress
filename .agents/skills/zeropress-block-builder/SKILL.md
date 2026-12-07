---
name: zeropress-block-builder
description: Build, inspect, import, export, and validate ZeroPress Visual Builder layouts and native Core Blocks. Use for reusable sections/components, BuilderDocument JSON, theme templates, parts, patterns, widgets, or layout transfer.
---

# ZeroPress Block Builder

Read [the implementation reference](../../../docs/agent/block-builder-reference.md) before authoring or transferring layouts. Runtime TypeScript/Zod contracts are authoritative if documentation differs.

## Source of truth
- packages/shared/src/builder.ts — BuilderDocument schema, conversion, parsing, copying and insertion helpers.
- packages/shared/src/index.ts — block union, page definition and content schemas.
- packages/theme-sdk/src/contracts.ts — Core Block registry, props schemas and theme contracts.
- packages/shared/src/builder-advanced.ts — Advanced settings schema and CSS generation.
- packages/shared/src/markup.ts — markup props, CSS rules and keyframes.
- apps/admin/src/lib/components/VisualBuilder.svelte — builder state, import/export and persistence.
- apps/admin/src/lib/components/BuilderInsert.svelte — module, row, library and AI insertion UI.
- apps/admin/src/lib/components/BuilderInspector.svelte — Content, Design and Advanced editing.
- apps/api/src/ai-service.ts and apps/api/src/ai-runner.ts — provider-backed AI generation and validation.

## Rules
1. Prefer registered core/* blocks. Never invent a block type or props; inspect coreBlockRegistry and its Zod schema.
2. Use semantic native block trees. Only registered container blocks may own nested Core Block children.
3. Keep legacy blocks at page level; do not put legacy blocks inside Core Block containers.
4. Do not emit raw HTML, scripts, event handlers, executable code, external stylesheets or unsupported properties.
5. Prefer active theme tokens and block style props over custom CSS.
6. Use props.css only when the particular block schema accepts it. Keep selectors rooted under a unique class; do not create global styles.
7. Preserve appearance as structured data. Do not turn a raw CSS string into guessed appearance.rules.
8. Keep Advanced settings separate and validate them against advancedSchema.
9. Generate unique IDs. Use insertBranch() when inserting branches so IDs and appearance scopes are remapped.
10. Validate the complete tree. Reject cycles, duplicate IDs, unreachable nodes, invalid parent-child relationships, unknown types and schema violations.

## Canonical formats
Native Core Block tree: nested registered block objects. Exact props differ by registry entry; inspect the current schema.

BuilderDocument (editor-normalized JSON):
```ts
{
  schemaVersion: 1,
  roots: string[],
  nodes: Record<string, {
    block: Block,       // flattened; Core children are stored as child IDs
    children: string[],
    label?: string
  }>
}
```
- roots stores top-level IDs in display order.
- nodes[id].block.id must equal id.
- normalized node blocks must not contain children; children are in nodes[id].children.
- only registered containers may have child IDs.
- every node must be reachable exactly once.
- schemaVersion is currently 1.
- fromBlocks(blocks) converts nested blocks to BuilderDocument.
- toBlocks(document) reconstructs nested blocks.
- parseBuilder(value, template?) validates imported BuilderDocument.
- copyBranch(document, id) extracts a portable subtree.
- insertBranch(target, source, parent, index, template?) inserts and remaps IDs/scopes.

Prefer authoring native blocks and calling fromBlocks() over manually constructing node maps.

## Import/export
1. Identify destination: page, theme template, part, pattern or widget.
2. Identify input format from its JSON structure, not its filename.
3. For BuilderDocument, validate with parseBuilder(); call toBlocks() when destination expects nested blocks.
4. For native Core Block arrays, validate each block with its current schema and validateBlockTree().
5. For a subtree, use copyBranch(); to insert into another document use insertBranch().
6. Visual Builder exports portable `.zplayout` packages with `format: zeropress-layout`, `version: 1`, `scope`, `name`, optional `sourceTheme`, `exportedAt`, and a validated `document` BuilderDocument.
7. Import accepts `.zplayout` packages and legacy raw BuilderDocument JSON. Reject unsupported package versions and validate `document` with parseBuilder().
8. Built-in Flex/Grid presets and saved Layout Library entries have individual export actions; imported presets are inserted into the current document and saved in the browser Layout Library.
9. Keep page/document export distinct from reusable preset export. Do not describe localStorage Layout Library as server-synced or shared across devices.
10. Re-import into a clean document and validate before claiming round-trip compatibility.

## Styling
There are distinct styling layers:
- props.css: per-block CSS only where the block props schema permits it; processed by the existing markup compiler.
- appearance.rules: structured Design overrides with selectors, declarations and optional media conditions.
- Advanced: structured values governed by advancedSchema and advancedCss(). Current schema includes responsive visibility, overflow, positioning, sticky behavior, scroll trigger, motion values and timelines.

Use unique scoped selectors, responsive rules and focus states. Respect reduced-motion behavior. Never use global selectors, scripts or remote imports.

## AI generation
Generate a compact reusable block tree, not a full page unless requested. Use only registered Core Blocks and valid props. Do not confuse:
- page definition: title, slug, excerpt, blocks;
- native Core Block tree: nested block array;
- BuilderDocument: schemaVersion, roots, nodes.

Reuse the existing AI Studio provider connection and generation queue. Do not create a second provider configuration. If generation fails, inspect provider/model latency and diagnostics; never silently return malformed or partial JSON.

## Completion checklist
- [ ] Types and props match current registry.
- [ ] IDs and parent-child relationships are valid.
- [ ] Tree passes current Zod schema and validateBlockTree().
- [ ] BuilderDocument passes parseBuilder(), when applicable.
- [ ] CSS is scoped and accepted by the current schema/compiler.
- [ ] Advanced settings use supported fields only.
- [ ] Content is editable and responsive; accessibility checked.
- [ ] Format/version and required assets are declared.
- [ ] Export/import round trip is validated.
