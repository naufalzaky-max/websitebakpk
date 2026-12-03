# Website Pengaduan Mahasiswa BAKPK

Prototipe website pengaduan mahasiswa: Profil, Form Pesan, Login, Register, dan CTA.
Pengaduan disimpan di database SQLite.

## Struktur
- `index.html`: tampilan website
- `app.js`: logika front-end (memanggil API)
- `server.py`: server Python + database SQLite (hanya pustaka bawaan, tanpa pip install)
- `admin.html` + `admin.js`: halaman admin (`/admin`)
- `PANDUAN.md`: panduan penggunaan untuk mahasiswa dan admin (langkah demi langkah)
- `point.md`: catatan diskusi pengembangan

## Menjalankan
```
python3 server.py
```
Buka `http://localhost:8000`. File `bakpk.db` dibuat otomatis saat pertama dijalankan.

Untuk mengaktifkan halaman admin, jalankan dengan kunci admin:
```
BAKPK_ADMIN_KEY="kunci-rahasia" python3 server.py
```
Lalu buka `http://localhost:8000/admin` dan masukkan kunci tersebut. Di sana admin bisa melihat statistik,
mencari/memfilter pengaduan, membuka detail, mengubah status, dan mengekspor CSV.

## API
- `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`
- `POST /api/pengaduan`, `GET /api/pengaduan`
- Admin (header `X-Admin-Key`): `GET /api/admin/pengaduan`, `POST /api/admin/status`

## Catatan
Ini prototipe. Untuk penggunaan publik: pasang HTTPS, backup `bakpk.db` berkala, dan sesuaikan teks profil/kontak dengan data resmi.

## Versi Google Apps Script (tanpa server sendiri)
Folder [`apps-script/`](apps-script/) berisi versi yang berjalan di Google Apps Script dengan database Google Sheets:
`Code.gs`, `Setup.gs`, `Surat.gs`, `index.html`, dan `appsscript.json`. Termasuk fitur **pengajuan surat** (cuti, dispensasi, izin, keterangan aktif kuliah, pengantar magang, izin kegiatan, dan lainnya) dengan template yang bisa diedit. Langkah memasang ada di
[`apps-script/PANDUAN-APPS-SCRIPT.md`](apps-script/PANDUAN-APPS-SCRIPT.md).
