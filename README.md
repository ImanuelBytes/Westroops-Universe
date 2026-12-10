# Westroops Universe

Website komunitas Pemuda & Remaja GMIM Imanuel Jakarta Barat.

## Struktur
- `outputs/westroops/` — situs statis (HTML/CSS/JS, i18n 6 bahasa).
- `outputs/sensus-westroops/` — salinan lokal kode Google Apps Script (form Sensus Westroops, Code.gs/Directory.gs/Index.html/appsscript.json). Sumber kebenaran tetap di Apps Script editor (`script.google.com`), salinan ini untuk referensi/backup.
- `work/preview.mjs` — server lokal (Basic Auth) yang menyajikan situs statis dan mem-proxy panggilan ke Apps Script (sensus & direktori anggota).
- `work/*-connection.json` — konfigurasi URL + token deployment Apps Script (rahasia, **jangan dicommit** — sudah di `.gitignore`).

## Menjalankan lokal
```
node work/preview.mjs
```
Lalu buka `http://localhost:4173` (Basic Auth: lihat `PREVIEW_USER`/`PREVIEW_PASS` di `work/preview.mjs`).
