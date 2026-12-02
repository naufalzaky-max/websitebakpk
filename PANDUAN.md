# Panduan Penggunaan Website Pengaduan BAKPK

Panduan ini untuk **mahasiswa (pengguna)** dan **admin BAKPK**.

---

## 0. Menyalakan website (dilakukan sekali oleh pengelola)

Website harus dijalankan lewat `server.py`. Jangan membuka `index.html` langsung dari folder dan jangan memakai Live Server, karena database tidak akan terhubung.

1. Pastikan Python 3 terpasang (cek dengan `python3 --version`; di Windows `python --version`).
2. Simpan `index.html`, `app.js`, `admin.html`, `admin.js`, dan `server.py` dalam satu folder.
3. Buka terminal di folder tersebut, lalu jalankan sesuai sistem operasi.

   **Windows (PowerShell)**
   ```
   $env:BAKPK_ADMIN_KEY="isi-kunci-admin-yang-panjang"
   python server.py
   ```
   **Windows (CMD)**
   ```
   set BAKPK_ADMIN_KEY=isi-kunci-admin-yang-panjang
   python server.py
   ```
   **macOS / Linux**
   ```
   BAKPK_ADMIN_KEY="isi-kunci-admin-yang-panjang" python3 server.py
   ```
4. Terminal menampilkan `BAKPK berjalan di http://localhost:8000`. **Biarkan terminal tetap terbuka** selama website dipakai.
5. Untuk mematikan: tekan `Ctrl + C` di terminal.

Catatan:
- File `bakpk.db` dibuat otomatis dan berisi semua akun dan pengaduan. Salin file ini secara berkala sebagai cadangan.
- Kalau `BAKPK_ADMIN_KEY` tidak diisi, halaman admin tidak bisa dipakai.
- Perangkat lain di jaringan yang sama dapat membuka `http://IP-KOMPUTER:8000`. Tanpa HTTPS, jangan masuk admin dari jaringan yang tidak dipercaya.

---

## 1. Panduan Mahasiswa (Pengguna)

### A. Membuat akun (sekali saja)
1. Buka `http://localhost:8000` (atau alamat yang diberikan pengelola).
2. Klik **Daftar** di pojok kanan atas.
3. Isi: **Nama Lengkap**, **NIM**, **Program Studi**, **Email**, **Kata Sandi** (minimal 8 karakter), lalu ulangi kata sandi.
4. Klik **Buat Akun**. Jika berhasil muncul "Akun berhasil dibuat" dan jendela Masuk terbuka otomatis.
5. Jika muncul "NIM atau email sudah terdaftar", akun itu sudah ada: langsung **Masuk**.

### B. Masuk
1. Klik **Masuk**.
2. Isi **NIM atau Email** dan **Kata Sandi**, lalu klik **Masuk**.
3. Setelah berhasil, nama kamu tampil di pojok kanan atas dan halaman otomatis menuju Form Pesan.
4. Login berlaku 7 hari di browser yang sama. Setelah 10 kali salah dalam 5 menit, login dikunci sementara.

### C. Mengirim pengaduan
1. Di bagian **Form Pesan**, nama, NIM, dan email terisi otomatis dari akunmu.
2. Pilih **Kategori**: Akademik, Fasilitas, Kemahasiswaan, Administrasi, atau Lainnya.
3. Isi **Subjek** (maksimal 100 karakter), misalnya "AC ruang B201 rusak".
4. Isi **Isi Pengaduan** (20 sampai 1500 karakter). Tulis kronologi, waktu, dan tempat kejadian sejelas mungkin.
5. Centang **Kirim sebagai anonim** jika identitasmu tidak ingin terlihat oleh admin.
6. Klik **Kirim Pengaduan**.
7. Catat **nomor tiket** yang muncul, misalnya `BKP-0001`.

### D. Memantau status
1. Setelah login dan pernah mengirim pengaduan, daftar **Riwayat Pengaduan Anda** tampil di sisi kiri Form Pesan.
2. Setiap item menampilkan subjek, nomor tiket, kategori, tanggal, dan **status**:

| Status | Arti |
|---|---|
| Diterima | Pengaduan sudah masuk |
| Diverifikasi | Sedang diperiksa BAKPK |
| Diproses | Sedang ditindaklanjuti |
| Selesai | Sudah ditangani |
| Ditolak | Tidak dapat diproses |

### E. Keluar
Klik **Keluar** di pojok kanan atas, terutama jika memakai komputer bersama.

---

## 2. Panduan Admin BAKPK

### A. Masuk ke halaman admin
1. Pastikan server dijalankan dengan `BAKPK_ADMIN_KEY` (lihat bagian 0).
2. Buka `http://localhost:8000/admin`.
3. Masukkan **kunci admin**, lalu klik **Masuk**.
4. Jika muncul "Kunci admin salah, atau BAKPK_ADMIN_KEY belum diatur", cek kunci dan cara menjalankan server.
5. Kunci hanya disimpan sampai tab browser ditutup.

### B. Membaca ringkasan
Di bagian atas ada kartu **Total** dan jumlah pengaduan per status. Angka ini ikut berubah saat status diubah.

### C. Mencari dan memfilter
1. Ketik di kolom pencarian: tiket, subjek, isi pengaduan, nama, atau NIM.
2. Gunakan pilihan **Semua status** dan **Semua kategori** untuk menyaring.
3. Klik **Muat ulang** untuk mengambil pengaduan terbaru. Halaman tidak memperbarui diri sendiri.

### D. Membuka dan menindaklanjuti pengaduan
1. Klik satu baris pengaduan untuk membuka detail: tiket, kategori, pelapor, NIM/prodi, email, waktu kirim, dan isi lengkap.
2. Pelapor anonim tampil sebagai **(anonim)**. Hormati kerahasiaan ini.
3. Pilih status baru di daftar pilihan, lalu klik **Simpan status**. Pesan "Status diperbarui" muncul dan mahasiswa langsung melihat status baru di riwayatnya.
4. Alur yang disarankan: Diterima, Diverifikasi, Diproses, lalu Selesai (atau Ditolak).
5. Tutup detail dengan tombol **×**, klik area gelap, atau tekan `Esc`.

### E. Mengekspor laporan
1. (Opsional) terapkan filter dahulu. Ekspor hanya memuat baris yang sedang tampil.
2. Klik **Ekspor CSV**. File `pengaduan-bakpk.csv` terunduh dan bisa dibuka di Excel atau Google Sheets.

### F. Keluar
Klik **Keluar** di pojok kanan atas, lalu tutup tab.

### G. Perawatan rutin
- Cadangkan `bakpk.db` (salin ke tempat aman) secara berkala.
- Jangan membagikan kunci admin dan jangan mengunggah `bakpk.db` ke GitHub (sudah diabaikan lewat `.gitignore`).
- Ganti kunci admin dengan cara menjalankan ulang server memakai kunci baru.

---

## 3. Masalah umum

| Masalah | Penyebab dan solusi |
|---|---|
| "Tidak dapat terhubung ke server" | `server.py` belum jalan. Jalankan dan biarkan terminal terbuka. |
| Pesan tentang halaman dibuka dari file | Buka lewat `http://localhost:8000`, bukan klik dua kali `index.html`. |
| Server menjawab kode 404/405 | Halaman dibuka lewat Live Server atau server lain. Pakai alamat dari `server.py`. |
| Gagal daftar: kata sandi minimal 8 karakter | Perpanjang kata sandi. |
| Gagal daftar: NIM atau email sudah terdaftar | Gunakan Masuk. |
| Lupa kata sandi | Belum ada fitur reset. Admin teknis dapat menghapus akun itu dari `bakpk.db`, lalu mahasiswa mendaftar ulang. |
| Port 8000 sudah dipakai | Jalankan dengan port lain, mis. `PORT=8001 python3 server.py`, lalu buka `http://localhost:8001`. |

## 4. Batasan versi saat ini
- Admin belum bisa mengirim balasan teks ke mahasiswa (baru mengubah status).
- Belum ada reset kata sandi, verifikasi email, dan lampiran bukti.
- Untuk penggunaan publik, pasang HTTPS dan gunakan server produksi.
