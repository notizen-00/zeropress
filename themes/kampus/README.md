# Kampus

Theme portal kampus untuk ZeroPress Theme API 1. Putih, hijau tua, aksen emas;
berita utama dan pengumuman berdampingan, kemudian program studi, riset dan agenda.
Nama, tagline, isi, menu, foto serta logo berasal dari CMS milik institusi.

## Memakai theme

1. Jalankan ulang `npm run dev` agar registry mengenali theme baru.
2. Buka **Appearance > Themes > Kampus > Details** dan tinjau preview.
3. Di **Customize**, isi identitas situs dan pilih homepage yang memakai template
   **Campus homepage** (`front-page`). Featured image halaman itu mengisi slot foto
   pembuka. Tanpa foto, pembuka otomatis memakai tata letak teks.
4. Assign menu `primary`, `utility`, `services`, `admissions`, `footer` dan `social`.
   Lokasi kosong tidak menghasilkan tautan rekaan. `primary` mendukung submenu
   native di desktop dan drawer pada layar di bawah 1024px.
5. Isi widget `institutional-contact` dengan kontak resmi dan
   `admissions-information` dengan informasi penerimaan yang telah disetujui.
6. Pilih variasi **forest**, **ocean** atau **maroon**, atau ubah token warna,
   tipografi, lebar dan spacing melalui Customize. Susunan blok dapat diubah
   melalui Site Editor. Aktifkan theme setelah preview sesuai.

Theme tidak mengaktifkan diri atau mengimpor konten demo ke situs pengguna.
Screenshot pengujian memakai konten sintetis berlabel Demo di database terpisah.
Tidak ada logo, foto kampus, identitas UNEJ, metrik atau klaim akreditasi bawaan.

## Pemetaan konten

| Area | Sumber CMS |
| --- | --- |
| Kabar kampus | Post kategori `berita`, empat terbaru |
| Pengumuman | Post kategori `pengumuman`, lima terbaru |
| Program studi | Page dengan template `campus-program`, maksimal enam |
| Riset dan pengabdian | Post kategori `riset`, dua terbaru |
| Agenda kampus | Post kategori `agenda`, tiga terbaru |
| Profil | Page dengan template `campus-profile` |
| Direktori / laporan | Page dengan template `campus-directory` / `campus-report`; isi dataset dan blok melalui editor |
| Penerimaan | Page dengan template `campus-admissions`, menu `admissions`, widget informasi |
| Full width | Template `full-width`, isi tanpa batas baca 72ch |

Kategori dan jumlah item dapat diganti pada query blok melalui Site Editor.
Tanggal daftar adalah tanggal publikasi post; tanggal acara yang sebenarnya
harus ditulis di isi agenda. Section tanpa record menampilkan empty state.
Pattern metrik kosong sampai redaksi memasukkan angka terverifikasi.

## Membuat ZIP

```powershell
npm.cmd run theme:package -- zeropress-kampus .data/zeropress-kampus-1.0.0.zip
npm.cmd run theme -- validate .data/zeropress-kampus-1.0.0.zip
```

Tujuan ZIP harus belum ada. ZIP dapat dipasang pada ZeroPress lain melalui
**Appearance > Themes > Add theme ZIP**. Navigasi drawer theme ini memerlukan
renderer yang menyertakan dukungan `responsive` untuk theme non-Material,
seperti source ZeroPress pada project ini.

Sumber kanonik: `packages/shared/src/kampus-theme.ts` dan `kampus-styles.ts`.
Theme terdaftar melalui `builtin-themes.ts`. Theme lain tetap menyimpan ID,
versi, draft, dan pilihannya sendiri.

## Referensi

- [FKM UNEJ](https://fkm.unej.ac.id/): masthead institusi, layanan cepat,
  profil akademik, dan pembagian berita/layanan. Halaman berhasil dibaca dan
  diperiksa melalui Chrome.
- [Pascasarjana UNEJ](https://pasca.unej.ac.id/): struktur informasi pendaftaran,
  berita, agenda, dan direktori. Teks halaman terbaca melalui web; browser
  mengembalikan firewall 403.
- [FKG UNEJ](https://fkg.unej.ac.id/): referensi yang diminta pengguna, tetapi
  tidak dapat ditinjau karena firewall 403. Tidak diklaim telah direproduksi.

Referensi digunakan untuk mempelajari kebutuhan portal, bukan menyalin konten
atau aset institusi. Arah putih/hijau tua/emas dan struktur halaman dipilih
serta disetujui pengguna. Sistem visual theme dicatat di DESIGN.md.
