/**
 * Setup.gs : Menyiapkan database Google Sheets dan kunci admin.
 *
 * Jalankan SEKALI dari editor Apps Script: pilih fungsi "setupDatabase" lalu klik Run.
 * Setelah selesai, buka Lihat > Log eksekusi untuk melihat tautan database dan kunci admin.
 *
 * Semua fungsi di file ini hanya mau dijalankan oleh pemilik skrip dari editor,
 * bukan oleh pengunjung Web App.
 */

function ownerOnly_() {
  const active = Session.getActiveUser().getEmail();
  const effective = Session.getEffectiveUser().getEmail();
  if (!active || active !== effective) {
    throw new Error('Fungsi ini hanya boleh dijalankan oleh pemilik skrip dari editor Apps Script.');
  }
}

/** Membuat file Google Sheets (3 sheet), mengisi judul kolom, dan membuat kunci admin. */
function setupDatabase() {
  ownerOnly_();
  const props = PropertiesService.getScriptProperties();

  // 1. Buka database yang sudah ada, atau buat baru
  let ss = null;
  const existingId = props.getProperty('SPREADSHEET_ID');
  if (existingId) {
    try { ss = SpreadsheetApp.openById(existingId); } catch (e) { ss = null; }
  }
  let created = false;
  if (!ss) {
    ss = SpreadsheetApp.create('Database BAKPK - Pengaduan Mahasiswa');
    props.setProperty('SPREADSHEET_ID', ss.getId());
    created = true;
  }

  // 2. Siapkan sheet dan judul kolom (data yang sudah ada tidak dihapus)
  Object.keys(HEADERS).forEach(function (name) {
    const headers = HEADERS[name];
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const range = sh.getRange(1, 1, 1, headers.length);
    range.setNumberFormat('@');
    range.setValues([headers]);
    range.setFontWeight('bold');
    range.setBackground('#12326b');
    range.setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });

  // 3. Hapus lembar bawaan yang kosong (nama bergantung bahasa akun)
  ['Sheet1', 'Sheet 1', 'Lembar1', 'Lembar 1'].forEach(function (n) {
    const def = ss.getSheetByName(n);
    if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  });

  // 4. Kunci admin (dibuat sekali; gunakan resetKunciAdmin() untuk menggantinya)
  let key = props.getProperty('ADMIN_KEY');
  let newKey = false;
  if (!key) {
    key = randomHex_(24);
    props.setProperty('ADMIN_KEY', key);
    newKey = true;
  }

  Logger.log('=== SETUP SELESAI ===');
  Logger.log(created ? 'Database BARU dibuat.' : 'Database yang sudah ada dipakai kembali.');
  Logger.log('Tautan database : ' + ss.getUrl());
  Logger.log((newKey ? 'Kunci admin BARU : ' : 'Kunci admin      : ') + key);
  Logger.log('Langkah berikutnya: Deploy > New deployment > Web app (lihat PANDUAN).');
  Logger.log('Simpan kunci admin di tempat aman dan jangan dibagikan.');
}

/** Menampilkan kembali tautan database dan kunci admin di Log eksekusi. */
function tampilkanInfo() {
  ownerOnly_();
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SPREADSHEET_ID');
  Logger.log('Tautan database : ' + (id ? SpreadsheetApp.openById(id).getUrl() : '(belum ada, jalankan setupDatabase)'));
  Logger.log('Kunci admin      : ' + (props.getProperty('ADMIN_KEY') || '(belum ada, jalankan setupDatabase)'));
}

/** Membuat kunci admin baru (kunci lama langsung tidak berlaku). */
function resetKunciAdmin() {
  ownerOnly_();
  const key = randomHex_(24);
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', key);
  Logger.log('Kunci admin BARU : ' + key);
}

/** Memeriksa kondisi database tanpa menampilkan data sensitif. */
function cekDatabase() {
  ownerOnly_();
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SPREADSHEET_ID');
  if (!id) { Logger.log('Database belum disiapkan. Jalankan setupDatabase().'); return; }
  const ss = SpreadsheetApp.openById(id);
  Object.keys(HEADERS).forEach(function (name) {
    const sh = ss.getSheetByName(name);
    Logger.log(name + ' : ' + (sh ? Math.max(sh.getLastRow() - 1, 0) + ' baris data' : 'SHEET HILANG'));
  });
  Logger.log('Kunci admin : ' + (props.getProperty('ADMIN_KEY') ? 'sudah diatur' : 'BELUM diatur'));
}
