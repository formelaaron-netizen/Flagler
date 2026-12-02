'use strict';
// Synchronizacja przyrostowa przez KRS Open API: GET /api/krs/Biuletyn/<RRRR-MM-DD> zwraca numery KRS ze zmianą tego dnia
// (lista tekstowych numerów bez zer wiodących, z powtórzeniami). Odświeżamy tylko spółki, które mamy w bazie.
// node src/enrich/biuletyn.js [--from RRRR-MM-DD] [--to RRRR-MM-DD]
const D = require('../db');
const { ensure } = require('./schema');
const { ensure2 } = require('./schema2');
const { getCached } = require('./util');
const { parseFilings, saveFilings } = require('./filings');

const pad = (k) => String(k).padStart(10, '0');
const day = (d) => d.toISOString().slice(0, 10);
function parseList(text) {
  let a; try { a = JSON.parse(text); } catch (e) { return []; }
  return Array.isArray(a) ? Array.from(new Set(a.map((x) => String(x).replace(/^0+/, '')))) : [];
}
async function syncDay(db, date, o) {
  const opts = o || {};
  const r = await getCached('https://api-krs.ms.gov.pl/api/Krs/Biuletyn/' + date, 'biuletyn_' + date, { dir: 'krs_biuletyn', delayMs: 1100, fetch: opts.fetch });
  const changed = new Set(parseList(r.text));
  const ours = db.prepare('SELECT company_id, krs FROM company_identity WHERE krs IS NOT NULL').all();
  const hit = ours.filter((x) => changed.has(String(x.krs).replace(/^0+/, '')));
  const st = { date, changedTotal: changed.size, ours: hit.length, refreshed: 0, newRows: 0, errors: [] };
  for (const h of hit) {
    const k = pad(h.krs);
    try {
      const x = await getCached('https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/' + k + '?rejestr=P&format=json', 'krs_' + k, { dir: 'krs', refresh: true, delayMs: 1100, fetch: opts.fetch });
      st.refreshed++; st.newRows += saveFilings(db, k, h.company_id, parseFilings(x.text), 'KRS Open API (odpis po zmianie z Biuletynu ' + date + ')');
    } catch (e) { st.errors.push(k + ': ' + e.message); if (e.status === 403 || e.status === 429) { st.errors.push('przerwano po ' + e.status); break; } }
  }
  return st;
}
// Od ostatniej zsynchronizowanej daty (sync_state 'biuletyn_last') do 'to' (domyślnie wczoraj), max 'maxDays' dni naraz.
async function syncRange(db, o) {
  const opts = o || {}; ensure(db); ensure2(db);
  const last = (db.prepare("SELECT value FROM sync_state WHERE key='biuletyn_last'").get() || {}).value;
  const from = opts.from || (last ? day(new Date(Date.parse(last) + 86400000)) : day(new Date(Date.now() - 86400000 * 3)));
  const to = opts.to || day(new Date(Date.now() - 86400000));
  const res = [];
  for (let d = Date.parse(from), i = 0; d <= Date.parse(to) && i < (opts.maxDays || 14); d += 86400000, i++) {
    const s = await syncDay(db, day(new Date(d)), opts); res.push(s);
    if (s.errors.some((e) => /przerwano/.test(e))) break;
    db.prepare("INSERT INTO sync_state(key,value,updated_at) VALUES ('biuletyn_last',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(s.date, new Date().toISOString());
  }
  return res;
}
// Biuletyn godzinowy (wg dokumentacji): GET /api/Krs/BiuletynGodzinowy/<dzień>?godzinaOd=GG&godzinaDo=GG (00-23); też tablica numerów KRS.
async function listHourly(date, from, to, o) {
  const hh = (n) => String(n).padStart(2, '0');
  const r = await getCached('https://api-krs.ms.gov.pl/api/Krs/BiuletynGodzinowy/' + date + '?godzinaOd=' + hh(from) + '&godzinaDo=' + hh(to),
    'biuletyn_h_' + date + '_' + hh(from) + '_' + hh(to), { dir: 'krs_biuletyn', delayMs: 1100, fetch: (o || {}).fetch });
  return parseList(r.text);
}
module.exports = { parseList, syncDay, syncRange, listHourly };
if (require.main === module) {
  const a = process.argv;
  syncRange(D.open(), { from: a.includes('--from') ? a[a.indexOf('--from') + 1] : null, to: a.includes('--to') ? a[a.indexOf('--to') + 1] : null })
    .then((r) => console.log(JSON.stringify(r, null, 1)));
}
