# MaterialYou Theme

Portal universitas untuk ZeroPress, dengan palet Material You dari satu seed,
mode system/light/dark, tipografi sistem lokal dan layout editorial responsif.
Tema ini terinspirasi Material 3 dan bukan produk resmi Google.

## Memakai tema

1. Buka **Appearance → Themes → MaterialYou Theme → Details & activate**.
2. Pilih versi terbaru dan aktifkan setelah preview sesuai.
3. Di **Customize**, atur seed, mode, density, corners, navigation, motion,
   font dan lebar konten. Warna light/dark dihitung di server saat preview/save.
4. Atur logo melalui Site identity; gunakan featured image halaman beranda untuk
   foto hero. Gambar hero diprioritaskan, foto bagian berikutnya dimuat lazy.
5. Pilih dan urutkan bagian melalui Site Editor. Widget **verified-metrics**
   menampung angka terverifikasi; **institutional-contact** menampung kontak resmi.
6. Assign menu `primary`, `utility`, `quick-access`, `programs`, `about`,
   `admissions`, `footer` dan `social`. Lokasi tanpa menu tidak menampilkan tautan.

Template profil, fakultas, program studi, penerimaan, riset, pengabdian, kampus,
direktori dan laporan dapat dipilih pada halaman CMS. Berita, pengumuman dan
agenda memakai kategori post yang dapat diganti pada query di Site Editor.
Tanggal pada daftar post adalah tanggal publikasi; tanggal/venue acara yang
sebenarnya harus diisi redaksi pada konten acara. Tema tidak menebaknya.

## Demo opsional

Di Theme details, buka **Optional university demo → Import university demo as
drafts**. Impor membuat 12 draft fiktif, lima menu draft dan dataset staf sintetis.
Impor berulang menggunakan hasil yang sama dan tidak menggandakan data. Tidak
ada perubahan homepage, identitas situs atau media yang sudah ada.

Tinjau dan terbitkan draft yang diperlukan melalui CMS. Kemudian pilih halaman
beranda dan assign menu melalui Customize. Homepage berubah hanya setelah kamu
memilihnya dan menerbitkan tema. Rollback menolak record yang sudah diedit,
diterbitkan atau dipakai konten/tema lain. Menghapus tema mempertahankan konten.

Tidak ada foto kampus berlisensi yang disertakan dalam brief. Demo memakai
layout teks, tanpa gambar stok, logo rekaan, hotlink atau metrik palsu. Unggah
foto institusi yang diizinkan melalui Media Library.

## Dataset dan AI

Direktori memakai kolom publik yang disetujui, nama/jabatan/unit/profil opsional,
inisial saat foto tidak tersedia, dan kartu biasa saat tautan tidak tersedia.
Aktifkan `pagination` pada data-grid/card-grid di body halaman untuk menghasilkan
halaman statis terbatas. Search, sort dan filter unit berlaku pada halaman aktif,
bukan seluruh dataset. Navigasi antarhalaman tetap bekerja tanpa JavaScript.

AI menerima token dan kontrak blok nyata serta aturan editorial universitas.
Foto, angka, biaya, jadwal dan akreditasi harus berasal dari data yang disetujui.
Hover memakai CSS scoped; JavaScript bebas tidak dijalankan.

## Paket dan pengembangan

Sumber kanonik berada di folder ini: `manifest.json`, `theme.json`,
`templates/`, `parts/`, `patterns/`, `styles/`, `locales/` dan `assets/css/`.
Palet variasi tersimpan di `styles/*.json`. `compiled/contract.json` adalah hasil
generate katalog resmi, bukan sumber yang diedit. Jalankan `npm run theme:sync`
setelah mengubah sumber. Schema umum berada di `packages/theme-sdk/`.
Material Color Utilities adalah dependensi server Apache-2.0; tidak dikirim ke
browser. Font sistem dan ikon SVG buatan editor tidak membutuhkan font eksternal.

```sh
npm run theme:package -- zeropress-materialyou .data/materialyou-theme.zip
npm run theme -- validate themes/materialyou
npm run theme -- validate .data/materialyou-theme.zip
npm run theme -- build .data/materialyou-theme.zip .data/materialyou-preview
```

Tujuan ZIP/build harus baru. Paket menggunakan JSON deklaratif Theme API 1,
bukan komponen Svelte atau hook yang dieksekusi. Lihat [design.md](design.md)
untuk pemetaan spesifikasi dan alasan visual.

Tailwind dapat ditambahkan melalui `src/theme.css` tanpa memindahkan definisi
tema ke shared. Build otomatis memberi scope stylesheet dan memasukkan CSS
hasilnya ke ZIP. Lihat [panduan tema per folder](../README.md) untuk format,
animasi, utility classes dan aturan versi paket.
