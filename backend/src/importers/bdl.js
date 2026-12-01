'use strict';
// GUS Bank Danych Lokalnych (API v1). Licencja deklarowana przez API BDL: CC BY 4.0 (atrybucja: GUS).
// Limity anonimowe: 5/s, 100 / 15 min. Importer robi ~5 zapytań na uruchomienie i czeka między nimi.
const L = require('./lib');
const BASE = 'https://bdl.stat.gov.pl/api/v1/';
const LICENSE = 'CC BY 4.0 (BDL GUS); źródło: Główny Urząd Statystyczny, Bank Danych Lokalnych';

// Zmienne dla działu 75 (PKD 2007), znalezione przez API BDL (patrz docs/data-findings-weterynaria.md)
const VARS = [
  { id: 152105, metric: 'entities_count', segment: 'M75', subject: 'P2809', title: 'Podmioty wg sekcji i działów PKD 2007 oraz sektorów własnościowych: ogółem, Sekcja M dział 75', unit: 'szt.' },
  { id: 155387, metric: 'local_units', segment: 'M75', subject: 'P2869', title: 'Strukturalna statystyka przedsiębiorstw wg PKD 2007: jednostki lokalne, Sekcja M dział 75', unit: 'szt.' },
  { id: 155390, metric: 'employment', segment: 'M75', subject: 'P2869', title: 'Strukturalna statystyka przedsiębiorstw wg PKD 2007: liczba osób pracujących, Sekcja M dział 75', unit: 'osoby' },
  { id: 155388, metric: 'wages_total', segment: 'M75', subject: 'P2869', title: 'Strukturalna statystyka przedsiębiorstw wg PKD 2007: płace i wynagrodzenia, Sekcja M dział 75', unit: 'tys. zł' }
];
const ATTR = { 91: 'x: brak informacji lub tajemnica statystyczna', 11: 'M: zmiana metodologiczna' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Parser odpowiedzi /data/by-variable/{id}?unit-level=0 -> [{period, value|null, attr, note}]
function parseData(json) {
  const res = (json.results || []).find((r) => r.id === '000000000000') || (json.results || [])[0];
  if (!res) throw new Error('Brak jednostki Polska w odpowiedzi BDL');
  return (res.values || []).map((v) => {
    const secret = v.attrId === 91;
    return { period: String(v.year), value: secret || v.val === null || v.val === undefined ? null : Number(v.val), attr: v.attrId, note: ATTR[v.attrId] || null };
  });
}

function importVar(db, spec, raw, stats) {
  const url = BASE + 'data/by-variable/' + spec.id + '?format=json&unit-level=0&page-size=50&lang=pl';
  const src = L.upsertSource(db, { name: 'GUS BDL: ' + spec.title + ' (zmienna ' + spec.id + ')', publisher: 'GUS, Bank Danych Lokalnych', url,
    published_on: null, classification_id: 'PKD2007', license: LICENSE, content_hash: raw.hash, raw_path: raw.file });
  for (const p of parseData(JSON.parse(raw.text))) {
    L.putObservation(db, { segment_id: spec.segment, metric_id: spec.metric, value: p.value, period: p.period, status: p.value === null ? 'ai' : 'ok',
      source_id: src, source_locator: 'BDL zmienna ' + spec.id + ' (' + spec.subject + '), jednostka: Polska, rok ' + p.period,
      src_code: '75', src_system: 'PKD2007',
      definition_note: [spec.title, p.note, p.value === null ? 'Wartość zapisana celowo jako n/d (nie zero)' : null].filter(Boolean).join('. ') }, stats);
  }
}

// CPI: znajdź zmienną "ogółem, analogiczny okres/rok poprzedni = 100" w P2955 (COICOP 1999, dane do 2025)
async function findCpiVariable(opts) {
  const raw = await L.fetchRaw(BASE + 'variables?subject-id=P2955&format=json&page-size=100&lang=pl', 'bdl-cpi-variables', opts);
  const list = JSON.parse(raw.text).results || [];
  const pick = list.find((v) => /ogółem/i.test(v.n1 || '') && /poprzedni(ego)? rok|rok poprzedni|poprzedniego roku/i.test((v.n2 || '') + ' ' + (v.n3 || '')));
  return { pick, list: list.slice(0, 15) };
}

async function run(db, opts) {
  const o = opts || {}; const stats = L.newStats(); const delay = o.delay === undefined ? 300 : o.delay;
  L.ensureBase(db, 'M75');
  for (const spec of VARS) {
    const raw = await L.fetchRaw(BASE + 'data/by-variable/' + spec.id + '?format=json&unit-level=0&page-size=50&lang=pl', 'bdl-' + spec.id, o);
    importVar(db, spec, raw, stats); await sleep(delay);
  }
  if (!o.skipCpi) {
    let found;
    try { found = await findCpiVariable(o); } catch (e) { stats.cpiNote = 'CPI pominięte: ' + e.message.slice(0, 160); return stats; }
    const { pick, list } = found; await sleep(delay);
    if (!pick) { stats.cpiNote = 'Nie znaleziono zmiennej CPI (rok poprzedni = 100) w P2955; pierwsze zmienne: ' + JSON.stringify(list.slice(0, 5)); return stats; }
    db.prepare("INSERT OR IGNORE INTO segment(id,name,level) VALUES ('PL_MACRO','Polska: dane makro',0)").run();
    const spec = { id: pick.id, metric: 'cpi', segment: 'PL_MACRO', subject: 'P2955', title: 'Wskaźnik cen towarów i usług konsumpcyjnych: ' + pick.n1 + ' ' + (pick.n2 || '') + ' ' + (pick.n3 || ''), unit: '%' };
    const raw = await L.fetchRaw(BASE + 'data/by-variable/' + pick.id + '?format=json&unit-level=0&page-size=50&lang=pl', 'bdl-' + pick.id, o);
    const s2 = { id: pick.id }; importVar(db, spec, raw, stats); stats.cpiVariable = s2.id;
  }
  return stats;
}
module.exports = { run, parseData, importVar, VARS, findCpiVariable };
