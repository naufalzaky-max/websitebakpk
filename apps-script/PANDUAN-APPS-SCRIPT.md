# Panduan Deploy: Versi Google Apps Script

Versi ini tidak memakai `server.py`. Backend berjalan di Google Apps Script dan database-nya adalah **Google Sheets** milik akun Google kamu. Tidak perlu menjalankan apa pun di komputer.

File di folder ini:
| File | Fungsi |
|---|---|
| `Code.gs` | Backend: register, login, pengaduan, fungsi admin |
| `Setup.gs` | Menyiapkan database Google Sheets dan kunci admin (dijalankan sekali) |
| `Surat.gs` | Fitur pengajuan surat: daftar template surat dan fungsinya (mudah diedit) |
| `index.html` | Tampilan website mahasiswa dan dashboard admin |
| `appsscript.json` | Pengaturan proyek (zona waktu Jakarta, akses Web App) |

## A. Memasang (sekali saja)

1. Buka https://script.google.com lalu klik **Proyek baru** (New project). Beri nama, misalnya `Pengaduan BAKPK`.
2. **Code.gs**: di editor, buka berkas `Code.gs` bawaan, hapus isinya, lalu tempel isi `Code.gs` dari folder ini.
3. **Setup.gs**: klik tanda **+** di samping *Files*, pilih **Script**, beri nama `Setup`, lalu tempel isi `Setup.gs`.
4. **Surat.gs**: klik **+** lagi, pilih **Script**, beri nama `Surat`, lalu tempel isi `Surat.gs`.
5. **index.html**: klik **+**, pilih **HTML**, beri nama `index` (huruf kecil semua, tanpa `.html`), lalu tempel isi `index.html`.
6. (Opsional, disarankan) Klik ikon roda gigi **Project Settings**, centang **Show "appsscript.json" manifest file in editor**, buka `appsscript.json`, lalu tempel isi `appsscript.json` dari folder ini.
7. Klik **Save** (ikon disket).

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

---

## H. Fitur Pengajuan Surat

Mahasiswa bisa mengajukan surat dari template: **Cuti Akademik, Dispensasi, Izin Tidak Mengikuti Kuliah, Keterangan Aktif Kuliah, Pengantar Magang/Penelitian, Izin Kegiatan Kemahasiswaan, dan Surat Lainnya**.

### Memperbarui dari versi sebelumnya (wajib jika sudah pernah deploy)
1. Ganti isi `Code.gs` dan `index.html` dengan versi terbaru, lalu tambahkan berkas baru `Surat.gs` (langkah A.4).
2. Jalankan **`setupDatabase`** sekali lagi. Ini menambah sheet `Surat` di database. **Data lama dan kunci admin tidak berubah.**
3. **Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.**

### Menyesuaikan kop surat (penting)
Buka `Surat.gs` dan ubah `SURAT_CONFIG` di bagian atas:
```
institusi: '[Nama Institusi Anda]',   // ganti dengan nama kampusmu
kota: '[Kota]',                        // ganti dengan kota, mis. 'Jakarta'
penerima: 'Kepala BAKPK',
```
Tanpa diubah, kop surat akan tertulis `[Nama Institusi Anda]` dan `[Kota]`.

### Langkah untuk mahasiswa
1. Masuk, lalu buka bagian **Pengajuan Surat** (menu atas).
2. Pilih jenis surat, isi kolom yang muncul, lalu klik **Kirim Pengajuan**. Catat nomor `SRT-0001` dan seterusnya.
3. Pantau di **Riwayat Pengajuan Surat**: status (Diajukan, Diverifikasi, Disetujui, Ditolak, Selesai) dan catatan dari BAKPK.
4. Klik **Lihat surat** untuk membaca suratnya, lalu **Cetak / Simpan PDF** atau **Unduh Word (.doc)**.
5. Surat berlabel **DRAFT** sampai disetujui BAKPK. Setelah disetujui, label itu hilang dan muncul keterangan persetujuan.

Batas: maksimal **5 pengajuan berstatus "Diajukan"** sekaligus per mahasiswa. Pengajuan yang sudah dikirim tidak bisa diubah.

### Langkah untuk admin
1. Buka dashboard admin, klik tab **Pengajuan Surat**.
2. Gunakan pencarian dan filter status/jenis. Klik satu baris untuk melihat isian pemohon.
3. Pilih status baru dan tulis **catatan untuk mahasiswa** (wajib jika **Ditolak**), lalu **Simpan status**.
4. **Lihat surat** menampilkan surat jadi (bisa dicetak). **Ekspor CSV** menyimpan daftar pengajuan.

### Menambah atau mengubah jenis surat
Edit daftar `SURAT_TEMPLATES` di `Surat.gs` (petunjuk lengkap ada di komentar bagian atas berkas). Setiap jenis surat punya `fields` (kolom isian) dan `isi` (paragraf surat dengan penanda `{{nama_kolom}}`). Tidak perlu mengubah berkas lain. Setelah mengubah, deploy **New version**. Jangan mengganti `id` jenis surat yang sudah dipakai, karena pengajuan lama merujuk ke `id` itu.

### Yang perlu diketahui
- **Template contoh** ini disusun umum. Sesuaikan kalimat dan ketentuannya dengan aturan kampusmu.
- Surat dibuat **dari isian dan data akun**, tanpa tanda tangan atau stempel. Dokumen pendukung (mis. surat dokter) diserahkan langsung ke BAKPK; website belum bisa mengunggah lampiran.
- Tombol **Cetak** dan **Unduh Word** memakai fitur browser. Di halaman Web App Google, pencetakan atau pengunduhan bisa dibatasi oleh browser tertentu. Jika tombol Cetak tidak memunculkan dialog, pakai **Unduh Word**, atau buka Web App di tab baru.
