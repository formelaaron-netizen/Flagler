'use strict';
// OECD: inwestycje venture capital wg kraju i etapu (zbiór OECD.SDD.TPS DSD_VC@DF_VC_INV, SDMX, bez klucza).
// Dane rynkowe zbierane przez stowarzyszenia VC (w Europie: Invest Europe), przeliczane przez OECD do wspólnych
// etapów. BRAK podziału na sektory. Kwoty w mln USD (kurs bieżący) i % PKB. Warunki: OECD Terms and Conditions.
// Metodologia różni się od raportów krajowych (np. PFR Ventures/Inovo liczą też rundy z udziałem funduszy
// spoza Invest Europe), więc wartości dla Polski są niższe niż w raportach krajowych. Pokazujemy oba źródła.
const L = require('./lib');

const FLOW = 'OECD.SDD.TPS,DSD_VC@DF_VC_INV,';
const URL_DATA = 'https://sdmx.oecd.org/public/rest/data/' + FLOW + '/.....?startPeriod=2010&dimensionAtObservation=AllDimensions';
const URL_HUMAN = 'https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_VC%40DF_VC_INV&df[ag]=OECD.SDD.TPS';
const STAGE = { _T: 'total', SEED: 'seed', START: 'start', LATER: 'later' };
const MEASURE = { USD_EXC: 'usd_mln', PT_B1GQ: 'pct_gdp' };

// Prosty parser CSV (pola w cudzysłowach, przecinki w środku).
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift() || [];
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// Wiersz SDMX-CSV -> rekord capital_investment (albo null, gdy nie nasz wymiar).
function toRecord(r) {
  const stage = STAGE[r.BUSINESS_DEVELOPMENT_STAGE], measure = MEASURE[r.UNIT_MEASURE];
  if (!stage || !measure || r.FREQ !== 'A' || !/^\d{4}$/.test(r.TIME_PERIOD || '')) return null;
  let value = r.OBS_VALUE === '' || r.OBS_VALUE === undefined ? null : Number(r.OBS_VALUE);
  if (value !== null && !Number.isFinite(value)) value = null;
  if (value !== null && measure === 'usd_mln') value = value * Math.pow(10, Number(r.UNIT_MULT || 0) - 6);
  const est = ['E', 'P', 'U', 'V', 'G'].includes(r.OBS_STATUS);
  return { country: r.REF_AREA, kind: 'vc', stage, sector: '', period: r.TIME_PERIOD, measure, value: value === null ? null : Math.round(value * 1e6) / 1e6,
    status: value === null ? 'ai' : est ? 'est' : 'ok', obs_status: r.OBS_STATUS || '' };
}

async function run(db, opts) {
  const o = opts || {}; const stats = L.newStats();
  require('../migrate').migrate(db);
  const raw = o.raw || await (async () => {
    // API OECD bywa chwilowo niedostępne (HTTP 500/503): do 4 prób z rosnącą przerwą.
    let res, text;
    for (let attempt = 1; attempt <= 4; attempt++) {
      res = await (o.fetch || fetch)(URL_DATA, { headers: { 'User-Agent': 'FlaglerImporter/0.1 (research prototype)', Accept: 'application/vnd.sdmx.data+csv; charset=utf-8' } });
      text = await res.text();
      if (res.ok || res.status < 500 || attempt === 4) break;
      await new Promise((r) => setTimeout(r, (o.retryDelay === undefined ? 3000 : o.retryDelay) * attempt));
    }
    if (!res.ok) throw new Error('HTTP ' + res.status + ' OECD: ' + text.slice(0, 200));
    const crypto = require('node:crypto'); const fs = require('node:fs'); const path = require('node:path');
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    fs.mkdirSync(L.RAW_DIR, { recursive: true });
    const file = path.join(L.RAW_DIR, 'oecd-vc-' + hash.slice(0, 12) + '.csv'); fs.writeFileSync(file, text);
    return { text, hash, file: path.relative(path.join(__dirname, '..', '..'), file) };
  })();
  const recs = parseCsv(raw.text).map(toRecord).filter(Boolean);
  if (!recs.length) throw new Error('OECD: brak rekordów w odpowiedzi');
  const src = L.upsertSource(db, { name: 'OECD: Venture capital investments (market statistics), DSD_VC@DF_VC_INV', publisher: 'OECD',
    url: URL_HUMAN, published_on: null, classification_id: null, license: 'OECD Terms and Conditions', content_hash: raw.hash, raw_path: raw.file });
  // Zbiór OECD jest aktualizowany w miejscu: nowa wersja zastępuje rekordy ze starszych pobrań OECD.
  db.exec('BEGIN');
  try {
    db.prepare("DELETE FROM capital_investment WHERE source_id IN (SELECT id FROM source_document WHERE publisher='OECD' AND id<>?) AND sector=''").run(src);
    const ins = db.prepare(`INSERT OR IGNORE INTO capital_investment(country,kind,stage,sector,segment_id,period,measure,value,status,source_id,source_locator,note)
      VALUES (?,?,?,?,NULL,?,?,?,?,?,?,?)`);
    recs.forEach((r) => {
      const res = ins.run(r.country, r.kind, r.stage, r.sector, r.period, r.measure, r.value, r.status, src,
        'SDMX ' + FLOW + ' | REF_AREA=' + r.country + ' | STAGE=' + r.stage + ' | ' + r.measure + ' | ' + r.period,
        r.obs_status && r.obs_status !== 'A' ? 'OBS_STATUS=' + r.obs_status : null);
      if (res.changes) { stats.saved++; if (r.value === null) stats.nulls++; } else stats.skipped++;
    });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  stats.summary = { records: recs.length, countries: new Set(recs.map((r) => r.country)).size, years: [Math.min(...recs.map((r) => +r.period)), Math.max(...recs.map((r) => +r.period))] };
  return stats;
}

module.exports = { run, parseCsv, toRecord, URL_DATA };
