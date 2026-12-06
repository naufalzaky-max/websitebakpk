# Catatan Diskusi (point.md)

Terakhir diperbarui: 2 Desember 2026

## Sesi 1: Website Pengaduan Mahasiswa BAKPK

### Permintaan
- Peran: Claude sebagai website designer.
- Pengguna: mahasiswa, projek pembuatan website untuk BAKPK.
- Tujuan: website pengaduan mahasiswa online.
- Fitur wajib: **Profil, Form Pesan, Login, Register, CTA**.

### Yang sudah dibuat (`index.html`)
- Satu file HTML/CSS/JS, tanpa framework, responsif (desktop & HP).
- **Navbar**: menu Beranda, Profil, Alur, Form Pesan, Kontak + tombol Masuk/Daftar.
- **Hero + CTA**: judul, tombol "Sampaikan Pengaduan", kartu komitmen layanan.
- **Profil**: tentang BAKPK, visi, misi, 3 kategori (Akademik, Fasilitas, Kemahasiswaan).
- **Alur layanan**: 4 langkah (Daftar, Isi Form, Verifikasi, Tindak Lanjut).
- **Form Pesan**: nama, NIM, email, kategori, subjek, isi, opsi anonim, nomor tiket, riwayat pengaduan.
- **Login & Register**: modal popup, validasi form, password di-hash SHA-256 (client side).
- **CTA penutup** + footer.

### Catatan teknis
- Ini **prototipe front-end**: data (akun, pengaduan) disimpan di `localStorage` browser, belum ada server.
- Untuk produksi: butuh backend (mis. Laravel / Node.js / PHP) + database (MySQL/PostgreSQL), hashing password di server (bcrypt), dan halaman admin untuk BAKPK menanggapi pengaduan.
- Teks profil, visi-misi, kontak, dan nama institusi masih **placeholder**, ganti dengan data resmi.
- Warna: navy `#12326b`, biru `#2563eb`, emas `#f5b50a` (mudah diubah di `:root` pada CSS).

### Langkah lanjutan yang bisa dikerjakan
1. Halaman admin/dashboard untuk mengelola dan membalas pengaduan.
2. Backend + database sungguhan.
3. Upload lampiran bukti (foto/PDF) di form pengaduan.
4. Halaman cek status via nomor tiket.
5. Ganti logo "BK" dengan logo resmi BAKPK.

## Sesi 2: Database untuk Pesan Pengaduan

### Permintaan
- Buat database untuk menyimpan pesan yang dikirim, lalu sambungkan ke website.

### Yang sudah dibuat
- `server.py`: server Python (hanya pustaka bawaan, tanpa pip install) + database **SQLite** `bakpk.db` (dibuat otomatis saat pertama dijalankan).
- `app.js`: logika front-end yang kini memakai API server (menggantikan `localStorage`).
- `index.html`: skrip inline dipindah ke `app.js`.

### Struktur database
- `users`: id, nama, nim (unik), prodi, email (unik), pass_hash (scrypt + salt), created_at.
- `sessions`: token_hash, user_id, expires_at (masa berlaku 7 hari).
- `pengaduan`: id, tiket (BKP-0001, dst.), user_id, kategori, subjek, pesan, anonim, status, created_at, updated_at.

### API
- `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`
- `POST /api/pengaduan` (kirim), `GET /api/pengaduan` (riwayat milik sendiri)
- Admin (butuh header `X-Admin-Key`): `GET /api/admin/pengaduan`, `POST /api/admin/status` (ubah status: Diterima, Diverifikasi, Diproses, Selesai, Ditolak). Identitas pelapor anonim disamarkan.

### Cara menjalankan
1. Simpan `index.html`, `app.js`, `server.py` dalam satu folder.
2. Jalankan: `python3 server.py` lalu buka `http://localhost:8000` (jangan buka index.html langsung dari folder).
3. Opsional admin: `BAKPK_ADMIN_KEY="kunci-rahasia" python3 server.py`.
4. Lihat isi database dengan aplikasi **DB Browser for SQLite** (buka `bakpk.db`).

### Keamanan yang sudah ada
- Password di-hash di server (scrypt), token sesi disimpan dalam bentuk hash.
- Query berparameter (aman dari SQL injection), validasi di server, batas 10 percobaan login per 5 menit per IP.

### Hasil uji
- Register, duplikat, login salah/benar, kirim pengaduan, validasi pesan pendek, riwayat, akses admin, dan penyamaran anonim: semua lolos.

### Catatan / langkah lanjutan
- Untuk dipakai publik: pasang HTTPS (reverse proxy), ganti ke MySQL/PostgreSQL jika perlu.
- Backup: salin file `bakpk.db` secara berkala.
- Belum ada: upload lampiran, reset password, verifikasi email.

## Sesi 3: GitHub dan Halaman Admin

### GitHub
- Repo: https://github.com/naufalzaky-max/Website-BAKPK (branch `main`).
- Commit pertama berisi index.html, app.js, server.py, point.md, README.md, .gitignore.
- `bakpk.db` sengaja di-ignore (berisi data akun mahasiswa), jangan di-commit.

### Halaman admin (`/admin`)
- File: `admin.html` + `admin.js`; route ditambahkan di `server.py`.
- Masuk memakai kunci `BAKPK_ADMIN_KEY` (disimpan di sessionStorage, hilang saat tab ditutup).
- Fitur: kartu statistik per status, cari (tiket/subjek/isi/nama/NIM), filter status dan kategori, detail pengaduan, ubah status (Diterima, Diverifikasi, Diproses, Selesai, Ditolak), ekspor CSV.
- Pelapor anonim tampil sebagai "(anonim)".
- Keamanan: teks pengguna ditampilkan dengan textContent (aman dari XSS), CSV dilindungi dari injeksi rumus Excel, halaman admin memakai X-Frame-Options DENY dan no-store.
- Hasil uji: halaman termuat, key salah ditolak, update status valid/tidak valid/tiket tidak ada, update tanpa key ditolak, status baru terlihat di riwayat pelapor, file server.py dan bakpk.db tidak bisa diunduh lewat web.

### Langkah lanjutan
1. Pakai kunci admin yang panjang dan acak, jangan dibagikan; pasang HTTPS sebelum dipakai publik.
2. Balasan/tanggapan admin yang terlihat oleh pelapor.
3. Upload lampiran bukti, reset password, verifikasi email.
4. Halaman cek status via nomor tiket.

## Sesi 4: Perbaikan masalah tidak bisa membuat akun

- Gejala: pengguna tidak bisa register lewat website. Di sisi server, register/login lolos uji curl, jadi penyebab paling mungkin ada di cara membuka website.
- Penyebab yang paling sering:
  1. `index.html` dibuka langsung dari folder (alamat `file:///...`), sehingga tidak terhubung ke server/database.
  2. Dibuka lewat Live Server (mis. port 5500) atau server lain, bukan `server.py`.
  3. `server.py` belum dijalankan atau terminalnya tertutup.
  4. Data tidak valid: sandi kurang dari 8 karakter, atau NIM/email sudah terdaftar.
- Cara benar: jalankan `python3 server.py` (di Windows bisa `python server.py` atau `py server.py`), biarkan terminal terbuka, lalu buka `http://localhost:8000`.
- Perbaikan kode: pesan error di website kini menjelaskan penyebabnya (file://, server mati, server lain); server mengembalikan pesan JSON dan mencetak detail di terminal bila ada error tak terduga; hash password punya cadangan PBKDF2 untuk Python tanpa dukungan scrypt.

## Sesi 5: Panduan Penggunaan

- Dibuat `PANDUAN.md`: cara menyalakan server (Windows PowerShell/CMD, macOS/Linux), panduan mahasiswa (daftar, masuk, kirim pengaduan, pantau status, keluar), panduan admin (masuk /admin, statistik, cari/filter, ubah status, ekspor CSV), perawatan rutin, tabel masalah umum, dan batasan versi saat ini.
- Tautan ke panduan ditambahkan di README.md.

## Sesi 6: Versi Google Apps Script (Code.gs, Setup.gs, index.html)

### Permintaan
- Dibuatkan file `Code.gs`, `Setup.gs`, dan `index.html` (versi Google Apps Script).

### Yang dibuat (folder `apps-script/`)
- `Code.gs`: backend (apiRegister, apiLogin, apiLogout, apiMe, apiBuatPengaduan, apiRiwayat, apiAdminList, apiAdminStatus). Database = Google Sheets (sheet Users, Sessions, Pengaduan). Fungsi berakhiran `_` privat.
- `Setup.gs`: `setupDatabase()` membuat file Sheets + header + kunci admin (sekali jalan, aman dijalankan ulang), `tampilkanInfo()`, `resetKunciAdmin()`, `cekDatabase()`. Hanya mau dijalankan pemilik dari editor.
- `index.html`: tampilan website + dashboard admin dalam satu halaman (tautan "Admin BAKPK" di footer), memakai `google.script.run`.
- `appsscript.json`: zona waktu Asia/Jakarta, Web App (Execute as: Me, akses Anyone).
- `PANDUAN-APPS-SCRIPT.md`: langkah memasang, setup, deploy, pemakaian, masalah umum.

### Keamanan
- Kata sandi: SHA-256 berulang 1000x + garam acak (lebih lemah dari scrypt versi server.py).
- Token sesi disimpan sebagai hash; sesi 7 hari; pembatas 10 percobaan gagal per 5 menit (login per akun, admin global).
- Kunci admin di Script Properties, dibandingkan dengan perbandingan konstan-waktu.
- Semua sel ditulis sebagai teks (isi berawalan "=" tidak jadi rumus Sheets); teks pengguna ditampilkan lewat textContent.
- LockService mencegah bentrok tulis dan nomor tiket ganda.

### Hasil uji
- 45 uji lolos pada simulasi layanan Google di Node (setup, register, login, sesi, pengaduan, admin, anonim, pembatas, error). Uji di Google Apps Script sungguhan belum dilakukan.
- Belum teruji di Google sungguhan: kecepatan hash (HASH_ROUNDS), tampilan di iframe Web App.

### Catatan
- Ubah kode lalu deploy sebagai "New version", jika tidak URL lama tetap memakai kode lama.
- Jangan edit manual kolom id/tiket/pass_hash di Sheets.

## Sesi 7: Fitur Pengajuan Surat (versi Google Apps Script)

### Permintaan
- Tambah fitur pengajuan surat dengan beberapa template: surat cuti, dispen, perizinan, dll.

### Keputusan
- Ditambahkan ke versi **Google Apps Script** (yang terbaru). Versi `server.py` (SQLite) BELUM punya fitur ini, bisa di-port jika diminta.

### Yang dibuat/diubah (folder `apps-script/`)
- `Surat.gs` (BARU): `SURAT_CONFIG` (kop: institusi/kota, perlu diganti), `SURAT_TEMPLATES` (7 jenis: cuti, dispensasi, izin, aktif, pengantar, kegiatan, lainnya), validasi, API: apiTemplateSurat, apiAjukanSurat, apiRiwayatSurat, apiAdminSuratList, apiAdminSuratStatus.
- `Code.gs`: sheet baru `Surat` di HEADERS, `apiLogin`/`apiMe` kini mengembalikan prodi.
- `index.html`: bagian "Pengajuan Surat" (kartu jenis surat, form dinamis, riwayat, Lihat surat), pratinjau surat (cetak / unduh Word), tab "Pengajuan Surat" di dashboard admin (statistik, cari/filter, detail, ubah status + catatan, CSV).
- `PANDUAN-APPS-SCRIPT.md`: bagian H (cara memperbarui, menyesuaikan kop, langkah mahasiswa/admin, menambah template).

### Aturan
- Status surat: Diajukan, Diverifikasi, Disetujui, Ditolak, Selesai. Ditolak wajib catatan. Mahasiswa melihat status + catatan.
- Maksimal 5 pengajuan berstatus Diajukan per mahasiswa. Surat berlabel DRAFT sampai Disetujui/Selesai.
- Tiket surat: SRT-0001, dst. Template dirender di browser dengan textContent (aman XSS); paragraf dengan isian opsional kosong dilewati.

### Cara memperbarui yang sudah di-deploy
1. Ganti Code.gs dan index.html, tambah berkas Surat.gs.
2. Jalankan setupDatabase sekali lagi (menambah sheet Surat; data lama aman).
3. Ubah SURAT_CONFIG (institusi, kota).
4. Deploy > Manage deployments > New version.

### Hasil uji
- Backend (simulasi layanan Google): 45 uji lama + 35 uji surat lolos.
- Browser Chromium end-to-end dengan google.script.run disimulasikan: 22 langkah lolos (daftar, ajukan, validasi, pratinjau, cetak, unduh Word, XSS, admin, CSV, ponsel 390px), tanpa error konsol; tangkapan layar diperiksa.
- BELUM diuji di Google Apps Script sungguhan: dialog cetak dan unduhan di dalam iframe Web App, kecepatan hash.

### Langkah lanjutan
1. Ganti teks template dengan aturan/format resmi kampus; tambah nomor surat resmi, tanda tangan/stempel.
2. Upload lampiran, pembatalan pengajuan oleh mahasiswa, notifikasi email saat status berubah.
3. Port fitur surat ke versi server.py.

## Sesi 8 - Laporan Word (Basis Data)
- Template: Laporan_Project_Basis_Data_Antrian_Puskesmas.docx (struktur BAB I-IV, format Arial, tabel header biru muda, kode Courier).
- Hasil: Laporan_Project_Basis_Data_BAKPK.docx (25 halaman): ERD awal (2 entitas) -> revisi (4 entitas: users, sessions, pengaduan, surat), LRS, DDL/DML MySQL, 6 query + hasil, 12 tampilan UI.
- Hasil query dijalankan di SQLite (MySQL tidak tersedia); sintaks kompatibel MySQL.
- Perlu diisi user: nama, NIM, kelas, dosen, prodi/kampus (sorotan kuning di sampul).
- Referensi: Sitanggang dkk. (2024) TAMIKA; Putri (2026) UMS. Verifikasi sendiri sebelum dikumpulkan.

## Sesi 9 - Catatan presentasi
- Dibuat Catatan_Presentasi_Laporan_BAKPK.md: alur 10-12 menit, poin per bab, demo, antisipasi tanya jawab, checklist.
