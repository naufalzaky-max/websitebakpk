/**
 * Code.gs : Backend sistem pengaduan mahasiswa BAKPK (Google Apps Script)
 *
 * - Database : Google Sheets (dibuat otomatis oleh Setup.gs)
 * - Tampilan : index.html (disajikan sebagai Web App)
 * - Fungsi yang namanya berakhiran garis bawah (_) bersifat privat dan
 *   tidak bisa dipanggil dari browser.
 */

// ====== Konstanta ======
const SHEET_USERS = 'Users';
const SHEET_SESSIONS = 'Sessions';
const SHEET_ADUAN = 'Pengaduan';
const SHEET_SURAT = 'Surat';

const HEADERS = {
  [SHEET_USERS]: ['id', 'nama', 'nim', 'prodi', 'email', 'pass_hash', 'created_at'],
  [SHEET_SESSIONS]: ['token_hash', 'user_id', 'expires_at'],
  [SHEET_ADUAN]: ['id', 'tiket', 'user_id', 'kategori', 'subjek', 'pesan', 'anonim', 'status', 'created_at', 'updated_at'],
  [SHEET_SURAT]: ['id', 'tiket', 'user_id', 'jenis', 'data', 'status', 'catatan', 'created_at', 'updated_at']
};

// indeks kolom (mulai dari 0)
const U = { ID: 0, NAMA: 1, NIM: 2, PRODI: 3, EMAIL: 4, PASS: 5, CREATED: 6 };
const S = { TOKEN: 0, USER: 1, EXP: 2 };
const A = { ID: 0, TIKET: 1, USER: 2, KAT: 3, SUBJ: 4, PESAN: 5, ANON: 6, STATUS: 7, CREATED: 8, UPDATED: 9 };
const SR = { ID: 0, TIKET: 1, USER: 2, JENIS: 3, DATA: 4, STATUS: 5, CATATAN: 6, CREATED: 7, UPDATED: 8 };

const KATEGORI = ['Akademik', 'Fasilitas', 'Kemahasiswaan', 'Administrasi', 'Lainnya'];
const STATUS = ['Diterima', 'Diverifikasi', 'Diproses', 'Selesai', 'Ditolak'];
const SESSION_DAYS = 7;
const HASH_ROUNDS = 1000;
const MAX_FAILS = 10;          // percobaan gagal sebelum dikunci
const FAIL_WINDOW_SEC = 300;   // lama kunci (detik)
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// ====== Halaman ======
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('BAKPK | Pengaduan Mahasiswa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ====== API publik (dipanggil dari index.html lewat google.script.run) ======

function apiRegister(d) {
  return handle_(function () {
    d = d || {};
    const nama = clean_(d.nama, 100);
    const nim = clean_(d.nim, 30);
    const prodi = clean_(d.prodi, 100);
    const email = clean_(d.email, 120).toLowerCase();
    const password = typeof d.password === 'string' ? d.password : '';

    if (!nama || !nim || !prodi || !email) fail_('Semua kolom wajib diisi.');
    if (!EMAIL_RE.test(email)) fail_('Format email tidak valid.');
    if (password.length < 8 || password.length > 128) fail_('Kata sandi minimal 8 karakter.');

    const passHash = hashPassword_(password); // dihitung di luar kunci karena agak lambat

    return withLock_(function () {
      const sh = sheet_(SHEET_USERS);
      const rows = rows_(sh);
      const dup = rows.some(function (r) {
        return String(r[U.NIM]).toLowerCase() === nim.toLowerCase() ||
               String(r[U.EMAIL]).toLowerCase() === email;
      });
      if (dup) fail_('NIM atau email sudah terdaftar.');
      appendRow_(sh, [rows.length + 1, nama, nim, prodi, email, passHash, nowIso_()]);
      return true;
    });
  });
}

function apiLogin(d) {
  return handle_(function () {
    d = d || {};
    const ident = clean_(d.user, 120).toLowerCase();
    const password = typeof d.password === 'string' ? d.password : '';
    if (!ident || !password) fail_('Isi NIM/email dan kata sandi.');

    const tkey = 'lg_' + toHex_(sha256Str_(ident));
    if (throttled_(tkey)) fail_('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');

    const user = rows_(sheet_(SHEET_USERS)).find(function (r) {
      return String(r[U.NIM]).toLowerCase() === ident || String(r[U.EMAIL]).toLowerCase() === ident;
    });
    if (!user || !verifyPassword_(password, String(user[U.PASS]))) {
      noteFail_(tkey);
      fail_('NIM/email atau kata sandi salah.');
    }
    clearFails_(tkey);

    const token = randomHex_(32) + randomHex_(32);
    const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
    withLock_(function () {
      const sh = sheet_(SHEET_SESSIONS);
      appendRow_(sh, [toHex_(sha256Str_(token)), user[U.ID], expires]);
      purgeSessions_(sh);
    });
    return { token: token, user: { nama: user[U.NAMA], nim: String(user[U.NIM]), email: user[U.EMAIL], prodi: user[U.PRODI] } };
  });
}

function apiLogout(token) {
  return handle_(function () {
    token = typeof token === 'string' ? token : '';
    if (token.length < 32) return true;
    const th = toHex_(sha256Str_(token));
    withLock_(function () {
      const sh = sheet_(SHEET_SESSIONS);
      const rows = rows_(sh);
      for (let i = rows.length - 1; i >= 0; i--) {
        if (String(rows[i][S.TOKEN]) === th) sh.deleteRow(i + 2);
      }
    });
    return true;
  });
}

function apiMe(token) {
  return handle_(function () {
    const u = requireUser_(token);
    return { nama: u[U.NAMA], nim: String(u[U.NIM]), email: u[U.EMAIL], prodi: u[U.PRODI] };
  });
}

function apiBuatPengaduan(token, d) {
  return handle_(function () {
    const u = requireUser_(token);
    d = d || {};
    const kategori = clean_(d.kategori, 40);
    const subjek = clean_(d.subjek, 500);
    const pesan = typeof d.pesan === 'string' ? d.pesan.trim() : '';
    const anonim = d.anonim === true ? '1' : '0';

    if (KATEGORI.indexOf(kategori) < 0) fail_('Kategori tidak valid.');
    if (!subjek || subjek.length > 100) fail_('Subjek wajib diisi (maksimal 100 karakter).');
    if (pesan.length < 20 || pesan.length > 1500) fail_('Isi pengaduan 20 sampai 1500 karakter.');

    return withLock_(function () {
      const sh = sheet_(SHEET_ADUAN);
      const id = rows_(sh).length + 1;
      const tiket = 'BKP-' + ('0000' + id).slice(-4);
      const ts = nowIso_();
      appendRow_(sh, [id, tiket, u[U.ID], kategori, subjek, pesan, anonim, 'Diterima', ts, ts]);
      return { tiket: tiket };
    });
  });
}

function apiRiwayat(token) {
  return handle_(function () {
    const u = requireUser_(token);
    return rows_(sheet_(SHEET_ADUAN))
      .filter(function (r) { return String(r[A.USER]) === String(u[U.ID]); })
      .reverse()
      .slice(0, 50)
      .map(function (r) {
        return { tiket: r[A.TIKET], kategori: r[A.KAT], subjek: r[A.SUBJ], status: r[A.STATUS], created_at: r[A.CREATED] };
      });
  });
}

// ====== API admin (butuh kunci admin dari Script Properties) ======

function apiAdminList(key) {
  return handle_(function () {
    requireAdmin_(key);
    const users = {};
    rows_(sheet_(SHEET_USERS)).forEach(function (r) { users[String(r[U.ID])] = r; });
    return rows_(sheet_(SHEET_ADUAN)).reverse().map(function (r) {
      const u = users[String(r[A.USER])] || [];
      const anon = String(r[A.ANON]) === '1';
      return {
        id: r[A.ID], tiket: r[A.TIKET], kategori: r[A.KAT], subjek: r[A.SUBJ], pesan: r[A.PESAN],
        status: r[A.STATUS], anonim: anon, created_at: r[A.CREATED],
        nama: anon ? '(anonim)' : (u[U.NAMA] || '(akun dihapus)'),
        nim: anon ? '(anonim)' : String(u[U.NIM] || ''),
        email: anon ? '(anonim)' : (u[U.EMAIL] || ''),
        prodi: anon ? '(anonim)' : (u[U.PRODI] || '')
      };
    });
  });
}

function apiAdminStatus(key, tiket, status) {
  return handle_(function () {
    requireAdmin_(key);
    status = clean_(status, 30);
    tiket = clean_(tiket, 20);
    if (STATUS.indexOf(status) < 0) fail_('Status tidak valid.');
    return withLock_(function () {
      const sh = sheet_(SHEET_ADUAN);
      const rows = rows_(sh);
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i][A.TIKET]) === tiket) {
          const r = sh.getRange(i + 2, A.STATUS + 1, 1, 1);
          r.setNumberFormat('@'); r.setValues([[status]]);
          const r2 = sh.getRange(i + 2, A.UPDATED + 1, 1, 1);
          r2.setNumberFormat('@'); r2.setValues([[nowIso_()]]);
          return true;
        }
      }
      fail_('Tiket tidak ditemukan.');
    });
  });
}

// ====== Fungsi bantu (privat) ======

function fail_(msg) { throw new Error('USER:' + msg); }

function handle_(fn) {
  try {
    return { ok: true, data: fn() };
  } catch (e) {
    const m = String((e && e.message) || e);
    if (m.indexOf('USER:') === 0) return { ok: false, error: m.slice(5) };
    console.error((e && e.stack) || e);
    return { ok: false, error: 'Terjadi kesalahan di server. Coba lagi, atau hubungi admin.' };
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) fail_('Server sedang sibuk, coba lagi sebentar lagi.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function clean_(v, max) {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  return String(v).trim().slice(0, max);
}

function nowIso_() { return new Date().toISOString(); }

function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) fail_('Database belum disiapkan. Pemilik harus menjalankan setupDatabase() di Setup.gs.');
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    console.error(e);
    fail_('Database tidak dapat dibuka. Pemilik perlu memeriksa file Google Sheets-nya.');
  }
}

function sheet_(name) {
  const sh = db_().getSheetByName(name);
  if (!sh) fail_('Sheet "' + name + '" tidak ditemukan. Jalankan ulang setupDatabase().');
  return sh;
}

function rows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
}

// Semua sel ditulis sebagai TEKS agar isi seperti "=1+1" tidak dijalankan sebagai rumus.
function appendRow_(sh, values) {
  const row = sh.getLastRow() + 1;
  const range = sh.getRange(row, 1, 1, values.length);
  range.setNumberFormat('@');
  range.setValues([values.map(function (v) { return String(v); })]);
  return row;
}

function purgeSessions_(sh) {
  const rows = rows_(sh);
  const now = nowIso_();
  let removed = 0;
  for (let i = rows.length - 1; i >= 0 && removed < 50; i--) {
    if (String(rows[i][S.EXP]) < now) { sh.deleteRow(i + 2); removed++; }
  }
}

function requireUser_(token) {
  token = typeof token === 'string' ? token : '';
  if (token.length < 32) fail_('Silakan masuk terlebih dahulu.');
  const th = toHex_(sha256Str_(token));
  const s = rows_(sheet_(SHEET_SESSIONS)).find(function (r) { return String(r[S.TOKEN]) === th; });
  if (!s || String(s[S.EXP]) < nowIso_()) fail_('Sesi berakhir. Silakan masuk terlebih dahulu.');
  const u = rows_(sheet_(SHEET_USERS)).find(function (r) { return String(r[U.ID]) === String(s[S.USER]); });
  if (!u) fail_('Silakan masuk terlebih dahulu.');
  return u;
}

function requireAdmin_(key) {
  const real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real) fail_('Kunci admin belum diatur. Pemilik harus menjalankan setupDatabase() di Setup.gs.');
  if (throttled_('adm_fail')) fail_('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  if (typeof key !== 'string' || !safeEqual_(key, real)) {
    noteFail_('adm_fail');
    fail_('Kunci admin salah.');
  }
}

// ---- pembatas percobaan gagal (disimpan di cache) ----
function throttled_(key) {
  return Number(CacheService.getScriptCache().get(key) || 0) >= MAX_FAILS;
}
function noteFail_(key) {
  const c = CacheService.getScriptCache();
  c.put(key, String(Number(c.get(key) || 0) + 1), FAIL_WINDOW_SEC);
}
function clearFails_(key) { CacheService.getScriptCache().remove(key); }

// ---- kripto sederhana ----
function sha256Str_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
}
function sha256Bytes_(b) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
}
function toHex_(bytes) {
  return bytes.map(function (b) { return ((b < 0 ? b + 256 : b)).toString(16).padStart(2, '0'); }).join('');
}
function randomHex_(n) {
  let out = '';
  while (out.length < n) out += Utilities.getUuid().replace(/-/g, '');
  return out.slice(0, n);
}
function safeEqual_(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
// Hash berulang bergaram. Format tersimpan: "garam$hash".
function hashPassword_(password, salt) {
  salt = salt || randomHex_(32);
  const saltBytes = Utilities.newBlob(salt).getBytes();
  let bytes = sha256Str_(salt + ':' + password);
  for (let i = 0; i < HASH_ROUNDS; i++) bytes = sha256Bytes_(bytes.concat(saltBytes));
  return salt + '$' + toHex_(bytes);
}
function verifyPassword_(password, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 2) return false;
  return safeEqual_(hashPassword_(password, parts[0]), stored);
}
