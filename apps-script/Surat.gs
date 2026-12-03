/**
 * Surat.gs : Fitur pengajuan surat (cuti, dispensasi, izin, dll).
 *
 * Cara menambah/mengubah jenis surat: cukup edit daftar SURAT_TEMPLATES di bawah.
 *  - fields : isian yang diminta dari mahasiswa
 *      key (huruf kecil/underscore), label, type: text | textarea | date | select | number
 *      opsional: required:false, options:[...] (untuk select), min/max (untuk number), placeholder, hint
 *  - isi    : paragraf surat. Tulis {{key}} untuk menyisipkan isian.
 *      Yang tersedia otomatis: {{nama}} {{nim}} {{prodi}} {{email}} {{periode}}
 *      ({{periode}} terisi bila ada isian tanggal_mulai dan tanggal_selesai)
 *
 * Ubah SURAT_CONFIG agar kop dan alamat surat sesuai institusimu.
 */

const SURAT_CONFIG = {
  institusi: '[Nama Institusi Anda]',   // GANTI: mis. "Universitas Contoh"
  unit: 'BAKPK',
  kota: '[Kota]',                        // GANTI: mis. "Jakarta"
  penerima: 'Kepala BAKPK',
  penutup: 'Demikian surat permohonan ini saya sampaikan. Atas perhatian dan persetujuan Bapak/Ibu, saya ucapkan terima kasih.'
};

const SURAT_STATUS = ['Diajukan', 'Diverifikasi', 'Disetujui', 'Ditolak', 'Selesai'];
const MAX_SURAT_PENDING = 5; // batas pengajuan berstatus "Diajukan" per mahasiswa

const SURAT_TEMPLATES = [
  {
    id: 'cuti',
    nama: 'Surat Cuti Akademik',
    deskripsi: 'Permohonan cuti kuliah selama satu atau dua semester.',
    perihal: 'Permohonan Cuti Akademik',
    fields: [
      { key: 'tahun_akademik', label: 'Tahun akademik', type: 'text', placeholder: 'mis. 2026/2027', max: 20 },
      { key: 'semester_cuti', label: 'Semester yang dicutikan', type: 'select', options: ['Ganjil', 'Genap'] },
      { key: 'semester_ke', label: 'Saat ini semester ke-', type: 'number', min: 1, max: 14 },
      { key: 'lama', label: 'Lama cuti', type: 'select', options: ['1 (satu) semester', '2 (dua) semester'] },
      { key: 'alasan', label: 'Alasan cuti', type: 'textarea', placeholder: 'Jelaskan alasan pengajuan cuti' }
    ],
    isi: [
      'Dengan ini saya mengajukan permohonan cuti akademik pada semester {{semester_cuti}} tahun akademik {{tahun_akademik}} selama {{lama}}. Saat ini saya sedang menempuh semester ke-{{semester_ke}}.',
      'Adapun alasan permohonan cuti ini adalah sebagai berikut: {{alasan}}'
    ]
  },
  {
    id: 'dispensasi',
    nama: 'Surat Dispensasi',
    deskripsi: 'Permohonan dispensasi kuliah atau ujian karena mengikuti kegiatan/lomba/keperluan penting.',
    perihal: 'Permohonan Dispensasi',
    fields: [
      { key: 'kegiatan', label: 'Nama kegiatan / keperluan', type: 'text', placeholder: 'mis. Lomba karya tulis tingkat nasional' },
      { key: 'tanggal_mulai', label: 'Tanggal mulai', type: 'date' },
      { key: 'tanggal_selesai', label: 'Tanggal selesai', type: 'date' },
      { key: 'matkul', label: 'Mata kuliah / ujian yang terdampak', type: 'textarea', placeholder: 'Tuliskan nama mata kuliah dan dosen pengampu' },
      { key: 'alasan', label: 'Keterangan tambahan', type: 'textarea', required: false }
    ],
    isi: [
      'Dengan ini saya mengajukan permohonan dispensasi karena akan mengikuti kegiatan "{{kegiatan}}" pada {{periode}}.',
      'Akibat kegiatan tersebut, saya tidak dapat mengikuti kegiatan perkuliahan/ujian pada: {{matkul}}',
      'Keterangan tambahan: {{alasan}}'
    ]
  },
  {
    id: 'izin',
    nama: 'Surat Izin Tidak Mengikuti Kuliah',
    deskripsi: 'Pemberitahuan dan permohonan izin tidak masuk kuliah (sakit, keperluan keluarga, dll).',
    perihal: 'Permohonan Izin Tidak Mengikuti Perkuliahan',
    fields: [
      { key: 'kategori', label: 'Alasan izin', type: 'select', options: ['Sakit', 'Keperluan keluarga', 'Keperluan pribadi', 'Lainnya'] },
      { key: 'tanggal_mulai', label: 'Tanggal mulai', type: 'date' },
      { key: 'tanggal_selesai', label: 'Tanggal selesai', type: 'date' },
      { key: 'keterangan', label: 'Keterangan', type: 'textarea', placeholder: 'Jelaskan secara singkat', hint: 'Jika sakit, siapkan surat keterangan dokter untuk diserahkan ke BAKPK.' }
    ],
    isi: [
      'Dengan ini saya mengajukan permohonan izin tidak mengikuti kegiatan perkuliahan pada {{periode}} dengan alasan: {{kategori}}.',
      'Keterangan: {{keterangan}}'
    ]
  },
  {
    id: 'aktif',
    nama: 'Surat Keterangan Aktif Kuliah',
    deskripsi: 'Permohonan surat keterangan bahwa kamu terdaftar dan aktif kuliah.',
    perihal: 'Permohonan Surat Keterangan Aktif Kuliah',
    fields: [
      { key: 'semester', label: 'Semester saat ini', type: 'number', min: 1, max: 14 },
      { key: 'tahun_akademik', label: 'Tahun akademik', type: 'text', placeholder: 'mis. 2026/2027', max: 20 },
      { key: 'keperluan', label: 'Keperluan', type: 'select', options: ['Beasiswa', 'Asuransi / BPJS', 'Tunjangan orang tua', 'Persyaratan magang / kerja', 'Lainnya'] },
      { key: 'keterangan', label: 'Keterangan tambahan', type: 'textarea', required: false }
    ],
    isi: [
      'Dengan ini saya mengajukan permohonan penerbitan surat keterangan aktif kuliah. Saat ini saya terdaftar sebagai mahasiswa aktif pada semester {{semester}} tahun akademik {{tahun_akademik}}.',
      'Surat keterangan tersebut akan saya gunakan untuk keperluan: {{keperluan}}.',
      'Keterangan tambahan: {{keterangan}}'
    ]
  },
  {
    id: 'pengantar',
    nama: 'Surat Pengantar Magang / Penelitian',
    deskripsi: 'Permohonan surat pengantar ke instansi untuk magang, penelitian, atau survei.',
    perihal: 'Permohonan Surat Pengantar',
    fields: [
      { key: 'jenis', label: 'Jenis kegiatan', type: 'select', options: ['Magang', 'Penelitian', 'Survei / observasi'] },
      { key: 'instansi', label: 'Nama instansi tujuan', type: 'text' },
      { key: 'alamat_instansi', label: 'Alamat instansi', type: 'text', max: 250 },
      { key: 'tanggal_mulai', label: 'Tanggal mulai', type: 'date' },
      { key: 'tanggal_selesai', label: 'Tanggal selesai', type: 'date' },
      { key: 'topik', label: 'Bidang / judul kegiatan', type: 'text', max: 250 }
    ],
    isi: [
      'Dengan ini saya mengajukan permohonan surat pengantar untuk melaksanakan kegiatan {{jenis}} pada {{instansi}}, yang beralamat di {{alamat_instansi}}.',
      'Kegiatan tersebut direncanakan berlangsung pada {{periode}} dengan bidang/judul: {{topik}}.'
    ]
  },
  {
    id: 'kegiatan',
    nama: 'Surat Izin Kegiatan Kemahasiswaan',
    deskripsi: 'Permohonan izin penyelenggaraan kegiatan organisasi atau kepanitiaan.',
    perihal: 'Permohonan Izin Kegiatan',
    fields: [
      { key: 'nama_kegiatan', label: 'Nama kegiatan', type: 'text' },
      { key: 'penyelenggara', label: 'Organisasi / panitia penyelenggara', type: 'text' },
      { key: 'tanggal_mulai', label: 'Tanggal mulai', type: 'date' },
      { key: 'tanggal_selesai', label: 'Tanggal selesai', type: 'date' },
      { key: 'tempat', label: 'Tempat kegiatan', type: 'text' },
      { key: 'peserta', label: 'Perkiraan jumlah peserta', type: 'number', min: 1, max: 100000 },
      { key: 'deskripsi', label: 'Deskripsi singkat kegiatan', type: 'textarea' }
    ],
    isi: [
      'Dengan ini saya, selaku perwakilan {{penyelenggara}}, bermaksud menyelenggarakan kegiatan "{{nama_kegiatan}}" pada {{periode}} bertempat di {{tempat}}, dengan perkiraan jumlah peserta {{peserta}} orang.',
      'Deskripsi kegiatan: {{deskripsi}}',
      'Sehubungan dengan hal tersebut, saya mohon izin penyelenggaraan kegiatan tersebut.'
    ]
  },
  {
    id: 'lainnya',
    nama: 'Surat Lainnya',
    deskripsi: 'Untuk jenis surat lain yang belum tersedia. Jelaskan keperluanmu dengan jelas.',
    perihal: '{{perihal}}',
    fields: [
      { key: 'perihal', label: 'Perihal surat', type: 'text' },
      { key: 'isi_surat', label: 'Isi permohonan', type: 'textarea', max: 1500 }
    ],
    isi: ['{{isi_surat}}']
  }
];

// ====== API ======

/** Daftar template + konfigurasi surat (untuk membuat form dan pratinjau di browser). */
function apiTemplateSurat() {
  return handle_(function () {
    return { config: SURAT_CONFIG, status: SURAT_STATUS, templates: SURAT_TEMPLATES };
  });
}

function apiAjukanSurat(token, d) {
  return handle_(function () {
    const u = requireUser_(token);
    d = d || {};
    const tpl = findTemplate_(clean_(d.jenis, 30));
    if (!tpl) fail_('Jenis surat tidak valid.');
    const data = validateSurat_(tpl, d.data);

    return withLock_(function () {
      const sh = sheet_(SHEET_SURAT);
      const all = rows_(sh);
      const pending = all.filter(function (r) {
        return String(r[SR.USER]) === String(u[U.ID]) && String(r[SR.STATUS]) === 'Diajukan';
      }).length;
      if (pending >= MAX_SURAT_PENDING) {
        fail_('Anda masih memiliki ' + pending + ' pengajuan surat yang belum diproses. Tunggu hingga diproses BAKPK.');
      }
      const id = all.length + 1;
      const tiket = 'SRT-' + ('0000' + id).slice(-4);
      const ts = nowIso_();
      appendRow_(sh, [id, tiket, u[U.ID], tpl.id, JSON.stringify(data), 'Diajukan', '', ts, ts]);
      return { tiket: tiket };
    });
  });
}

function apiRiwayatSurat(token) {
  return handle_(function () {
    const u = requireUser_(token);
    return rows_(sheet_(SHEET_SURAT))
      .filter(function (r) { return String(r[SR.USER]) === String(u[U.ID]); })
      .reverse()
      .slice(0, 50)
      .map(function (r) {
        return {
          tiket: r[SR.TIKET], jenis: r[SR.JENIS], data: parseJson_(r[SR.DATA]), status: r[SR.STATUS],
          catatan: String(r[SR.CATATAN] || ''), created_at: r[SR.CREATED], updated_at: r[SR.UPDATED]
        };
      });
  });
}

function apiAdminSuratList(key) {
  return handle_(function () {
    requireAdmin_(key);
    const users = {};
    rows_(sheet_(SHEET_USERS)).forEach(function (r) { users[String(r[U.ID])] = r; });
    return rows_(sheet_(SHEET_SURAT)).reverse().map(function (r) {
      const u = users[String(r[SR.USER])] || [];
      return {
        tiket: r[SR.TIKET], jenis: r[SR.JENIS], data: parseJson_(r[SR.DATA]), status: r[SR.STATUS],
        catatan: String(r[SR.CATATAN] || ''), created_at: r[SR.CREATED], updated_at: r[SR.UPDATED],
        nama: u[U.NAMA] || '(akun dihapus)', nim: String(u[U.NIM] || ''), prodi: u[U.PRODI] || '', email: u[U.EMAIL] || ''
      };
    });
  });
}

function apiAdminSuratStatus(key, tiket, status, catatan) {
  return handle_(function () {
    requireAdmin_(key);
    tiket = clean_(tiket, 20);
    status = clean_(status, 30);
    catatan = clean_(catatan, 500);
    if (SURAT_STATUS.indexOf(status) < 0) fail_('Status tidak valid.');
    if (status === 'Ditolak' && !catatan) fail_('Isi catatan alasan penolakan agar mahasiswa tahu sebabnya.');
    return withLock_(function () {
      const sh = sheet_(SHEET_SURAT);
      const rows = rows_(sh);
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i][SR.TIKET]) === tiket) {
          const r = sh.getRange(i + 2, SR.STATUS + 1, 1, 2);
          r.setNumberFormat('@'); r.setValues([[status, catatan]]);
          const r2 = sh.getRange(i + 2, SR.UPDATED + 1, 1, 1);
          r2.setNumberFormat('@'); r2.setValues([[nowIso_()]]);
          return true;
        }
      }
      fail_('Tiket tidak ditemukan.');
    });
  });
}

// ====== Fungsi bantu (privat) ======

function findTemplate_(id) {
  for (let i = 0; i < SURAT_TEMPLATES.length; i++) if (SURAT_TEMPLATES[i].id === id) return SURAT_TEMPLATES[i];
  return null;
}

function parseJson_(s) {
  try { const o = JSON.parse(String(s)); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
}

function validDate_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return false;
  const y = d.getUTCFullYear();
  return y >= 2000 && y <= 2100;
}

/** Memeriksa isian sesuai template. Hanya isian yang dikenal yang disimpan; hasilnya objek berisi teks. */
function validateSurat_(tpl, raw) {
  raw = (raw && typeof raw === 'object') ? raw : {};
  const out = {};
  tpl.fields.forEach(function (f) {
    const required = f.required !== false;
    const v = clean_(raw[f.key], f.type === 'textarea' ? (f.max || 1000) : (f.max || 150));
    if (!v) {
      if (required) fail_('Isi kolom "' + f.label + '".');
      out[f.key] = '';
      return;
    }
    if (f.type === 'select' && f.options.indexOf(v) < 0) fail_('Pilihan "' + f.label + '" tidak valid.');
    if (f.type === 'date' && !validDate_(v)) fail_('Tanggal pada "' + f.label + '" tidak valid.');
    if (f.type === 'number') {
      if (!/^\d{1,6}$/.test(v)) fail_('"' + f.label + '" harus berupa angka.');
      const n = Number(v);
      if (n < (f.min || 0) || n > (f.max || 999999)) fail_('"' + f.label + '" harus antara ' + (f.min || 0) + ' dan ' + (f.max || 999999) + '.');
    }
    if (f.type === 'textarea' && required && v.length < 10) fail_('"' + f.label + '" terlalu singkat (minimal 10 karakter).');
    out[f.key] = v;
  });
  if (out.tanggal_mulai && out.tanggal_selesai && out.tanggal_selesai < out.tanggal_mulai) {
    fail_('Tanggal selesai tidak boleh sebelum tanggal mulai.');
  }
  return out;
}
