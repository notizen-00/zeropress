# ZeroPress Block Builder — Agent Reference

This describes the current repository implementation. TypeScript/Zod definitions remain authoritative.

## Architecture map

| Concern | Source | Responsibility |
|---|---|---|
| Core Block registry/contracts | packages/theme-sdk/src/contracts.ts | Registered block types, props, theme contracts |
| Block union/page content | packages/shared/src/index.ts | Legacy/Core block union, page and content schemas |
| Builder tree | packages/shared/src/builder.ts | BuilderDocument, flatten/rebuild, parse/copy/insert |
| Advanced controls | packages/shared/src/builder-advanced.ts | Advanced schema and generated CSS |
| Markup CSS | packages/shared/src/markup.ts | Markup props, rules and keyframes |
| Insert UI | apps/admin/src/lib/components/BuilderInsert.svelte | New Module, New Row, Add From Library, AI Generator |
| Builder state | apps/admin/src/lib/components/VisualBuilder.svelte | Editing, import/export, insertion and persistence |
| Inspector | apps/admin/src/lib/components/BuilderInspector.svelte | Content, Design, responsive and Advanced controls |
| AI | apps/api/src/ai-service.ts and apps/api/src/ai-runner.ts | Provider-backed generation and validation |

## 1. Native Core Block tree

A Core Block is defined by coreBlockSchema and coreBlockRegistry. The conceptual shape is:

```ts
{
  id: string,
  version: 1,
  type: string,       // key in coreBlockRegistry
  props: object,      // validated by that registry entry
  children?: CoreBlock[],
  style?: object,
  appearance?: object,
  className?: string
}
```

This is explanatory, not a replacement schema. Inspect coreBlockRegistry[type].props, coreBlockSchema, blockStyleSchema and blockAppearanceSchema before authoring concrete JSON. Only registered containers may have children. Keep legacy blocks at page level.

Validate with:
- coreBlockSchema.safeParse(block)
- coreBlockRegistry[type].props.safeParse(block.props)
- validateBlockTree(blocks)

## 2. BuilderDocument

The Visual Builder's normalized editor format is:

```json
{
  "schemaVersion": 1,
  "roots": ["root-id"],
  "nodes": {
    "root-id": {
      "block": {
        "id": "root-id",
        "version": 1,
        "type": "REGISTERED_CORE_BLOCK_TYPE",
        "props": {}
      },
      "children": [],
      "label": "Optional editor label"
    }
  }
}
```

The block type and empty props above are placeholders, not a valid concrete block example. Read the current registry before using a real type/props pair.

Invariants:
- schemaVersion must equal 1.
- roots contains top-level node IDs in display order.
- nodes is a record keyed by node ID.
- nodes[id].block.id equals id.
- normalized block objects do not contain children; nested IDs are in nodes[id].children.
- only registered containers may have child IDs.
- every node must be reachable once from roots.
- parser limits currently include 500 nodes and depth 12.
- parser validates the reconstructed Core Block tree.

Helpers exported from packages/shared/src/builder.ts:
| Function | Purpose |
|---|---|
| fromBlocks(blocks) | Nested blocks → BuilderDocument |
| toBlocks(document) | BuilderDocument → nested blocks |
| parseBuilder(value, template?) | Validate imported BuilderDocument |
| copyBranch(document, id) | Extract selected node and descendants |
| insertBranch(target, source, parent, index, template?) | Insert branch; remap IDs and appearance scopes |
| parentOf(document, id) | Find parent |
| siblings(document, parent) | Get ordered siblings |

Prefer these helpers to hand-editing normalized node maps.

## 3. Formats are not interchangeable

| Format | Shape | Use |
|---|---|---|
| Native Core Block tree | Array of nested registered block objects | Theme templates, content and reusable compositions |
| BuilderDocument | schemaVersion + roots + nodes | Visual Builder editor state and layout round-trip |
| AI page definition | title + slug + excerpt + blocks | Existing page-generation workflow |

For native blocks, use fromBlocks() before BuilderDocument editing. For BuilderDocument imports, parseBuilder(), then toBlocks() if the destination expects nested blocks. For page definitions, validate with pageDefinitionSchema.

Never return a page definition when the caller expects BuilderDocument. Never put flattened child IDs inside native Core Block JSON.

## 4. CSS and appearance

### props.css
Some Core Block props schemas accept css. The server processes it through the existing markup/compiler pipeline. Check the individual block schema; not all blocks necessarily accept it.
- Prefer theme tokens and block style props first.
- Use a unique class on the block root.
- Scope selectors to that root and descendants.
- No global selectors, body/:root, scripts, remote imports or external stylesheets.
- Keep CSS responsive and provide focus states for interactive elements.

### appearance.rules
The Inspector stores Design overrides as structured appearance rules: selector, declarations and optional media conditions/background media. Scope identifiers, keyframes and background video are part of the appearance contract. Read blockAppearanceSchema before modifying it.

### Advanced
builder-advanced.ts defines advancedSchema and advancedCss(root, advanced). Current fields cover responsive visibility (phone/tablet/desktop), overflow, position/origin/x/y/z-index, sticky top/bottom, scroll trigger, motion values (vertical/horizontal/fade/scale/rotate/blur) and per-effect timelines. Emit only fields accepted by the schema; preserve reduced-motion behavior.

## 5. Import/export procedure

### Visual Builder `.zplayout` package

The Visual Builder import/export UI uses a portable JSON envelope with the `.zplayout` extension:

```json
{
  "format": "zeropress-layout",
  "version": 1,
  "scope": "preset",
  "name": "Flex multi-row 2 by 2",
  "sourceTheme": "optional-theme-id",
  "exportedAt": "ISO-8601 timestamp",
  "document": {
    "schemaVersion": 1,
    "roots": [],
    "nodes": {}
  }
}
```

The `document` above is a structural placeholder; a real package must contain a valid BuilderDocument. `scope` is `preset` for reusable presets or `page` for a complete current editor layout. Export is available for built-in Flex/Grid presets and saved Layout Library entries. Import accepts this package format and legacy raw BuilderDocument JSON, validates it with `parseBuilder()`, inserts it into the current document, and saves it to the browser-local Layout Library. The Layout Library is currently stored in localStorage; it is not server-synced and is not shared across devices.

### Export
1. Decide whether export is a selected module, complete editor layout or native Core Block tree.
2. Selected module: copyBranch(doc, id).
3. Complete BuilderDocument: serialize validated document JSON.
4. Native blocks: call toBlocks(doc), then serialize returned array.
5. Include a manifest with format, schemaVersion, source theme/version if known, intended destination and required assets.
6. Preserve theme asset references; never invent external URLs.

Suggested agent interchange manifest:

```json
{
  "format": "zeropress-builder-document",
  "schemaVersion": 1,
  "sourceTheme": null,
  "assets": [],
  "payload": {}
}
```

This manifest is an agent interchange convention, not a built-in API envelope. Keep payload in its canonical format.

### Import
1. Read JSON and identify format from structure, not filename.
2. Reject unknown formats and unsupported versions.
3. BuilderDocument: parseBuilder().
4. Native blocks: validate block schemas and validateBlockTree().
5. Use fromBlocks() for native blocks that need editor operations.
6. Use insertBranch() to merge a subtree into an existing document; it remaps IDs and appearance scopes.
7. Check theme compatibility and required assets.
8. Re-export and re-import into a clean document to test round-trip fidelity.

## 6. Responsive/accessibility expectations
- Test phone, tablet and desktop.
- Avoid fixed widths that overflow.
- Keep semantic heading levels in order.
- Provide meaningful image alt text.
- Use descriptive link/button labels and valid destinations.
- Never fabricate statistics, testimonials, people, dates, prices, contact information or institutional claims.
- Respect reduced motion.

## 7. Validation checklist
- [ ] Block type exists in current coreBlockRegistry.
- [ ] Props pass the registered Zod schema.
- [ ] Parent/child relationships are valid.
- [ ] IDs are unique and references resolve.
- [ ] BuilderDocument passes parseBuilder(), when applicable.
- [ ] Native tree passes validateBlockTree().
- [ ] CSS is allowed by the specific schema and scoped.
- [ ] Advanced settings pass advancedSchema.
- [ ] Required assets exist in target theme/site.
- [ ] Export format and schema version are declared.
- [ ] Import/export round trip has been tested.
