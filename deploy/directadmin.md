# Deploy Westroops di DirectAdmin

Domain publiknya `youth.gmimimanueljakarta.or.id`. Branch deployment saat ini `master` dari [ImanuelBytes/Westroops-Universe](https://github.com/ImanuelBytes/Westroops-Universe).

Paket ini menggunakan PHP 8.3 atau lebih baru dengan ekstensi cURL. Web server harus mendukung aturan rewrite di `.htaccess`. PHP perlu bisa mengakses `script.google.com` dan `script.googleusercontent.com` melalui HTTPS. Pastikan web server dan PHP menerima body JSON hingga 28 MiB untuk `/api/census/submit` dan `/api/content`. Batas ini menampung foto hingga 20 MiB setelah dikodekan ke Base64 beserta metadata formulir. Saat memverifikasi rilis, uji juga batas unggah di deployment Apps Script yang aktif.

## Pengaturan awal

1. Clone repo sebagai pengguna hosting ke folder di luar document root yang lama.

   ```sh
   mkdir -p "$HOME/westroops"
   git clone --branch master https://github.com/ImanuelBytes/Westroops-Universe.git "$HOME/westroops/release"
   ```

   Akun tanpa SSH dapat memakai **Advanced Features → Git** jika fitur ini tersedia. Tambahkan URL repo sebagai remote, pilih branch `master`, lalu deploy ke direktori yang sudah dibuat, `westroops/release`, relatif ke home pengguna. Pilih salah satu cara checkout. [Panduan Git Manager DirectAdmin](https://docs.directadmin.com/other-hosting-services/git/index.html)

2. Letakkan dua file koneksi yang sudah digunakan preview lokal di folder induk checkout. Salin melalui akses administrasi yang aman dan batasi izin kedua file agar hanya bisa dibaca oleh pengguna hosting yang menjalankan PHP.

   ```text
   ~/westroops/
     census-connection.json
     roster-connection.json
     release/
       outputs/
         westroops/        ← document root
   ```

   Masing-masing file berisi objek JSON dengan properti `url` dan `token` sesuai deployment Apps Script terkait. Kedua file berasal dari `work/` di workspace lokal dan dikelola di luar Git serta folder publik. Apabila lokasi standar perlu diganti, set `WESTROOPS_CONFIG_DIR` pada lingkungan PHP ke direktori privat tersebut.

3. Di **Sub-Domain Management → Document Root Override**, atur root HTTP dan HTTPS untuk subdomain `youth` ke `/westroops/release/outputs/westroops` relatif ke home pengguna. Verifikasi bahwa path absolut yang ditampilkan adalah `/home/<user>/westroops/release/outputs/westroops`. [Panduan document root subdomain](https://docs.directadmin.com/custombuild/customize-everything.html)

4. Setelah mengaktifkan document root baru, jalankan pengecekan berikut dari workspace checkout di komputer pengelola. Pengecekan mencakup situs publik, sensus, direktori, konten, halaman login Admin Console, dan penolakan akses admin tanpa sesi yang valid.

   ```sh
   node work/check-directadmin.mjs https://youth.gmimimanueljakarta.or.id/
   ```

   Bila API mengembalikan 503, cek error log PHP untuk entri `[Westroops API]`. Log membedakan file koneksi yang hilang, ekstensi cURL yang belum aktif, dan kegagalan koneksi ke Apps Script. Bila rute API menghasilkan 404 HTML, periksa document root dan dukungan rewrite `.htaccess`.

   Bila direktori muncul tetapi satu foto tidak tersedia, cek apakah akun eksekusi Apps Script Direktori dapat membaca file foto yang dirujuk oleh baris sensus. Halaman menampilkan inisial jika foto tidak dapat dimuat.

## Apps Script Direktori dan jadwal Activities

Proyek Apps Script **Sensus Westroops · Pengiriman** memiliki deployment Sensus dan Direktori yang masing-masing menunjuk ke versi tersendiri. Tambahkan [Directory.gs](../outputs/sensus-westroops/Directory.gs) dan [Activities.gs](../outputs/sensus-westroops/Activities.gs) di editor proyek tersebut. Pertahankan `Kode.gs`, `Index.html`, dan manifest proyek yang aktif. Di dalam `doPost` pada `Kode.gs`, tepat setelah `const request = JSON.parse(event.postData.contents);`, tambahkan:

```js
const directoryResponse = directoryDispatch_(request, event.postData.length);
if (directoryResponse) return directoryResponse;
```

`directoryDispatch_` memakai token direktori dari properti skrip yang sudah tersedia. Manifest produksi sudah menyertakan `drive.readonly`. Akun eksekusi perlu akses baca ke file foto sensus dan [tab Activities di Living Document](https://docs.google.com/spreadsheets/d/19Sbw3KdjJfgEHc65MZcOfuIMC4BBZSg5/edit#gid=356965200). Terbitkan versi baru hanya pada deployment Direktori dengan URL yang tercatat di `roster-connection.json`. Setelah daftar anggota, foto, dan jadwal bisa dibaca dari deployment tersebut, rilis checkout situs melalui DirectAdmin.

Isi `Tanggal`, `Title Kegiatan`, `Description Kegiatan`, `PIC`, `Jenis Kegiatan`, dan `Khadim` di tab Activities. Gunakan sel tanggal atau format `YYYY-MM-DD`. Isi `Jenis Kegiatan` dengan `Ibadah` untuk menampilkan Khadim. Situs menampilkan baris mulai dari hari ini menurut WIB. Perubahan jadwal terbaca dalam lima menit. Gunakan nama PIC yang boleh tampil di situs publik.

## Admin Console

Admin Console tersedia di [halaman admin Westroops](https://youth.gmimimanueljakarta.or.id/admin.html). Halaman, aset, dan proxy `/api/content` ikut checkout yang sama. Pengelola situs masuk memakai akun Admin Console yang sudah terdaftar di Apps Script dan memiliki peran yang sesuai. Setelah deploy, uji dengan masuk, membuka **Konten Situs**, **Form Sensus**, dan **Log Aktivitas**, lalu keluar. Menu **Pengguna** tersedia untuk akun dengan peran admin.

Di **Konten Situs**, bagian **Kegiatan** per acara memuat data dan foto dokumentasi menurut tahun. Gunakan **Tambah edisi** untuk menambah tahun. Foto dokumentasi yang disimpan di sana juga digunakan di Memories. Dokumentasi lama yang belum memiliki tahun tersedia di **Tanpa Tahun**. **Kegiatan · Event Terdekat** menampilkan data dari tab Activities dan menyediakan tautan untuk mengubahnya.

Untuk perubahan pilihan sensus, terapkan pembaruan validasi `submitCensus` dari [Code.gs](../outputs/sensus-westroops/Code.gs) ke fungsi yang sama di `Kode.gs` tanpa menimpa handler Admin Console. Perbarui pilihan di [Index.html](../outputs/sensus-westroops/Index.html) proyek Google, lalu deploy versi baru pada deployment **Sensus** sebelum merilis halaman publik.

## Update rutin

Merge perubahan ke `master` di GitHub. Pengelola hosting menjalankan perintah ini dari akun DirectAdmin yang memiliki checkout.

```sh
git -C "$HOME/westroops/release" pull --ff-only origin master
```

Untuk Git Manager, fetch remote lalu deploy branch yang sama, atau gunakan webhook deploy bawaan DirectAdmin. Folder checkout server mengikuti Git sehingga salinan produksi tidak memerlukan perubahan kode tersendiri.

Apps Script dikelola melalui deployment Google yang sudah aktif. Jika ada perubahan backend di Apps Script pada rilis berikutnya, terapkan versi baru pada deployment Google terkait. Update file situs dan proxy PHP berjalan lewat Git.
