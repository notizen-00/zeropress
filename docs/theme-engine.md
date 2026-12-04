# Theme Engine

Implementasi mencakup declarative MVP (P0) dan fitur P1/P2 self-hosted pada
[PRD](../PRD-THEME-ENGINE.md). Cakupan dan gate yang tersisa dicatat di
[P1/P2](theme-p1-p2.md). Tema menyimpan presentasi; artikel, halaman, custom
post types, media, permalink dan metadata SEO tetap milik CMS. Pergantian tema
menghasilkan candidate release sebelum mengganti situs publik.

Kode tetap memakai npm workspaces dan `node:test` yang sudah digunakan proyek.
Renderer memakai Svelte 5/SvelteKit, kontrak Zod/JSON Schema, SQLite WAL dan
BullMQ/Redis. Tanpa Redis, worker native memakai outbox SQLite. Build dapat
memakai ulang HTML berdasarkan dependensi route. Tidak ada eksekusi JS/Svelte,
hooks atau dependency dari ZIP tema.

## Menggunakan tema

1. Jalankan `npm run dev`, buat akun pertama, lalu buka **Appearance → Themes**.
2. Lima tema tersedia: ZeroPress Studio, Evergreen, The Editorial, After Hours dan MaterialYou.
   Instalasi baru memakai Studio; migrasi mempertahankan konten dan pilihan lama.
3. **Add theme ZIP** menerima ZIP. Instalasi memvalidasi paket, menyimpan versi
   immutable dan tidak langsung mengaktifkannya. Paket tanpa screenshot menampilkan
   contoh tipografi dengan nama/tagline situs, bukan gambar situs yang direkayasa.
4. **Details & activate** menampilkan versi, checksum, compatibility report dan
   template hasil resolusi per route. **Preview selected version** meninjau versi
   tertentu. **Upload update** menambah versi; tidak menimpa versi sebelumnya.
5. **Customize** menyimpan warna, font, ukuran, spacing, radius, layout, logo,
   variasi dan homepage sebagai draft. **Edit** membuka Site Editor.
6. **Publish theme** atau **Activate theme** membuat build. Situs lama tetap
   disajikan sampai candidate lolos validasi. Log, status, pembatalan dan retry
   tersedia. Retry membuat snapshot baru dari keadaan CMS terbaru.

Site Editor menyediakan **Full screen** dan **Exit full screen**. Escape juga
mengembalikan tampilan biasa saat fokus berada dalam preview. Draft tetap berada
di editor yang sama. Toolbar tetap terlihat sementara daftar blok, properties
dan halaman preview memakai area scroll masing-masing. Pada editor sempit,
pilih **Block list**, **Website preview** atau **Block properties**; tombol
**Editor tools** membuka inserter actions, undo/redo dan pilihan preview.

Preview memakai renderer situs publik, termasuk gambar upload, gambar rich text
dan aset paket tema. Aset tiket preview dapat dimuat dari iframe terisolasi;
aksesnya tetap diperiksa terhadap sesi, masa berlaku tiket dan referensi snapshot.
Scroll preview dipertahankan ketika draft berubah. Editor konten menyediakan
tombol fullscreen di toolbar desktop dan melalui **Options → Fullscreen mode**
pada layar kecil. Tinggi preview mengikuti ruang dialog.

Saat paket baru mengubah dokumen yang mempunyai override, pengguna harus memilih
**Keep existing overrides** atau **Reset conflicting overrides**. Reset hanya
menghapus override yang bentrok. Template kustom yang tidak bentrok, token dan
konten tetap disimpan. Tema aktif, bawaan atau direferensikan release tidak dapat
dihapus. Versi/release belum mempunyai garbage collection otomatis.

## Site Editor

**Appearance → Editor** mengedit templates dan template parts. **Patterns**
mengelola pola; **Widgets** menyimpan blok pada widget area; **Menus** mengelola
navigasi bertingkat dan pemetaan lokasi primary/footer/mobile.

- Pilih dokumen, cari blok di inserter, lalu ubah props dan token style di inspector.
- Drag/drop mengurutkan blok atau memasukkannya ke container. Move up/down dan
  Move into menyediakan alternatif tanpa drag. Struktur bersarang tervalidasi.
- Copy/paste/duplicate membuat ID baru; delete menghapus blok yang dipilih.
  Undo/redo menyimpan 50 perubahan sesi. Draft autosave setelah jeda 1,2 detik.
- Pattern biasa disalin saat dimasukkan. **Synced pattern** dimasukkan sebagai
  referensi, sehingga edit berikutnya berlaku pada semua pemakai referensi itu.
- New membuat dokumen kustom. Reset menghapus override untuk kembali ke paket;
  dokumen yang hanya ada sebagai override dapat dihapus.
- Preview menampilkan viewport logis desktop 1200px, tablet 768px atau mobile
  390px, diskalakan agar muat di kanvas. Pilih halaman untuk melihat konten nyata;
  **Edit page content** membuka editor konten yang sudah ada.
- Save draft tidak mengganti situs publik. Hanya administrator dapat menerbitkan
  perubahan tema. Konflik revision mengharuskan reload; tidak menimpa edit lain.

Token diwariskan dari core, theme, variation dan user override; template style
serta block style diterapkan lebih dekat ke blok. Template resolver menangani
front-page/home, single berdasarkan post type/slug, custom template, page,
taxonomy, author, archive, search dan 404, dengan fallback ke index.

Blok inti mencakup container/columns, teks/media, identitas situs, navigation,
query/post loops, search/pagination, parts/patterns/widgets, konten dinamis dan
dataset. Tabel, kartu, filter, chart, pricing, FAQ, tabs dan carousel memakai schema
props ketat. Chart memakai meter dan tabel yang dapat dibaca tanpa JavaScript.
Konten lama tetap dirender oleh renderer kompatibilitas yang sudah ada.

## Membuat paket deklaratif

Sumber dan kontrak setiap tema resmi ada di folder masing-masing di
[`themes/`](../themes/README.md), termasuk manifest, config, template, part,
pattern, variasi, locale dan stylesheet. Schema umum berada di Theme SDK.
Buat ZIP referensi yang sudah divalidasi:

```sh
npm run theme:package -- zeropress-studio .data/studio.zip
npm run theme:contracts
```

Perintah packaging tidak menimpa file tujuan. Ekstrak salinan ZIP untuk membuat
tema sendiri, ubah ID/nama/versi manifest, sesuaikan JSON lalu ZIP kembali. Jangan
menggunakan ID dan versi resmi untuk byte paket yang berbeda.

```text
manifest.json               wajib, schemaVersion 1 dan Theme API 1
theme.json                  wajib, design tokens dan component styles
templates/index.json        wajib, fallback renderer
templates/*.json            template hierarchy dan custom templates
parts/*.json                header, footer, sidebar atau bagian kustom
patterns/*.json             block patterns, opsional synced
styles/*.json               style variations
assets/css/*.css            CSS visual dan animasi, selector di bawah .zp-site
src/theme.css               sumber Tailwind opsional; dikompilasi CLI sebelum ZIP
assets/images/*             raster WebP/PNG/JPEG/AVIF tervalidasi
assets/fonts/*.woff2        font lokal, signature WOFF2 diperiksa
screenshot.webp             opsional pada upload lokal
locales/<language>.json     kamus teks tema; bukan terjemahan konten/routing
README.md, LICENSE          opsional
```

Manifest, config, template dan block JSON Schema tersedia di `packages/theme-sdk/schemas/`.
`packages/theme-sdk/src/contracts.ts` mengekspor schema dan tipe kontraknya.
`shared/src/theme.ts` hanya ekspor kompatibilitas. Screenshot diperlukan sebelum distribusi
registry; registry jarak jauh belum tersedia. Starter templates/patterns memakai
struktur contoh tanpa klaim pelanggan atau statistik. Sebagian template memakai
layout dasar bersama; isi dan tautan starter harus disesuaikan sebelum publish.

## Validasi dan preview

ZIP diterima di quarantine sebelum dipindah ke direktori versi. Batas paket:
10 MB arsip, 20 MB hasil dekompresi, 2 MB per file, 256 file. Rasio dekompresi di
atas 100 untuk file lebih dari 100 KB ditolak. Nama path, CRC, ukuran, duplicate
entries, traversal, symlink/special files dan format nyata asset diperiksa.
JSON memakai schema ketat, referensi tidak boleh bersiklus, tree maksimal 12
tingkat dan 500 node. Sebelum render, perluasan pattern/query/content dibatasi
10.000 blok, kedalaman 24 dan 10 juta karakter props/data per halaman. Biaya
dataset dihitung konservatif dari semua baris publik pada setiap pemakaian.
CSS mendukung animation/keyframes, transform, transition, filters, container queries,
cascade layers dan local asset URL; batas 500 KB/5.000 rule. CSS tetap scoped ke
`.zp-site`, tanpa import/URL eksternal atau nilai executable. Tailwind dikompilasi
CLI dari `src/theme.css`; utility baru setelah instalasi memerlukan paket ulang.
HTML/SVG sebagai file executable, JavaScript, Svelte, hooks dan dependency ditolak.
Mengubah byte versi yang sudah terpasang ditolak meskipun nama/versinya sama.

Preview memakai tiket acak 256 bit yang disimpan sebagai hash, berlaku 5 menit
dan terikat ke session serta izin pengguna yang masih aktif. Response `no-store`
dan `noindex`; logout atau perubahan izin mencabut akses. Admin merender hasil
di iframe `sandbox="allow-scripts"` tanpa same-origin, dengan CSP. Script core
tertentu memungkinkan tabs/filter/search dan navigasi preview; kode tema tidak
dijalankan. Preview bukan jalur untuk memublikasikan draft atau membaca data privat.

## Dataset dan AI Page Builder

Upload CSV/JSON/XLSX membuat versi dataset. Refresh memakai expected version dan
mempertahankan izin kolom yang masih ada. Kolom baru privat. Parsing dibatasi
10.000 baris, 100 kolom dan 5 MB data terurai; XLSX melewati pemeriksaan ZIP sebelum
ExcelJS. Dataset yang dipakai situs memicu full rebuild setelah refresh/perubahan
kebijakan; perubahan yang membuat binding tidak valid ditolak dalam transaksi.

Administrator memilih **Public** dan **AI** per kolom. Page Builder hanya boleh
mengirim irisan kedua izin tersebut, termasuk untuk administrator, karena hasil
AI bisa menjadi teks halaman. Author hanya menerima proyeksi kolom publik dan
tidak dapat mengelola kredensial. Snapshot publik hanya memuat kolom yang disetujui.

AI menerima manifest/token/schema blok/pattern tema aktif dan maksimal tiga baris
sampel dari kolom yang dipilih, dibatasi 4 KB. Isi sel diperlakukan sebagai data
tak tepercaya. Worker memeriksa pengguna, versi dataset dan izin kolom sebelum/
sesudah request. Revisi tema diperiksa saat mulai dan ketika hasil disetujui.
Output harus JSON dengan props/URL tervalidasi. Layout custom dapat memakai
HTML/CSS dan subset Svelte yang dikompilasi menjadi markup tervalidasi;
lihat [AI native hardening](ai-native-hardening.md).
Tidak ada tool untuk menulis file atau publish. **Approve & save draft** menyimpan
hasil sebagai draft milik peminta. Publish tetap tindakan terpisah.

Provider: OpenAI, Anthropic, Gemini, Ollama dan endpoint OpenAI-compatible.
Gemini memakai [endpoint kompatibilitas resmi](https://ai.google.dev/gemini-api/docs/openai);
isi model yang tersedia pada akun. Kredensial tetap administrator-only dan
dienkripsi dengan AES-256-GCM. Endpoint self-hosted diatur administrator.

## Publikasi dan pemulihan

Snapshot publik memuat konten terpublikasi, public custom fields, dataset yang
disetujui, menu, tema/override dan metadata routing. Builder hanya memakai renderer
tepercaya, snapshot dan asset tervalidasi dalam workspace temporer, dengan
environment allowlist, timeout dan log terbatas. Build tidak menjalankan input
executable dari paket atau mewarisi API key provider. Ini bukan sandbox untuk
menjalankan executable themes; jenis paket itu tetap ditolak.

Release mempunyai ID, build revision, checksum dan sumber snapshot. Sebelum
publikasi, worker memvalidasi HTML, route, canonical, sitemap dan 404, lalu
memeriksa kembali revision/source hash dan izin aktor. Logical publish lock dan
fence mencegah candidate lama menimpa publikasi baru. SQLite transaction/outbox
dan publish intent merekonsiliasi crash antara pointer filesystem dan database.
Recovery startup juga menangani worker build yang sudah mati.

`current.json` merupakan pointer atomik Windows. Linux memakai symlink atomik
`releases/current` dan mencatat JSON kompatibilitas. Jalankan satu worker per
instalasi. Jangan mengedit direktori versi/release secara manual.

Rollback memilih release yang sudah siap tanpa menghapus draft atau mengubah
konten CMS. Public theme context mengikuti release yang ditunjuk, termasuk
sesudah rollback. Build konten berikutnya memakai tema publik tersebut; perubahan
draft tema tetap memerlukan Publish theme.

Server statis membaca release tanpa API, SQLite, Redis atau provider AI. SEO
dimiliki core: title/description/canonical, OpenGraph/Twitter, JSON-LD, breadcrumb,
sitemap, robots dan RSS. Search/filter/tabs memakai script core hanya bila perlu;
halaman sederhana tetap HTML tanpa script executable. Pagination memiliki URL.
Redirect manager menghasilkan aturan 301/302 yang diterapkan server native dan
container publik; hosting lain harus menerapkan `redirects.json` sendiri. 404
kustom dikembalikan dengan status 404. Perubahan tema tidak mengganti permalink.

**Tools → Download site backup** dan `npm run restore -- backup.zip NEW_DIRECTORY`
memulihkan SQLite, media, immutable theme packages, ready releases, snapshots,
pointer dan kunci AI. Tujuan harus belum ada. Checksum, referensi dan integritas
database diperiksa sebelum commit tujuan; semua session/preview lama dicabut.
Lihat [batas dan langkah restore](../README.md#backup-dan-pemulihan).

## API dan izin

Endpoint JSON `/api/v1` memakai `{ success: true, data }`; error memakai
`{ success: false, error }`. ZIP/media/CSS/SSE memakai content type masing-masing.
Session dan CSRF header diperlukan pada mutasi. API lama tetap tersedia untuk
fitur CMS yang sudah ada; OpenAPI berada di `/api/docs`.

| Area      | Endpoint utama di `/api/v1`                                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tema      | `GET themes`, `GET themes/active`, `GET themes/:id`, `POST themes/install`, `POST themes/:id/update`, `DELETE themes/:id`                                         |
| Lifecycle | `GET themes/:id/versions`, `GET themes/:id/compatibility`, `POST themes/:id/validate`, `POST themes/:id/activate`, `GET themes/:id/export`                        |
| Draft     | `GET/PATCH themes/:id/settings`, `POST themes/:id/settings/reset`, `GET themes/:id/styles`, `POST themes/:id/styles/apply`                                        |
| Kontrak   | `GET themes/:id/blocks`, `GET themes/:id/patterns`, `GET themes/:id/files` (read-only)                                                                            |
| Dokumen   | `GET/POST templates`, `GET/PATCH/DELETE templates/:id`, `POST templates/:id/reset`; bentuk sama untuk `template-parts` dan `patterns`, dengan query `theme`       |
| Revisi    | `GET {templates,template-parts,patterns}/:id/revisions`, `POST {templates,template-parts,patterns}/:id/restore`                                                   |
| Menu      | `GET/POST navigations`, `GET/PATCH/DELETE navigations/:id`                                                                                                        |
| Preview   | `POST themes/:id/preview`, tiket via `/preview/:token` dan `GET previews/:token`                                                                                  |
| Dataset   | `GET datasets`, `POST datasets/upload`, `GET datasets/:id/schema`, `GET datasets/:id/preview`, `POST datasets/:id/refresh?version=N`, `PATCH datasets/:id/policy` |
| AI        | `GET ai/providers`, `POST ai/providers/test`, `GET ai/theme-context`, `POST ai/generate/page`                                                                     |
| Build     | `GET/POST builds`, `GET builds/:id`, `GET builds/:id/logs`, `GET builds/:id/events`, `POST builds/:id/cancel`, `POST builds/:id/retry`                            |
| Pemulihan | `GET releases`, `POST releases/:id/rollback`, `GET tools/backup`, `GET/PUT redirects`                                                                             |

Save memakai expected `revision`. Activate menerima `version`, `revision`,
`idempotencyKey`, serta `overridePolicy: keep | reset` jika bentrok dan mengembalikan
job/operation. Build events menyediakan SSE; UI memakai polling sebagai fallback.

| Tindakan                                         | Administrator | Designer | Editor | Author        |
| ------------------------------------------------ | ------------- | -------- | ------ | ------------- |
| Melihat tema                                     | Ya            | Ya       | Ya     | Tidak         |
| Instal/update/activate/delete/export ZIP         | Ya            | Export   | Tidak  | Tidak         |
| Styles/templates/parts/widgets/menu              | Ya            | Ya       | Tidak  | Tidak         |
| Patterns                                         | Ya            | Ya       | Ya     | Tidak         |
| AI Page Builder                                  | Ya            | Ya       | Ya     | Milik sendiri |
| Publish tema, rollback, izin dataset, kredensial | Ya            | Tidak    | Tidak  | Tidak         |

## Batas rilis

Executable themes/blocks/hooks dan custom namespace masih memerlukan isolation
gate. Marketplace serta lisensi premium dilewati atas arahan pemilik proyek.
Multilingual routing/hreflang belum aktif. Child themes, signing lokal, SDK/CLI,
revision history, inline AI, editor CSS terbatas dan incremental prerender
dijelaskan di [cakupan P1/P2](theme-p1-p2.md).
Target Lighthouse, Core Web Vitals dan WCAG menyeluruh memerlukan benchmark/audit
tersendiri. Hasil pengujian dan batas verifikasi dicatat di [QA](theme-engine-qa.md).
