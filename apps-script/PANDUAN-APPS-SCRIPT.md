# Panduan Deploy: Versi Google Apps Script

Versi ini tidak memakai `server.py`. Backend berjalan di Google Apps Script dan database-nya adalah **Google Sheets** milik akun Google kamu. Tidak perlu menjalankan apa pun di komputer.

File di folder ini:
| File | Fungsi |
|---|---|
| `Code.gs` | Backend: register, login, pengaduan, fungsi admin |
| `Setup.gs` | Menyiapkan database Google Sheets dan kunci admin (dijalankan sekali) |
| `index.html` | Tampilan website mahasiswa dan dashboard admin |
| `appsscript.json` | Pengaturan proyek (zona waktu Jakarta, akses Web App) |

## A. Memasang (sekali saja)

1. Buka https://script.google.com lalu klik **Proyek baru** (New project). Beri nama, misalnya `Pengaduan BAKPK`.
2. **Code.gs**: di editor, buka berkas `Code.gs` bawaan, hapus isinya, lalu tempel isi `Code.gs` dari folder ini.
3. **Setup.gs**: klik tanda **+** di samping *Files*, pilih **Script**, beri nama `Setup`, lalu tempel isi `Setup.gs`.
4. **index.html**: klik **+**, pilih **HTML**, beri nama `index` (huruf kecil semua, tanpa `.html`), lalu tempel isi `index.html`.
5. (Opsional, disarankan) Klik ikon roda gigi **Project Settings**, centang **Show "appsscript.json" manifest file in editor**, buka `appsscript.json`, lalu tempel isi `appsscript.json` dari folder ini.
6. Klik **Save** (ikon disket).

## B. Menyiapkan database

1. Di bagian atas editor, pada daftar fungsi pilih **`setupDatabase`**, lalu klik **Run**.
2. Pertama kali, Google meminta izin: klik **Review permissions**, pilih akunmu, lalu **Advanced** dan **Go to ... (unsafe)**, kemudian **Allow**. Ini normal untuk skrip buatan sendiri; izin yang diminta hanya untuk Google Sheets milikmu.
3. Buka **Execution log** (Log eksekusi). Kamu akan melihat:
   - **Tautan database**: file Google Sheets "Database BAKPK - Pengaduan Mahasiswa" berisi sheet `Users`, `Sessions`, dan `Pengaduan`.
   - **Kunci admin**: untuk masuk ke dashboard admin. **Salin dan simpan di tempat aman.**
4. Lupa kunci admin? Jalankan `tampilkanInfo`. Mau kunci baru? Jalankan `resetKunciAdmin`.
5. Menjalankan `setupDatabase` lagi tidak menghapus data dan tidak mengganti kunci.

## C. Menerbitkan sebagai Web App

1. Klik **Deploy** lalu **New deployment**.
2. Klik ikon roda gigi di samping *Select type* dan pilih **Web app**.
3. Isi:
   - **Execute as**: **Me** (akunmu)
   - **Who has access**: **Anyone** (agar mahasiswa tidak perlu login Google)
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`). Bagikan URL ini ke mahasiswa.
5. **Setiap kali kamu mengubah kode**, klik **Deploy > Manage deployments > ikon pensil > Version: New version > Deploy**. Tanpa ini, URL lama tetap memakai kode lama.

## D. Cara memakai

**Mahasiswa**: buka Web App URL, klik **Daftar**, isi data, **Masuk**, isi Form Pesan, lalu catat nomor tiket. Riwayat dan status tampil di bawah form.

**Admin**: buka Web App URL, geser ke bawah ke footer dan klik **Admin BAKPK**, masukkan kunci admin. Di dashboard kamu bisa melihat statistik, mencari dan memfilter, membuka detail, mengubah status, dan mengekspor CSV.

Kamu juga bisa melihat dan mengedit data langsung di file Google Sheets database.

## E. Hal penting

- **Jangan membagikan file Google Sheets database** ke mahasiswa: isinya data akun (kata sandi tersimpan dalam bentuk hash, bukan teks asli).
- **Jangan mengedit kolom `id`, `tiket`, dan `pass_hash` secara manual.** Menghapus baris di tengah sheet `Pengaduan` dapat membuat nomor tiket baru bentrok. Untuk menandai pengaduan tidak berlaku, ubah statusnya menjadi `Ditolak`.
- **Kuota Google**: Apps Script punya batas harian yang cukup untuk skala kampus kecil, tetapi bukan untuk lalu lintas besar.
- **Kecepatan**: login dan pendaftaran menghitung hash berulang (`HASH_ROUNDS` di `Code.gs`, nilai 1000), sehingga bisa terasa beberapa detik. Kalau terlalu lambat, turunkan nilainya (misalnya 300), tetapi akun yang sudah dibuat dengan nilai lama tidak akan bisa masuk, jadi ubah sebelum ada pengguna sungguhan.
- **Kunci admin** tidak bisa diambil lewat web: hanya tersimpan di Script Properties milikmu.
- Fungsi di `Setup.gs` hanya mau dijalankan oleh pemilik dari editor; pengunjung Web App ditolak.

## F. Masalah umum

| Masalah | Solusi |
|---|---|
| "Database belum disiapkan" | Jalankan `setupDatabase` (bagian B). |
| "Kunci admin belum diatur" / "Kunci admin salah" | Jalankan `tampilkanInfo` untuk melihat kunci, atau `resetKunciAdmin` untuk membuat yang baru. |
| Perubahan kode tidak tampil | Buat **New version** pada Manage deployments (bagian C langkah 5). |
| Halaman minta login Google | Pastikan **Who has access** diset ke **Anyone**, lalu deploy versi baru. |
| `setupDatabase` bilang hanya boleh dijalankan pemilik | Jalankan dari editor script.google.com dengan akun pemilik proyek, bukan dari URL Web App. |
| "Server sedang sibuk" | Banyak orang menulis bersamaan; ulangi beberapa detik kemudian. |
| Tombol tidak bereaksi / muncul pesan harus dibuka lewat URL Web App | Buka lewat Web App URL (`.../exec`), bukan membuka `index.html` langsung. |

## G. Perbedaan dengan versi `server.py`

| | Versi `server.py` | Versi Apps Script |
|---|---|---|
| Database | SQLite (`bakpk.db`) | Google Sheets |
| Menjalankan | Terminal di komputermu | Tidak perlu, di-host Google |
| Hash kata sandi | scrypt | SHA-256 berulang bergaram (lebih lemah) |
| Cocok untuk | Belajar, uji lokal | Pemakaian ringan yang mudah diakses |
