# ZEROPRESS CMS
## FULL PRODUCT REQUIREMENTS DOCUMENT (PRD)

**Version:** 2.0  
**Status:** Approved Architecture / Ready for Development  
**Product:** ZeroPress  
**Product Type:** Self-hosted Static-First CMS  
**Date:** 1 December 2026

---

# 1. EXECUTIVE SUMMARY

ZeroPress adalah sistem manajemen konten modern yang dirancang untuk menghadirkan pengalaman pengelolaan website semirip mungkin dengan WordPress, tetapi menggunakan teknologi Node.js, SvelteKit, dan SQLite.

ZeroPress memungkinkan administrator mengelola website melalui dashboard, membuat artikel, halaman, menu, tema, plugin, media, dan konfigurasi SEO tanpa memerlukan pengetahuan pemrograman.

Perbedaan utamanya adalah arsitektur publikasi statis.

Setiap konten yang dipublikasikan akan diproses melalui build engine sehingga menghasilkan website statis berbasis SvelteKit.

Website publik tidak memerlukan koneksi database maupun backend CMS ketika menyajikan konten.

ZeroPress juga mempunyai fitur AI bawaan yang membantu pengguna membuat halaman dan komponen menggunakan instruksi bahasa alami.

AI dapat memproses file JSON, Excel, CSV, dan sumber data lainnya untuk menghasilkan card, tabel, grafik, katalog, direktori, dan halaman detail otomatis.

AI tidak menghasilkan HTML secara langsung dalam mode standar. AI memilih dan mengonfigurasi komponen Svelte yang telah terdaftar, mengikuti design system dan style tema CMS yang aktif.

## 1.1 Product goals

1. Membuat CMS dengan pengalaman penggunaan semirip mungkin dengan WordPress.
2. Menghasilkan website statis secara otomatis setelah publikasi.
3. Memprioritaskan SEO dan Core Web Vitals.
4. Menggunakan SQLite untuk deployment yang ringan.
5. Mendukung tema dan plugin melalui SDK khusus ZeroPress.
6. Menyediakan AI Page Builder yang terintegrasi langsung.
7. Mendukung dataset-driven website generation.
8. Meminimalkan attack surface website publik.
9. Mendukung backup, rollback, dan deployment tanpa downtime saat pergantian release.
10. Memudahkan instalasi self-hosted melalui Docker Compose.

## 1.2 Target users

- Blogger.
- Pemilik website bisnis.
- Content creator.
- Instansi dan organisasi.
- Pengelola portal berita.
- Developer website.
- Digital agency.
- Administrator website.
- Pengguna WordPress yang ingin migrasi ke CMS static-first.

## 1.3 Non-goals versi awal

- Menjalankan plugin PHP WordPress secara langsung.
- Menjalankan tema PHP WordPress.
- Mendukung seluruh API internal WordPress tanpa adaptasi.
- Menyediakan ecommerce transaksional lengkap pada MVP.
- Menjalankan AI-generated code langsung di production.
- Menggunakan database server tambahan untuk konten utama.
- Membangun SaaS multi-tenant sebagai arsitektur default.

---

# 2. CORE TECHNOLOGY STACK

## 2.1 Backend

Framework: NestJS.

Bahasa: TypeScript.

Runtime: Node.js LTS.

HTTP adapter: Fastify.

Database: SQLite.

ORM: Drizzle ORM.

Validation: Zod untuk kontrak bersama, dengan validasi request yang terintegrasi pada NestJS.

Authentication: Server-side session.

Password hashing: Argon2id.

Authorization: Role-Based Access Control dan object-level permissions.

Logging: Pino.

API documentation: OpenAPI.

## 2.2 Background processing

Queue: BullMQ.

Queue backend: Redis.

Worker runtime: Node.js.

Semua pekerjaan berat dijalankan oleh worker:

- Static site generation.
- Publication scheduling.
- Deployment.
- Rollback.
- Image optimization.
- Dataset import.
- AI generation.
- AI-assisted code tasks.
- SEO audit.
- Backup.
- Data migration.
- Cache maintenance.

Redis digunakan untuk kebutuhan antrean dan koordinasi ephemeral, bukan sebagai database utama konten.

## 2.3 Admin frontend

Framework: SvelteKit.

UI: Svelte 5.

Styling: CSS variables dan token-based design system.

Editor: ProseMirror/Tiptap dengan antarmuka Svelte.

State management: Svelte reactive state.

API: Typed REST client.

Admin harus memiliki pengalaman navigasi dan workflow yang familiar bagi pengguna WordPress.

## 2.4 Public frontend

Framework: SvelteKit + Svelte 5.

Static adapter: `@sveltejs/adapter-static`.

Rendering:

- Static prerendering.
- Build-time route generation.
- Build-time SEO metadata.
- Optional client-side interaction.

Halaman publik utama harus dapat dibaca tanpa JavaScript.

Pengunjung tidak membutuhkan koneksi SQLite, Redis, atau NestJS untuk melihat halaman statis.

## 2.5 Storage

- SQLite untuk data aplikasi.
- Local filesystem untuk file asli dan media.
- Versioned directories untuk build artifacts.
- Persistent Docker volumes.
- Optional external object storage di fase berikutnya.

---

# 3. SYSTEM ARCHITECTURE

ZeroPress terdiri dari lima komponen utama.

## 3.1 CMS Admin

Antarmuka pengguna untuk mengelola konten, tema, plugin, AI, dataset, dan konfigurasi situs.

## 3.2 NestJS API

Menangani:

- Authentication.
- Authorization.
- Content management.
- Media management.
- Dataset management.
- Theme registry.
- Plugin registry.
- SEO configuration.
- AI provider integration.
- Publishing orchestration.
- Audit logging.

## 3.3 SQLite database

Menyimpan seluruh data utama CMS.

Gunakan WAL mode, foreign keys, busy timeout, dan strategi transaksi pendek.

Gunakan satu database SQLite per instalasi ZeroPress pada MVP.

## 3.4 BullMQ workers

Melaksanakan pekerjaan asynchronous.

Worker menggunakan snapshot data yang konsisten dan tidak boleh mengubah konten live tanpa prosedur approval dan deployment.

## 3.5 Static web server

Melayani hasil build SvelteKit.

Production static web server tidak membutuhkan akses ke database, admin sessions, atau secrets CMS.

## 3.6 Request flow

Alur pengunjung:

Visitor → Caddy/Nginx/CDN → Static HTML/CSS/JS.

Alur administrator:

Admin → SvelteKit Dashboard → NestJS API → SQLite.

Alur publikasi:

Admin → API → SQLite Transaction + Outbox → BullMQ → Static Builder → Validation → Atomic Release.

## 3.7 Deployment separation

Admin dan public website harus memiliki origin atau subdomain terpisah bila memungkinkan.

Public web server menggunakan read-only akses terhadap release aktif.

Worker tidak boleh memiliki Docker socket atau privileged host access.

---

# 4. WORDPRESS FEATURE PARITY

ZeroPress harus menargetkan kesetaraan workflow dengan fitur inti WordPress modern.

Kesamaan meliputi struktur menu, interaksi pengguna, pengaturan, dan kemampuan pengelolaan website.

Implementasi menggunakan kode sendiri, bukan salinan frontend maupun kode PHP WordPress.

## 4.1 Admin navigation

Struktur sidebar:

### Dashboard
- Home.
- Updates.
- Activity.
- Site Overview.

### Posts
- All Posts.
- Add New.
- Categories.
- Tags.

### Media
- Library.
- Add New.

### Pages
- All Pages.
- Add New.

### Comments
- All Comments.
- Pending.
- Approved.
- Spam.
- Trash.

### Appearance
- Themes.
- Editor.
- Customize.
- Menus.
- Widgets.
- Patterns.
- Template Parts.
- Global Styles.

### Plugins
- Installed Plugins.
- Add New.
- Plugin Settings.

### Users
- All Users.
- Add New.
- Profile.
- Roles.

### Tools
- Import.
- Export.
- Site Health.
- Backup.
- Database Maintenance.

### Settings
- General.
- Writing.
- Reading.
- Discussion.
- Media.
- Permalinks.
- Privacy.

### AI Studio
- Assistant.
- Page Builder.
- Datasets.
- Generations.
- Providers.
- Usage.

### Publishing
- Build Queue.
- Releases.
- Rollback.
- Deployment Settings.

### SEO
- Overview.
- Metadata.
- Sitemap.
- Redirects.
- Structured Data.
- Audit.

## 4.2 Dashboard experience

Harus mencakup:

- Familiar sidebar navigation.
- Top admin bar.
- Search.
- Screen options.
- Bulk actions.
- List/table views.
- Filters.
- Pagination.
- Status badges.
- Quick edit.
- Trash/restore.
- Notifications.

Tidak perlu menyalin branding, logo, atau aset visual WordPress.

## 4.3 WordPress parity requirements

Setiap fitur harus memiliki daftar pengujian berdasarkan workflow WordPress yang ekuivalen.

Parity harus dinilai berdasarkan perilaku dan fungsionalitas, bukan sekadar kemiripan visual.

---

# 5. CONTENT MANAGEMENT

## 5.1 Posts

Fitur:

- Create.
- Edit.
- Delete.
- Trash.
- Restore.
- Draft.
- Pending review.
- Publish.
- Scheduled publishing.
- Bulk edit.
- Quick edit.
- Featured image.
- Categories.
- Tags.
- Excerpt.
- Author.
- Permalink.
- Revision history.
- Autosave.
- SEO metadata.
- Preview.

Setiap artikel memiliki stable ID dan version number.

## 5.2 Pages

Fitur:

- Create page.
- Edit page.
- Parent-child hierarchy.
- Page templates.
- Featured image.
- Custom slug.
- Draft preview.
- Revision history.
- Scheduled publishing.
- AI Page Builder.
- Dataset bindings.

## 5.3 Taxonomies

Mendukung:

- Categories.
- Tags.
- Custom taxonomies.

Setiap taxonomy dapat memiliki slug, description, parent, dan metadata SEO.

## 5.4 Custom Post Types

ZeroPress menyediakan content type builder.

Contoh:

- Products.
- Portfolio.
- Testimonials.
- Properties.
- Events.
- Team Members.

Setiap custom type memiliki:

- Schema fields.
- Route configuration.
- Archive template.
- Single template.
- Permissions.
- SEO settings.
- Static generation rules.

## 5.5 Custom Fields

Field types:

- Text.
- Rich text.
- Number.
- Currency.
- Date.
- Boolean.
- Select.
- Multi-select.
- Media.
- URL.
- Repeater.
- Relationship.
- JSON.

Field definitions menggunakan validated schemas.

---

# 6. GUTENBERG-STYLE BLOCK EDITOR

## 6.1 Editor interface

Editor memiliki:

- Block inserter.
- Slash commands.
- Block toolbar.
- Document settings.
- Block inspector.
- List View.
- Drag-and-drop.
- Keyboard shortcuts.
- Undo/redo.
- Autosave.
- Responsive preview.
- Reusable patterns.

## 6.2 Core blocks

- Paragraph.
- Heading.
- Image.
- Gallery.
- Video.
- Audio.
- Quote.
- Pullquote.
- Code.
- List.
- Table.
- Columns.
- Group.
- Row.
- Stack.
- Cover.
- Buttons.
- Spacer.
- Separator.
- Embed.
- Navigation.
- Query Loop.
- Template Part.
- Search.
- Archive List.

## 6.3 AI blocks

Tambahkan:

- AI Generated Section.
- Data Grid.
- Data Table.
- Product Cards.
- Statistics.
- Chart.
- Directory.
- Dynamic Dataset Listing.
- Repeater.
- Generated Detail Page.

Semua block harus mengikuti tema aktif.

## 6.4 Editor data model

Konten disimpan sebagai structured JSON AST.

Raw HTML bukan sumber data utama.

Setiap block memiliki:

- Unique ID.
- Component type.
- Version.
- Props.
- Children.
- Data bindings.
- Responsive configuration.
- Validation metadata.

## 6.5 Revisions

Setiap save yang memenuhi kebijakan revision menghasilkan content revision.

Restore revision harus tersedia.

Autosave tidak boleh otomatis mempublikasikan konten.

---

# 7. SVELTE THEME ENGINE

## 7.1 Theme principles

Tema menentukan visual website.

AI tidak menentukan style bebas ketika membuat halaman dalam standard generation mode.

Tema menjadi sumber utama:

- Typography.
- Colors.
- Spacing.
- Radius.
- Borders.
- Shadows.
- Layout.
- Navigation.
- Footer.
- Responsive behavior.
- Component variants.

## 7.2 Theme directory

```text
themes/
  default/
    theme.json
    components/
    layouts/
    templates/
    patterns/
    assets/
    styles/
```

## 7.3 Theme manifest

```json
{
  "id": "zeropress-default",
  "name": "ZeroPress Default",
  "version": "1.0.0",
  "engine": "svelte",
  "components": [
    "Hero",
    "ProductCard",
    "ProductGrid",
    "DataTable",
    "FAQ"
  ],
  "layouts": [
    "default",
    "landing",
    "article"
  ]
}
```

Manifest harus memiliki JSON schema version dan compatibility metadata.

## 7.4 Component contracts

Semua tema mengimplementasikan core component contracts.

Misalnya `ProductCard` menerima:

- Title.
- Description.
- Price.
- Image.
- Category.
- URL.
- Badge.

Tema boleh mempunyai visual berbeda tanpa mengubah kontrak data.

## 7.5 Full Site Editing

Admin dapat mengubah:

- Header.
- Footer.
- Global Styles.
- Navigation.
- Templates.
- Template Parts.
- Block Patterns.

## 7.6 Theme switching

Saat mengganti tema:

1. Validasi kompatibilitas.
2. Generate preview.
3. Periksa komponen yang hilang.
4. Tawarkan fallback yang aman.
5. Minta approval.
6. Jalankan full rebuild.

Konten tidak boleh dihapus ketika tema berubah.

---

# 8. NATIVE AI SYSTEM

## 8.1 AI inside CMS

AI Studio merupakan fitur native ZeroPress.

AI harus tersedia pada:

- Post editor.
- Page editor.
- Site editor.
- Theme settings.
- Media library.
- Dataset manager.

AI tidak menggunakan aplikasi dashboard eksternal.

## 8.2 AI providers

Dukungan:

- Anthropic Claude API.
- OpenAI API.
- OpenAI Codex SDK.
- Custom OpenAI-compatible API.
- Ollama.
- vLLM.
- Custom adapter SDK.

Setiap provider memiliki:

- API configuration.
- Model selection.
- Credential management.
- Capability registry.
- Rate limits.
- Token usage.
- Budget control.
- Error handling.

## 8.3 Provider capabilities

Sistem harus mencatat apakah model mendukung:

- Text generation.
- Structured output.
- Tool calling.
- Image understanding.
- Streaming.
- Coding tasks.

Fitur yang tidak didukung provider harus dinonaktifkan atau menggunakan fallback tervalidasi.

## 8.4 AI Page Builder

Workflow:

1. Admin membuka Pages.
2. Klik Add New.
3. Pilih Build with AI.
4. Masukkan prompt.
5. Upload dataset opsional.
6. AI membaca konteks tema aktif.
7. AI menghasilkan Page Definition.
8. Validasi komponen dan props.
9. Render preview Svelte.
10. Admin dapat mengubah desain menggunakan prompt.
11. Admin menyetujui hasil.
12. Page revision disimpan.
13. Publish memicu static