# Westroops API

Proyek Laravel 13 terpisah dari situs publik. Enam rute /api lama tetap memakai URL, format respons, dan koneksi Google Apps Script yang sama. Blade, database, dan migrasi data belum diperlukan untuk tahap API ini.

## Jalankan lokal

Gunakan PHP 8.3+ dan Composer. Dari folder ini, jalankan perintah berikut.

```sh
composer install
php artisan route:list --path=api
php -d post_max_size=32M -d memory_limit=256M -S 127.0.0.1:8000 -t public public/index.php
```

Buka /up untuk cek aplikasi. Untuk integrasi, salin .env.example menjadi .env dan set WESTROOPS_CONFIG_DIR ke folder privat di luar checkout yang berisi census-connection.json dan roster-connection.json. Pakai koneksi Apps Script khusus pengujian jika tersedia. Koneksi kosong menghasilkan HTTP 503 pada rute yang membutuhkan Apps Script.

## Uji kontrak API

```sh
php -d memory_limit=256M vendor/bin/phpunit
```

Pengujian memakai respons Apps Script tiruan. Batas di API untuk unggahan sensus dan admin adalah 28 MiB per request JSON, cukup untuk foto mentah 20 MiB setelah Base64. Verifikasi batas di web server dan Apps Script staging sebelum menggunakan API ini di produksi. Jika nanti dirilis, document root Laravel harus menunjuk ke laravel-api/public.
