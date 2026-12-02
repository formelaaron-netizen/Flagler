'use strict';
// Biała lista podatników VAT (MF): status VAT, data rejestracji, nazwa. NIE zapisujemy numerów rachunków ani osób.
// Jeśli serwer zwraca stronę ochronną (HTML/Incapsula/403/429), zatrzymujemy się i nie próbujemy obejść.
// node src/enrich/vat.js [--limit N]
const D = require('../db');
const { ensure } = require('./schema');
const { ensure2 } = require('./schema2');
const { sleep } = require('./util');
const BASE = 'https://wl-api.mf.gov.pl/api/search/nip/';
const UA = 'FlaglerEnrich/0.1 (research prototype)';

function parseVat(text) {
  let j; try { j = JSON.parse(text); } catch (e) { return { blocked: true }; }
  const s = j && j.result && j.result.subject;
  if (!s) return { status: 'nie_znaleziono', name: null, registered_on: null };
  return { status: s.statusVat || null, name: s.name || null, registered_on: s.registrationLegalDate || null };
}
async function lookupVat(nip, date, f) {
  const res = await (f || fetch)(BASE + nip + '?date=' + date, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  const text = await res.text();
  const ct = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
  if (res.status === 403 || res.status === 429 || (res.status === 200 && !/json/i.test(ct))) {
    const e = new Error('Serwer zwrócił ' + res.status + (/html/i.test(ct) ? ' (strona ochronna, nie JSON)' : '')); e.blocked = true; e.status = res.status; throw e;
  }
  if (!res.ok) { const e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
  return parseVat(text);
}
async function run(db, o) {
  const opts = o || {}; ensure(db); ensure2(db);
  const date = opts.date || new Date().toISOString().slice(0, 10);
  const rows = db.prepare("SELECT company_id, nip FROM company_identity WHERE nip IS NOT NULL AND nip <> ''").all();
  const st = { total: rows.length, checked: 0, errors: [], blocked: false };
  for (const r of (opts.limit ? rows.slice(0, opts.limit) : rows)) {
    try {
      const v = await lookupVat(r.nip, date, opts.fetch);
      db.prepare(`INSERT INTO company_vat_status(company_id,nip,status,registered_on,name,checked_at,source_url) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(company_id) DO UPDATE SET nip=excluded.nip,status=excluded.status,registered_on=excluded.registered_on,name=excluded.name,checked_at=excluded.checked_at,source_url=excluded.source_url`)
        .run(r.company_id, r.nip, v.status, v.registered_on, v.name, new Date().toISOString(), BASE + '<NIP>');
      st.checked++;
    } catch (e) { st.errors.push(r.nip + ': ' + e.message); if (e.blocked) { st.blocked = true; break; } }
    await sleep(opts.delayMs === undefined ? 1000 : opts.delayMs);
  }
  return st;
}
module.exports = { parseVat, lookupVat, run };
if (require.main === module) {
  const a = process.argv;
  run(D.open(), { limit: a.includes('--limit') ? +a[a.indexOf('--limit') + 1] : 0 }).then((r) => console.log(r));
}
