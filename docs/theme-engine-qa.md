# Theme Engine: verifikasi

Cakupan: declarative MVP dan fitur [P1/P2 self-hosted](theme-p1-p2.md), mengacu pada
[PRD](../PRD-THEME-ENGINE.md#21-testing-requirements). Antarmuka mempertahankan arah di [DESIGN.md](../DESIGN.md):
ENERGY 2 / RHYTHM 2 / MOTION 1, kertas/charcoal, terracotta, system sans dan Georgia.
Pemeriksaan dilakukan pada Windows dengan Node 24.19.0 dan Chromium lokal melalui
Playwright. Semua tes memakai direktori data tersendiri, bukan database pengguna.

## Hasil pemeriksaan

| Pemeriksaan                                                               | Hasil                                                                                                                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `npm run check`                                                           | PASS, API TypeScript serta admin/public Svelte: 0 error, 0 warning                                                       |
| `npm test`                                                                | PASS, 28 tes; termasuk static build, lifecycle, parent pin, backup/restore, signature, consent AI, import dan CLI native |
| `node --import tsx --test tests/ai.test.ts tests/theme-contracts.test.ts` | PASS, 3 tes setelah penambahan kasus arsip berbahaya dan prompt injection                                                |
| `npm run test:browser`                                                    | PASS, 3 alur; CMS, admin UI, Theme Engine                                                                                |
| `npm run build`                                                           | PASS, API, admin adapter-node dan public adapter-static; dependency Zod mengeluarkan annotation warning dari Rollup      |
| Generator JSON Schema                                                     | PASS, `npm run theme:contracts`                                                                                          |
| Packaging resmi                                                           | PASS, ZIP Studio dan The Editorial 1.0.1 divalidasi melalui CLI lokal                                                    |
| Kontras palette terpilih                                                  | PASS, 13 pasangan, minimum 4,67:1; bukan audit seluruh kombinasi warna kustom                                            |

Tes menggunakan framework `node:test` yang sudah ada dan Playwright. Tidak
menambahkan Vitest atau mengganti package manager untuk menjalankan kontrak sama.

## Pemetaan acceptance PRD

| ID   | Bukti pemeriksaan                                                                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | `api.test.ts`, `theme-engine.test.ts` dan browser: ZIP valid terdaftar tanpa langsung aktif                                                                             |
| T-02 | Contract/API tests: CRC rusak, schema/props tidak valid dan format tak didukung ditolak                                                                                 |
| T-03 | Contract tests: traversal, symlink, jumlah entri dan ukuran hasil dekompresi ditolak; perluasan referensi/query dan pemakaian data berulang dibatasi sebelum SSR        |
| T-04 | Lifecycle dan browser: candidate membangun HTML nyata sebelum pointer berubah                                                                                           |
| T-05 | Checksum artefak rusak dan render pattern yang melampaui budget menggagalkan build; release lama tetap aktif                                                            |
| T-06 | Lifecycle: 1.0.0 tetap immutable saat update ke 1.1.0; explicit override policy, footer baru dan custom template yang dipertahankan                                     |
| T-07 | Lifecycle: delete tema aktif ditolak                                                                                                                                    |
| T-08 | `theme-inheritance.test.ts`, `theme-p1p2.test.ts`: siklus/semver, inheritance, aset parent, pin setelah update, penolakan delete, build dan backup/restore parent exact |
| T-09 | Lifecycle/browser: isi, slug, SEO title dan URL halaman dipertahankan saat berganti tema                                                                                |
| T-10 | Strict block schema/compatibility report menolak tipe atau props tak dikenal tanpa menghapus konten sumber                                                              |
| T-11 | Browser mengubah nested header lalu memeriksa HTML halaman; lifecycle memeriksa footer update. Full build memperbarui seluruh artefak route                             |
| T-12 | Refresh dataset membuat versi, mempertahankan policy, mengantrekan snapshot baru dan menampilkan nilai baru pada hasil build                                            |
| T-13 | Contract/AI tests: RawHTML, executable props dan URL berbahaya ditolak sebelum render                                                                                   |
| T-14 | Lifecycle: satu activation pending, idempotency key dan fence menolak candidate lama                                                                                    |
| T-15 | Fault injection: publish intent pending dan PID lock mati direkonsiliasi. Ini simulasi jurnal crash, bukan uji listrik mati di host produksi                            |
| T-16 | Lifecycle/browser: rollback mengganti release; draft styles dan dokumen tidak terhapus                                                                                  |
| T-17 | Mock provider menerima sel instruksi berbahaya; output RawHTML ditolak dan tabel konten tetap kosong. Model tidak mempunyai tool publikasi/filesystem                   |
| T-18 | API/lifecycle/browser: session/CSRF/role/tiket invalid ditolak, session dicabut membatalkan preview, iframe gagal membaca cookie parent                                 |
| T-19 | Host statis hasil restore dijalankan sebagai proses terpisah tanpa konfigurasi API/Redis; HTTP halaman, 301 dan 404 tetap berfungsi                                     |
| T-20 | ZIP penuh memulihkan SQLite, paket tema, releases dan pointer; restore CLI diuji; checksum rusak dan direktori tujuan yang sudah ada ditolak                            |
| T-21 | Konten diedit ketika build berjalan; source hash menolak aktivasi usang dan release sebelumnya tetap aktif                                                              |
| T-22 | Snapshot/HTML hanya mengandung kolom publik dan public custom fields; AI menolak kolom privat untuk admin maupun author                                                 |

## Alur browser dan visual

`tests/browser/theme-engine.spec.ts` menjalankan upload ZIP, detail/compatibility,
preview versi terpilih dalam dialog, sandbox cookie isolation, inserter,
nested drag/drop header, props inspector, undo/redo, autosave, save draft,
desktop/tablet/mobile preview, publish, tabs melalui mouse dan keyboard,
navigasi preview, global color draft dan rollback. Tes memeriksa status HTTP 404,
HTML publik dan tidak adanya `pageerror`.

Sesi editor terpisah memeriksa inserter, preview, save/reload, reset pattern ke
paket dan create/delete custom pattern tanpa izin design. Canvas memakai preview
konten, sedangkan PATCH pengaturan tema tetap ditolak dengan 403 dan tombol
Publish theme tidak tersedia. Reset memakai dokumen paket asli, terpisah dari
snapshot yang sudah mempunyai override.

`tests/browser/workflow.spec.ts` mencakup setup, editing/publish konten, dataset
approval, AI tiruan sampai draft, custom post type/fields, metadata dan HTML
statis. `admin-ui.spec.ts` mencakup navigasi, tema sistem/persistensi light/dark,
sidebar tanpa scrollbar terlihat, error/retry media dan release, serta layout
390px dan content preview 320px.

Artefak lokal berada di `.data/` dan tidak menjadi screenshot produk bawaan:

- `qa-theme-editor-desktop.png`, `qa-theme-editor-tablet.png`, `qa-theme-editor-mobile.png`.
- `qa-theme-editor-dark.png`, `qa-theme-editor-narrow-dark.png`.
- `qa-admin-appearance-mobile.png` dan screenshot admin yang sudah ada.

Iframe opaque yang diskalakan mempunyai perbedaan koordinat locator di Chromium/
Playwright. Klik mouse tabs diperiksa pada halaman publik; navigasi keyboard
diperiksa dalam preview. Tidak memakai forced click atau memanggil handler secara
langsung. Screenshot menunggu preview siap; frame pada halaman panjang digulir
ke viewport sebelum capture agar Chromium sudah mengecatnya.

Kontras diperiksa memakai
`.agents/skills/antislop-human/contrast-check.py`. Pasangan admin mencakup ink/muted
di paper/sidebar dan charcoal, serta teks tombol light/dark. Tema mencakup body,
aksen pada surface dan secondary After Hours. Aksen The Editorial pada krem
diperbaiki dari 4,34:1 menjadi 4,94:1 pada versi 1.0.1; versi terpasang 1.0.0 tidak
ditimpa. Warna override bebas perlu diperiksa kembali oleh pemilik tema.

## Delivery Gate antislop

Status berikut dibatasi pada interface Theme Engine yang ditambahkan dan jalur
yang diperiksa di atas. Ini bukan klaim sertifikasi aksesibilitas untuk semua
isi/tema pengguna.

- R-01 PASS: tidak menambahkan gradient atau glow.
- R-02 PASS: copy UI baru memakai kalimat langsung tanpa em dash.
- R-03 PASS: browser memeriksa document overflow pada 390px; inspector ditumpuk pada layar kecil.
- R-04 PASS: ikon fungsional memakai set proyek; tidak menambah ilustrasi AI.
- R-05 PASS: komposisi registry dan tree/canvas/inspector mengikuti tugas pengelolaan tema.
- R-06 PASS: system sans untuk kontrol, Georgia untuk identitas editorial; label sample membedakan fallback dari screenshot.
- R-07 PASS: tidak menambahkan background grid/dot/blueprint.
- R-08 PASS: penunjuk route di report menjelaskan resolusi template; tidak menambah panah dekoratif pada semua tombol.
- R-09 PASS: badge Active/Draft menunjukkan keadaan tersimpan.
- R-10 PASS: tidak menggunakan glassmorphism.
- R-11 PASS: tombol, bidang dan panel memakai radius proyek yang berbeda.
- R-12 PASS: shadow mengikuti dialog/modal proyek, bukan setiap blok editor.
- R-13 PASS: tidak menambahkan glow komponen.
- R-14 PASS: ukuran kartu registry konsisten untuk perbandingan paket; editor mempunyai hierarki panel yang berbeda.
- R-15 PASS: aksi bernama Save draft, Publish theme, Upload update dan Export ZIP.
- R-16 PASS: tidak menambahkan klaim pemasaran AI.
- R-17 PASS: hitungan tema, checksum, revision dan status berasal dari API/database.
- R-18 PASS: tidak menambahkan testimonial.
- R-19 PASS: tidak menambahkan animasi masuk; reduced motion proyek dipertahankan.
- R-20 PASS: identitas kertas/charcoal/terracotta dan kanvas serif mengikuti DESIGN.md.
- R-21 PASS: pilihan light/dark pengguna dipertahankan dan diuji lintas reload.
- R-22 PASS: tidak menambahkan ilustrasi generik.
- R-23 PASS: screenshot paket dipakai bila tersedia; fallback berlabel Typography sample.
- R-24 PASS: tautan Appearance menuju tab nyata; preview menavigasi route melalui tiket baru.
- R-25 PASS: 13 pasangan palette terpilih lolos normal text 4,5:1; warna kustom di luar bukti ini.
- R-26 PASS: aksi pengelolaan dan inspector terhubung ke handler/API; alur utama dijalankan browser, mutasi lifecycle diperiksa integration tests.
- R-27 PASS: loading/error preview, draft status, validation report dan log build ditampilkan; browser menguji error/retry pendukung.
- R-28 PASS: tidak menambahkan FAQ pemasaran; FAQ adalah blok kosong yang diisi pengguna.
- R-29 PASS: admin memakai palette proyek; palette publik terisolasi dari mode admin.
- R-30 PASS: layout mengikuti identitas ZeroPress yang sudah disetujui.
- R-31 PASS: alasan tipografi, panel editor dan preview tercatat di DESIGN.md.
- R-32 PASS: kontrol native, modal focus trap/Escape, alternatif move tanpa drag dan tabs keyboard tersedia; browser menjalankan fokus/keyboard.
- R-33 PASS: source diedit langsung; formatter hanya menjalankan Prettier.
- R-34 PASS: screenshot dan browser memeriksa admin light/dark; palette preview tetap milik tema publik.
- R-35 PASS: unit/integration/browser dijalankan; alur klik tersimpan dalam tests/browser dan hasil build dicatat di tabel pemeriksaan.
- R-36 PASS: tidak melaporkan skor Lighthouse, benchmark trafik atau sertifikasi keamanan yang belum diukur.
- R-37 PASS: arah dan dials memakai DESIGN.md yang sudah ada.
- R-38 PASS: starter patterns tidak mengisi pelanggan, testimonial atau statistik fiktif.
- R-39 PASS: label native, focus style, disabled state, landmark renderer dan alt text mengikuti komponen proyek; lint aksesibilitas termasuk pemeriksaan tipe.
- R-40 PASS: core images/video menyertakan dimensi, featured image mendapat prioritas tinggi, blok nonkritis lazy; tidak ada script pihak ketiga di head.
- L-1 PASS: ENERGY 2 / RHYTHM 2 / MOTION 1 dinyatakan di DESIGN.md.
- L-2 PASS: chrome tenang, panel kerja terpisah dan tanpa animasi masuk sesuai dials.
- L-3 PASS: registry berfokus pada pilihan tema; editor berfokus pada dokumen/canvas.
- L-4 PASS: gutter dan jarak panel membedakan toolbar, outline, canvas dan inspector.
- L-5 PASS: terracotta menandai aksi utama dan pilihan aktif.
- L-6 PASS: kertas, judul serif dan kontrol system sans mengulang identitas editorial.
- L-7 PASS: Design Read mengikuti DESIGN.md yang sudah ada sebelum perubahan UI.
- C-1 PASS: keputusan visual mengikuti arah yang tercatat.
- C-2 PASS: kontrol terhubung ke aksi nyata dan validasi.
- C-3 PASS: registry, report dan editor masing-masing melayani lifecycle tema.
- C-4 PASS: pemeriksaan layout, light/dark, keyboard dan sandbox preview tersedia pada browser suite.
- C-5 PASS: hasil dan batas pengujian ditulis berdasarkan output alat.

## Yang belum diverifikasi

Docker/Linux symlink dan BullMQ dengan Redis belum dijalankan di lingkungan ini.
Provider berbayar/live (termasuk Gemini), Safari/Firefox, audit screen reader,
pengujian beban/disk penuh serta power-loss aktual belum dijalankan. Tes AI memakai
server HTTP lokal tiruan; ini memeriksa kontrak dan izin, bukan kualitas model.

Target Lighthouse 95+, p75 LCP/CLS/INP, TTFB, batas waktu preview dan WCAG 2.2 AA
menyeluruh belum diukur dalam benchmark terkontrol. Incremental prerender diuji
dengan reuse HTML dan invalidasi query; kompilasi Vite masih berjalan penuh.
Executable themes/custom namespace/hooks tetap menunggu isolation gate §27.
Marketplace dan lisensi premium dilewati atas arahan pemilik proyek.
Konfigurasi hosting lain harus menerapkan redirect HTTP sendiri.

## Tambahan verifikasi P1/P2

- `theme-p1p2.test.ts`: versi parent 1.0.0 tetap dipakai child setelah 1.1.0
  dipasang; aset build dan pin hasil restore diperiksa. Paket dengan key tidak
  dipercaya, isi berubah atau signature wajib yang hilang ditolak.
- AI inline memakai provider tiruan lokal. Teks pilihan diterima; teks pattern
  di luar pilihan tidak masuk konteks. Hash pilihan/destination, role, izin kolom,
  revision dan approval draft diuji. Tidak ada panggilan ke provider berbayar.
- CLI create/validate/test/pack/build/keygen/verify dan child `--parent` dijalankan
  sebagai proses Node. `test` melakukan static render dan pemeriksaan artefak.
  Dev watcher dan autentikasi CLI install belum diuji sebagai alur browser.
- Browser menambahkan alur import desain, lock blok, compare/restore revisi dan
  consent/generate/apply AI. Skenario tambahan mencakup lock dokumen, resume
  proposal dan CSS terbatas. Bukti screenshot berada dalam `.data/qa-theme-*`.
- Pemeriksaan kontras untuk teks panel tambahan: light ink 14,01:1, light muted
  5,30:1, dark ink 12,57:1, dark muted 6,84:1, dihitung dengan checker lokal.

Delivery gate tambahan:

- Hard Gate PASS: tiga alur browser lulus, termasuk error CSS, consent AI,
  lock/restore dan pemeriksaan overflow 390px pada import, AI dan Customizer.
  Screenshot mobile import/AI diperiksa secara visual; empat pasangan teks
  tambahan melampaui 4,5:1. Tidak menambahkan aset atau angka pemasaran.
- Purpose Gate PASS: panel memakai token dan kontrol editor yang sudah ada agar
  tindakan review, save dan publish tetap jelas. Tidak menambah palette,
  dekorasi, ikon atau animasi baru.
- Liveliness PASS: ENERGY 2 / RHYTHM 2 / MOTION 1 mengikuti DESIGN.md. Heading
  dokumen, panel kerja dan aksen terracotta mempertahankan identitas editorial.
- Craftsmanship PASS: check/build, 28 tes dan tiga alur browser lulus;
  compare/restore, lock dokumen/blok, resume proposal, persetujuan AI dan
  import/CSS diperiksa melalui kontrol UI. `git diff --check` bersih. Batas
  provider tiruan dan isolation gate dicatat, tanpa klaim audit menyeluruh.

## Regresi menu navigasi

`NavigationEditor` menyalin snapshot state Svelte sebelum melakukan
`structuredClone`, sehingga pemuatan dan pemilihan menu tidak gagal pada proxy
reaktif. Pergantian menu juga membersihkan pesan error sebelumnya.

- Hard Gate PASS: `navigation.spec.ts` lulus untuk load/switch, isolasi edit yang
  belum disimpan, create/save/reload, reorder/indent/submenu, remove/delete,
  penolakan URL berbahaya dan penolakan delete menu yang masih digunakan.
  Tampilan 390px tanpa overflow; screenshot `.data/qa-navigation-mobile.png`
  diperiksa secara visual. Draft menu baru tetap belum dipublikasikan.
- Purpose Gate PASS: alur, kontrol dan token tampilan editor dipertahankan;
  salinan snapshot mencegah draft editor mengubah cache pilihan menu.
- Liveliness PASS: arah editorial ENERGY 2 / RHYTHM 2 / MOTION 1 tetap mengikuti
  DESIGN.md, dengan heading, panel kerja dan aksen utama yang sudah ada.
- Craftsmanship PASS: regresi browser terfokus, check admin (0 error/warning),
  build admin dan pemeriksaan whitespace lulus. Suite lain tidak diulang untuk
  perbaikan ini; browser yang diperiksa adalah Chromium.

## Preview gambar, fullscreen dan scroll editor

`editor-preview.spec.ts` mereproduksi gambar yang gagal didekode di iframe,
kemudian memeriksa gambar upload core/legacy/rich text dan gambar paket tema
dengan lebar asli 600px. Foto yang sama diperiksa pada hasil static publish.
Header CORP cross-origin berlaku pada dua endpoint aset tiket preview; request
anonim ke upload asli tetap 401 dan aset di luar snapshot tetap 403.

Fullscreen Site Editor diuji pada 1440×1100 dan 390×844. Keluar melalui tombol
dan Escape dari iframe mempertahankan dokumen serta isinya. Wheel menggulir
outline dan kanvas konten secara mandiri; perubahan draft mempertahankan scroll
preview. Pemilih panel mobile dan Editor tools diuji melalui kontrol UI. Tab
masuk ke tautan preview, Shift+Tab kembali ke toolbar panel, dan Tab dari tautan
terakhir kembali ke kontrol editor pada mode fullscreen.

Regresi admin/theme diuji ulang setelah pembetulan toolbar mobile. Check API,
admin/public (0 error/warning), 28 tes unit/integrasi dan build semua aplikasi
lulus. Flow browser preview, navigation dan publishing juga lulus; pengujian
browser memakai Chromium lokal. Fixture tidak memakai gambar dari layanan luar.

- Hard Gate PASS: gambar berhasil didekode, izin aset diuji, screenshot mobile
  tanpa overflow diperiksa, dan preview memakai renderer situs publik. Error,
  loading, keyboard Escape dan pemulihan fokus tetap tersedia.
- Purpose Gate PASS: tinggi kanvas mengikuti ruang kerja; panel scroll terpisah
  menjaga akses ke toolbar. Panel mobile bergantian agar kanvas mendapat lebar
  yang bisa digunakan. Ikon maximize/minimize menjelaskan tombol fullscreen.
- Liveliness PASS: ENERGY 2 / RHYTHM 2 / MOTION 1 mengikuti DESIGN.md. Palette
  editorial light/dark dan warna tema publik dipertahankan. Kontras aksen pada
  kontrol terpilih: light 5,21:1 dan dark 7,51:1 memakai checker lokal.
- Craftsmanship PASS: test browser mencakup media, publish, fullscreen,
  pelestarian draft/scroll dan toolbar sempit; check/build serta 28 tes lulus.
  Screenshot `.data/qa-editor-fullscreen-dark.png` dan
  `.data/qa-editor-fullscreen-mobile.png` diperiksa secara visual. Firefox,
  Safari dan audit aksesibilitas menyeluruh belum dijalankan.
