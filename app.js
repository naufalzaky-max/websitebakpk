/* Front-end BAKPK: terhubung ke server.py lewat API (/api/...). */
const $ = id => document.getElementById(id);
let session = null;

const tokenStore = {
  get(){ try{ return localStorage.getItem('bakpk_token') }catch(e){ return null } },
  set(t){ try{ t ? localStorage.setItem('bakpk_token', t) : localStorage.removeItem('bakpk_token') }catch(e){} }
};

async function api(path, method = 'GET', body){
  const headers = {'Content-Type': 'application/json'};
  const t = tokenStore.get();
  if(t) headers['Authorization'] = 'Bearer ' + t;
  if(location.protocol === 'file:'){
    throw new Error('Halaman dibuka langsung dari file, jadi belum terhubung ke database. Jalankan "python3 server.py" lalu buka http://localhost:8000 di browser.');
  }
  let res;
  try{
    res = await fetch(path, {method, headers, body: body ? JSON.stringify(body) : undefined});
  }catch(e){
    throw new Error('Tidak dapat terhubung ke server. Pastikan server.py sedang berjalan (python3 server.py) dan Anda membuka alamat yang ditampilkan di terminal, mis. http://localhost:8000.');
  }
  let data = null;
  try{ data = await res.json() }catch(e){}
  if(!res.ok){
    if(data && data.error) throw new Error(data.error);
    throw new Error('Server menjawab kode ' + res.status + ' tanpa pesan. Pastikan halaman dibuka lewat server.py (http://localhost:8000), bukan Live Server atau server lain.');
  }
  return data || {};
}

function show(el, type, msg){ el.className = 'alert ' + type; el.textContent = msg; }
function openModal(w){
  closeModal(); $('m-'+w).classList.add('open');
  document.querySelectorAll('.alert').forEach(a=>{a.className='alert';a.textContent=''});
}
function closeModal(){ document.querySelectorAll('.modal').forEach(m=>m.classList.remove('open')) }
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeModal() });
$('yr').textContent = new Date().getFullYear();

function render(){
  const on = !!session;
  $('guestbox').style.display = on ? 'none' : 'flex';
  $('userbox').style.display = on ? 'flex' : 'none';
  $('lockmsg').style.display = on ? 'none' : 'block';
  ['f_nama','f_nim','f_email'].forEach(id => $(id).readOnly = on);
  if(on){
    $('uname').textContent = '👤 ' + session.nama.split(' ')[0];
    $('f_nama').value = session.nama; $('f_nim').value = session.nim; $('f_email').value = session.email;
    loadHistory();
  }else{
    ['f_nama','f_nim','f_email'].forEach(id => $(id).value = '');
    $('history').style.display = 'none';
  }
}

async function loadHistory(){
  try{
    const list = await api('/api/pengaduan');
    $('history').style.display = list.length ? 'block' : 'none';
    const box = $('hlist'); box.textContent = '';
    list.forEach(a=>{
      const row = document.createElement('div'); row.className = 'h-item';
      const left = document.createElement('div');
      const b = document.createElement('b'); b.textContent = a.subjek;
      const small = document.createElement('small');
      const tgl = new Date(a.created_at).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
      small.textContent = a.tiket + ' • ' + a.kategori + ' • ' + tgl;
      left.append(b, document.createElement('br'), small);
      const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = a.status;
      row.append(left, badge); box.append(row);
    });
  }catch(e){ /* abaikan: riwayat opsional */ }
}

$('regForm').addEventListener('submit', async e=>{
  e.preventDefault();
  const a = $('regalert');
  if($('r_pass').value !== $('r_pass2').value) return show(a,'err','Konfirmasi kata sandi tidak sama.');
  try{
    await api('/api/register','POST',{
      nama:$('r_nama').value, nim:$('r_nim').value, prodi:$('r_prodi').value,
      email:$('r_email').value, password:$('r_pass').value
    });
    show(a,'ok','Akun berhasil dibuat! Silakan masuk.');
    e.target.reset();
    setTimeout(()=>openModal('login'), 900);
  }catch(err){ show(a,'err',err.message) }
});

$('loginForm').addEventListener('submit', async e=>{
  e.preventDefault();
  const a = $('loginalert');
  try{
    const r = await api('/api/login','POST',{user:$('l_user').value, password:$('l_pass').value});
    tokenStore.set(r.token); session = r.user;
    e.target.reset(); closeModal(); render();
    location.hash = '#pesan';
  }catch(err){ show(a,'err',err.message) }
});

async function logout(){
  try{ await api('/api/logout','POST',{}) }catch(e){}
  tokenStore.set(null); session = null; $('aduForm').reset(); render();
}

$('aduForm').addEventListener('submit', async e=>{
  e.preventDefault();
  const a = $('formalert');
  if(!session){ openModal('login'); return }
  try{
    const r = await api('/api/pengaduan','POST',{
      kategori:$('f_kat').value, subjek:$('f_sub').value,
      pesan:$('f_msg').value, anonim:$('f_anon').checked
    });
    show(a,'ok','Pengaduan tersimpan di database! Nomor tiket: ' + r.tiket);
    $('f_sub').value=''; $('f_msg').value=''; $('f_kat').value=''; $('f_anon').checked=false;
    loadHistory();
  }catch(err){
    if(/masuk/i.test(err.message)){ tokenStore.set(null); session = null; render(); }
    show(a,'err',err.message);
  }
});

(async function init(){
  if(tokenStore.get()){
    try{ session = await api('/api/me') }catch(e){ tokenStore.set(null) }
  }
  render();
})();
