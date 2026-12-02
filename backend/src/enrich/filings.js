'use strict';
// Rejestr złożonych sprawozdań z odpisów KRS (wzmianki o złożonych dokumentach: rok i data, BEZ treści sprawozdań).
// node src/enrich/filings.js [--refresh] [--limit N]
const fs = require('node:fs');
const path = require('node:path');
const D = require('../db');
const { ensure } = require('./schema');
const { ensure2 } = require('./schema2');
const { RAW, getCached } = require('./util');

const DATE = /(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
const iso = (d, m, y) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
function dates(s) {
  const out = []; let m; const re = new RegExp(DATE.source, 'g');
  while ((m = re.exec(s || ''))) out.push(iso(m[1], m[2], m[3]));
  return out;
}
const KINDS = {
  wzmiankaOZlozeniuRocznegoSprawozdaniaFinansowego: 'sprawozdanie_finansowe',
  wzmiankaOZlozeniuOpiniiBieglegoRewidentaSprawozdaniaZBadania: 'opinia_biegłego',
  wzmiankaOZlozeniuUchwalyPostanowieniaOZatwierdzeniuRocznegoSprawozdaniaFinansowego: 'uchwała_zatwierdzająca',
  wzmiankaOZlozeniuSprawozdaniaZDzialalnosci: 'sprawozdanie_z_działalności'
};
// Wyciąga wzmianki z surowego odpisu (tekst JSON). Tolerancyjne formaty okresów:
// '01.01.2001 R. - 31.12.2001', 'OD 01.01.2024 DO 31.12.2024'.
function parseFilings(text) {
  if (!text || !text.trim()) return [];
  let j; try { j = JSON.parse(text); } catch (e) { return []; }
  const d = (j.odpis && j.odpis.dane) || {};
  const w = (d.dzial3 && d.dzial3.wzmiankiOZlozonychDokumentach) || {};
  const out = [];
  Object.keys(KINDS).forEach((k) => {
    (w[k] || []).forEach((r) => {
      let per = dates(r.zaOkresOdDo); const filed = dates(r.dataZlozenia)[0] || '';
      if (!per.length) { const y = /(\d{4})\s*R(OK|\.)?/i.exec(r.zaOkresOdDo || ''); if (y) per = [y[1] + '-01-01', y[1] + '-12-31']; }
      out.push({ doc_kind: KINDS[k], period_from: per[0] || '', period_to: per.length > 1 ? per[per.length - 1] : per[0] || '', filed_on: filed });
    });
  });
  return out;
}
function saveFilings(db, krs, companyId, list, source) {
  const ins = db.prepare(`INSERT OR IGNORE INTO company_filing(company_id,krs,period_from,period_to,filed_on,doc_kind,source,fetched_at) VALUES (?,?,?,?,?,?,?,?)`);
  const now = new Date().toISOString(); let n = 0;
  list.forEach((f) => { const r = ins.run(companyId, krs, f.period_from, f.period_to, f.filed_on, f.doc_kind, source, now); n += Number(r.changes); });
  return n;
}
const pad = (k) => String(k).padStart(10, '0');

function run(db, opts) {
  const o = opts || {}; ensure(db); ensure2(db);
  const ids = db.prepare('SELECT company_id, krs FROM company_identity WHERE krs IS NOT NULL').all();
  const list = o.limit ? ids.slice(0, o.limit) : ids;
  const st = { companies: list.length, withReports: 0, rows: 0, noCache: 0 };
  list.forEach((r) => {
    const k = pad(r.krs); const f = path.join(RAW, 'krs', 'krs_' + k + '.json');
    if (!fs.existsSync(f)) { st.noCache++; return; }
    const fl = parseFilings(fs.readFileSync(f, 'utf8'));
    if (fl.some((x) => x.doc_kind === 'sprawozdanie_finansowe')) st.withReports++;
    st.rows += saveFilings(db, k, r.company_id, fl, 'KRS Open API (odpis aktualny, wzmianki o złożonych dokumentach)');
  });
  return st;
}
// Raport: ile spółek ma sprawozdania za ile lat i luki za lata 2019-2025 (według końca okresu).
function report(db, from, to) {
  ensure2(db);
  const rows = db.prepare(`SELECT krs, substr(period_to,1,4) y FROM company_filing WHERE doc_kind='sprawozdanie_finansowe' AND period_to <> '' GROUP BY krs, y`).all();
  const by = {}; rows.forEach((r) => { (by[r.krs] = by[r.krs] || new Set()).add(+r.y); });
  const yrs = []; for (let y = from; y <= to; y++) yrs.push(y);
  const perYear = {}; yrs.forEach((y) => { perYear[y] = 0; });
  const dist = {}; const gaps = [];
  Object.keys(by).forEach((k) => {
    const have = yrs.filter((y) => by[k].has(y)); have.forEach((y) => { perYear[y]++; });
    dist[have.length] = (dist[have.length] || 0) + 1;
    const first = Math.min.apply(null, Array.from(by[k]));
    const miss = yrs.filter((y) => y >= first && !by[k].has(y));
    if (miss.length) gaps.push({ krs: k, missing: miss });
  });
  return { companies: Object.keys(by).length, perYear, distribution: dist, gaps };
}
// --refresh: pobranie odpisów z oficjalnego API (max 1/s, cache), bez obchodzenia 403/429.
async function refresh(db, opts) {
  const o = opts || {}; ensure(db); ensure2(db);
  const ids = db.prepare('SELECT company_id, krs FROM company_identity WHERE krs IS NOT NULL').all();
  const st = { fetched: 0, errors: [] };
  for (const r of (o.limit ? ids.slice(0, o.limit) : ids)) {
    const k = pad(r.krs);
    try {
      const x = await getCached('https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/' + k + '?rejestr=P&format=json', 'krs_' + k, { dir: 'krs', refresh: true, delayMs: 1100, fetch: o.fetch });
      st.fetched++; saveFilings(db, k, r.company_id, parseFilings(x.text), 'KRS Open API (odpis aktualny)');
    } catch (e) { st.errors.push(k + ': ' + e.message); if (e.status === 403 || e.status === 429) { st.errors.push('przerwano po ' + e.status); break; } }
  }
  return st;
}
module.exports = { parseFilings, saveFilings, run, report, refresh, dates };

if (require.main === module) {
  (async () => {
    const db = D.open(); const a = process.argv;
    const lim = a.includes('--limit') ? +a[a.indexOf('--limit') + 1] : 0;
    if (a.includes('--refresh')) console.log('refresh', await refresh(db, { limit: lim }));
    console.log('import', run(db, { limit: lim }));
    console.log(JSON.stringify(report(db, 2019, 2025), null, 1).slice(0, 3000));
  })();
}
