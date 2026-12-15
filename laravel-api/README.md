# Westroops API

Proyek Laravel 13 terpisah dari situs publik. Enam rute /api lama tetap memakai URL, format respons, dan koneksi Google Apps Script yang sama. Blade, database, dan migrasi data belum diperlukan untuk tahap API ini.

## Jalankan lokal

Gunakan PHP 8.3+ dan Composer. Dari folder ini, jalankan perintah berikut.

```sh
composer install
php artisan route:list --path=api
php -d post_max_size=32M -d memory_limit=512M -d max_execution_time=90 -S 127.0.0.1:8000 -t public public/index.php
```

Buka /up untuk cek aplikasi. Untuk integrasi, salin .env.example menjadi .env dan set WESTROOPS_CONFIG_DIR ke folder privat di luar checkout yang berisi census-connection.json dan roster-connection.json. Pakai koneksi Apps Script khusus pengujian jika tersedia. Koneksi kosong menghasilkan HTTP 503 pada rute yang membutuhkan Apps Script.

## Uji kontrak API

```sh
php -d memory_limit=256M vendor/bin/phpunit
```

Pengujian PHPUnit memakai respons Apps Script tiruan. Batas request JSON di Laravel adalah 28 MiB. Apps Script menerima foto admin hingga 20 MiB dan foto sensus hingga 5 MiB. Laravel memberi POST unggah admin dan POST pengiriman sensus waktu hingga 45 detik, lalu hingga 12 detik untuk membaca hasil redirect. Perintah server lokal di atas memakai batas PHP yang sama dengan uji staging. Saat menyiapkan server, beri PHP dan web server waktu yang cukup untuk keseluruhan request.

Pada deployment Apps Script yang terpisah, ganti fungsi `censusApiPhoto_` dalam `Kode.gs` dengan fungsi senama dari [Code.gs](../outputs/sensus-westroops/Code.gs). Jika Laravel dirilis, document root-nya harus menunjuk ke `laravel-api/public`.

Untuk rilis nama panggilan, terapkan validasi dan penyimpanan `namaPanggilan` dari `submitCensus` dan `ensureHeaders_` pada `Kode.gs`, sambil mempertahankan kolom `Jawaban Tambahan` dan handler Admin Console yang aktif. Perbarui juga [Directory.gs](../outputs/sensus-westroops/Directory.gs). Roster hanya memuat anggota dengan kolom `Nama Panggilan` yang sudah terisi.
