/* Halaman admin BAKPK. Semua teks dari pengguna ditampilkan lewat textContent (aman dari XSS). */
const $ = id => document.getElementById(id);
const STATUS = ['Diterima', 'Diverifikasi', 'Diproses', 'Selesai', 'Ditolak'];
const KATEGORI = ['Akademik', 'Fasilitas', 'Kemahasiswaan', 'Administrasi', 'Lainnya'];

let data = [];
let current = null;

const keyStore = {
  get(){ try{ return sessionStorage.getItem('bakpk_admin_key') || '' }catch(e){ return '' } },
  set(k){ try{ k ? sessionStorage.setItem('bakpk_admin_key', k) : sessionStorage.removeItem('bakpk_admin_key') }catch(e){} }
};

async function api(path, method = 'GET', body){
  let res;
  try{
    res = await fetch(path, {
      method,
      headers: {'Content-Type': 'application/json', 'X-Admin-Key': keyStore.get()},
      body: body ? JSON.stringify(body) : undefined
    });
  }catch(e){
    throw new Error('Tidak dapat terhubung ke server.');
  }
  let out = {};
  try{ out = await res.json() }catch(e){}
  if(!res.ok){
    const err = new Error(out.error || 'Terjadi kesalahan.');
    err.status = res.status;
    throw err;
  }
  return out;
}

const fmtDate = iso => new Date(iso).toLocaleString('id-ID', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'});

function fillSelect(sel, items){
  items.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; sel.append(o); });
}
fillSelect($('fStatus'), STATUS);
fillSelect($('fKat'), KATEGORI);
fillSelect($('d_sel'), STATUS);

function showGate(msg){
  $('gate').style.display = 'block';
  $('app').style.display = 'none';
  $('logoutBtn').style.display = 'none';
  const m = $('gateMsg');
  m.textContent = msg || ''; m.className = 'msg' + (msg ? ' show' : '');
}

async function load(){
  try{
    data = await api('/api/admin/pengaduan');
  }catch(e){
    if(e.status === 403){ keyStore.set(''); showGate('Kunci admin salah, atau BAKPK_ADMIN_KEY belum diatur di server.'); }
    else showGate(e.message);
    return false;
  }
  $('gate').style.display = 'none';
  $('app').style.display = 'block';
  $('logoutBtn').style.display = 'inline-flex';
  renderStats(); renderRows();
  return true;
}

function renderStats(){
  const box = $('stats'); box.textContent = '';
  const counts = {}; STATUS.forEach(s => counts[s] = 0);
  data.forEach(d => { counts[d.status] = (counts[d.status] || 0) + 1; });
  [['Total', data.length], ...STATUS.map(s => [s, counts[s]])].forEach(([label, n]) => {
    const c = document.createElement('div'); c.className = 'stat';
    const s = document.createElement('span'); s.textContent = label;
    const b = document.createElement('b'); b.textContent = n;
    c.append(s, b); box.append(c);
  });
}

function filtered(){
  const q = $('q').value.trim().toLowerCase(), fs = $('fStatus').value, fk = $('fKat').value;
  return data.filter(d =>
    (!fs || d.status === fs) && (!fk || d.kategori === fk) &&
    (!q || [d.tiket, d.subjek, d.pesan, d.nama, d.nim].some(v => String(v).toLowerCase().includes(q))));
}

function badge(status){
  const b = document.createElement('span');
  b.className = 'badge s-' + status; b.textContent = status;
  return b;
}

function renderRows(){
  const rows = $('rows'); rows.textContent = '';
  const list = filtered();
  $('empty').style.display = list.length ? 'none' : 'block';
  list.forEach(d => {
    const tr = document.createElement('tr');
    const tdT = document.createElement('td'); tdT.textContent = d.tiket;
    const tdP = document.createElement('td');
    const subj = document.createElement('div'); subj.className = 'subj'; subj.textContent = d.subjek;
    const kat = document.createElement('div'); kat.className = 'small'; kat.textContent = d.kategori;
    tdP.append(subj, kat);
    const tdR = document.createElement('td');
    const nm = document.createElement('div'); nm.textContent = d.nama;
    const ni = document.createElement('div'); ni.className = 'small'; ni.textContent = d.nim;
    tdR.append(nm, ni);
    const tdD = document.createElement('td'); tdD.className = 'small'; tdD.textContent = fmtDate(d.created_at);
    const tdS = document.createElement('td'); tdS.append(badge(d.status));
    tr.append(tdT, tdP, tdR, tdD, tdS);
    tr.addEventListener('click', () => openDetail(d));
    rows.append(tr);
  });
}

function openDetail(d){
  current = d;
  const st = $('d_status'); st.className = 'badge s-' + d.status; st.textContent = d.status;
  $('d_subjek').textContent = d.subjek;
  $('d_tiket').textContent = d.tiket;
  $('d_kat').textContent = d.kategori;
  $('d_nama').textContent = d.nama;
  $('d_nim').textContent = d.anonim ? '(anonim)' : d.nim + ' / ' + d.prodi;
  $('d_email').textContent = d.email;
  $('d_tgl').textContent = fmtDate(d.created_at);
  $('d_pesan').textContent = d.pesan;
  $('d_sel').value = d.status;
  const n = $('d_note'); n.textContent = ''; n.className = 'note';
  $('detail').classList.add('open');
}
function closeDetail(){ $('detail').classList.remove('open'); current = null; }

$('d_save').addEventListener('click', async () => {
  if(!current) return;
  const btn = $('d_save'), n = $('d_note'), status = $('d_sel').value;
  btn.disabled = true;
  try{
    await api('/api/admin/status', 'POST', {tiket: current.tiket, status});
    current.status = status;
    const st = $('d_status'); st.className = 'badge s-' + status; st.textContent = status;
    n.textContent = 'Status diperbarui.'; n.className = 'note ok';
    renderStats(); renderRows();
  }catch(e){
    n.textContent = e.message; n.className = 'note err';
  }finally{ btn.disabled = false }
});

$('closeBtn').addEventListener('click', closeDetail);
$('detail').addEventListener('click', e => { if(e.target === $('detail')) closeDetail() });
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeDetail() });

['q', 'fStatus', 'fKat'].forEach(id => $(id).addEventListener('input', renderRows));
$('reload').addEventListener('click', load);

$('gateForm').addEventListener('submit', async e => {
  e.preventDefault();
  keyStore.set($('key').value);
  $('key').value = '';
  await load();
});
$('logoutBtn').addEventListener('click', () => { keyStore.set(''); data = []; showGate(''); });

// Ekspor CSV (sel yang diawali = + - @ diberi awalan ' agar tidak dijalankan sebagai rumus di Excel)
function csvCell(v){
  let s = String(v ?? '');
  if(/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
$('csv').addEventListener('click', () => {
  const head = ['Tiket', 'Tanggal', 'Kategori', 'Subjek', 'Pesan', 'Status', 'Nama', 'NIM', 'Prodi', 'Email'];
  const lines = [head.map(csvCell).join(',')];
  filtered().forEach(d => lines.push([d.tiket, d.created_at, d.kategori, d.subjek, d.pesan, d.status, d.nama, d.nim, d.prodi, d.email].map(csvCell).join(',')));
  const blob = new Blob(['﻿' + lines.join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pengaduan-bakpk.csv';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

(async function init(){
  if(keyStore.get()) await load(); else showGate('');
})();
