# Native AI hardening

Implements [Ai-native-hardening.md](../Ai-native-hardening.md). The old parser
called `JSON.parse` after stripping code fences with a regular expression. It
assumed one Chat Completions text field and did not inspect completion status.
Historical raw responses were not retained, so the particular provider response
that triggered the reported error cannot be reconstructed.

The pipeline now scans balanced JSON while respecting strings/escapes, handles
BOM/fences/surrounding prose and JSON-encoded strings, then validates the page and
block props. Truncation, refusals, API failures, schema errors and compilation
failures have separate diagnostics. At most three provider calls are made per
generation. Invalid output is never saved or published. Recovery instructions
are internal; the user is not asked to rewrite the prompt to fix JSON formatting.

## Providers

OpenAI uses Chat Completions structured output, Claude uses Messages structured
output, and Codex uses the Responses API with an API key and an account-supported
model ID. Codex here does not invoke the CLI or use a ChatGPT subscription login.
Gemini, Ollama and custom endpoints use the OpenAI-compatible protocol. The
format setting supports automatic/schema, JSON mode and text recovery. If a
provider rejects the output format, automatic recovery tries a forced page tool
and then text, within the same three-call limit. Generated tool calls are treated
as page data, never executed as actions.

The transport schema uses JSON strings for variable block props/children/binding;
these are decoded and validated against the full local Zod contracts. This avoids
pretending every provider supports the recursive schema for all core blocks.
Existing providers returning ordinary block objects remain supported.

The protocol shapes follow the official
[OpenAI Responses reference](https://developers.openai.com/api/reference/resources/responses/methods/create)
and [Claude structured output documentation](https://platform.claude.com/docs/en/build-with-claude/structured-outputs).
An incompatible model is handled through fallback; live account/model support
still depends on the configured provider.

## Datasets and custom layouts

CSV/JSON/XLSX inputs retain the existing versioning and public/AI approval rules.
The prompt includes approved column names, inferred scalar types, optional-value
information, row count and up to three representative samples within 4,000
characters. Full datasets are not included in the prompt. Grid/table components
generated from datasets enable search, numeric-aware sorting and pagination.
Their data stays bound by dataset ID; refreshing the dataset rebuilds public
output without asking the model to generate every row again.

The `core/custom` block supports HTML/CSS and a restricted Svelte markup subset.
The model supplies `language`, `sourceCode` and `css`. Compilation derives the
stored markup tree, field references and scoped CSS rules. Layout is not limited
to the predefined card/hero templates.

```svelte
<section class="staff">
  {#each rows as person}
    <article>
      <h3>{person.full_name}</h3>
      <p>{person.job_title}</p>
      {#if person.linkedin_url}
        <a href={person.linkedin_url}>Profile</a>
      {/if}
    </article>
  {/each}
</section>
```

Approved field access, one dataset loop, and field-presence `if`/`else` are
supported. Quoted column names can use `person['Full name']`. Missing values
render as empty text. Custom dataset views also get search, sorting and pagination.
They render up to 1,000 rows; core dataset grids/tables support up to 10,000.

Compilation runs in a separate Node process with a 192 MB V8 heap limit, a
ten-second deadline, bounded stdin/stdout, an environment without credentials,
and filesystem permissions for the compiler script and installed dependencies.
It parses/compiles Svelte syntax but **never executes the generated JavaScript**.
The public renderer emits only validated HTML nodes, escaped text/attributes and
scoped CSS declarations. Dataset URL values cannot become executable attributes.

Scripts, imports, executable components, event handlers, spreads, `{@html}`,
arbitrary expressions, nested dataset loops, unsafe tags/attributes and external
CSS resources remain rejected. Hover/focus transforms, transitions, shadows,
media/supports queries, finite keyframes, native details/summary, static inline
styles and a non-executable SVG subset are supported. Keyframe names and selectors
are scoped per fragment; reduced-motion overrides disable movement and keep
content visible. Fixed/sticky overlays, infinite animations, CSS resource loading
and paint worklets are rejected. Dataset fields support string interpolation and
simple literal `||`/`??` fallbacks. Invalid optional images are omitted and missing
profile destinations render as plain text. Static image sources must be local
uploads/theme assets; approved dataset image fields may contain HTTP URLs.
This is a markup interpreter with a compiler subprocess, not an OS container
for executing arbitrary Svelte/JavaScript. Arbitrary generated code remains denied.

Bounds: eight custom fragments per page, 100 KB source plus 50 KB CSS per fragment,
500 markup nodes/12 levels, 200 CSS rules, 12 keyframes, 50,000 render steps and a conservative
five-million-character render budget per fragment. The existing page/release
validation and atomic publication checks remain in force.

## Diagnostics and usage

Development logs and administrator-only development history show provider/model,
attempt/mode, finish reason, usage, response length, error category and validation
paths. No credentials, raw provider text or dataset cells are logged. Production
history does not return diagnostics; the developer panel is hidden in production.
Worker permissions, dataset version and active theme are rechecked before a
result is accepted. Approval still saves a draft; publication is separate.

## Flexible styling and targeted repair

Generated core blocks may provide `props.css` or top-level `css`. The server
compiles it into a validated `appearance` (scoped rules/keyframes), preserving
the normal block and dataset binding. Optional `className` identifies the styled
block; CSS can target `.zp-data-card`, `.zp-data-grid` or `.zp-statistics` inside
it. Token styles continue to work; conventional CSS style properties are compiled
through the same boundary. No generated JavaScript is executed. Use CSS hover,
native disclosure elements and the existing dataset/tab interaction scripts.

The normalizer handles harmless null bindings, omitted IDs/versions, empty
optional URLs, safe section anchors, known text/URL/mapping aliases and conventional CSS style objects.
It does not invent destinations, dataset columns or content. Required contracts,
unsafe schemes and dataset permissions still fail validation. Repairs receive
specific contract errors and the previous bounded model response, without logging
raw responses or dataset cells. Network failures stop immediately; a failed
format is still negotiated automatically. Only truncated output increases the
retry output-token limit for other providers. Compatible/Ollama requests start
with an 8,000-token output allowance because reasoning tokens can otherwise
exhaust the 4,000-token allowance before the final JSON is complete.

Tests use mock provider responses, compiler/renderer security fixtures and a real
browser hover/reduced-motion check. They do not claim live compatibility with a
particular local model or provider uptime.

2026-12-02 follow-up: 32 unit/integration tests passed; API/admin/public build
and typecheck passed. All six browser flows passed across the full run and two
focused reruns. Native dataset cards and custom markup both show their expected
hover transforms in Chromium; reduced-motion disables movement. Security tests
reject scripts, handlers, executable dataset URLs, external CSS resources,
fixed overlays and infinite animations. Raw provider text is still not logged.

Delivery gate: editorial ENERGY 2 / RHYTHM 2 / MOTION 1 remains in admin.
Hover communicates interactive card state, stays scoped to its public block and
honors reduced motion. Model output cannot run arbitrary JavaScript or alter the
admin document. Existing loading/error, permission, draft approval and publication
checks remain in place. Live Qwen inference was not run and historical failed
jobs were not retried automatically; users review the current selection and press
Generate again. Restart the native API/worker processes to load the new code.

## Qwen response regression

Follow-up verification used the configured `qwen3.8:27b` provider with a synthetic
staff dataset and a synthetic theme context; no private dataset or document was
sent. Live generation completed. Captured synthetic responses also exposed two
recoverable formats: a CSS hex escape one JSON layer short inside `propsJson`,
and `binding.source` on `core/custom`. Both are now normalized before validation.
CSS escapes are decoded before security checks, so an escaped `url(...)` still
fails. Literal Unicode content and safe `tabindex` values 0/-1 are supported.

The first captured Qwen response now compiles without removing its SVGs, card
layout or hover CSS. Chromium verified its actual hover transform and reduced
motion behavior. Seven AI regression tests and API typecheck pass. Compiler
failures now identify syntax/markup/CSS stages or validation paths, and attempt
diagnostics include `pipelineVersion: 2` to identify a worker running the patch.

AI input normalization also removes surplus descriptive properties that a block
does not render (for example `level` on `core/paragraph`). Known presentation
properties move to token styles or scoped CSS. Dataset references, field bindings,
URL/media targets and executable/code properties remain strict; required content
and supported values are still validated. The saved block contract stays strict.

Each provider request reserves 6,000 estimated tokens atomically. Reported usage
replaces that estimate. Known rejected HTTP requests refund the reservation;
unconfirmed network/API outcomes retain the estimate. This internal budget is
not a billing cap at the provider. Usage counts include repair attempts.

## Verification

Regression tests cover JSON/fences/BOM/escaping, provider negotiation, truncation,
retries, failures, Claude/Codex envelopes, structured wire blocks, custom markup,
large XLSX input, missing values, unsafe code/CSS and approved data binding.
Browser coverage checks search/sort/pagination for both a native grid and custom
markup in real static HTML, alongside the existing CMS workflows.

Use `npm run check`, `npm test`, `npm run build` and `npm run test:browser`.
There is no separate ESLint command configured; `check` runs TypeScript and
Svelte's diagnostics/accessibility checks. `git diff --check` checks patch whitespace.
Local verification: `check` passed with zero errors/warnings; all 21 unit and
integration tests passed; all three Playwright workflows passed; production
builds for API/admin/public passed. Focused hardening tests also passed after
the nested wire-format decoder update.
Public compatibility validation also checks custom markup field bindings against
the approved dataset columns, covered by a focused contract regression.
Build output retains existing annotation warnings from Zod. Live paid providers, Docker/Linux
deployment and a full OS sandbox/penetration audit are outside these local tests.

UI delivery gate keeps the existing editorial direction (ENERGY 2 / RHYTHM 2 /
MOTION 1). New controls use labeled native elements and the existing palettes;
no new marketing claims, illustrations, fonts, gradients or animations are added.

- Hard gate PASS: real actions remain wired; browser tests exercise generation,
  approval, search, numeric sorting, paging and disabled controls. The 390px
  public layout has no document overflow. Svelte diagnostics report no errors.
- Purpose gate PASS: the format selector configures provider behavior; diagnostics
  use native details and existing preformatted text. No decorative effects added.
- Liveliness PASS: existing dials, palette, type hierarchy and focal points are
  retained. New controls sit with the dataset they operate on.
- Craft PASS: screenshots `qa-ai-dataset-desktop.png` and
  `qa-ai-dataset-mobile.png` were inspected. Existing light/dark admin workflows
  pass. Generated source is read-only in the inspector, with a real AI Studio
  link for revisions; row limits remain editable. No unmeasured performance or
  security certification is claimed.
