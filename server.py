#!/usr/bin/env python3
"""
Server website pengaduan BAKPK (prototipe).
Hanya memakai pustaka bawaan Python: tidak perlu pip install.

Jalankan:   python3 server.py
Buka:       http://localhost:8000
Database:   bakpk.db (SQLite, dibuat otomatis)

Opsional (untuk melihat pengaduan sebagai admin):
    BAKPK_ADMIN_KEY="kunci-rahasia-anda" python3 server.py
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
import traceback
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
DB_PATH = BASE / "bakpk.db"
PORT = int(os.environ.get("PORT", "8000"))
ADMIN_KEY = os.environ.get("BAKPK_ADMIN_KEY", "")
SESSION_DAYS = 7
MAX_BODY = 20_000
KATEGORI = {"Akademik", "Fasilitas", "Kemahasiswaan", "Administrasi", "Lainnya"}
STATUS = {"Diterima", "Diverifikasi", "Diproses", "Selesai", "Ditolak"}
STATIC = {
    "/": "index.html", "/index.html": "index.html", "/app.js": "app.js",
    "/admin": "admin.html", "/admin.html": "admin.html", "/admin.js": "admin.js",
}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nama        TEXT NOT NULL,
    nim         TEXT NOT NULL UNIQUE,
    prodi       TEXT NOT NULL,
    email       TEXT NOT NULL UNIQUE,
    pass_hash   TEXT NOT NULL,
    created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash  TEXT PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pengaduan (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    tiket       TEXT UNIQUE,
    user_id     INTEGER NOT NULL REFERENCES users(id),
    kategori    TEXT NOT NULL,
    subjek      TEXT NOT NULL,
    pesan       TEXT NOT NULL,
    anonim      INTEGER NOT NULL DEFAULT 0,
    status      TEXT NOT NULL DEFAULT 'Diterima',
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pengaduan_user ON pengaduan(user_id);
CREATE INDEX IF NOT EXISTS idx_pengaduan_status ON pengaduan(status);
"""


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    with db() as c:
        c.executescript(SCHEMA)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def hash_password(password, salt=None, method=None):
    """Format tersimpan: 'salt$hash' (scrypt) atau 'p$salt$hash' (PBKDF2, cadangan
    untuk Python yang dibangun tanpa dukungan scrypt)."""
    salt = salt or secrets.token_bytes(16)
    method = method or ("scrypt" if hasattr(hashlib, "scrypt") else "pbkdf2")
    if method == "scrypt":
        h = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
        return salt.hex() + "$" + h.hex()
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000, dklen=32)
    return "p$" + salt.hex() + "$" + h.hex()


def verify_password(password, stored):
    try:
        parts = stored.split("$")
        if len(parts) == 3 and parts[0] == "p":
            return hmac.compare_digest(hash_password(password, bytes.fromhex(parts[1]), "pbkdf2"), stored)
        if len(parts) == 2 and hasattr(hashlib, "scrypt"):
            return hmac.compare_digest(hash_password(password, bytes.fromhex(parts[0]), "scrypt"), stored)
        return False
    except ValueError:
        return False


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


# pembatas percobaan login sederhana (per IP), disimpan di memori
_attempts = {}


def too_many_attempts(ip):
    t = time.time()
    recent = [x for x in _attempts.get(ip, []) if t - x < 300]
    _attempts[ip] = recent
    return len(recent) >= 10


def note_attempt(ip):
    _attempts.setdefault(ip, []).append(time.time())


class Handler(BaseHTTPRequestHandler):
    server_version = "BAKPK/1.0"

    # ---------- util ----------
    def log_message(self, fmt, *args):
        pass  # sunyikan log bawaan

    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def error(self, status, msg):
        self.send_json({"error": msg}, status)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            return None
        try:
            data = json.loads(self.rfile.read(length))
            return data if isinstance(data, dict) else None
        except (ValueError, UnicodeDecodeError):
            return None

    def bearer(self):
        auth = self.headers.get("Authorization", "")
        return auth[7:].strip() if auth.startswith("Bearer ") else ""

    def current_user(self):
        token = self.bearer()
        if not token:
            return None
        with db() as c:
            row = c.execute(
                "SELECT u.* , s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id "
                "WHERE s.token_hash = ?", (token_hash(token),)).fetchone()
        if not row or row["expires_at"] < now():
            return None
        return row

    def is_admin(self):
        key = self.headers.get("X-Admin-Key", "")
        return bool(ADMIN_KEY) and hmac.compare_digest(key, ADMIN_KEY)

    # ---------- pembungkus: error tak terduga dijawab JSON dan dicetak di terminal ----------
    def _safe(self, fn):
        try:
            fn()
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            traceback.print_exc()
            try:
                self.error(500, "Terjadi kesalahan di server. Lihat jendela terminal tempat server.py berjalan.")
            except Exception:
                pass

    def do_GET(self):
        self._safe(self._get)

    def do_POST(self):
        self._safe(self._post)

    # ---------- GET ----------
    def _get(self):
        path = self.path.split("?")[0]
        if path in STATIC:
            return self.serve_file(STATIC[path])
        if path == "/api/me":
            u = self.current_user()
            if not u:
                return self.error(401, "Belum masuk.")
            return self.send_json({"nama": u["nama"], "nim": u["nim"], "email": u["email"]})
        if path == "/api/pengaduan":
            u = self.current_user()
            if not u:
                return self.error(401, "Silakan masuk terlebih dahulu.")
            with db() as c:
                rows = c.execute(
                    "SELECT tiket, kategori, subjek, status, created_at FROM pengaduan "
                    "WHERE user_id = ? ORDER BY id DESC LIMIT 50", (u["id"],)).fetchall()
            return self.send_json([dict(r) for r in rows])
        if path == "/api/admin/pengaduan":
            if not self.is_admin():
                return self.error(403, "Akses admin ditolak.")
            with db() as c:
                rows = c.execute(
                    "SELECT p.id, p.tiket, p.kategori, p.subjek, p.pesan, p.status, p.anonim, "
                    "p.created_at, u.nama, u.nim, u.email, u.prodi "
                    "FROM pengaduan p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                if d["anonim"]:  # sembunyikan identitas pelapor anonim
                    d["nama"] = d["nim"] = d["email"] = d["prodi"] = "(anonim)"
                out.append(d)
            return self.send_json(out)
        self.error(404, "Tidak ditemukan.")

    def serve_file(self, name):
        f = BASE / name
        if not f.is_file():
            return self.error(404, "File tidak ada.")
        data = f.read_bytes()
        ctype = "text/html; charset=utf-8" if name.endswith(".html") else "application/javascript; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if name.startswith("admin"):
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    # ---------- POST ----------
    def _post(self):
        path = self.path.split("?")[0]
        ip = self.client_address[0]
        data = self.read_json()
        if data is None and path != "/api/logout":
            return self.error(400, "Permintaan tidak valid.")
        data = data or {}

        if path == "/api/register":
            return self.register(data)
        if path == "/api/login":
            return self.login(data, ip)
        if path == "/api/logout":
            token = self.bearer()
            if token:
                with db() as c:
                    c.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))
            return self.send_json({"ok": True})
        if path == "/api/pengaduan":
            return self.create_pengaduan(data)
        if path == "/api/admin/status":
            return self.admin_status(data)
        self.error(404, "Tidak ditemukan.")

    def register(self, d):
        nama = str(d.get("nama", "")).strip()[:100]
        nim = str(d.get("nim", "")).strip()[:30]
        prodi = str(d.get("prodi", "")).strip()[:100]
        email = str(d.get("email", "")).strip().lower()[:120]
        password = str(d.get("password", ""))
        if not (nama and nim and prodi and email):
            return self.error(400, "Semua kolom wajib diisi.")
        if not EMAIL_RE.match(email):
            return self.error(400, "Format email tidak valid.")
        if len(password) < 8 or len(password) > 128:
            return self.error(400, "Kata sandi minimal 8 karakter.")
        try:
            with db() as c:
                c.execute(
                    "INSERT INTO users (nama, nim, prodi, email, pass_hash, created_at) VALUES (?,?,?,?,?,?)",
                    (nama, nim, prodi, email, hash_password(password), now()))
        except sqlite3.IntegrityError:
            return self.error(409, "NIM atau email sudah terdaftar.")
        self.send_json({"ok": True}, 201)

    def login(self, d, ip):
        if too_many_attempts(ip):
            return self.error(429, "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.")
        ident = str(d.get("user", "")).strip().lower()
        password = str(d.get("password", ""))
        with db() as c:
            u = c.execute("SELECT * FROM users WHERE lower(nim) = ? OR email = ?", (ident, ident)).fetchone()
            if not u or not verify_password(password, u["pass_hash"]):
                note_attempt(ip)
                return self.error(401, "NIM/email atau kata sandi salah.")
            token = secrets.token_urlsafe(32)
            expires = (datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)).isoformat(timespec="seconds")
            c.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)",
                      (token_hash(token), u["id"], expires))
            c.execute("DELETE FROM sessions WHERE expires_at < ?", (now(),))
        self.send_json({"token": token, "user": {"nama": u["nama"], "nim": u["nim"], "email": u["email"]}})

    def create_pengaduan(self, d):
        u = self.current_user()
        if not u:
            return self.error(401, "Silakan masuk terlebih dahulu.")
        kategori = str(d.get("kategori", "")).strip()
        subjek = str(d.get("subjek", "")).strip()
        pesan = str(d.get("pesan", "")).strip()
        anonim = 1 if d.get("anonim") else 0
        if kategori not in KATEGORI:
            return self.error(400, "Kategori tidak valid.")
        if not subjek or len(subjek) > 100:
            return self.error(400, "Subjek wajib diisi (maksimal 100 karakter).")
        if len(pesan) < 20 or len(pesan) > 1500:
            return self.error(400, "Isi pengaduan 20 sampai 1500 karakter.")
        ts = now()
        with db() as c:
            cur = c.execute(
                "INSERT INTO pengaduan (user_id, kategori, subjek, pesan, anonim, status, created_at, updated_at) "
                "VALUES (?,?,?,?,?,'Diterima',?,?)", (u["id"], kategori, subjek, pesan, anonim, ts, ts))
            tiket = "BKP-%04d" % cur.lastrowid
            c.execute("UPDATE pengaduan SET tiket = ? WHERE id = ?", (tiket, cur.lastrowid))
        self.send_json({"ok": True, "tiket": tiket}, 201)

    def admin_status(self, d):
        if not self.is_admin():
            return self.error(403, "Akses admin ditolak.")
        status = str(d.get("status", ""))
        if status not in STATUS:
            return self.error(400, "Status tidak valid.")
        with db() as c:
            cur = c.execute("UPDATE pengaduan SET status = ?, updated_at = ? WHERE tiket = ?",
                            (status, now(), str(d.get("tiket", ""))))
        if cur.rowcount == 0:
            return self.error(404, "Tiket tidak ditemukan.")
        self.send_json({"ok": True})


if __name__ == "__main__":
    init_db()
    print(f"BAKPK berjalan di http://localhost:{PORT}  (database: {DB_PATH.name})")
    if not ADMIN_KEY:
        print("Catatan: BAKPK_ADMIN_KEY belum diatur, endpoint admin nonaktif.")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
