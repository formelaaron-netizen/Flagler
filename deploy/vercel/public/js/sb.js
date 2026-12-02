// Minimalny klient Supabase (Auth + Data API) bez zależności. Dane prywatne ("Moja firma") idą prosto
// z przeglądarki do Supabase z tokenem zalogowanego użytkownika; dostęp pilnuje RLS w bazie.
// Sesja w localStorage (wygoda: ta sama przeglądarka), z bezpiecznym działaniem, gdy storage jest niedostępny.
const KEY = 'flagler.sb.session';
let cfg = null, session = null, cfgPromise = null;
const listeners = new Set();

function load() { try { const r = localStorage.getItem(KEY); return r ? JSON.parse(r) : null; } catch (e) { return session; } }
function save(s) { session = s; try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) { /* tylko pamięć */ } listeners.forEach((f) => f(s)); }
session = load();

export function onAuth(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export async function config() {
  if (!cfgPromise) cfgPromise = fetch('/api/config').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((c) => { cfg = c; return c; });
  return cfgPromise;
}
export const enabled = async () => { const c = await config(); return !!(c && c.auth && c.supabase_url && c.supabase_anon_key); };
export const currentUser = () => (session && session.user ? session.user : null);

async function authFetch(path, body, token) {
  const c = await config();
  const res = await fetch(c.supabase_url + '/auth/v1/' + path, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', apikey: c.supabase_anon_key }, token ? { Authorization: 'Bearer ' + token } : {}),
    body: JSON.stringify(body || {})
  });
  let j = null; try { j = await res.json(); } catch (e) { /* pusto */ }
  if (!res.ok) throw new Error(authMessage(j, res.status));
  return j;
}
function authMessage(j, status) {
  const m = (j && (j.msg || j.message || j.error_description || j.error)) || '';
  if (/invalid login credentials/i.test(m)) return 'Nieprawidłowy e-mail lub hasło.';
  if (/email not confirmed/i.test(m)) return 'Potwierdź adres e-mail: kliknij link z wiadomości od Flaglera.';
  if (/already registered|already exists/i.test(m)) return 'Konto z tym adresem już istnieje. Zaloguj się.';
  if (/rate limit|too many/i.test(m) || status === 429) return 'Za dużo prób. Spróbuj ponownie za kilka minut.';
  if (/password/i.test(m)) return 'Hasło nie spełnia wymagań (co najmniej 8 znaków).';
  return m || ('Błąd logowania (' + status + ')');
}
function store(j) {
  if (!j || !j.access_token) return null;
  const s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (Number(j.expires_in) || 3600) * 1000, user: j.user ? { id: j.user.id, email: j.user.email } : (session && session.user) };
  save(s); return s;
}

export async function signUp(email, password) {
  const c = await config();
  const j = await authFetch('signup?redirect_to=' + encodeURIComponent(location.origin + '/#/firma'), { email, password });
  if (j && j.access_token) store(j);
  return { needsConfirmation: !(j && j.access_token) };
}
export async function signIn(email, password) { return store(await authFetch('token?grant_type=password', { email, password })); }
export async function signOut() { const s = session; save(null); if (s) authFetch('logout', {}, s.access_token).catch(() => {}); }

// Link z e-maila (potwierdzenie konta) wraca z tokenami we fragmencie adresu: #access_token=...&refresh_token=...
export async function consumeRedirect() {
  const h = location.hash || '';
  if (!/access_token=|error_description=/.test(h)) return null;
  const q = new URLSearchParams(h.replace(/^#\/?/, ''));
  history.replaceState(null, '', location.pathname + '#/firma');
  if (q.get('error_description')) return { error: q.get('error_description').replace(/\+/g, ' ') };
  const s = store({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: q.get('expires_in') });
  try { const u = await getUser(); if (u) save(Object.assign({}, s, { user: { id: u.id, email: u.email } })); } catch (e) { /* sesja bez e-maila */ }
  return { ok: true, type: q.get('type') };
}

async function token() {
  if (!session) return null;
  if (Date.now() > session.expires_at - 60000 && session.refresh_token) {
    try { store(await authFetch('token?grant_type=refresh_token', { refresh_token: session.refresh_token })); } catch (e) { save(null); return null; }
  }
  return session.access_token;
}
export async function getUser() {
  const c = await config(), t = await token();
  if (!t) return null;
  const r = await fetch(c.supabase_url + '/auth/v1/user', { headers: { apikey: c.supabase_anon_key, Authorization: 'Bearer ' + t } });
  return r.ok ? r.json() : null;
}

// Data API (PostgREST). path np. 'user_company?select=*'. Zwraca JSON albo rzuca Error z czytelnym komunikatem.
export async function rest(method, path, body, prefer) {
  const c = await config(), t = await token();
  if (!t) { const e = new Error('Sesja wygasła. Zaloguj się ponownie.'); e.auth = true; throw e; }
  const res = await fetch(c.supabase_url + '/rest/v1/' + path, {
    method, headers: Object.assign({ apikey: c.supabase_anon_key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, prefer ? { Prefer: prefer } : {}),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { /* pusto */ }
  if (res.status === 401) { save(null); const e = new Error('Sesja wygasła. Zaloguj się ponownie.'); e.auth = true; throw e; }
  if (!res.ok) throw new Error((j && (j.message || j.hint)) ? 'Zapis nieudany: ' + (j.message || j.hint) : 'Błąd bazy (' + res.status + ')');
  return j;
}
