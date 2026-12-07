# Tema per folder

## Membuat tema Svelte lokal

Salin folder [Folio](local/folio/) ke `themes/local/nama-tema/`, lalu tambahkan
ID `nama-tema`, versi, nama dan deskripsi di [katalog lokal](local/catalog.ts).
Jalankan ulang API dan admin, lalu pilih tema di **Appearance → Details & activate
→ Preview selected version**. Aktivasi menerbitkan tema ke situs publik.

Tulis markup dan CSS sendiri di `Theme.svelte`. Komponen ini menerima
`context` (data situs dan halaman), `template`, snippet `blocks` dan string
CSS `variables`. Preview admin dan halaman publik memakai komponen yang sama.
Gunakan `{@render blocks(template.blocks)}` untuk menampilkan semua blok, atau
tempatkan `{@render blocks([block])}` di dalam layout sendiri seperti pada Folio.
Pertahankan blok post-content pada templat halaman agar isinya bisa diedit di
Visual Builder. Pasang class `zp-site` pada root agar aturan desain per blok
berlaku. Untuk menata HTML blok anak dari CSS Svelte, gunakan selector seperti
`.folio :global(.zp-site-title)`.

Sumber Svelte ikut dikompilasi saat build aplikasi. Sertakan folder tema dan
entri katalog saat memindahkan tema ke instalasi lain. ZIP dari Appearance
hanya membawa kontrak data. Situs publik diprerender sebagai HTML statis,
jadi interaksi kustom yang perlu berfungsi di sana dapat memakai elemen HTML
native seperti `details` dan `summary`.

[Study Center](local/study-center/) adalah contoh untuk situs pendidikan.
Hero beranda dapat diubah dari templat Homepage di Site Editor. Foto hero dapat
diganti melalui gambar latar di identitas tema. Navigasi Resources dan footer
menggunakan menu situs. Foto bawaan berasal dari [Pexels](https://www.pexels.com/photo/5212345/).

Tema [FKG UNEJ](local/fkg-unej/) menyediakan beranda dan header sebagai blok
Visual Builder. Edit foto dan teks di **Homepage**, serta logo, menu, dan pilihan
bahasa di **Header**. Foto kampus berasal dari [video profil fakultas](https://fkg.unej.ac.id/wp-content/uploads/2026/05/vid-profil.webm)
dan [logo header](https://fkg.unej.ac.id/wp-content/uploads/2026/06/headerlogo.png)
berasal dari situs FKG UNEJ. Menu awal menautkan halaman fakultas. Pilihan
English membuka terjemahan situs fakultas melalui Google Translate.

## Tema paket

Setiap tema memiliki sumber dan kontraknya sendiri: [Studio](studio/),
[Evergreen](evergreen/), [The Editorial](editorial/), [After Hours](midnight/)
dan [MaterialYou](materialyou/). Definisi tema tidak berada di `shared`.

```text
themes/<nama>/
  manifest.json              identitas, versi, kompatibilitas
  theme.json                 token, layout, settings
  templates/*.json           kontrak halaman dan blok
  parts/*.json               header, footer, bagian bersama
  patterns/*.json            pola blok
  styles/*.json              variasi tema
  locales/*.json             teks tema
  assets/css/*.css           CSS siap pakai, scoped ke .zp-site
  assets/images/*            gambar paket
  assets/fonts/*.woff2       font lokal
  src/theme.css              opsional: sumber Tailwind/CSS
  compiled/contract.json     hasil generate untuk katalog resmi; jangan diedit
```

Schema umum mesin berada di [Theme SDK](../packages/theme-sdk/src/contracts.ts),
dengan JSON Schema di [schemas](../packages/theme-sdk/schemas/).
`packages/shared/src/theme.ts` hanya ekspor kompatibilitas untuk pemanggil lama.
[index.ts](index.ts) mendaftarkan hasil kompilasi kelima tema untuk API dan renderer.

Setelah mengedit sumber tema resmi, jalankan `npm run theme:sync`. Perintah ini
memvalidasi setiap folder dan memperbarui `compiled/contract.json`; otomatis
dijalankan sebelum `npm run dev`, `npm run build` dan `npm run theme:package`.

## Membuat dan menguji tema

```sh
npm run theme -- create my-theme themes/my-theme --tailwind
npm run theme -- dev themes/my-theme --port 5174
npm run theme -- validate themes/my-theme
npm run theme -- pack themes/my-theme .data/my-theme.zip
npm run theme -- build .data/my-theme.zip .data/my-theme-preview
```

Direktori tujuan create/build dan ZIP tujuan harus baru. Tema kustom dapat
diunggah melalui Appearance tanpa masuk katalog resmi. Tema child memakai
`--parent parent.zip`; opsi `--tailwind` juga tersedia untuk child.

Versi yang sudah terpasang bersifat immutable. Naikkan `manifest.version` untuk
perubahan paket, unggah versi baru, lalu preview dan aktifkan melalui Appearance.
Mengedit folder tidak menimpa paket aktif, konten atau override yang tersimpan.

## Tailwind dan CSS animasi

Opsi `--tailwind` membuat `src/theme.css` dengan:

```css
@import 'tailwindcss' source(none);

@layer components {
  .staff-card {
    transition: transform 160ms ease;
  }
  .staff-card:hover {
    transform: translateY(-3px);
  }
}
```

Gunakan `className` pada blok, misalnya
`grid grid-cols-1 md:grid-cols-3 gap-4` atau
`rounded-2xl p-6 motion-safe:hover:-translate-y-1 transition-transform`.
Layout, teks, tombol dan dataset grid menerima class pada elemen semantiknya.
`@theme`, `@utility`, `@apply`, custom variants dan arbitrary values tersedia.
Lihat dokumentasi resmi [build CSS](https://tailwindcss.com/docs/installation/tailwind-cli)
dan [theme variables](https://tailwindcss.com/docs/theme).

CLI validate/pack/build/dev mengompilasi utility dari string JSON tema menjadi
`assets/css/tailwind.css`, dengan deklarasi utility `!important` agar mengatasi
CSS dasar renderer. Selector otomatis diberi scope `.zp-site`; variable dan nama
keyframe diberi namespace paket. Token `--zp-*` tetap dapat dipakai bersama
pengaturan CMS. Paket publik hanya membawa CSS hasil kompilasi, tanpa CDN atau
compiler browser. Class baru yang ditambahkan melalui CMS setelah instalasi
memerlukan build paket ulang agar utility-nya tersedia.

Stylesheet mendukung hover/focus, transform, transition, animation, filter,
clip-path, positioning, media/supports/container queries, cascade layers,
keyframes dan registered properties. CSS langsung di `assets/css` atau Customize
harus memakai selector `.zp-site` dan custom property `--zp-*`. Batas stylesheet
500 KB dan 5.000 rule; reduced motion mematikan animasi dan transition. Gunakan
`motion-safe:` atau media query untuk meniadakan perubahan posisi saat pengguna
meminta reduced motion.

URL CSS dapat menunjuk `assets/images/<file>`, `assets/fonts/<file>`,
`/uploads/<file>` dan fragment lokal. Paket tetap memvalidasi jenis aset dan path.
Import CSS eksternal, `@plugin`, `@config`, `@source`, kode JavaScript/Svelte dan
akses path privat ditolak; build hanya memakai Tailwind yang terpasang di mesin.

## Portal institusi

Portal institusi tersedia melalui [MaterialYou](materialyou/README.md) dan
[Kampus](kampus/README.md). ID paket Kampus adalah `zeropress-kampus`; identitas,
foto, logo dan menu dikelola melalui CMS.

Lihat [panduan Theme Engine](../docs/theme-engine.md) untuk API, pewarisan,
preview dan publikasi.
