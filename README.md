# ZeroPress

Fitur Theme Engine self-hosted gratis dan CLI native dijelaskan di
[cakupan P1/P2](docs/theme-p1-p2.md). Marketplace dan lisensi premium tidak disertakan.

CMS self-hosted dengan admin Svelte 5/SvelteKit, NestJS + Fastify, SQLite + Drizzle, dan situs publik statis. Fondasi CMS mengikuti `zeropress.md`; Theme Engine mengikuti cakupan declarative MVP (P0) di `PRD-THEME-ENGINE.md`. Panduan paket, editor, publikasi dan API ada di [Theme Engine](docs/theme-engine.md), dengan bukti pemeriksaan di [QA Theme Engine](docs/theme-engine-qa.md).

## Antarmuka admin

Admin memakai identitas editorial ZeroPress: sidebar terang, latar ivory, aksen terracotta, tabel yang lebih lapang, serta dashboard dengan ringkasan situs, dokumen terbaru dan Quick Draft. Editor memakai kanvas kertas dan judul serif, dengan inserter, List View/Outline, pengaturan Post/Block, toolbar kontekstual, code editor HTML, revisi, preview perangkat dan pemeriksaan sebelum publish. Quick Edit inline, submenu, Screen Options, media library dan seluruh alur yang sudah ada tetap tersedia. Preferensi tampilan disimpan di browser; konten tetap di SQLite.

Editor memakai Tiptap/ProseMirror dan kontrak blok ZeroPress. Konten lama, beberapa bagian RichText, urutan blok, binding dataset, serta custom fields tetap dipertahankan. Arah visual tercatat di [DESIGN.md](DESIGN.md), dan cakupan pemeriksaan di [laporan QA admin](docs/admin-ui-qa.md).

## Menjalankan lokal

Gunakan Node.js 24 LTS.

```sh
npm install
npm run dev
```

- Admin: **http://localhost:5173**
- Situs publik: **http://localhost:4173**
- OpenAPI / Swagger: **http://localhost:4000/api/docs**

Buka admin dan buat akun pertama. Tidak ada password bawaan. Pilih sample stories untuk mencoba workspace yang sudah berisi beberapa artikel, halaman About, kategori, dan ilustrasi lokal. Klik **Publishing → Build & deploy** untuk menerbitkan konten sample. Draft tidak masuk ke situs publik.

Konfigurasi opsional: salin `.env.example` menjadi `.env`. Data disimpan di `.data/`, tidak di localStorage. Tanpa Redis, worker lokal menggunakan outbox SQLite. Mode ini untuk pengembangan; Docker memakai BullMQ + Redis. Script pengembangan menjalankan API, admin, worker, dan server berkas publik sekaligus. Hentikan dengan Ctrl+C. Perubahan frontend memakai HMR; restart untuk perubahan backend.

## Docker Compose

```sh
docker compose up --build -d
```

Admin: `http://localhost:8080`. Publik: `http://localhost:8081`. Buat admin lalu jalankan build pertama dari Publishing. Jalankan tepat **satu** instance worker per instalasi; direktori kerja build dipakai bersama.

API dan worker berbagi volume SQLite/media dan volume release. Server publik Node hanya menerima volume release **read-only**, tanpa database, Redis, session atau API key. Server ini menangani redirect HTTP dan 404 kustom. Deployment mengganti symlink `releases/current` dengan rename atomik pada Linux. Server lokal Windows menggunakan pointer JSON yang juga diganti secara atomik. Caddy tetap menjadi gateway admin.

Untuk domain production, pasang TLS pada reverse proxy dan set `ADMIN_ORIGIN`, `PUBLIC_URL`, serta `COOKIE_SECURE=true`. Origin admin harus sama dengan alamat yang dibuka pengguna. API dan Redis tidak diekspos sebagai port publik dalam Compose. Origin publik dipisah dari admin.

## Yang dapat digunakan

| Area PRD          | Implementasi                                                                                                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard         | Sidebar, topbar, pencarian Ctrl+K, statistik aktual, aktivitas, status situs, screen options, layout mobile                                                                                                                  |
| Akun              | Setup sekali, login/logout, session server-side 7 hari, cookie HttpOnly/SameSite, Argon2id, CSRF, pembatasan login, peran administrator/designer/editor/author/contributor, izin kepemilikan konten                          |
| Posts dan pages   | CRUD, draft, pending review, publikasi, jadwal, trash/restore, delete permanen, quick edit, bulk action, pencarian, filter, pagination                                                                                       |
| Custom Post Types | Builder dari dashboard, sidebar otomatis, peran yang diizinkan, route prefix, archive grid/list, template entry, pengaturan SEO dan aturan publikasi                                                                         |
| Custom Fields     | 13 tipe field, required saat publikasi, field privat, repeater sampai dua tingkat, rich text terstruktur, media, pilihan, JSON dan relationship                                                                              |
| Metadata dokumen  | Permalink unik, kategori/tag, excerpt, featured image, author, parent page, title/description SEO, version number                                                                                                            |
| Editor            | Tiptap/ProseMirror, format dasar, link, gambar, undo/redo, inserter, blok terstruktur, urutan blok, inspector, responsive preview                                                                                            |
| Revisi            | Riwayat simpan, restore sebagai draft, autosave terpisah setiap 15 detik pada dokumen tersimpan, deteksi konflik versi                                                                                                       |
| Media             | Upload raster, validasi isi file, batas ukuran/piksel, rotasi, resize, konversi WebP, alt text, grid/list, pencarian, perlindungan file yang masih direferensikan                                                            |
| Dataset           | CSV/JSON/XLSX, versi dan refresh, persetujuan kolom publik/AI, preview tabel, batas ukuran/dekompresi, binding tabel/kartu/chart                                                                                             |
| AI Studio         | OpenAI, Claude, Codex Responses API, Gemini, Ollama dan endpoint kompatibel; structured output/fallback, pemulihan JSON, retry terbatas, konteks tema, dataset dinamis dan diagnostics development                           |
| Validasi AI       | Zod ketat, binding kolom yang disetujui, markup HTML/Svelte/CSS custom melalui compiler terpisah dan AST aman; script/import model tidak dieksekusi                                                                          |
| Tema              | Studio, Evergreen, The Editorial dan After Hours, ZIP deklaratif tervalidasi, versi immutable, compatibility report, Site Editor, token, template/parts/patterns/widgets, menu bertingkat, preview privat, update dan export |
| Publikasi         | Snapshot konsisten dalam transaksi + outbox, antrean BullMQ/Redis, build SvelteKit adapter-static, validasi artefak, log, release berversi, rollback                                                                         |
| Publik            | HTML lengkap, CSS responsif, media/assets milik release, tanpa backend saat dibaca; JavaScript core hanya untuk blok interaktif yang digunakan                                                                               |
| SEO               | Canonical, OpenGraph/Twitter, JSON-LD, breadcrumb, sitemap, RSS, robots, pagination, redirect 301/302 dan 404 dengan status HTTP                                                                                             |
| Tools             | Export/import konten dan definisi tipe sebagai draft, backup ZIP instalasi konsisten, restore ke direktori baru, integritas, API docs                                                                                        |
| Kontrak developer | JSON Schema manifest/config/template/block, tipe TypeScript bersama dan perintah membuat ZIP tema resmi                                                                                                                      |

## Batas implementasi terhadap PRD penuh

Ini rilis awal yang menjalankan alur inti, belum seluruh parity WordPress versi 2.0. Yang belum tersedia:

- Custom taxonomy, seluruh blok Gutenberg, slash command dan detail route otomatis per baris dataset.
- Tema executable Svelte/JS, custom hooks, child themes, registry jarak jauh, marketplace, signing dan CLI/SDK ekosistem. Upload ZIP hanya menerima tema deklaratif; kode pihak ketiga ditolak.
- Revision-history UI Site Editor, block locking, AI inline/template/pattern generation, editor custom CSS dan build incremental. API revisi dasar dan style variations sudah tersedia; build P0 memakai full build.
- Instalasi/eksekusi plugin pihak ketiga, marketplace, SDK adapter AI kustom, Codex SDK, streaming/tool calling/vision, AI code tasks. Menu Plugins menjelaskan modul bawaan; tidak mensimulasikan instalasi plugin.
- Form komentar publik. Tabel/moderasi komentar tersedia; pengunjung belum dapat mengirim komentar melalui situs statis.
- Edit/hapus akun dan peran kustom, reset password melalui email, migrasi WordPress XML, remote deployment/object storage, jadwal backup dan retensi otomatis.
- Upload media dan impor dataset saat ini diproses di API dengan batas ukuran, belum dialihkan ke worker. Build, jadwal publikasi, dan AI diproses worker.
- Import JSON mencakup **konten dan definisi tipe**. Pemulihan instalasi lengkap memakai backup ZIP dan perintah restore terpisah.

Tidak ada angka trafik, skor Lighthouse, atau status koneksi provider yang dibuat-buat. Statistik dashboard berasal dari database; skor SEO hanya menghitung kesiapan metadata.

## Custom Post Types dan Custom Fields

Buka **Content types → Create content type** sebagai administrator. Isi nama, key permanen, field, pengaturan public pages, dan peran yang diizinkan. Setelah disimpan, jenis konten muncul di sidebar dan memakai alur draft, revisi, autosave, preview, jadwal, serta publikasi yang sama dengan artikel.

Tipe field: Text, Rich text, Number, Currency, Date, Boolean, Select, Multi-select, Media, URL, Repeater, Relationship dan JSON. Repeater mendukung dua tingkat nesting dan maksimal 50 baris per repeater. Field wajib boleh belum lengkap pada draft, tetapi harus valid sebelum pending review, publikasi, atau penjadwalan. Rich text disimpan sebagai ProseMirror JSON, dan input JSON yang belum valid menghentikan penyimpanan dari editor.

Contoh: jenis `product` dengan prefix `products` menghasilkan archive `/products/` dan detail `/products/nama-produk/`. Archive dan detail merupakan HTML statis. Gunakan **Appearance → Menus** untuk menambahkan link koleksi ke menu publik. Prefix harus unik dan tidak boleh memakai permalink post/page yang sudah ada. Permalink entry tetap unik di seluruh instalasi.

Nonaktifkan **Generate public pages** untuk jenis yang hanya digunakan dalam workspace. Field tanpa **Show on public pages** dikeluarkan secara rekursif dari snapshot, HTML, dan artefak release; nilai aslinya tetap tersimpan di database dan revisi. Relationship ke entry draft atau tipe workspace-only tidak disertakan dalam snapshot publik. Field media publik mengikuti mekanisme penyalinan media ke release, sedangkan media privat tidak ikut disalin melalui field itu.

Perubahan field diperiksa terhadap semua entry tersimpan. Penghapusan field yang masih memiliki nilai, perubahan tipe yang tidak cocok, dan penghapusan content type yang masih mempunyai entry atau direferensikan tipe lain akan ditolak. Perubahan nama dan layout tidak menghapus nilai. Menambah required field baru pada jenis yang sudah berisi konten dapat ditolak; tambahkan sebagai optional, lengkapi entry, lalu aktifkan required. Perubahan slug konten terpublikasi membuat redirect 301; perubahan prefix koleksi memerlukan aturan redirect di **SEO**.

Definisi tipe disimpan di tabel SQLite `options` yang sudah ada, dengan versi untuk mendeteksi konflik edit. Instalasi sebelumnya tetap dapat membaca posts/pages tanpa migrasi data manual. Export menyertakan definisi tipe. Import mempertahankan content type dan custom field, memberi ID baru pada entry, serta menghubungkan ulang parent/relationship di dalam batch. Definisi yang bertabrakan atau permalink duplikat membatalkan seluruh transaksi. Media dan dataset yang dirujuk perlu sudah tersedia di instalasi tujuan.

## AI dan dataset

Buka **AI Studio → Providers**, pilih provider, base URL (termasuk `/v1` jika diperlukan), dan model yang tersedia pada akun/server Anda. Nama model pada form hanya nilai awal dan dapat diubah. Ollama menggunakan endpoint OpenAI-compatible (`http://localhost:11434/v1`). Di Docker, `localhost` menunjuk container sendiri; gunakan alamat layanan atau host yang sesuai.

API key dienkripsi AES-256-GCM. Kunci enkripsi berasal dari `AI_SECRET_KEY` (64 karakter hex) atau `.data/ai.key` yang dibuat lokal. Kunci tidak dikembalikan API. Mengubah endpoint/provider tidak meneruskan kredensial provider lama. Endpoint AI hanya dapat diubah administrator karena mendukung akses jaringan lokal untuk model self-hosted.

Generasi hanya menghasilkan Page Definition tervalidasi. Worker tidak menulis konten live. Pengguna meninjau hasil lalu menekan **Approve & save draft**. Publikasi tetap tindakan terpisah. Provider tanpa laporan penggunaan dicatat dengan estimasi konservatif 6.000 token. Budget token internal bukan pengganti batas tagihan di provider.

Pemulihan format dan retry dilakukan otomatis, maksimal tiga request provider. Halaman dataset memakai binding tersimpan dengan search/sort/pagination. Layout HTML/CSS dan subset Svelte dapat dibuat sebagai `core/custom`, dengan script, import dan ekspresi executable ditolak. [Panduan serta batas AI native](docs/ai-native-hardening.md) menjelaskan provider, compiler, diagnostics dan pengujian.

CSV menggunakan baris pertama sebagai header. JSON berupa array object. XLSX membaca worksheet pertama dengan baris pertama sebagai header. Maksimum 10.000 baris, 100 kolom, dan 5 MB data terurai. Dataset baru tidak memiliki kolom publik atau AI. Administrator menyetujui kolom melalui **Datasets**; Page Builder hanya boleh memakai kolom yang disetujui **keduanya**, agar data privat tidak disalin ke halaman. Refresh mempertahankan persetujuan kolom yang masih ada; kolom baru tetap privat. Dataset lama mempertahankan kolom publik sebelumnya saat migrasi, dengan izin AI kosong.

## Backup dan pemulihan

**Tools → Download site backup** menghasilkan ZIP berisi snapshot SQLite konsisten, media, paket tema, release siap pakai, snapshot build, pointer publik dan kunci enkripsi AI. Backup berisi akun, password hash serta bahan pemulihan kredensial; simpan privat. Batas portable: 240 MB sebelum kompresi, maksimum 100 MB per file dan 20.000 entri arsip. Instalasi lebih besar perlu filesystem snapshot dengan SQLite online backup.

```sh
npm run restore -- path/to/backup.zip .data-restored
```

Tujuan harus direktori baru yang belum ada. Restore memeriksa checksum, integritas database, tema dan release sebelum menulis tujuan; session dan tiket preview lama dicabut. Hentikan API/worker sebelum mengganti `DATA_DIR` ke hasil restore dan jalankan kembali. Konfigurasi domain, reverse proxy dan environment deployment dipulihkan terpisah. Jika memakai `AI_SECRET_KEY`, gunakan kunci yang sesuai backup.

Rollback hanya mengganti release publik. Konten, dataset, dan pengaturan di CMS tidak di-rollback; build selanjutnya memakai keadaan CMS terbaru. Tidak ada penghapusan release otomatis pada rilis ini.

## Struktur proyek

```text
apps/api/          NestJS, auth, SQLite/Drizzle, REST API, worker, publishing
apps/admin/        SvelteKit admin, Tiptap, dashboard, AI Studio
apps/public/       SvelteKit adapter-static, route dari snapshot
packages/shared/   Zod contracts, component renderer bersama, SDK manifest
themes/            Petunjuk sumber dan pembuatan ZIP tema resmi
scripts/           Peluncur dev, server statis, packaging tema dan restore
tests/             Tes kontrak, API, dan workflow browser
```

## Pemeriksaan

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Tes browser memakai database tersendiri di `.data/e2e-*` dan port 4100/5180/4180. Screenshot QA disimpan di `.data/qa-*.png`. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` dapat diisi path browser Chromium lokal untuk memakai instalasi yang sudah tersedia. Tes API memakai direktori temporer tersendiri.

Admin menyediakan light/dark mode melalui tombol matahari/bulan di toolbar atau opsi editor. Pilihan tersimpan di browser; kunjungan pertama mengikuti tema sistem. Sidebar desktop memakai menu yang lebih rapat dan submenu di samping. Pada layar pendek, navigasi tetap dapat digulir tanpa scrollbar terlihat. [Catatan QA antarmuka](docs/admin-ui-qa.md) mencakup kedua mode dan pemeriksaan mobile.

| Workflow ekuivalen WordPress                            | Pemeriksaan                                                                                                |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Setup admin → login → logout                            | API test dan browser onboarding                                                                            |
| New post → save draft → preview → publish               | Browser workflow dan pengecekan HTML statis                                                                |
| Buat content type → tambah field → draft → publish      | Browser Products dengan currency, repeater, JSON, validasi required, dan field privat                      |
| Ubah schema, izin per jenis konten, import relationship | Tes API dan lifecycle schema; perubahan tidak kompatibel ditolak dan ID relasi dipetakan ulang             |
| Archive dan detail custom type                          | Build HTML nyata memeriksa nested routes, canonical, sitemap, tautan relationship dan absennya data privat |
| Version conflict, autosave, revisi → restore            | API test, memastikan autosave tidak mengubah konten utama                                                  |
| Contributor mengedit/publish konten orang lain          | API test untuk respons 403 dan isolasi overview                                                            |
| Import → draft, duplicate permalink → rollback          | API test untuk transaksi tanpa hasil parsial                                                               |
| Media/dataset menjadi konten                            | Tes parser CSV/JSON/XLSX dan browser dataset import                                                        |
| Navigasi dashboard dan mobile                           | Browser untuk semua halaman admin dan overflow mobile                                                      |
| Backup konsisten                                        | API test memeriksa signature SQLite                                                                        |

AI diuji dengan provider HTTP lokal tiruan, termasuk validasi output, enkripsi kredensial, budget, dan approval menjadi draft. Tes release membangun HTML nyata, menguji kegagalan build, rollback, isolasi media, serta jadwal publikasi. Docker/Redis dan provider AI berbayar perlu diuji di lingkungan deployment sebenarnya; tidak tersedia pada mesin pengembangan ini.
