'use strict';
// Wskaźniki rynkowe dla WSZYSTKICH działów PKD/NACE (Polska, kwoty w PLN).
// Źródła: Eurostat SBS (sbs_ovw_act: wskaźniki działów; sbs_sc_ovw: struktura wg klas wielkości), kursy NBP (obserwacje fx_eur_pln),
// opcjonalnie GUS BDL (liczba podmiotów REGON wg działów; wznawialne, zatrzymuje się na limicie API).
// Kwoty w EUR NIE są zapisywane jako metryki do UI: zapisujemy przeliczenie na PLN (status 'est': wartość obliczona).
const L = require('./lib');
const nbp = require('./nbp');

const ES_BASE = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
const BDL_BASE = 'https://bdl.stat.gov.pl/api/v1/';
const ES_LICENSE = 'Eurostat. Reuse z podaniem źródła; dane zmodyfikowane (wybór wskaźników, przeliczenie na PLN po kursie NBP) oznaczono. Eurostat nie ponosi odpowiedzialności za wykorzystanie danych.';
const BDL_LICENSE = 'CC BY 4.0 (BDL GUS); źródło: Główny Urząd Statystyczny, Bank Danych Lokalnych';

const METRICS = [
  ['turnover_pln', 'Obrót netto (PLN)', 'mln zł', 'Obrót netto przedsiębiorstw działu (Eurostat SBS, NACE Rev. 2) × średni roczny kurs EUR/PLN NBP; wartość obliczona, nie jest wartością rynku wg GUS'],
  ['value_added_pln', 'Wartość dodana (PLN)', 'mln zł', 'Wartość dodana w cenach czynników (Eurostat SBS) × średni roczny kurs NBP; wartość obliczona'],
  ['personnel_cost_pln', 'Koszty świadczeń pracowniczych (PLN)', 'mln zł', 'Employee benefits expense (Eurostat SBS) × średni roczny kurs NBP; wartość obliczona'],
  ['gos_pln', 'Brutto nadwyżka operacyjna (PLN)', 'mln zł', 'Gross operating surplus (Eurostat SBS) × średni roczny kurs NBP; wartość obliczona; nie jest to EBITDA'],
  ['investment_pln', 'Inwestycje w rzeczowe aktywa trwałe (PLN)', 'mln zł', 'Gross investment in tangible non-current assets (Eurostat SBS) × średni roczny kurs NBP; wartość obliczona'],
  ['enterprises_sbs', 'Przedsiębiorstwa (SBS)', 'szt.', 'Liczba przedsiębiorstw wg Eurostat SBS (NACE Rev. 2); inna populacja niż REGON'],
  ['employment_sbs', 'Pracujący (SBS)', 'osoby', 'Liczba osób pracujących wg Eurostat SBS'],
  ['employees_sbs', 'Pracownicy (SBS)', 'osoby', 'Liczba pracowników najemnych wg Eurostat SBS'],
  ['gor_pct', 'Wskaźnik nadwyżki operacyjnej', '%', 'Gross operating rate = brutto nadwyżka operacyjna / obrót; nadwyżka operacyjna brutto / obrót, nie jest EBITDA'],
  ['avg_revenue_per_firm_pln', 'Średni obrót na przedsiębiorstwo', 'mln zł', 'Obliczone: obrót netto (PLN) / liczba przedsiębiorstw (SBS)'],
  ['revenue_per_employee_pln', 'Obrót na pracującego', 'tys. zł', 'Obliczone: obrót netto (PLN) × 1000 / liczba pracujących (SBS)'],
  ['margin_proxy_pct', 'Przybliżona marża operacyjna', '%', 'Obliczone: wskaźnik nadwyżki operacyjnej (GOR). Nadwyżka operacyjna brutto / obrót, nie jest to EBITDA ani marża zysku'],
  ['labour_cost_share_pct', 'Udział kosztów pracy w obrocie', '%', 'Obliczone: koszty świadczeń pracowniczych (PLN) / obrót netto (PLN) × 100'],
  ['firm_density', 'Przedsiębiorstwa na 1000 pracujących', 'szt.', 'Obliczone: liczba przedsiębiorstw SBS / pracujący SBS × 1000'],
  ['turnover_cagr_pct', 'Nominalny wzrost obrotu (CAGR, PLN)', '%', 'Obliczone: (obrót ostatniego roku / obrót pierwszego roku)^(1/liczba lat) − 1, ceny bieżące w PLN (nominalnie, bez deflacji, z wpływem zmiany kursu)'],
  ['size_micro_pct', 'Udział mikroprzedsiębiorstw (0-9)', '%', 'Obliczone: przedsiębiorstwa z 0-9 pracującymi / wszystkie przedsiębiorstwa (Eurostat sbs_sc_ovw)'],
  ['size_small_pct', 'Udział małych przedsiębiorstw (10-49)', '%', 'Obliczone: przedsiębiorstwa z 10-49 pracującymi / wszystkie (Eurostat sbs_sc_ovw)'],
  ['size_medium_pct', 'Udział średnich przedsiębiorstw (50-249)', '%', 'Obliczone: przedsiębiorstwa z 50-249 pracującymi / wszystkie (Eurostat sbs_sc_ovw)'],
  ['size_large_pct', 'Udział dużych przedsiębiorstw (250+)', '%', 'Obliczone: przedsiębiorstwa z 250+ pracującymi / wszystkie (Eurostat sbs_sc_ovw)'],
  ['size_large_turnover_pct', 'Udział dużych firm w obrocie (250+)', '%', 'Obliczone: obrót firm 250+ / obrót ogółem (Eurostat sbs_sc_ovw); przybliżenie koncentracji, nie jest CR5']
];

// wskaźnik Eurostat -> [metryka, typ: 'eur' (przeliczyć na PLN) | 'raw']
const SBS = {
  NETTUR_MEUR: ['turnover_pln', 'eur'], AV_MEUR: ['value_added_pln', 'eur'], EXPN_SAL_BEN_MEUR: ['personnel_cost_pln', 'eur'],
  GOS_MEUR: ['gos_pln', 'eur'], GRSINV_TNCA_MEUR: ['investment_pln', 'eur'],
  ENT_NR: ['enterprises_sbs', 'raw'], EMP_NR: ['employment_sbs', 'raw'], SAL_NR: ['employees_sbs', 'raw'], GOR_PC: ['gor_pct', 'raw']
};

const round = (x, d) => { const k = Math.pow(10, d); return Math.round(x * k) / k; };

function ensureMacroBase(db) {
  L.ensureBase(db, null);
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  METRICS.forEach((m) => ins.run(...m));
}

// Ogólny parser JSON-stat 2.0: zwraca [{dims:{wymiar:kod}, value|null, flag|null}]
function parseCells(j) {
  const ids = j.id, size = j.size;
  const keys = {};
  ids.forEach((d) => { const c = j.dimension[d].category; keys[d] = Object.keys(c.index).sort((a, b) => c.index[a] - c.index[b]); });
  const total = size.reduce((a, b) => a * b, 1);
  const get = (col, i) => (col ? (Array.isArray(col) ? col[i] : col[String(i)]) : undefined);
  const out = [];
  for (let flat = 0; flat < total; flat++) {
    let rest = flat; const dims = {};
    for (let d = ids.length - 1; d >= 0; d--) { dims[ids[d]] = keys[ids[d]][rest % size[d]]; rest = Math.floor(rest / size[d]); }
    const v = get(j.value, flat), f = get(j.status, flat);
    out.push({ dims, value: v === undefined || v === null ? null : Number(v), flag: f || null });
  }
  return out;
}

// Mapa kod NACE (np. 'M75', 'C10') -> segment (tylko działy, 2-cyfrowy kod PKD2007 w bindingu) oraz sekcje (litery)
function segmentMap(db) {
  const map = {}, unknownLevel = [];
  db.prepare("SELECT s.id, s.level, b.code FROM segment s JOIN segment_code_binding b ON b.segment_id=s.id WHERE b.classification_id='PKD2007'").all().forEach((r) => {
    if (/^\d{2}$/.test(r.code) && /^[A-U]\d{2}$/.test(r.id)) map[r.id] = r.id;
    else if (/^[A-U]$/.test(r.code) && r.id === r.code) map[r.id] = r.id;
  });
  void unknownLevel;
  return map;
}

function fxByYear(db) {
  const fx = {};
  db.prepare("SELECT period, value FROM observation WHERE metric_id='fx_eur_pln' AND is_primary=1 AND value IS NOT NULL").all().forEach((r) => { fx[r.period] = r.value; });
  return fx;
}

async function ensureFx(db, years, opts) {
  const fx = fxByYear(db);
  const missing = years.filter((y) => !fx[y]);
  if (missing.length) { await nbp.run(db, Object.assign({}, opts, { years: missing })); }
  return fxByYear(db);
}

// Import jednego dokumentu sbs_ovw_act (wszystkie działy dla PL)
function importSbs(db, text, meta, segMap, fx, stats) {
  const j = JSON.parse(text);
  const cells = parseCells(j).filter((c) => SBS[c.dims.indic_sbs] && segMap[c.dims.nace_r2]);
  const src = L.upsertSource(db, { name: 'Eurostat sbs_ovw_act (PL, wszystkie działy NACE Rev. 2)', publisher: 'Eurostat',
    url: 'https://ec.europa.eu/eurostat/databrowser/view/sbs_ovw_act/default/table?lang=en', published_on: (j.updated || '').slice(0, 10),
    classification_id: 'NACE2', license: ES_LICENSE, content_hash: meta.hash, raw_path: meta.file });
  let used = 0;
  for (const c of cells) {
    const [metric, kind] = SBS[c.dims.indic_sbs]; const seg = segMap[c.dims.nace_r2]; const period = c.dims.time;
    const est = c.flag && /e/.test(c.flag);
    const loc = 'sbs_ovw_act | indic_sbs=' + c.dims.indic_sbs + ' | nace_r2=' + c.dims.nace_r2 + ' | geo=PL | time=' + period;
    if (c.value === null) {
      L.putObservation(db, { segment_id: seg, metric_id: metric, value: null, period, status: 'ai', source_id: src, source_locator: loc, src_code: c.dims.nace_r2, src_system: 'NACE2',
        definition_note: 'Brak wartości w Eurostat' + (c.flag ? ' (flaga ' + c.flag + ': c = dane poufne)' : '') + '; zapisane celowo jako n/d' }, stats);
      continue;
    }
    used++;
    if (kind === 'raw') {
      L.putObservation(db, { segment_id: seg, metric_id: metric, value: c.value, period, status: est ? 'est' : 'ok', source_id: src, source_locator: loc, src_code: c.dims.nace_r2, src_system: 'NACE2',
        definition_note: c.flag ? 'Flaga Eurostatu: ' + c.flag : null }, stats);
    } else {
      const rate = fx[period];
      if (!rate) { stats.noFx = (stats.noFx || 0) + 1; continue; }
      L.putObservation(db, { segment_id: seg, metric_id: metric, value: round(c.value * rate, 2), period, status: 'est', source_id: src, source_locator: loc + ' | przeliczone: ' + c.value + ' mln EUR × kurs NBP ' + rate,
        src_code: c.dims.nace_r2, src_system: 'NACE2', definition_note: 'Oryginał: ' + c.value + ' mln EUR (Eurostat) × średni roczny kurs EUR/PLN NBP ' + rate + '; wartość obliczona' + (c.flag ? '; flaga Eurostatu: ' + c.flag : '') }, stats);
    }
  }
  return used;
}

// Struktura wielkości (sbs_sc_ovw)
function importSizes(db, text, meta, segMap, stats) {
  const j = JSON.parse(text);
  const cells = parseCells(j).filter((c) => segMap[c.dims.nace_r2]);
  const src = L.upsertSource(db, { name: 'Eurostat sbs_sc_ovw (PL, wg klas wielkości)', publisher: 'Eurostat',
    url: 'https://ec.europa.eu/eurostat/databrowser/view/sbs_sc_ovw/default/table?lang=en', published_on: (j.updated || '').slice(0, 10),
    classification_id: 'NACE2', license: ES_LICENSE, content_hash: meta.hash, raw_path: meta.file });
  const g = {}; // seg|period -> indic -> size -> {v, flag}
  cells.forEach((c) => { const k = c.dims.nace_r2 + '|' + c.dims.time; ((g[k] = g[k] || {})[c.dims.indic_sbs] = g[k][c.dims.indic_sbs] || {})[c.dims.size_emp] = { v: c.value, flag: c.flag }; });
  const val = (o, s) => (o && o[s] && o[s].v !== null ? o[s].v : null);
  const sum = (o, a) => { let t = 0; for (const s of a) { const v = val(o, s); if (v === null) return null; t += v; } return t; };
  const keys = Object.keys(g).sort();
  for (const k of keys) {
    const [nace, period] = k.split('|'); const seg = segMap[nace]; const ent = g[k].ENT_NR || {}; const tur = g[k].NETTUR_MEUR || {};
    const tot = val(ent, 'TOTAL');
    const parts = { size_micro_pct: ['0-9'], size_small_pct: ['10-19', '20-49'], size_medium_pct: ['50-249'], size_large_pct: ['GE250'] };
    for (const m of Object.keys(parts)) {
      const part = sum(ent, parts[m]);
      const v = tot && part !== null ? round(part / tot * 100, 2) : null;
      L.putObservation(db, { segment_id: seg, metric_id: m, value: v, period, status: v === null ? 'ai' : 'est', source_id: src,
        source_locator: 'sbs_sc_ovw | ENT_NR | nace_r2=' + nace + ' | klasy ' + parts[m].join('+') + ' / TOTAL | time=' + period, src_code: nace, src_system: 'NACE2',
        definition_note: v === null ? 'Brak wartości (dane poufne lub niedostępne) dla klasy lub sumy; zapisane celowo jako n/d' : 'Obliczone: ' + part + ' / ' + tot + ' przedsiębiorstw × 100' }, stats);
    }
    const tt = val(tur, 'TOTAL'), lg = val(tur, 'GE250');
    const lv = tt && lg !== null ? round(lg / tt * 100, 2) : null;
    L.putObservation(db, { segment_id: seg, metric_id: 'size_large_turnover_pct', value: lv, period, status: lv === null ? 'ai' : 'est', source_id: src,
      source_locator: 'sbs_sc_ovw | NETTUR_MEUR | nace_r2=' + nace + ' | GE250 / TOTAL | time=' + period, src_code: nace, src_system: 'NACE2',
      definition_note: lv === null ? 'Brak wartości (dane poufne lub niedostępne); zapisane celowo jako n/d' : 'Obliczone: obrót firm 250+ ' + lg + ' / obrót ogółem ' + tt + ' mln EUR × 100' }, stats);
  }
  return keys.length;
}

// Metryki pochodne z obserwacji w bazie (po zapisie źródłowych). Lineage w source_locator (id wejść).
function deriveAll(db, stats) {
  const rows = db.prepare(`SELECT id, segment_id, metric_id, period, value FROM observation
    WHERE is_primary=1 AND segment_id IS NOT NULL AND metric_id IN ('turnover_pln','enterprises_sbs','employment_sbs','personnel_cost_pln','gor_pct')`).all();
  const by = {};
  rows.forEach((r) => { ((by[r.segment_id] = by[r.segment_id] || {})[r.period] = by[r.segment_id][r.period] || {})[r.metric_id] = r; });
  const put = (seg, metric, period, value, inputs, note) => {
    L.putObservation(db, { segment_id: seg, metric_id: metric, value, period, status: 'est',
      source_locator: 'obliczone z obserwacji: ' + inputs.map((i) => '#' + i.id + ' ' + i.metric_id).join(', '), src_code: 'calc', src_system: 'NACE2', definition_note: note }, stats);
  };
  for (const seg of Object.keys(by)) {
    const years = Object.keys(by[seg]).sort();
    for (const p of years) {
      const r = by[seg][p]; const t = r.turnover_pln, e = r.enterprises_sbs, w = r.employment_sbs, pc = r.personnel_cost_pln, g = r.gor_pct;
      if (t && e && t.value !== null && e.value) put(seg, 'avg_revenue_per_firm_pln', p, round(t.value / e.value, 4), [t, e], 'Obliczone: ' + t.value + ' mln zł / ' + e.value + ' przedsiębiorstw');
      if (t && w && t.value !== null && w.value) put(seg, 'revenue_per_employee_pln', p, round(t.value * 1000 / w.value, 2), [t, w], 'Obliczone: ' + t.value + ' mln zł × 1000 / ' + w.value + ' pracujących (tys. zł na osobę)');
      if (g && g.value !== null) put(seg, 'margin_proxy_pct', p, g.value, [g], 'Przybliżona marża: gross operating rate Eurostatu (nadwyżka operacyjna brutto / obrót). Nie jest to EBITDA');
      if (t && pc && t.value && pc.value !== null) put(seg, 'labour_cost_share_pct', p, round(pc.value / t.value * 100, 2), [pc, t], 'Obliczone: ' + pc.value + ' / ' + t.value + ' mln zł × 100');
      if (e && w && e.value !== null && w.value) put(seg, 'firm_density', p, round(e.value / w.value * 1000, 2), [e, w], 'Obliczone: ' + e.value + ' przedsiębiorstw / ' + w.value + ' pracujących × 1000');
    }
    const ys = years.filter((p) => by[seg][p].turnover_pln && by[seg][p].turnover_pln.value > 0);
    if (ys.length >= 3) {
      const a = by[seg][ys[0]].turnover_pln, b = by[seg][ys[ys.length - 1]].turnover_pln; const n = +ys[ys.length - 1] - +ys[0];
      if (n > 0) put(seg, 'turnover_cagr_pct', ys[0] + '-' + ys[ys.length - 1], round((Math.pow(b.value / a.value, 1 / n) - 1) * 100, 2), [a, b],
        'Nominalny CAGR obrotu w PLN: (' + b.value + ' / ' + a.value + ')^(1/' + n + ') − 1; ceny bieżące, bez deflacji, z wpływem zmiany kursu EUR/PLN (kurs przeliczany co rok)');
    }
  }
}

// --- BDL: liczba podmiotów REGON wg działów (wznawialne; zatrzymuje się na limicie API) ---
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class RateLimited extends Error { constructor(msg, retryAfter) { super(msg); this.retryAfter = retryAfter; } }

async function bdlGet(url, tag, opts) {
  const f = opts.fetch || fetch;
  const res = await f(url, { headers: { 'User-Agent': 'FlaglerImporter/0.1 (research prototype)', Accept: 'application/json' } });
  if (res.status === 429) throw new RateLimited('BDL: limit zapytań (429)', res.headers && res.headers.get ? res.headers.get('Retry-After') : null);
  const text = await res.text();
  if (!res.ok) throw new Error('HTTP ' + res.status + ' dla ' + url);
  if (/Przekroczono limit/.test(text)) throw new RateLimited('BDL: ' + text.slice(0, 120), null);
  void tag;
  return text;
}

// Wyciąga z tytułu zmiennej "Sekcja M dział 75"
function divisionOfVariable(v) {
  const t = [v.n1, v.n2, v.n3, v.name, v.title].filter(Boolean).join(' ');
  const m = /Sekcja\s+([A-U])\s+dzia[łl]\s+(\d{2})\b/i.exec(t);
  return m ? { section: m[1].toUpperCase(), code: m[2], text: t } : null;
}

async function importBdlEntities(db, opts, stats, segMap) {
  const o = opts || {}; const delay = o.delay === undefined ? 300 : o.delay; const crypto = require('node:crypto');
  const fs = require('node:fs'); const path = require('node:path');
  const have = new Set(db.prepare("SELECT segment_id FROM observation WHERE metric_id='entities_count' AND is_primary=1 AND source_id IN (SELECT id FROM source_document WHERE name LIKE 'GUS BDL (macro)%')").all().map((r) => r.segment_id));
  const report = { listed: 0, fetched: 0, skippedHave: 0, notes: [] };
  const vars = [];
  for (let page = 0; page < 20; page++) {
    const text = await bdlGet(BDL_BASE + 'variables?subject-id=P2809&format=json&page-size=100&page=' + page + '&lang=pl', 'bdl-vars', o);
    const j = JSON.parse(text); const res = j.results || [];
    res.forEach((v) => { const d = divisionOfVariable(v); if (d) vars.push({ id: v.id, d }); });
    report.listed += res.length; await sleep(delay);
    if (!j.links || !j.links.next || !res.length) break;
  }
  for (const v of vars) {
    const seg = segMap[v.d.section + v.d.code]; if (!seg) { report.notes.push('brak segmentu dla ' + v.d.section + v.d.code); continue; }
    if (have.has(seg)) { report.skippedHave++; continue; }
    const text = await bdlGet(BDL_BASE + 'data/by-variable/' + v.id + '?format=json&unit-level=0&page-size=50&lang=pl', 'bdl-' + v.id, o);
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    fs.mkdirSync(L.RAW_DIR, { recursive: true });
    const file = path.join(L.RAW_DIR, 'bdl-macro-' + v.id + '-' + hash.slice(0, 12) + '.json'); fs.writeFileSync(file, text);
    const json = JSON.parse(text); const res = (json.results || []).find((r) => r.id === '000000000000') || (json.results || [])[0];
    const src = L.upsertSource(db, { name: 'GUS BDL (macro): podmioty REGON, ' + v.d.text.slice(0, 160) + ' (zmienna ' + v.id + ')', publisher: 'GUS, Bank Danych Lokalnych',
      url: BDL_BASE + 'data/by-variable/' + v.id, classification_id: 'PKD2007', license: BDL_LICENSE, content_hash: hash, raw_path: path.relative(path.join(__dirname, '..', '..'), file) });
    for (const p of (res && res.values) || []) {
      const secret = p.attrId === 91;
      L.putObservation(db, { segment_id: seg, metric_id: 'entities_count', value: secret || p.val === null || p.val === undefined ? null : Number(p.val), period: String(p.year),
        status: secret || p.val == null ? 'ai' : 'ok', source_id: src, source_locator: 'BDL zmienna ' + v.id + ', jednostka: Polska, rok ' + p.year, src_code: v.d.code, src_system: 'PKD2007',
        definition_note: 'Podmioty wpisane do REGON wg działu PKD 2007 (stan na koniec roku)' + (secret ? '; wartość zapisana celowo jako n/d (tajemnica statystyczna)' : '') }, stats);
    }
    report.fetched++; await sleep(delay);
  }
  return report;
}

async function run(db, opts) {
  const o = opts || {}; const stats = L.newStats();
  try { db.exec('PRAGMA busy_timeout = 60000'); } catch (e) { /* baza tylko do odczytu lub inny silnik */ }
  ensureMacroBase(db);
  const segMap = segmentMap(db);
  const years = o.years || [2021, 2022, 2023, 2024];
  const fx = await ensureFx(db, years.map(String), o);
  const sbsUrl = ES_BASE + 'sbs_ovw_act?format=JSON&lang=EN&geo=PL';
  const raw1 = await L.fetchRaw(sbsUrl, 'eurostat-sbs_ovw_act-PL-ALL', o);
  const used = importSbs(db, raw1.text, { hash: raw1.hash, file: raw1.file }, segMap, fx, stats);
  const scUrl = ES_BASE + 'sbs_sc_ovw?format=JSON&lang=EN&geo=PL&indic_sbs=ENT_NR&indic_sbs=NETTUR_MEUR&indic_sbs=EMP_NR';
  const raw2 = await L.fetchRaw(scUrl, 'eurostat-sbs_sc_ovw-PL-ALL', o);
  const sizeKeys = importSizes(db, raw2.text, { hash: raw2.hash, file: raw2.file }, segMap, stats);
  deriveAll(db, stats);
  stats.summary = { segmentsMapped: Object.keys(segMap).length, sbsValues: used, sizeCells: sizeKeys };
  if (!o.skipBdl) {
    try { stats.summary.bdl = await importBdlEntities(db, o, stats, segMap); }
    catch (e) {
      if (e instanceof RateLimited) { stats.cpiNote = 'BDL pominięte: limit API' + (e.retryAfter ? ' (Retry-After ' + e.retryAfter + ' s)' : '') + '. Uruchom ponownie później: node src/importers/run.js --only macro (wznawialne)'; }
      else throw e;
    }
  }
  return stats;
}

module.exports = { run, parseCells, segmentMap, importSbs, importSizes, deriveAll, importBdlEntities, divisionOfVariable, ensureMacroBase, METRICS, SBS, RateLimited };
