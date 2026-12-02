# Website Pengaduan Mahasiswa BAKPK

Prototipe website pengaduan mahasiswa: Profil, Form Pesan, Login, Register, dan CTA.
Pengaduan disimpan di database SQLite.

## Struktur
- `index.html`: tampilan website
- `app.js`: logika front-end (memanggil API)
- `server.py`: server Python + database SQLite (hanya pustaka bawaan, tanpa pip install)
- `point.md`: catatan diskusi pengembangan

## Menjalankan
```
python3 server.py
```
Buka `http://localhost:8000`. File `bakpk.db` dibuat otomatis saat pertama dijalankan.

Untuk mengaktifkan akses admin (API):
```
BAKPK_ADMIN_KEY="kunci-rahasia" python3 server.py
```

## API
- `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`
- `POST /api/pengaduan`, `GET /api/pengaduan`
- Admin (header `X-Admin-Key`): `GET /api/admin/pengaduan`, `POST /api/admin/status`

## Catatan
Ini prototipe. Untuk penggunaan publik: pasang HTTPS, backup `bakpk.db` berkala, dan sesuaikan teks profil/kontak dengan data resmi.
