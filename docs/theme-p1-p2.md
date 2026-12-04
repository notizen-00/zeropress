# Theme Engine P1/P2 untuk instalasi gratis

Marketplace, pembayaran dan lisensi premium dikeluarkan dari cakupan atas arahan
pemilik proyek. Semua fitur di bawah berjalan pada instalasi self-hosted.

| Area PRD                      | Implementasi dan batasnya                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1 revision history           | Site Editor membandingkan revisi tersimpan dengan draft, lalu restore ke draft. API berlaku untuk templates, template parts dan patterns. Revisi baru menyimpan dokumen lengkap, termasuk baseline paket; revisi lama yang tidak mempunyai salinan dokumen tidak ditampilkan.                                                                                                                                        |
| P1 locking                    | Lock dokumen/blok diperiksa API saat menyimpan, termasuk penghapusan dan perpindahan blok terkunci. Administrator/designer harus menyimpan perubahan unlock sebelum mengedit isinya. Editor tidak dapat membuka lock.                                                                                                                                                                                                |
| P1 keyboard                   | Ctrl/Cmd+S menyimpan; di luar input, Ctrl/Cmd+Z, Shift+Z/Y dan D menjalankan undo, redo dan duplicate. Input teks mempertahankan shortcut edit teksnya.                                                                                                                                                                                                                                                              |
| P1 CSS dan variations         | Customizer menerima CSS dengan selector `.zp-site`; parser, batas ukuran, properti dan resource eksternal memakai validator paket yang sama. Variations tetap menggunakan token tervalidasi. Preview berada di iframe terisolasi.                                                                                                                                                                                    |
| P1 AI inline/template/pattern | Pilih blok atau dokumen di Site Editor, buka **AI edit**, tulis perubahan dan tinjau pilihan beserta tujuan provider. **Generate and send selection** mengirim pilihan yang ditampilkan, prompt, token/schema blok dan metadata dataset yang ditampilkan. Tidak mengirim baris dataset dalam mode inline. Proposal memerlukan **Apply proposal to draft**.                                                           |
| P1 incremental                | Fingerprint route memisahkan halaman independen dari query, search dan relationship. Penambahan/penghapusan konten menginvalidasi query. CSS/token, menu, dataset, tipe konten atau renderer berubah menginvalidasi secara konservatif. HTML yang cocok dipakai ulang dari release immutable; Vite tetap mengompilasi aplikasi. Feed/sitemap/robots/404 dibangun kembali. Belum ada klaim build di bawah lima detik. |
| P1 SDK/CLI                    | Paket workspace privat `@zeropress/theme-sdk` dan `@zeropress/theme-cli`, dengan CLI native create/dev/validate/test/build/pack/install/import/keygen/verify. Belum dipublikasikan ke npm.                                                                                                                                                                                                                           |
| P1 integrasi                  | API JSON, export/import dan enam adapter provider yang sudah ada tetap digunakan. Belum mengklaim integrasi sesi/CLI Codex atau Claude Code.                                                                                                                                                                                                                                                                         |
| P2 child themes               | Manifest `parent` menerima rentang semver. Instalasi mengompilasi konfigurasi/dokumen/variations/CSS/locales/aset dan mengunci seluruh rantai parent ke versi/checksum exact. Siklus, rantai berlebihan dan penghapusan parent yang direferensikan ditolak. Preview/build/backup/restore mengikuti pin yang sama.                                                                                                    |
| P2 signed packages/updates    | Ed25519 offline dengan trust store operator. Paket bertanda tangan dengan key asing atau isi berubah ditolak. Upload unsigned lokal tetap tersedia kecuali operator mewajibkan signature. Signature tidak memberi izin menjalankan kode.                                                                                                                                                                             |
| P2 import assistant           | **Appearance → Import design** atau CLI mengonversi token warna, ukuran font dan lebar layout dari WordPress theme.json v2/v3. Laporan menampilkan bagian yang tidak diimpor. Hasil memakai starter templates ZeroPress; PHP, template HTML, JavaScript, font dan media sumber tidak disalin atau dijalankan.                                                                                                        |
| P2 language packs             | `locales/<language>.json` disimpan, diwariskan dan diekspor. Teks blok memakai `i18n:key`; key yang tidak ada memakai bahasa dasar, lalu English. Label navigasi dan item tabs/accordion dapat memakai key yang sama. Pengaturan situs saat ini menyediakan English/Indonesia. Ini tidak membuat terjemahan artikel atau route/hreflang multibahasa.                                                                 |
| Extension ecosystem           | SDK dan paket deklaratif dapat dibagikan tanpa memodifikasi core. Custom namespace, executable theme/block dan lifecycle hooks tetap memerlukan isolation/trust gate §27; belum diaktifkan.                                                                                                                                                                                                                          |

AI memeriksa hash pilihan, revision, destination provider dan schema/policy dataset
sebelum job berjalan. Perubahan draft/provider/policy membatalkan proposal usang.
Role diperiksa lagi saat proses dan approval. Apply tidak memublikasikan situs.

## CLI lokal

```powershell
npm run theme -- create my-journal .data/my-journal
npm run theme -- validate .data/my-journal
npm run theme -- dev .data/my-journal --port 5174
npm run theme -- test .data/my-journal
npm run theme -- build .data/my-journal .data/my-journal-site
npm run theme -- pack .data/my-journal .data/my-journal.zip
```

`dev` menjalankan preview lokal dan memuat ulang setelah validasi file berubah.
`test` membangun preview dan memeriksa HTML/canonical/metadata tanpa menyimpan
hasilnya. Build preview memakai data kosong; uji konten/dataset nyata dilakukan
melalui private preview CMS. `create`, `pack`, `build` dan import menolak tujuan
yang sudah ada. Preview memakai proses Node/Vite dan tidak membutuhkan Docker.

```powershell
npm run theme:package -- zeropress-studio .data/studio-parent.zip
npm run theme -- create studio-child .data/studio-child --parent .data/studio-parent.zip
npm run theme -- validate .data/studio-child --parent .data/studio-parent.zip
npm run theme -- pack .data/studio-child .data/studio-child.zip --parent .data/studio-parent.zip
npm run theme -- import path/to/theme.json .data/imported --id imported-journal
```

Ulangi `--parent` untuk menyediakan ancestor lain. Pasang parent ke CMS lebih
dahulu. Parent versi baru tidak mengubah child yang telah terpasang. Untuk
mengambilnya, naikkan versi child dan pasang kembali, tinjau compatibility report,
lalu publish candidate seperti perubahan tema lain. Override pengguna tetap
berada di atas konfigurasi child/parent.

`@zeropress/theme-sdk` mengekspor schema manifest/config/template/blok, registry,
token merge, helper blok dan pemeriksaan route dari kontrak shared yang sama.
Package ini menggunakan source TypeScript dalam workspace; tidak memerlukan
paket npm publik yang belum tersedia.

## Signature dan trust operator

```powershell
npm run theme -- keygen .data/keys/journal
npm run theme -- pack .data/my-journal .data/my-journal-signed.zip --key .data/keys/journal.pem
npm run theme -- verify .data/my-journal-signed.zip --public .data/keys/journal.pub.pem
```

Simpan private key di luar direktori sumber tema. Trust store adalah array JSON
berisi PEM public key, misalnya `["-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n"]`.
Set `THEME_TRUSTED_KEYS_FILE` ke file itu. `THEME_REQUIRE_SIGNATURES=true`
mewajibkan signature pada upload/install/update. Rotasi key dilakukan operator
dengan mengganti daftar trusted key; versi terpasang tetap immutable.

CLI install memakai `ZEROPRESS_SESSION` dan `ZEROPRESS_CSRF` dari sesi
administrator sendiri, lalu mengunggah ke `/api/v1/themes/install` melalui
`--url`. HTTP hanya diterima untuk loopback; alamat lain memerlukan HTTPS.
Instalasi tidak mengaktifkan tema atau memublikasikan situs.

## Gate yang belum terpenuhi

Executable Svelte/JavaScript, custom namespace dan hooks tidak dijalankan oleh
fitur ini. Compiler markup AI hanya menerima subset AST deklaratif dan tidak
menjalankan hasil JavaScript. Itu bukan pengganti sandbox executable §27.
Docker daemon pada host verifikasi tidak tersedia, sehingga batas filesystem,
network, environment, resource exhaustion dan audit runtime executable belum
terverifikasi. P1/P2 secara keseluruhan belum dinyatakan selesai.

Lihat [QA Theme Engine](theme-engine-qa.md) untuk pengujian yang dijalankan.
