'use strict';
// GET /api/lookup/krs/:krs: dane firmy z oficjalnego KRS Open API (Ministerstwo Sprawiedliwości) do "Moja firma".
// Zwraca nazwę, formę prawną, NIP, REGON i kody PKD dopasowane do węzłów hierarchii Flaglera.
// Dane osób (zarząd, wspólnicy) nie są pobierane ani zwracane. Bez zapisu na dysk (działa na Vercel).
// GET /api/config: publiczna konfiguracja przeglądarki (adres Supabase i klucz publiczny anon).
const { parseKrs } = require('./enrich/krs');

const KRS_API = 'https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/';
const cache = new Map(); // krs -> { at, body } (pamięć instancji, 1 h)

// Kod PKD z KRS ("62.01.Z") -> najbardziej szczegółowy węzeł Flaglera: podklasa, potem dział.
function segmentFor(db, code) {
  const c = String(code || '').trim().toUpperCase();
  const exact = db.prepare("SELECT s.id, s.name, s.level FROM segment_code_binding b JOIN segment s ON s.id=b.segment_id WHERE upper(b.code)=? ORDER BY s.level DESC LIMIT 1").get(c);
  if (exact) return Object.assign({ match: 'exact' }, exact);
  const div = c.slice(0, 2);
  const d = /^\d{2}$/.test(div) ? db.prepare("SELECT s.id, s.name, s.level FROM segment_code_binding b JOIN segment s ON s.id=b.segment_id WHERE b.code=? ORDER BY s.level LIMIT 1").get(div) : null;
  return d ? Object.assign({ match: 'division' }, d) : null;
}

async function lookupKrs(db, krs, opts) {
  const o = opts || {};
  const hit = cache.get(krs);
  if (hit && Date.now() - hit.at < 3600000) return hit.body;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), o.timeoutMs || 10000);
  let res, text;
  try {
    res = await (o.fetch || fetch)(KRS_API + krs + '?rejestr=P&format=json', { headers: { Accept: 'application/json', 'User-Agent': 'Flagler/0.2' }, signal: ctl.signal });
    text = await res.text();
  } catch (e) { const err = new Error('Rejestr KRS nie odpowiada. Spróbuj za chwilę albo wpisz dane ręcznie.'); err.status = 502; throw err; } finally { clearTimeout(t); }
  if (res.status === 404 || res.status === 204 || !text.trim()) { const e = new Error('Nie znaleziono aktualnego odpisu w rejestrze przedsiębiorców KRS dla numeru ' + krs + '.'); e.status = 404; throw e; }
  if (!res.ok) { const e = new Error('KRS zwrócił błąd ' + res.status + '. Spróbuj później albo wpisz dane ręcznie.'); e.status = 502; throw e; }
  const p = parseKrs(text);
  if (!p) { const e = new Error('Brak danych w odpisie KRS.'); e.status = 404; throw e; }
  const body = {
    krs: p.krs || krs, name: p.legal_name, legal_form: p.legal_form, nip: p.nip, regon: p.regon, last_entry_date: p.last_entry_date,
    pkd: p.pkd.map((x) => ({ code: x.code, description: x.description, is_primary: !!x.is_primary, segment: segmentFor(db, x.code) })),
    source: { name: 'KRS Open API (Ministerstwo Sprawiedliwości), odpis aktualny', url: 'https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/' + krs + '?rejestr=P&format=json', fetched_at: new Date().toISOString() },
    note: 'PKD z KRS może być w wersji PKD 2007 albo PKD 2025, zależnie od daty ostatniego wpisu. Sprawdź dopasowanie branż.'
  };
  cache.set(krs, { at: Date.now(), body });
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return body;
}

function handle(ctx) {
  const { db, p, m, res, send, HttpError } = ctx;
  if (m !== 'GET') throw new HttpError(405, 'Metoda niedozwolona');
  if (p === '/api/config') {
    return send(res, 200, { supabase_url: process.env.SUPABASE_URL || null, supabase_anon_key: process.env.SUPABASE_ANON_KEY || null, auth: !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) });
  }
  const mm = p.match(/^\/api\/lookup\/krs\/(\d{1,10})$/);
  if (!mm) throw new HttpError(404, 'Nie ma takiego zasobu');
  const krs = mm[1].padStart(10, '0');
  return lookupKrs(db, krs).then((b) => send(res, 200, b), (e) => { throw new HttpError(e.status || 502, e.message); });
}

module.exports = { handle, lookupKrs, segmentFor };
