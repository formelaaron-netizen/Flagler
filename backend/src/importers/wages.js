'use strict';
// Płace wg działów PKD z GUS BDL (temat P2869: strukturalna statystyka przedsiębiorstw wg PKD 2007) oraz
// koszt pracy na pracownika z Eurostatu (obliczony z obserwacji już zapisanych w bazie, bez nowych zapytań).
//
// BDL: P2869 ma 3 zmienne na każdy dział/sekcję: "jednostki lokalne", "płace i wynagrodzenia" (tys. zł) i "liczba osób pracujących" (osoba).
// W BDL NIE znaleziono zmiennej "przeciętne wynagrodzenie" wg działów PKD: istnieje tylko wg klas wielkości firm (P2303, P2895), więc
// przeciętną płacę LICZYMY: płace i wynagrodzenia ogółem × 1000 / liczba osób pracujących / 12 (status 'est', obliczone).
// Uwaga metodologiczna: dzielnik to wszyscy pracujący (z właścicielami i pracującymi na własny rachunek), więc to niedoszacowanie
// względem "przeciętnego wynagrodzenia brutto" GUS liczonego na zatrudnionych.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const L = require('./lib');
const M = require('./macro');

const BDL_BASE = 'https://bdl.stat.gov.pl/api/v1/';
const SUBJECT = 'P2869';
const BDL_LICENSE = 'CC BY 4.0 (BDL GUS); źródło: Główny Urząd Statystyczny, Bank Danych Lokalnych';
const UA = 'FlaglerImporter/0.1 (research prototype)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (x, d) => { const k = Math.pow(10, d); return Math.round(x * k) / k; };

const NEW_METRICS = [
  ['avg_wage_pln', 'Przeciętna płaca (obliczona, PLN miesięcznie)', 'zł', 'Obliczone: płace i wynagrodzenia ogółem (BDL, SBS wg PKD 2007) × 1000 / liczba osób pracujących / 12. Dzielnik obejmuje wszystkich pracujących (także właścicieli), więc wartość jest zaniżona względem przeciętnego wynagrodzenia brutto wg GUS; wartość obliczona'],
  ['labour_cost_per_employee_pln', 'Koszt pracy na pracującego (PLN rocznie)', 'tys. zł', 'Obliczone: koszty świadczeń pracowniczych (Eurostat SBS, przeliczone na PLN) × 1000 / liczba pracujących (Eurostat SBS); koszty pracy na pracującego, to nie jest wynagrodzenie brutto']
];

function ensureBase(db) {
  M.ensureMacroBase(db);
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  NEW_METRICS.forEach((m) => ins.run(...m));
}

// "Sekcja B dział 05" -> 'B05'; "Sekcja B" -> 'B'
function segKeyOf(n2) {
  const m = /^Sekcja\s+([A-U])(?:\s+dzia[łl]\s+(\d{2}))?$/i.exec(String(n2 || '').trim());
  if (!m) return null;
  return m[1].toUpperCase() + (m[2] || '');
}

// Z listy zmiennych P2869 wybiera płace i pracujących: { wages: {key: id}, emp: {key: id} }
function pickVariables(results) {
  const out = { wages: {}, emp: {} };
  (results || []).forEach((v) => {
    const key = segKeyOf(v.n2);
    if (!key) return;
    if (v.n1 === 'płace i wynagrodzenia') out.wages[key] = v.id;
    else if (v.n1 === 'liczba osób pracujących') out.emp[key] = v.id;
  });
  return out;
}

const counter = { requests: 0, cached: 0 };
const FLAG_IN = '; wejście z flagą BDL M (zmiany metodologiczne): przerwa w serii';
const FLAG_M = '; flaga BDL M: zmiany metodologiczne (przerwa w serii, ostrożnie z porównaniem lat)';

// Pobranie z cache w data/raw/ (nazwa deterministyczna) albo z API; 429 -> RateLimited
async function cachedGet(url, name, opts) {
  const o = opts || {};
  const dir = o.rawDir || L.RAW_DIR;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  if (fs.existsSync(file)) { counter.cached++; return { text: fs.readFileSync(file, 'utf8'), file }; }
  let res = await (o.fetch || fetch)(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  counter.requests++;
  if (res.status >= 500) { await sleep(o.retryDelay === undefined ? 3000 : o.retryDelay); res = await (o.fetch || fetch)(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } }); counter.requests++; }
  if (res.status === 429) throw new M.RateLimited('BDL: limit zapytań (429)', res.headers && res.headers.get ? res.headers.get('Retry-After') : null);
  const text = await res.text();
  if (!res.ok) throw new Error('HTTP ' + res.status + ' dla ' + url);
  if (/Przekroczono limit/.test(text)) throw new M.RateLimited('BDL: ' + text.slice(0, 120), null);
  fs.writeFileSync(file, text);
  await sleep(o.delay === undefined ? 350 : o.delay);
  return { text, file };
}

async function listVariables(opts) {
  const results = [];
  for (let page = 0; page < 10; page++) {
    const url = BDL_BASE + 'variables?subject-id=' + SUBJECT + '&format=json&page-size=100&page=' + page + '&lang=pl';
    const { text } = await cachedGet(url, 'bdl-wages-vars-' + SUBJECT + '-p' + page + '.json', opts);
    const j = JSON.parse(text); const res = j.results || [];
    results.push(...res);
    if (!j.links || !j.links.next || !res.length) break;
  }
  return results;
}

// Wartości roczne dla Polski z odpowiedzi BDL: [{year, val|null, secret}]
function parseValues(text) {
  const j = JSON.parse(text);
  const res = (j.results || []).find((r) => r.id === '000000000000') || (j.results || [])[0];
  return ((res && res.values) || []).map((p) => ({ year: String(p.year), val: p.val === null || p.val === undefined ? null : Number(p.val), attr: p.attrId, secret: p.attrId === 91 || p.val === null || p.val === undefined }));
}

function samePrimary(db, seg, metric, period, value) {
  const r = db.prepare('SELECT value FROM observation WHERE segment_id=? AND metric_id=? AND period=? AND is_primary=1').get(seg, metric, String(period));
  return !!r && r.value === value;
}

// Dopisuje notę o przerwie metodologicznej (flaga BDL M, attrId 11) także do już zapisanych obserwacji i do obliczonej płacy
function annotateBreaks(db, flagged) {
  const upd = db.prepare("UPDATE observation SET definition_note = definition_note || ? WHERE segment_id=? AND metric_id=? AND period=? AND is_primary=1 AND definition_note NOT LIKE ?");
  flagged.forEach(([seg, metric, year]) => {
    upd.run(FLAG_M, seg, metric, year, '%flaga BDL M%');
    upd.run(FLAG_IN, seg, 'avg_wage_pln', year, '%flagą BDL M%');
  });
}

async function importBdlWages(db, opts, stats) {
  const o = opts || {};
  const report = { variablesTotal: 0, divisionsWithWages: 0, requests: 0, cachedFiles: 0, notes: [], attrs: {} };
  const segMap = M.segmentMap(db);
  const vars = pickVariables(await listVariables(o));
  const keys = Object.keys(vars.wages).filter((k) => segMap[k]);
  report.variablesTotal = Object.keys(vars.wages).length + Object.keys(vars.emp).length;
  Object.keys(vars.wages).filter((k) => !segMap[k]).forEach((k) => report.notes.push('brak segmentu dla ' + k));
  const dir = o.rawDir || L.RAW_DIR;
  const flagged = [];
  const jobs = [];
  keys.forEach((k) => { if (vars.wages[k]) jobs.push([k, 'wages_total', vars.wages[k]]); if (vars.emp[k]) jobs.push([k, 'employment', vars.emp[k]]); });
  for (const [k, metric, id] of jobs) {
    const url = BDL_BASE + 'data/by-variable/' + id + '?format=json&unit-level=0&page-size=50&lang=pl';
    let got;
    try { got = await cachedGet(url, 'bdl-wages-data-' + id + '.json', o); }
    catch (e) { if (e instanceof M.RateLimited) throw e; report.notes.push('pominięto zmienną ' + id + ' (' + k + ', ' + metric + '): ' + e.message); continue; }
    const { text, file } = got;
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    const name = (metric === 'wages_total' ? 'Płace i wynagrodzenia' : 'Liczba osób pracujących') + ' wg PKD 2007 (SBS, jednostki lokalne), ' + (k.length === 1 ? 'Sekcja ' + k : 'Sekcja ' + k[0] + ' dział ' + k.slice(1));
    const src = L.upsertSource(db, { name: 'GUS BDL (płace): ' + name + ' (zmienna ' + id + ')', publisher: 'GUS, Bank Danych Lokalnych', url: BDL_BASE + 'data/by-variable/' + id,
      classification_id: 'PKD2007', license: BDL_LICENSE, content_hash: hash, raw_path: path.relative(path.join(__dirname, '..', '..'), file) });
    for (const p of parseValues(text)) {
      report.attrs[p.attr] = (report.attrs[p.attr] || 0) + 1;
      if (p.attr === 11) flagged.push([segMap[k], metric, p.year]);
      if (!p.secret && samePrimary(db, segMap[k], metric, p.year, p.val)) { if (stats) stats.skipped++; continue; }
      L.putObservation(db, { segment_id: segMap[k], metric_id: metric, value: p.secret ? null : p.val, period: p.year, status: p.secret ? 'ai' : 'ok',
        source_id: src, source_locator: 'BDL zmienna ' + id + ' (' + SUBJECT + '), jednostka: Polska, rok ' + p.year, src_code: k.length === 1 ? k : k.slice(1), src_system: 'PKD2007',
        definition_note: name + ', ' + (metric === 'wages_total' ? 'tys. zł' : 'osoby') + (p.secret ? '; wartość zapisana celowo jako n/d (tajemnica statystyczna lub brak danych)' : '') + (p.attr === 11 ? FLAG_M : '') }, stats);
    }
  }
  report.methodologyFlags = flagged.length;
  annotateBreaks(db, flagged);
  report.divisionsWithWages = keys.length;
  report.requests = counter.requests; report.cachedFiles = counter.cached;
  void dir;
  return report;
}

// avg_wage_pln = płace ogółem (tys. zł) × 1000 / pracujący / 12 (zł miesięcznie)
function deriveAvgWage(db, stats) {
  const rows = db.prepare(`SELECT id, segment_id, metric_id, period, value FROM observation
    WHERE is_primary=1 AND segment_id IS NOT NULL AND metric_id IN ('wages_total','employment')`).all();
  const by = {};
  rows.forEach((r) => { ((by[r.segment_id] = by[r.segment_id] || {})[r.period] = by[r.segment_id][r.period] || {})[r.metric_id] = r; });
  let n = 0; const segs = new Set();
  for (const seg of Object.keys(by)) for (const p of Object.keys(by[seg])) {
    const w = by[seg][p].wages_total, e = by[seg][p].employment;
    if (!w || !e || w.value === null || !e.value) continue;
    const v = round(w.value * 1000 / e.value / 12, 0);
    const id = L.putObservation(db, { segment_id: seg, metric_id: 'avg_wage_pln', value: v, period: p, status: 'est',
      source_locator: 'obliczone z obserwacji: #' + w.id + ' wages_total, #' + e.id + ' employment', src_code: 'calc', src_system: 'PKD2007',
      definition_note: 'Obliczone: ' + w.value + ' tys. zł × 1000 / ' + e.value + ' pracujących / 12 miesięcy. Dzielnik to wszyscy pracujący (z właścicielami), więc to niedoszacowanie względem przeciętnego wynagrodzenia brutto wg GUS (PKD 2007)' }, stats);
    if (id) n++; segs.add(seg);
  }
  return { saved: n, segments: segs.size };
}

// labour_cost_per_employee_pln = koszty pracy (mln zł) × 1000 / pracujący SBS (tys. zł na osobę rocznie)
function deriveLabourCost(db, stats) {
  const rows = db.prepare(`SELECT id, segment_id, metric_id, period, value FROM observation
    WHERE is_primary=1 AND segment_id IS NOT NULL AND metric_id IN ('personnel_cost_pln','employment_sbs')`).all();
  const by = {};
  rows.forEach((r) => { ((by[r.segment_id] = by[r.segment_id] || {})[r.period] = by[r.segment_id][r.period] || {})[r.metric_id] = r; });
  let n = 0; const segs = new Set();
  for (const seg of Object.keys(by)) for (const p of Object.keys(by[seg])) {
    const c = by[seg][p].personnel_cost_pln, e = by[seg][p].employment_sbs;
    if (!c || !e || c.value === null || !e.value) continue;
    const v = round(c.value * 1000 / e.value, 2);
    const id = L.putObservation(db, { segment_id: seg, metric_id: 'labour_cost_per_employee_pln', value: v, period: p, status: 'est',
      source_locator: 'obliczone z obserwacji: #' + c.id + ' personnel_cost_pln, #' + e.id + ' employment_sbs', src_code: 'calc', src_system: 'NACE2',
      definition_note: 'Obliczone: ' + c.value + ' mln zł × 1000 / ' + e.value + ' pracujących (tys. zł na osobę rocznie). Koszty pracy na pracującego, to nie jest wynagrodzenie brutto' }, stats);
    if (id) n++; segs.add(seg);
  }
  return { saved: n, segments: segs.size };
}

async function run(db, opts) {
  const stats = L.newStats();
  try { db.exec('PRAGMA busy_timeout = 60000'); } catch (e) { /* inny silnik */ }
  ensureBase(db);
  stats.summary = {};
  try { stats.summary.bdl = await importBdlWages(db, opts, stats); }
  catch (e) {
    if (e instanceof M.RateLimited) stats.cpiNote = 'BDL: limit API' + (e.retryAfter ? ' (Retry-After ' + e.retryAfter + ' s)' : '') + '. Wznawialne: node src/importers/run.js --only wages';
    else throw e;
  }
  stats.summary.avgWage = deriveAvgWage(db, stats);
  stats.summary.labourCost = deriveLabourCost(db, stats);
  stats.summary.requests = { network: counter.requests, fromCache: counter.cached };
  return stats;
}

module.exports = { run, segKeyOf, pickVariables, parseValues, importBdlWages, deriveAvgWage, deriveLabourCost, ensureBase, NEW_METRICS };
