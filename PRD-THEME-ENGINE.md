# PRD — ZeroPress Theme Engine

| Metadata | Value |
|---|---|
| Product | ZeroPress CMS |
| Module | Theme Management & Rendering Engine |
| Version | 1.0 |
| Status | Proposed for development |
| Architecture | WordPress-inspired, static-first, AI-native |
| Stack | NestJS, SQLite WAL, Drizzle ORM, Redis, BullMQ, SvelteKit, Svelte 5, TypeScript |

## 1. Product Overview

ZeroPress Theme Engine memisahkan konten dari presentation layer. Pengguna dapat mengganti desain, layout, template, navigasi, header, footer dan identitas visual tanpa menghapus artikel, halaman, media, URL atau metadata SEO. Pengalaman pengelolaan mengikuti WordPress Block Theme dan Full Site Editing, tetapi runtime menggunakan Svelte, bukan PHP.

Prinsip utama: **Content is independent of presentation.** Website publik dihasilkan menjadi static HTML, CSS, JavaScript dan assets. AI bawaan CMS menghasilkan struktur block yang mengikuti tema aktif, bukan executable HTML atau Svelte.

## 2. Product Goals

| ID | Goal |
|---|---|
| G-01 | Pengalaman pengelolaan tema seperti WordPress |
| G-02 | Konten independen dari presentation layer |
| G-03 | Mendukung tema pihak ketiga |
| G-04 | Visual editing tanpa coding |
| G-05 | Konsistensi desain halaman yang dibuat AI |
| G-06 | Halaman publik statis tidak membutuhkan database saat dibaca |
| G-07 | Pergantian tema tanpa downtime publikasi yang disengaja |
| G-08 | Ekosistem pengembangan dan distribusi tema |
| G-09 | Mempertahankan URL dan metadata SEO |

## 3. WordPress Feature Parity

| WordPress | ZeroPress |
|---|---|
| Appearance / Themes | Appearance / Themes |
| Customizer | Visual Theme Customizer |
| Full Site Editor | ZeroPress Site Editor |
| Gutenberg | ZeroPress Block Editor |
| theme.json | theme.json |
| PHP / HTML templates | JSON templates + Svelte |
| Template Parts | Template Parts |
| Patterns | Block Patterns |
| Widgets | Widget Areas & Blocks |
| Navigation Menus | Navigation Builder |
| Child Theme | Child Theme |
| Theme ZIP | ZeroPress Theme ZIP |
| Theme Repository | ZeroPress Theme Registry |
| Hooks | Restricted ZeroPress extension hooks |
| PHP rendering | Static Svelte rendering |
| AI plugin | Native AI Page Builder |

Non-goal: menjalankan tema PHP WordPress asli secara langsung. Import assistant dapat dikembangkan kemudian untuk memetakan konten dan desain yang kompatibel.

## 4. System Architecture

```mermaid
flowchart TD
    A[Admin / Site Editor - SvelteKit] --> B[NestJS Theme Engine]
    B --> C[(SQLite WAL)]
    B --> D[Theme and Block Registry]
    B --> E[AI Provider Engine]
    B --> F[BullMQ / Redis]
    F --> G[Isolated Build Worker]
    G --> H[Svelte Renderer]
    H --> I[Candidate Static Release]
    I --> J[Validation and Atomic Publish]
    J --> K[Static Web Server / CDN]
```

| Module | Responsibility |
|---|---|
| Theme Manager | Install, activate, update, delete |
| Theme Registry | Metadata dan daftar tema |
| Theme Validator | Manifest, schema, compatibility |
| Theme Compiler | Kompilasi custom Svelte components |
| Template Resolver | Template hierarchy dan fallback |
| Block Registry | Registrasi, schema dan validasi block |
| Pattern Registry | Reusable layouts |
| Design Token Engine | Warna, font, spacing, radius |
| Site Editor | Visual editing seluruh website |
| Preview Engine | Draft dan candidate theme preview |
| AI Theme Integration | Context tema untuk AI |
| Static Build Engine | Static generation dan dependency tracking |
| Release Manager | Atomic publish, recovery, rollback |
| Theme Security | Isolation, trust policy, permission |

## 5. Theme Package Specification

### 5.1 Directory Structure

```text
zeropress-theme/
├── manifest.json
├── theme.json
├── screenshot.webp
├── README.md
├── LICENSE
├── templates/
│   ├── index.json
│   ├── front-page.json
│   ├── home.json
│   ├── single.json
│   ├── singular.json
│   ├── page.json
│   ├── archive.json
│   ├── category.json
│   ├── tag.json
│   ├── author.json
│   ├── search.json
│   └── 404.json
├── parts/
│   ├── header.json
│   ├── footer.json
│   └── sidebar.json
├── components/
│   ├── Hero.svelte
│   ├── Header.svelte
│   ├── Footer.svelte
│   ├── PostCard.svelte
│   ├── PostGrid.svelte
│   └── DataGrid.svelte
├── blocks/
│   ├── hero/
│   │   ├── block.json
│   │   └── Component.svelte
│   └── card-grid/
│       ├── block.json
│       └── Component.svelte
├── patterns/
│   ├── hero-centered.json
│   ├── landing-page.json
│   ├── pricing-table.json
│   └── contact-section.json
├── styles/
│   ├── default.json
│   ├── dark.json
│   └── minimal.json
├── assets/
│   ├── css/
│   ├── fonts/
│   ├── images/
│   └── icons/
├── locales/
│   ├── en.json
│   └── id.json
└── hooks/
    └── index.ts
```

`manifest.json`, `theme.json` dan `templates/index.json` wajib. Screenshot diperlukan untuk distribusi registry. Components, blocks dan hooks executable bersifat opsional dan tidak diizinkan dalam mode declarative MVP.

### 5.2 Theme Manifest

```json
{
  "schemaVersion": 1,
  "id": "zeropress-studio",
  "name": "ZeroPress Studio",
  "version": "1.0.0",
  "description": "Modern editorial and business theme",
  "author": "ZeroPress",
  "license": "MIT",
  "requires": { "zeropress": ">=1.0.0", "themeApi": "1" },
  "type": "block",
  "screenshot": "screenshot.webp",
  "supports": {
    "customLogo": true,
    "customColors": true,
    "customTypography": true,
    "customTemplates": true,
    "siteEditor": true,
    "styleVariations": true,
    "childTheme": true,
    "aiPageBuilder": true,
    "staticExport": true
  },
  "permissions": [],
  "navigationLocations": ["primary", "footer", "mobile"]
}
```

Manifest harus divalidasi menggunakan JSON Schema; ID namespace unik, semantic version, batas ukuran dan path relatif yang aman. Capability yang dinyatakan manifest tidak boleh mengesampingkan kebijakan keamanan core. Versi terinstal immutable, checksum diverifikasi.

### 5.3 Theme Types

| Type | Description | Priority |
|---|---|---|
| Declarative Theme | JSON, CSS terbatas, core blocks | P0 |
| Component Theme | Custom Svelte components dengan isolation | P1 |
| Child Theme | Mewarisi parent theme | P2 |

## 6. Global Styles & Design Tokens

### 6.1 theme.json

```json
{
  "version": 1,
  "settings": {
    "layout": { "contentWidth": "800px", "wideWidth": "1280px" },
    "colors": {
      "primary": "#2563eb", "secondary": "#64748b",
      "background": "#ffffff", "foreground": "#111827",
      "muted": "#f3f4f6", "border": "#e5e7eb"
    },
    "typography": {
      "fontFamily": { "body": "Inter", "heading": "Inter" },
      "fontSize": { "small": "14px", "body": "16px", "large": "20px", "h1": "48px", "h2": "36px", "h3": "24px" }
    },
    "spacing": { "xs": "4px", "sm": "8px", "md": "16px", "lg": "24px", "xl": "48px" },
    "radius": { "small": "4px", "medium": "8px", "large": "16px" }
  },
  "styles": {
    "button": { "borderRadius": "medium", "background": "primary" },
    "card": { "borderRadius": "large", "background": "background" }
  }
}
```

### 6.2 CSS Variable Output

```css
:root {
  --zp-color-primary: #2563eb;
  --zp-color-background: #ffffff;
  --zp-color-foreground: #111827;
  --zp-font-body: 'Inter', sans-serif;
  --zp-font-heading: 'Inter', sans-serif;
  --zp-spacing-md: 16px;
  --zp-spacing-xl: 48px;
  --zp-radius-md: 8px;
  --zp-radius-lg: 16px;
  --zp-content-width: 800px;
  --zp-wide-width: 1280px;
}
```

### 6.3 Style Inheritance

Urutan prioritas dari rendah ke tinggi: Core Defaults → Parent Theme → Active Theme → Style Variation → User Global Customization → Template Styles → Block Instance Styles. Override hanya berlaku pada properti yang diizinkan. Token harus tervalidasi dan dapat digunakan oleh semua core blocks. Custom CSS tidak boleh mengubah UI admin.

Customizer memberikan live preview perubahan warna, tipografi, radius, spacing dan layout tanpa mengubah konten. Mendukung preview desktop, tablet, mobile, reset, draft dan publish terpisah.

## 7. Template Engine

### 7.1 Template Hierarchy

| Route type | Resolution order |
|---|---|
| Homepage | front-page → home atau page sesuai pengaturan → index |
| Blog index | home → index |
| Static page | assigned custom template → page-{slug} → page-{id} → page → singular → index |
| Single post | single-{type}-{slug} → single-{type} → single → singular → index |
| Custom post archive | archive-{type} → archive → index |
| Category | category-{slug} → category-{id} → category → archive → index |
| Tag | tag-{slug} → tag-{id} → tag → archive → index |
| Author | author-{slug} → author-{id} → author → archive → index |
| Search | search → index |
| Not found | 404 → index |

Resolver menerima route context yang sudah tervalidasi; template tidak boleh mengendalikan routing secara arbitrer. 404 tetap memakai HTTP status yang tepat pada static host. Search menggunakan static index atau API terpisah.

### 7.2 Template Example

```json
{
  "id": "single",
  "name": "Single Post",
  "type": "template",
  "blocks": [
    { "type": "core/template-part", "props": { "slug": "header" } },
    { "type": "core/container", "children": [
      { "type": "core/post-title" },
      { "type": "core/post-meta" },
      { "type": "core/featured-image" },
      { "type": "core/post-content" },
      { "type": "core/related-posts" }
    ] },
    { "type": "core/template-part", "props": { "slug": "footer" } }
  ]
}
```

### 7.3 Custom Templates and Overrides

Pengguna dapat membuat Landing Page, Full Width, Blank Page, Product Catalogue, Company Profile, Documentation dan News Article template. Assigned template dipilih pada page editor. Override disimpan sebagai revision SQLite, bukan mengubah file tema asli. Mendukung reset, diff, restore dan deteksi konflik update tema. Override tema lama dipertahankan per tema; migrasi lintas tema dilakukan eksplisit. Cegah circular template references dan batasi nesting.

## 8. Block Engine

### 8.1 Core Block Library

| Category | Blocks |
|---|---|
| Text | Heading, Paragraph, List, Quote, Code, Table |
| Media | Image, Gallery, Video, Audio, File, Embed |
| Layout | Container, Group, Row, Stack, Columns, Grid |
| Design | Button, Separator, Spacer, Icon |
| Theme | Site Logo, Site Title, Navigation, Template Part, Header, Footer |
| Content | Post Title, Post Meta, Post Content, Excerpt, Featured Image, Related Posts |
| Query | Post Grid, Post List, Query Loop, Pagination |
| Data | Data Table, Data Grid, Card Grid, Data Filter, Statistics, Chart |
| Marketing | Hero, CTA, Testimonials, Pricing, FAQ |
| Interactive | Accordion, Tabs, Search, Carousel |
| Advanced | Restricted HTML, shortcode compatibility adapter (future) |

Core blocks tersedia pada semua tema. Interactive blocks memuat JavaScript hanya jika diperlukan. Konten utama harus tersedia dalam HTML statis.

### 8.2 Block Contract

```json
{
  "schemaVersion": 1,
  "name": "core/card-grid",
  "title": "Card Grid",
  "description": "Display data using responsive cards",
  "category": "data",
  "icon": "grid",
  "version": "1.0.0",
  "component": "Component.svelte",
  "attributes": {
    "columns": { "type": "integer", "default": 3, "minimum": 1, "maximum": 6 },
    "source": { "type": "object" },
    "variant": { "type": "string", "enum": ["default", "compact", "featured"], "default": "default" }
  },
  "supports": { "spacing": true, "color": true, "typography": true, "responsive": true, "innerBlocks": false },
  "ai": { "enabled": true, "description": "Use for datasets and structured lists" }
}
```

Kontrak di atas ilustratif; implementasi harus menambahkan schema lengkap untuk source, fieldMapping dan responsive sebelum block digunakan. Block instance memiliki ID stabil, type, schema version, props, children opsional dan style override. Registry menjadi single source of truth untuk editor, AI, backend dan renderer. Unknown properties ditolak kecuali diizinkan eksplisit. Core namespace tidak dapat diambil alih tema; tema boleh menyediakan renderer override melalui extension point yang tervalidasi.

### 8.3 Theme Blocks and Compatibility

Custom namespace seperti `studio/portfolio-grid`, `studio/featured-news` dan `studio/product-showcase` diperbolehkan setelah security isolation tersedia. Jika tema baru tidak mengenali block, gunakan fallback renderer yang kompatibel atau blokir aktivasi dengan laporan error. Jangan hapus data asli. Sediakan migration mapping antarversi schema.

### 8.4 Example Svelte Component

```svelte
<script lang="ts">
  let { title, description, image, href }: {
    title: string; description: string; image?: string; href?: string
  } = $props();
</script>
<article class="card">
  {#if image}<img src={image} alt={title} loading="lazy" />{/if}
  <div class="content">
    <h3>{title}</h3>
    <p>{description}</p>
    {#if href}<a href={href}>Selengkapnya</a>{/if}
  </div>
</article>
<style>
  .card {
    background: var(--zp-color-background);
    color: var(--zp-color-foreground);
    border-radius: var(--zp-radius-lg);
    overflow: hidden;
  }
  .content { padding: var(--zp-spacing-md); }
  img { width: 100%; height: auto; }
  a { color: var(--zp-color-primary); }
</style>
```

Props dan URL wajib tervalidasi sebelum render. Hindari raw HTML yang tidak disanitasi.

## 9. Template Parts & Patterns

Header, footer dan sidebar merupakan reusable template parts. Edit satu part memperbarui seluruh halaman yang bergantung padanya. Mendukung revision, preview, override dan dependency tracking.

| Pattern type | Behavior |
|---|---|
| Unsynced | Disalin ke halaman dan dapat diedit independen |
| Synced | Semua instance mengikuti sumber utama |
| Locked | Struktur tertentu tidak dapat diubah |
| Theme | Pattern bawaan tema |
| User | Pattern buatan pengguna |

Patterns awal: hero centered, card grid, about section, pricing table, CTA, FAQ dan landing page. AI dapat memilih pattern yang kompatibel. Cegah circular references pada synced patterns.

## 10. Admin UI/UX

### 10.1 Navigation

```text
Dashboard
Posts
Media
Pages
Comments
Appearance
├── Themes
├── Editor
├── Customize
├── Patterns
├── Menus
├── Widgets
└── Theme Files (read-only by default)
Plugins
Users
Tools
Settings
```

UI familiar bagi pengguna WordPress tanpa menyalin branding. Theme listing menampilkan screenshot, nama, developer, versi, status, update, compatibility report. Actions: Activate, Live Preview, Customize, Edit, Update, Delete, Export, Details. Add New Theme mendukung upload ZIP (P0), registry dan CLI (P1/P2). Git installation merupakan future scope.

### 10.2 Site Editor

Layout: block tree/inserter di kiri, responsive canvas di tengah, property inspector di kanan, top bar untuk undo/redo, preview dan publish. Preview terisolasi dari origin admin dan tidak dapat mengakses session admin.

| ID | Requirement | Priority |
|---|---|---|
| SE-01 | Drag and drop | P0 |
| SE-02 | Block inserter | P0 |
| SE-03 | Nested block tree | P0 |
| SE-04 | Properties inspector | P0 |
| SE-05 | Undo/redo | P0 |
| SE-06 | Autosave draft | P0 |
| SE-07 | Responsive preview | P0 |
| SE-08 | Save dan publish terpisah | P0 |
| SE-09 | Copy, duplicate, delete blocks | P0 |
| SE-10 | Global style editor | P0 |
| SE-11 | Edit template parts | P0 |
| SE-12 | Revision history UI | P1 |
| SE-13 | Lock block/template | P1 |
| SE-14 | Keyboard shortcuts | P1 |
| SE-15 | Restricted custom CSS editor | P1 |
| SE-16 | AI inline editing | P1 |

Customizer juga menyediakan logo, favicon, site identity, typography, warna, spacing, layout, navigation, button/card styles, background dan style variations. Menu memiliki hierarchical items, URL internal/eksternal yang tervalidasi, reorder, serta mapping ke lokasi tema. Widget areas dibangun menggunakan block engine yang sama.

## 11. Theme Installation, Activation & Lifecycle

### 11.1 Installation

```mermaid
flowchart TD
    A[Upload ZIP] --> B[Quarantine extraction]
    B --> C[Manifest and schema validation]
    C --> D[Security and compatibility check]
    D --> E[Compile if permitted]
    E --> F[Register immutable artifact]
    C -->|Invalid| X[Reject and clean workspace]
    D -->|Invalid| X
    E -->|Failure| X
```

Instalasi tidak otomatis mengaktifkan tema. Paket invalid tidak masuk registry sebagai tema siap pakai. Versi identik dengan checksum berbeda harus ditolak.

### 11.2 Activation

1. Administrator memilih tema dan versi.
2. Jalankan compatibility check terhadap konten, templates, blocks, menus dan SEO.
3. Buat operation ID dan immutable snapshot.
4. Enqueue full build kandidat melalui BullMQ.
5. Validasi output, routes, assets, metadata dan rendering.
6. Ambil publish lock dan verifikasi revision masih berlaku.
7. Catat publish intent, lakukan atomic release pointer swap pada filesystem yang sama, lalu rekonsiliasi status DB.
8. Tandai release baru aktif dan simpan release lama untuk rollback.
9. Jika gagal, pertahankan release lama; recovery journal menyelesaikan operasi yang terputus.

SQLite transaction tidak boleh terbuka selama build. DB dan filesystem bukan satu transaksi atomik; gunakan durable intent journal, reconciliation saat startup, dan idempotent operation ID. Active theme publik ditentukan oleh release yang benar-benar dilayani.

### 11.3 Compatibility Report

Report memuat theme API compatibility, core/custom block coverage, template fallback, menu mapping, content preservation, SEO preservation, missing assets, warnings dan blocking errors. Error kritis mencegah publikasi. Fallback tidak mengubah konten asli.

### 11.4 Lifecycle

| Status | Meaning |
|---|---|
| Uploaded | Paket diterima |
| Validating | Validasi berlangsung |
| Invalid | Paket tidak memenuhi syarat |
| Compiling | Kompilasi berlangsung |
| Installed | Artifact siap dipakai |
| Activating | Candidate build berlangsung |
| Active | Digunakan release publik |
| Inactive | Terinstal tetapi tidak aktif |
| Updating | Versi baru diproses |
| Failed | Operasi gagal |

Status operasi dipisahkan dari status versi dan release dalam implementasi. Update membuat versi immutable baru. Tema aktif atau versi yang direferensikan release/snapshot yang dipertahankan tidak boleh dihapus. Rollback tidak menghapus draft konten terbaru.

## 12. Native AI Theme Integration

AI tersedia langsung di CMS. Tidak membutuhkan plugin eksternal. AI Page Builder menggunakan Block Registry dan renderer yang sama dengan Site Editor.

### 12.1 Provider Adapters

| Provider | Integration |
|---|---|
| OpenAI | Model API |
| Anthropic Claude | Model API |
| Google Gemini | Model API |
| OpenAI Codex | Authorized agent integration, jika tersedia |
| Claude Code | Authorized agent integration, jika tersedia |
| Ollama | Local model API |
| Custom AI | OpenAI-compatible atau custom adapter |

Gunakan provider adapter pattern, encrypted credential storage, connection test, configurable model, timeouts, usage limits dan audit metadata. Jangan mengasumsikan subscription Codex atau Claude memberikan akses API otomatis. Coding agent dipisahkan dari Page Builder; integrasi mengikuti interface dan autentikasi resmi yang tersedia.

### 12.2 Context and Data Pipeline

AI menerima metadata tema aktif, design tokens, available blocks beserta schema, patterns, template hierarchy, user prompt, selected content/dataset, page structure dan allowed actions. Tidak perlu menerima seluruh source code tema.

```mermaid
flowchart TD
    A[Upload Excel / CSV / JSON] --> B[Parse and validate dataset]
    B --> C[Dataset schema and sample preview]
    D[Active theme and block registry] --> E[AI Context Engine]
    C --> E
    P[User prompt] --> E
    E --> F[Structured block JSON]
    F --> G[Schema and authorization validation]
    G --> H[Draft revision and Svelte preview]
    H --> I[User review]
    I --> J[Authorized static publish]
```

Dataset processing mendukung column detection, types, nulls, mapping, pagination, preview, versioning dan refresh. Jangan menjalankan macro atau formula executable. Batasi file size, rows, sheets, nesting dan parsing resource. Pengguna menentukan kolom yang boleh dikirim ke AI dan dipublikasikan. Data sensitif tidak disertakan secara otomatis. Dataset asli tidak diubah oleh AI.

### 12.3 Example: Generate Catalogue from Excel

User mengunggah `produk.xlsx`:

| nama | harga | kategori |
|---|---:|---|
| Kamera Sony | 150000 | Kamera |
| PlayStation 5 | 50000 | Gaming |
| iPhone 15 | 200000 | Smartphone |
| Studio Foto | 100000 | Studio |

Prompt: "Buat halaman katalog dengan card tiga kolom di desktop dan satu kolom pada mobile. Ikuti tema aktif dan tambahkan filter kategori."

Expected structured result (illustrative schema):

```json
{
  "schemaVersion": 1,
  "page": {
    "title": "Katalog Produk",
    "slug": "katalog-produk",
    "template": "page"
  },
  "blocks": [
    {
      "id": "heading-01",
      "type": "core/heading",
      "props": { "level": 1, "content": "Katalog Produk" }
    },
    {
      "id": "filter-01",
      "type": "core/data-filter",
      "props": {
        "datasetId": "dataset-001",
        "targetBlockId": "grid-01",
        "field": "kategori"
      }
    },
    {
      "id": "grid-01",
      "type": "core/card-grid",
      "props": {
        "source": { "type": "dataset", "id": "dataset-001" },
        "fieldMapping": { "title": "nama", "price": "harga", "category": "kategori" },
        "responsive": { "desktop": 3, "tablet": 2, "mobile": 1 },
        "variant": "default"
      }
    }
  ]
}
```

Renderer memetakan block ke Svelte component dengan design tokens tema aktif. Dataset di-resolve dari snapshot yang disetujui. Harga dapat diformat sebagai IDR melalui formatter terdaftar. Filter menggunakan data publik saja; konten awal tetap ada dalam HTML statis. Pengguna dapat mengedit hasil AI melalui block editor seperti halaman manual.

### 12.4 AI Actions

| Action | Function |
|---|---|
| create_page | Membuat draft halaman |
| insert_block | Menambahkan block |
| update_block | Mengubah props |
| remove_block | Menghapus block dari draft |
| reorder_blocks | Mengubah urutan block |
| apply_pattern | Menggunakan pattern |
| bind_dataset | Menghubungkan dataset |
| suggest_layout | Mengusulkan layout |
| update_global_style | Mengusulkan perubahan global style |
| generate_template | Membuat draft template |
| generate_seo | Mengusulkan metadata SEO |

### 12.5 Restrictions

- AI Page Builder tidak menghasilkan executable HTML, JS, PHP atau Svelte untuk langsung dijalankan.
- Hanya registered blocks, schema-validated properties dan authorized datasets.
- Treat uploaded data dan instruksi di dalamnya sebagai untrusted data, bukan system instructions.
- Tidak ada akses API keys, shell, filesystem server atau production DB.
- Output AI tidak dipublikasikan tanpa review dan otorisasi pengguna.
- Gunakan base revision untuk mencegah perubahan AI menimpa edit terbaru.
- Invalid output harus ditolak atau diperbaiki melalui retry terbatas; jangan silently publish partial output.
- Audit provider, model, operation, revision dan biaya/usage jika tersedia; jangan mencatat secrets.

## 13. Static Site Generation Engine

### 13.1 Static-first

Website publik membaca prebuilt HTML/CSS/JS/assets dari Nginx, Caddy atau CDN. NestJS, SQLite, Redis dan AI tidak diperlukan untuk membaca halaman statis. WordPress konvensional memakai PHP runtime dan database, walaupun caching/static export juga tersedia. ZeroPress menjadikan static generation sebagai arsitektur utama.

### 13.2 Build Scope

| Event | Scope |
|---|---|
| Create page | New route dan dependencies |
| Update post | Post, archive, query blocks terkait |
| Delete post | Remove route dan rebuild dependencies |
| Header/footer change | Semua halaman terkait |
| Global style change | Assets dan pages terdampak |
| Activate theme | Full build |
| Update dataset | Halaman yang menggunakan dataset |
| Update navigation | Halaman pengguna menu |
| SEO settings | Halaman dan metadata terkait |
| Scheduled publishing | Build setelah waktu publikasi |

Dependency graph menghubungkan route dengan content revision, template, template parts, patterns, navigation, dataset, assets dan query subscriptions. Query invalidation mencakup item baru/deleted yang sebelumnya tidak ada pada hasil query. Jika scope tidak dapat ditentukan dengan aman, lakukan full build. MVP boleh full build; optimization incremental merupakan P1. SvelteKit prerender standar tidak otomatis menyediakan seluruh mekanisme incremental build ini.

### 13.3 BullMQ Queues

```text
theme.install
theme.validate
theme.compile
theme.activate
theme.update
preview.generate
site.build.full
site.build.incremental
site.build.assets
site.publish
site.rollback
dataset.process
ai.generate
maintenance.cleanup
```

Jobs harus idempotent, retry dengan backoff, timeout, progress tracking, cancellation bila aman, dan audit log. Gunakan operation ID unik, durable job state/outbox untuk rekonsiliasi SQLite dan Redis, serta deduplication. Publish lock dan monotonic revision/fencing mencegah stale worker menimpa release terbaru. Worker crash harus dapat dipulihkan tanpa double publish.

### 13.4 Release Structure

```text
storage/
├── themes/zeropress-studio/1.0.0/
├── theme-artifacts/
├── media/
├── previews/
├── snapshots/
├── releases/
│   ├── release-000001/
│   │   ├── index.html
│   │   ├── about/index.html
│   │   ├── blog/
│   │   ├── assets/
│   │   ├── sitemap.xml
│   │   ├── robots.txt
│   │   └── 404.html
│   └── release-000002/
└── current -> releases/release-000002/
```

Public server hanya melayani release aktif. Build dilakukan pada staging directory, kemudian validated release dibuat immutable. Atomic pointer replacement harus memakai filesystem yang sama. Retain hashed assets selama masa cache release lama; jangan membuat request pengunjung gagal saat switch. Retention configurable dan garbage collection tidak boleh menghapus active release atau artifact yang direferensikan. Preview private, authenticated, short-lived dan noindex. Jangan memasukkan draft, secrets atau dataset private ke public output.

### 13.5 Dynamic Features

| Feature | Implementation |
|---|---|
| Article / page | Static HTML |
| Product catalogue | Static HTML + client filtering |
| Search | Static search index atau search API |
| Contact form | NestJS endpoint |
| Comments | API/external integration |
| Login | Authentication API |
| Dynamic dashboard | Client application |
| Live data | API + caching |
| Preview | Private preview renderer |

Dynamic endpoints memiliki rate limit, authorization, input validation dan CSRF protection jika relevan.

## 14. Database Design

SQLite WAL + Drizzle ORM. Filesystem menyimpan theme files dan compiled artifacts; SQLite menyimpan metadata, revisions, operations dan configuration. Target awal single-site self-hosted.

### 14.1 Entities

| Table | Responsibility |
|---|---|
| themes | Identitas tema dan parent relationship |
| theme_versions | Immutable versions dan checksums |
| theme_settings | Per-theme user customization |
| theme_activations | Activation operations dan recovery status |
| theme_style_variations | Style presets |
| template_overrides | Template customization |
| template_part_overrides | Header, footer, sidebar customization |
| block_registry | Registered block metadata |
| patterns | Theme/user patterns |
| pattern_revisions | Pattern revision history |
| navigations | Menus |
| navigation_items | Hierarchical menu items |
| navigation_locations | Mapping menu ke theme locations |
| datasets | Dataset metadata |
| dataset_versions | Immutable dataset snapshots |
| site_builds | Build operations |
| site_releases | Generated website releases |
| site_settings | Site config dan active release reference |
| content_revisions | Content revision history |
| render_dependencies | Route dependency graph |
| audit_logs | Authorized user actions |
| operation_outbox | Durable job dispatch and reconciliation |

```mermaid
erDiagram
    THEMES ||--o{ THEME_VERSIONS : contains
    THEMES ||--o| THEME_SETTINGS : configures
    THEMES ||--o{ TEMPLATE_OVERRIDES : customizes
    THEME_VERSIONS ||--o{ THEME_ACTIVATIONS : activates
    THEME_VERSIONS ||--o{ SITE_RELEASES : renders
    DATASETS ||--o{ DATASET_VERSIONS : snapshots
    PATTERNS ||--o{ PATTERN_REVISIONS : revises
    NAVIGATIONS ||--o{ NAVIGATION_ITEMS : contains
```

### 14.2 Example SQL Baseline

```sql
CREATE TABLE themes (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    author TEXT,
    parent_theme_id TEXT REFERENCES themes(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE theme_versions (
    id TEXT PRIMARY KEY,
    theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE RESTRICT,
    version TEXT NOT NULL,
    manifest_json TEXT NOT NULL CHECK (json_valid(manifest_json)),
    artifact_path TEXT NOT NULL,
    checksum TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (theme_id, version)
);

CREATE TABLE theme_settings (
    id TEXT PRIMARY KEY,
    theme_id TEXT NOT NULL UNIQUE REFERENCES themes(id) ON DELETE CASCADE,
    settings_json TEXT NOT NULL CHECK (json_valid(settings_json)),
    revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

CREATE TABLE site_releases (
    id TEXT PRIMARY KEY,
    theme_version_id TEXT NOT NULL REFERENCES theme_versions(id) ON DELETE RESTRICT,
    snapshot_id TEXT NOT NULL,
    release_path TEXT NOT NULL UNIQUE,
    build_revision INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    published_at TEXT
);
```

SQL ilustratif, bukan migration produksi lengkap. Tambahkan indexes, constraints, foreign keys untuk snapshots, status validation, revision checks dan uniqueness untuk active site reference pada implementation design.

### 14.3 Operational Requirements

- WAL mode; foreign keys enabled per connection; configurable busy timeout (usulan 5000 ms).
- Short-lived transactions, serialized writes jika diperlukan, optimistic concurrency untuk edit.
- Persistent local storage dengan locking yang mendukung WAL; hindari shared network filesystem yang tidak kompatibel.
- Consistent snapshots untuk worker; jangan menahan write transaction saat kompilasi.
- SQLite-consistent backup (bukan sekadar copy file DB aktif), versioned Drizzle migrations, periodic integrity check.
- Backup juga mencakup referenced media, theme artifacts, settings, release metadata; restore procedure harus diuji.

## 15. API Specification

Base URL: `/api/v1`. Semua mutation memerlukan backend authorization; endpoint draft/preview private. Gunakan consistent error envelope, pagination, revision checks, idempotency keys dan audit logs.

### 15.1 Theme Management

| Method | Endpoint | Function |
|---|---|---|
| GET | /themes | Installed themes |
| GET | /themes/active | Active theme |
| GET | /themes/:id | Details |
| GET | /themes/:id/versions | Versions |
| POST | /themes/install | Upload ZIP |
| POST | /themes/:id/validate | Validate |
| POST | /themes/:id/activate | Activate specified version |
| POST | /themes/:id/preview | Create preview |
| POST | /themes/:id/update | Install new version |
| GET | /themes/:id/export | Export ZIP |
| DELETE | /themes/:id | Delete inactive theme |

### 15.2 Customization

| Method | Endpoint |
|---|---|
| GET | /themes/:id/settings |
| PATCH | /themes/:id/settings |
| POST | /themes/:id/settings/reset |
| GET | /themes/:id/styles |
| POST | /themes/:id/styles/apply |
| GET | /themes/:id/compatibility |
| GET | /themes/:id/blocks |
| GET | /themes/:id/patterns |

### 15.3 Templates, Parts, Patterns and Navigation

| Method | Endpoint |
|---|---|
| GET / POST | /templates |
| GET / PATCH / DELETE | /templates/:id |
| POST | /templates/:id/reset |
| GET | /templates/:id/revisions |
| POST | /templates/:id/restore |
| GET | /template-parts |
| PATCH | /template-parts/:id |
| GET / POST | /patterns |
| GET / PATCH / DELETE | /patterns/:id |
| GET / POST | /navigations |
| GET / PATCH / DELETE | /navigations/:id |

### 15.4 AI and Dataset

| Method | Endpoint |
|---|---|
| GET | /ai/providers |
| POST | /ai/providers/test |
| GET | /ai/theme-context |
| POST | /ai/generate/page |
| POST | /ai/generate/template |
| POST | /ai/generate/pattern |
| POST | /ai/modify/block |
| POST | /ai/suggest/styles |
| POST | /datasets/upload |
| GET | /datasets/:id/schema |
| GET | /datasets/:id/preview |
| POST | /datasets/:id/refresh |

### 15.5 Build and Releases

| Method | Endpoint |
|---|---|
| GET / POST | /builds |
| GET | /builds/:id |
| GET | /builds/:id/logs |
| POST | /builds/:id/cancel |
| POST | /builds/:id/retry |
| GET | /releases |
| POST | /releases/:id/publish |
| POST | /releases/:id/rollback |

Long-running operations return HTTP 202 Accepted:

```json
{
  "success": true,
  "data": {
    "jobId": "build-001",
    "operation": "theme.activate",
    "status": "queued",
    "progress": 0
  }
}
```

Progress melalui authenticated SSE dengan polling fallback. Error minimum: invalid schema, incompatible version, forbidden, revision conflict, build failure dan operation in progress. API examples belum merupakan endpoint yang diimplementasikan.

## 16. Developer SDK

### 16.1 Proposed packages

```text
@zeropress/theme-sdk
@zeropress/theme-cli
@zeropress/block-sdk
@zeropress/design-tokens
@zeropress/theme-validator
@zeropress/theme-runtime
```

### 16.2 Proposed CLI

```bash
npx @zeropress/theme-cli create my-theme
zeropress-theme dev
zeropress-theme validate
zeropress-theme build
zeropress-theme pack
zeropress-theme test
zeropress-theme install ./dist/my-theme.zip
```

CLI belum dipublikasikan. Developer documentation mencakup manifest, schemas, template hierarchy, token contract, renderer API, preview, test fixtures, packaging, version compatibility dan migration policy. Theme development tidak boleh membutuhkan modifikasi core.

### 16.3 Hooks

`theme:before-activate`, `theme:activated`, `theme:deactivated`, `render:before-page`, `render:after-page`, `build:started`, `build:completed`, `build:failed`, `content:published`, `style:updated`.

Executable hooks merupakan trusted extension capability, bukan izin otomatis untuk akses NestJS, database, environment variables atau filesystem. Declarative MVP tidak menjalankan hooks custom. Hook side effects harus idempotent; failure handling terdokumentasi.

### 16.4 Child Theme (P2)

```json
{
  "schemaVersion": 1,
  "id": "studio-child",
  "name": "Studio Child Theme",
  "version": "1.0.0",
  "parent": { "id": "zeropress-studio", "version": "^1.0.0" }
}
```

Resolution: Child Override → Parent → Core Fallback. Pin exact parent version pada compiled artifact/release. Cegah circular inheritance. Parent tidak dapat dihapus jika masih direferensikan. Update parent membutuhkan compatibility report dan candidate build.

## 17. Repository Architecture

```text
zeropress/
├── apps/
│   ├── api/src/modules/
│   │   ├── themes/
│   │   ├── templates/
│   │   ├── blocks/
│   │   ├── patterns/
│   │   ├── navigation/
│   │   ├── datasets/
│   │   ├── ai/
│   │   ├── builds/
│   │   └── releases/
│   ├── admin/src/routes/appearance/
│   │   ├── themes/
│   │   ├── editor/
│   │   ├── customize/
│   │   ├── patterns/
│   │   └── menus/
│   ├── renderer/src/
│   │   ├── template-resolver/
│   │   ├── block-renderer/
│   │   ├── theme-loader/
│   │   └── static-generator/
│   └── worker/src/
│       ├── processors/
│       ├── queues/
│       └── sandbox/
├── packages/
│   ├── database/
│   ├── contracts/
│   ├── theme-sdk/
│   ├── theme-cli/
│   ├── theme-validator/
│   ├── block-sdk/
│   ├── core-blocks/
│   ├── design-tokens/
│   ├── editor-engine/
│   └── ai-provider-sdk/
├── themes/zeropress-default/
├── storage/
├── docs/
├── deploy/
├── pnpm-workspace.yaml
└── package.json
```

Usulan struktur monorepo; sesuaikan dengan repository aktual tanpa merusak modul existing. Shared contracts harus digunakan oleh backend, admin editor, renderer dan AI validator. Hindari duplikasi schema. Terapkan dependency boundaries, SOLID, testable adapters dan separation of concerns.

## 18. Security Requirements

### 18.1 Threat Model

| Risk | Mitigation |
|---|---|
| ZIP Slip | Canonical extraction path, reject absolute/traversal paths |
| ZIP Bomb | Limit decompressed size, file count, ratio dan resources |
| Malicious files | File type allowlist, validate actual content |
| Symlink attack | Reject symlink, hardlink dan special files |
| Dependency attack | Locked/verified dependencies, no arbitrary install scripts |
| Arbitrary execution | Declarative-only MVP; isolated compiler for trusted extensions |
| Credential exposure | No inherited secrets or production credentials |
| Resource exhaustion | CPU, memory, disk, process dan timeout limits |
| SSRF | Restricted network, validated destinations |
| XSS | Sanitize content, validate URL and props, restrict raw HTML |
| Malicious CSS | Restrict external imports/URLs and unsafe properties; isolate preview |
| Malicious scripts | Trust policy, review, CSP, isolated admin origin |
| Unauthorized changes | RBAC, CSRF protection, audit and revision checks |
| Prompt injection | Treat imported data as untrusted, schema and permission validation |

### 18.2 Isolation

Custom compilation dijalankan di isolated restricted container/sandbox, non-root, read-only input mounts, temporary writable workspace, no Docker socket, no production SQLite, restricted network, no inherited secrets, minimal capabilities dan resource limits. Hanya approved public content snapshot diberikan kepada renderer. Static assets harus tervalidasi; preview executable code tidak boleh berbagi origin/session dengan admin. Security scanning saja tidak menjamin custom code aman. Untrusted executable themes tetap dilarang sampai trust policy dan isolation diuji.

### 18.3 RBAC

| Permission | Administrator | Designer | Editor | Author |
|---|---|---|---|---|
| View themes | Yes | Yes | Yes | No |
| Install/activate/delete | Yes | No | No | No |
| Customize styles | Yes | Yes | No | No |
| Edit templates | Yes | Yes | No | No |
| Edit pages | Yes | Yes | Yes | Own |
| Manage patterns | Yes | Yes | Yes | No |
| AI Page Builder | Yes | Yes | Yes | Own |
| Publish theme changes | Yes | Optional explicit grant | No | No |
| Manage AI credentials | Yes | No | No | No |
| Rollback release | Yes | No | No | No |

Role definitions are proposed; backend enforces permissions on every request and job. AI actions cannot exceed caller permissions. Worker requests carry explicit authorized operation context.

## 19. SEO Requirements

| ID | Requirement |
|---|---|
| SEO-01 | Crawlable static HTML |
| SEO-02 | Page title and meta description |
| SEO-03 | Canonical URL |
| SEO-04 | Open Graph |
| SEO-05 | Twitter Card |
| SEO-06 | XML sitemap |
| SEO-07 | robots.txt |
| SEO-08 | JSON-LD structured data |
| SEO-09 | Breadcrumb markup |
| SEO-10 | Semantic heading hierarchy |
| SEO-11 | Image alt text |
| SEO-12 | Responsive images |
| SEO-13 | Lazy load noncritical media |
| SEO-14 | Redirect management |
| SEO-15 | Custom 404 and proper HTTP status |
| SEO-16 | Private/noindex previews |
| SEO-17 | Preserve metadata and URLs during theme switch |
| SEO-18 | RSS feed |
| SEO-19 | Pagination URLs |
| SEO-20 | hreflang when multilingual available |

CMS core owns critical SEO metadata; theme must not remove or duplicate canonical and index directives. Sitemap includes only approved public canonical routes. Redirects require hosting support; do not assume static HTML alone provides HTTP 301. Prevent indexing drafts via authentication, not solely robots.txt.

## 20. Non-Functional Requirements

| Metric | Proposed target |
|---|---|
| Lighthouse Performance | 95+ for default reference page |
| LCP | <= 2.5 seconds, p75 |
| CLS | <= 0.1, p75 |
| INP | <= 200 ms, p75 |
| Compressed JS for simple page | <= 50 KB target |
| Static origin TTFB | <= 200 ms in documented benchmark |
| Preview simple page | <= 3 seconds target |
| Incremental simple page build | <= 5 seconds target (P1) |
| Publish concurrency | One publish operation per site |
| Failed build | Keep previous public release |
| Accessibility | WCAG 2.2 AA target |
| Browser support | Modern desktop/mobile |

Targets require documented hardware, dataset, cache state, network/device profiles and repeatable benchmark. No guarantee for all third-party themes. Core blocks must support keyboard navigation, visible focus, accessible controls, responsive layout and sufficient contrast. Public static pages remain available during API, Redis or AI provider outage while web server and release storage are healthy.

## 21. Testing Requirements

Unit: template resolution, token precedence, manifest/block schemas, dataset field mapping, dependency graph, permission checks, revision logic, sanitization and state transitions.

Integration and acceptance tests:

| ID | Scenario | Expected |
|---|---|---|
| T-01 | Install valid ZIP | Theme registered, not automatically active |
| T-02 | Invalid ZIP | Rejected with actionable error |
| T-03 | Malicious archive | No extraction outside workspace |
| T-04 | Activate valid theme | Validated release becomes active |
| T-05 | Broken theme/build failure | Previous release stays active |
| T-06 | Update active theme | New version immutable, tested before switch |
| T-07 | Delete active theme | Rejected |
| T-08 | Delete referenced parent | Rejected |
| T-09 | Switch themes | Content, URLs, SEO retained |
| T-10 | Unknown custom block | Safe fallback or blocking report; data preserved |
| T-11 | Update header/footer | All dependent routes refreshed |
| T-12 | Update dataset | Dependent routes refreshed |
| T-13 | Invalid AI props | Rejected before render |
| T-14 | Concurrent publishes | No stale release overwrite |
| T-15 | Worker crash during publish | Journal recovery reconciles DB and filesystem |
| T-16 | Rollback | Previous release active without deleting current drafts |
| T-17 | Upload with prompt injection | No unauthorized AI action |
| T-18 | Preview access without permission | Denied; no admin session exposure |
| T-19 | Redis/API offline | Existing static pages remain available |
| T-20 | Backup restore | Consistent content, settings and referenced artifacts |
| T-21 | Theme switch while page edited | Explicit revision conflict/rebuild, no silent overwrite |
| T-22 | Private dataset fields | Not exposed in public output or unauthorized AI requests |

E2E: Playwright for theme manager, visual editor, drag/drop, preview, customization, responsive layout, AI generation, publish, update and rollback. Visual regression: official themes have desktop/tablet/mobile baseline screenshots. Security tests include ZIP traversal, resource exhaustion, XSS, CSRF, SSRF, privilege escalation and sandbox boundaries. Verify accessibility and SEO output with automated checks plus manual testing.

## 22. Roadmap

| Phase | Scope | Illustrative duration |
|---|---|---|
| 1 | Foundation: manifests, registry, tokens, template resolver | 4 weeks |
| 2 | Management: ZIP, preview, activation, rollback | 3 weeks |
| 3 | Block/Site Editor, patterns, templates, navigation | 5 weeks |
| 4 | Native AI, providers, datasets, structured generation | 3 weeks |
| 5 | SDK, CLI, custom components, child-theme foundation | 3 weeks |
| 6 | Registry, marketplace and distribution | 2 weeks |

Durations are rough planning estimates only, not based on actual repository or team velocity. Re-estimate after technical discovery; security gates are not optional.

### 22.1 MVP (P0)

- [ ] Install declarative theme ZIP with validation and quarantine.
- [ ] Activate/switch themes with compatibility report.
- [ ] Template hierarchy and core block renderer.
- [ ] Global color, typography, spacing and layout customization.
- [ ] Edit header/footer and navigation menus.
- [ ] Visual block editor with nested layout, undo/redo, draft autosave.
- [ ] Responsive private preview.
- [ ] Static build through BullMQ, full-build fallback.
- [ ] Immutable releases, atomic publication, rollback and recovery.
- [ ] Content, URLs and SEO retained during theme switch.
- [ ] Upload and version Excel/CSV/JSON datasets.
- [ ] AI generates validated block JSON using active theme.
- [ ] Core SEO metadata, sitemap, robots, canonical and 404.
- [ ] RBAC, security tests and backups.

### 22.2 Advanced (P1)

Custom Svelte themes/blocks after isolation, developer SDK/CLI, advanced patterns, revision-history UI, AI inline editing, style variations, restricted custom CSS, incremental rebuild optimization and broader integrations.

### 22.3 Ecosystem (P2)

Child themes, marketplace, premium theme licensing, signed updates, theme import assistant, multilingual packs and extension ecosystem.

## 23. Default Theme — ZeroPress Studio

Provide one official reference implementation, proposed name ZeroPress Studio. Visual direction: professional editorial/business style, mature typography, deliberate whitespace, restrained colors, responsive layout, minimal gradients and unnecessary animations. Avoid generic AI-generated appearance.

Support company profile, blog, portal berita, school/university, catalogue, portfolio, landing page and documentation. Include sample template parts, starter templates, core block coverage, patterns, responsive navigation, accessible components and test fixtures. Reference theme serves as compatibility and performance benchmark for core updates.

## 24. Future Theme Marketplace

Plan for theme categories (Editorial, Corporate, University, Catalogue, Portfolio), developer registration, submission, security review, package signing, checksums, ratings, reviews, version distribution, licensing and premium sales. Registry failures must not prevent existing published websites from operating. Signed packages do not eliminate the need for code review and isolation. Marketplace is not MVP scope.

## 25. Final Technology Stack

| Layer | Technology |
|---|---|
| Backend | NestJS + TypeScript |
| Admin / Site Editor | SvelteKit + Svelte 5 |
| Theme Components | Svelte |
| Templates | JSON |
| Block contracts | JSON Schema |
| Database | SQLite WAL |
| ORM | Drizzle ORM |
| Queue | BullMQ + Redis |
| Static rendering | SvelteKit + custom build orchestration |
| Design system | CSS variables + design tokens |
| Theme bundling | Vite |
| Dataset processing | XLSX/CSV/JSON parsers |
| AI | Provider adapter pattern |
| API docs | OpenAPI / Swagger |
| Unit tests | Vitest |
| E2E | Playwright |
| Package management | pnpm workspaces |
| Deployment | Docker Compose |
| Static server | Nginx or Caddy |
| Build isolation | Restricted container runtime |

## 26. Architecture Decisions and Open Questions

| Decision | Rationale / status |
|---|---|
| JSON-based templates | Shared editor/AI validation and portability |
| Svelte components | Reusable rendering |
| Independent content | Theme switching without content loss |
| SQLite WAL | Simpler self-hosted infrastructure |
| BullMQ | Background build orchestration |
| Immutable versions | Safe update and rollback |
| Atomic release publish | Protect existing public website |
| Core block registry | Cross-theme compatibility |
| Native AI builder | Design consistency and reviewable generation |
| Build isolation | Protect CMS from executable themes |
| Static-first | Reduce public runtime dependencies |
| Theme SDK | Independent developer ecosystem |

Proposed assumptions requiring owner review:

- Initial deployment is single-site self-hosted.
- Native WordPress PHP themes are not directly supported.
- Declarative theme ZIP is the initial safe installation model; custom executable themes follow security isolation.
- Theme templates use JSON files with DB overrides; content remains separate.
- Default theme name is ZeroPress Studio.
- AI generation creates draft; authorized user reviews before publishing.
- Full builds are acceptable at MVP; incremental rebuild optimization is P1.
- Registry and marketplace follow stable core engine.
- Exact dependency versions, security sandbox, supported dataset size, retention policy and benchmark hardware must be selected at implementation time.
- Codex/Claude Code integration feasibility must be verified against supported interfaces and authentication.

This PRD is a proposed design, not a report of implemented code. No repository inspection, migration execution, provider integration verification or performance benchmarking has been performed. API, SQL, schemas and CLI examples are illustrative contracts to formalize during implementation.

## 27. Definition of Done

MVP is complete when a user can install, preview, customize, activate and switch declarative themes without modifying CMS core; edit templates and content through the Site Editor; create a page from a dataset using native AI and the active theme; publish a valid static release; and recover the previous release on failure. Content, routes, SEO and private data boundaries are preserved. P0 acceptance tests, security tests, backup/restore and documentation pass.

Production support for executable themes is a separate release gate requiring verified isolation, trust policy, version compatibility and security review. P1/P2 features are not blockers for declarative MVP.

## 28. Conclusion

ZeroPress is designed as a CMS with a WordPress-inspired theme ecosystem, not merely a fixed set of templates. Its core flow is:

```text
ZeroPress Core
  -> Theme Engine
  -> Visual Site Editor / Block Engine
  -> Native AI Page Builder
  -> Static Build Engine
  -> Immutable Public Website Release
  -> Future Theme Developer Ecosystem
```

The differentiator is **Native AI + Static Website + Visual Theme Engine**. A user installs ZeroPress, selects a theme, imports data, asks AI to create structured pages, edits the result visually, and publishes a website whose public read path does not depend on AI or the CMS database.

Recommended repository path: `docs/PRD-THEME-ENGINE.md`.
