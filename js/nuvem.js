/* Login e leitura da base online (Supabase). O app só LÊ; quem grava é o conector. */
const Nuvem = (() => {
  const C = () => window.CONFIG || {};
  const on = () => !!(C().supabaseUrl && C().supabaseKey);
  const base = () => C().supabaseUrl.replace(/\/+$/, '');
  const KEY = 'nuvem-sessao';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } };
  const save = s => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (_) {} };
  let sess = load();
  const needLogin = m => Object.assign(new Error(m || 'login'), {code: 'login'});

  async function tokenCall(grant, body) {
    const r = await fetch(base() + '/auth/v1/token?grant_type=' + grant, {method: 'POST', headers: {apikey: C().supabaseKey, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error_description || d.msg || d.message || 'Erro ' + r.status), {status: r.status});
    return d;
  }
  const keep = (d, email) => {
    sess = {access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000,
      email: (d.user && d.user.email) || email || (sess && sess.email) || ''};
    save(sess);
  };
  async function login(email, senha) { keep(await tokenCall('password', {email: email.trim(), password: senha}), email.trim()); }
  function logout() { sess = null; save(null); }
  async function token() {
    if (!sess) throw needLogin();
    if (sess.expires_at - Date.now() < 60000) {
      try { keep(await tokenCall('refresh_token', {refresh_token: sess.refresh_token})); }
      catch (e) { if (e.status) { logout(); throw needLogin('Sessão expirada. Entre novamente.'); } throw e; } // sem status = sem internet: mantém a sessão
    }
    return sess.access_token;
  }
  async function get(path) {
    const go = async () => fetch(base() + path, {headers: {apikey: C().supabaseKey, Authorization: 'Bearer ' + await token()}});
    let r = await go();
    if (r.status === 401) { if (sess) sess.expires_at = 0; r = await go(); if (r.status === 401) { logout(); throw needLogin('Sessão expirada. Entre novamente.'); } }
    if (!r.ok) throw new Error('A base online respondeu ' + r.status);
    return r.json();
  }
  async function send(path, body) {
    const go = async () => fetch(base() + path, {method: 'POST', headers: {apikey: C().supabaseKey, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json', Prefer: 'return=minimal'}, body: JSON.stringify(body)});
    let r = await go();
    if (r.status === 401) { if (sess) sess.expires_at = 0; r = await go(); if (r.status === 401) { logout(); throw needLogin('Sessão expirada. Entre novamente.'); } }
    return r.status;
  }
  return {on, login, logout, get, send, email: () => (sess && sess.email) || '', logado: () => !!sess};
})();
