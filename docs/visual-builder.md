# ZeroPress Visual Builder

Buka **Pages → Visual Builder** pada baris halaman, atau beri halaman baru judul di editor lalu pilih **Visual Builder**. Rute langsung memakai `/builder/<content-id>`. Halaman yang baru dibuat mendapat permalink dari judul awal. Perubahan judul berikutnya mempertahankan permalink.

Ikon roda gigi di kiri atas membuka **Page Settings** untuk mengubah judul. Tombol **+** di rel kiri membuka **Insert Module Or Row**. Pilih modul, baris dengan satu sampai empat kolom, atau salinan dari library. Aktifkan **X-ray** untuk melihat batas section, row, dan modul. Arahkan pointer ke elemen untuk menampilkan toolbar, atau buka **Layers** untuk memilih elemen dengan keyboard.

Di kanan atas, **Save** menyimpan draft. Buka panah di sampingnya untuk **Publish** atau **Submit for review**, sesuai izin akun.

Pilih **Layouts** untuk memasukkan section dengan satu sampai empat kolom. **Modules** memasukkan elemen ke container terpilih atau setelah modul terpilih. **Layers** dan **Wireframe** menunjukkan struktur yang sama. Klik modul pada halaman untuk membuka inspector. Klik ganda heading atau paragraf untuk menyunting teks langsung. Tekan Enter atau pindahkan fokus untuk menerapkan teks. Rich text lama dapat disunting melalui panel Content. Tautan halaman mengikuti mode preview.

Di **Content**, edit isi modul, termasuk teks dan media. Judul, paragraf, dan label tombol juga bisa diedit dengan klik ganda di kanvas. Enter menerapkan perubahan dan Escape membatalkannya.

Di **Design**, buka **Text** untuk memilih font, bobot, ukuran, perataan, dan warna. Geser slider untuk melihat perubahan langsung atau ketik ukuran seperti `1.5rem`. **Background** menyediakan pemilih warna, gradien dua warna, dan gambar dari Media Library. **Sizing**, **Spacing**, dan **Border** mengatur dimensi, jarak, dan sudut modul. Pilih perangkat dan state sebelum mengubah nilai. **Reset** menghapus nilai pada perangkat dan state yang dipilih. Desktop menjadi dasar, tablet berlaku pada 768–1023 px, dan ponsel hingga 767 px. Token tema untuk modul core tersedia di **Theme presets (all devices)**. **Advanced** mengubah nama layer dan class CSS. Utility Tailwind harus tersedia di paket tema.

Gunakan toolbar modul atau klik kanan untuk duplikasi, clipboard, style dan library. Tarik pegangan Move ke container atau sebelum modul lain. Alternatif keyboard tersedia di Module actions melalui Move up, Move down dan Move to container. Tab membuka kontrol, Enter menjalankan tindakan, Ctrl/Cmd+Z membatalkan dan Ctrl/Cmd+Shift+Z mengulangi. Layout library menyimpan salinan di browser untuk akun saat ini. Ekspor JSON untuk memindahkan layout ke perangkat lain. Impor menambahkan salinan dengan ID baru.

**Draft saved** berarti server sudah menyimpan revisi. Autosave menyimpan layout terpisah dari halaman publik. **Save draft** juga memperbarui isi halaman di editor klasik bila status halaman masih draft. **Publish** memakai pipeline static build CMS. Situs lama tetap aktif sampai build lolos. Kontributor mengirim halaman untuk review. History dapat memulihkan revisi ke sesi editing. Pemulihan menjadi perubahan baru. Setelah editor klasik menyimpan versi halaman yang lebih baru, builder memuat isi versi tersebut dan revisi builder lama tetap tersedia lewat History.

## Keputusan arsitektur

Editor klasik memakai Tiptap dan blok CMS. Site Editor mengelola template tema. Masing-masing sudah mempunyai renderer, dataset, sistem izin, preview privat dan pipeline publish. Builder memakai registry serta renderer yang sama dan menambahkan proyeksi dua arah antara blok CMS dan AST `schemaVersion: 1` dengan daftar root berurutan serta peta node. Model dan aturan ada di `packages/shared/src/builder.ts`. Urutan dan perpindahan mempertahankan ID, salinan memperoleh ID baru. Legacy blocks tetap pada level halaman. Validasi memeriksa parent, node ganda, orphan, cycle, maksimum 500 modul dan kedalaman 12, sesuai anggaran mesin yang ada.

`apps/api/src/builder-controller.ts` melayani GET/PUT dokumen dan GET riwayat di `/api/builder/documents/:id`. PUT memerlukan versi konten, revisi builder dan mutation UUID. Pemeriksaan versi, penulisan revisi dan penyerahan ke pipeline publish berada dalam satu transaksi SQLite. Pengiriman ulang mutation yang identik mengembalikan hasil yang sama. CSRF, izin halaman dan izin publish mengikuti layanan CMS.

Migrasi SQLite v4 menambahkan `builder_revisions` dengan foreign key ke halaman. Membuka builder membaca blok yang sudah ada. Tabel baru terisi saat ada aksi simpan. Revisi save/publish dipertahankan, autosave di luar 50 nomor revisi terakhir dipangkas. Backup situs sebelum upgrade melalui Tools. Restore backup pra-upgrade untuk rollback database beserta versi aplikasi pada saat itu. Backup situs lengkap sesudah upgrade mencakup tabel builder.

Kanvas memakai `ThemePreview.svelte` dan renderer yang dipakai situs statis. Bridge editing dimuat oleh admin di iframe sandbox bertoken per dokumen. Modul tema tidak dapat memasukkan script ke toolbar. Pilihan, zoom, clipboard dan history sesi berada di luar AST.

## Menambah modul

Daftarkan tipe dengan versi, judul, kategori, props Zod dan defaults yang valid di `packages/theme-sdk/src/contracts.ts`. Untuk container, deklarasikan kemampuan anak. Tambahkan markup semantik di `packages/shared/src/CoreBlocks.svelte`, lalu jalankan `npm run theme:contracts`. Inspector membentuk field dari schema registry. Modul yang membutuhkan konteks data perlu memperoleh sumber dan mapping yang valid sebelum disisipkan. Gunakan renderer yang sama untuk preview dan publish, serta uji aksesibilitas dan fallback ketika data kosong.

## Diagnosis

- **Conflict / 409** berarti tab lain atau editor klasik telah menyimpan revisi lebih baru. Unduh layout lokal, lalu pilih Reload latest. Bandingkan dengan History sebelum memulihkan atau memasukkan salinan. Mengimpor layout menambah blok.
- **Offline** menyimpan salinan pemulihan di tab selama browser mengizinkan session storage. Koneksi pulih memicu percobaan autosave. Unduhan JSON menyediakan salinan portabel.
- **Preview unavailable** menampilkan kesalahan preview atau validasi. Pastikan tema aktif tersedia dan template halaman memiliki post-content.
- **Publication queued** berarti permintaan sudah masuk antrean. Buka Publishing untuk status build, log, dan rollback.
- Jalankan `npm run check`, `npm test`, `npm run build`, dan `npx playwright test tests/browser/visual-builder.spec.ts` dari root.

## Cakupan rilis

Irisan pertama ini menghubungkan editing halaman ke publikasi statis. Pengelolaan template tema dan AI Studio tetap memakai alat yang sudah tersedia. Global preset lintas halaman dengan dependency tracking, patch AI khusus node builder, kolaborasi waktu nyata, SSR per halaman dan marketplace belum menjadi bagian alur ini. Target performa serta paritas penuh Divi memerlukan gate tambahan sesuai PRD.

