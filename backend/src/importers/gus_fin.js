'use strict';
// GUS BDL, temat P2695 "Wyniki finansowe wg sekcji PKD 2007" (dane roczne, w PLN).
// Badanie obejmuje przedsiębiorstwa niefinansowe składające sprawozdania F-01/I-01 (ok. 17 tys. firm,
// zasadniczo z 50+ pracującymi), więc przychody NIE są wartością całego rynku. Wartość danych: rentowność,
// odsetek firm z zyskiem, płynność i przychody dużych i średnich firm, z linkiem do źródła (status "ok").
// Licencja deklarowana przez API BDL: CC BY 4.0. Limit anonimowy: 100 zapytań / 15 min; importer robi ok. 40.
const L = require('./lib');
const BASE = 'https://bdl.stat.gov.pl/api/v1/';
const SUBJECT = 'P2695';
const LICENSE = 'CC BY 4.0 (BDL GUS); źródło: Główny Urząd Statystyczny, Bank Danych Lokalnych';
const SCOPE = 'Przedsiębiorstwa niefinansowe objęte badaniem GUS F-01/I-01 (zasadniczo 50+ pracujących)';

// Wskaźnik GUS (n2) -> metryka Flaglera. scale: mnożnik do jednostki metryki.
const IND = [
  { n2: 'przedsiębiorstwa objęte badaniem', metric: 'gus_fin_firms', name: 'Przedsiębiorstwa w badaniu wyników finansowych (GUS)', unit: 'szt.', scale: 1 },
  { n2: 'przychody z całokształtu działalności (przychody ogółem)', metric: 'gus_fin_revenue', name: 'Przychody ogółem firm 50+ (GUS)', unit: 'mln zł', scale: 0.001 },
  { n2: 'przychody netto ze sprzedaży produktów, towarów i materiałów', metric: 'gus_fin_net_sales', name: 'Przychody netto ze sprzedaży firm 50+ (GUS)', unit: 'mln zł', scale: 0.001 },
  { n2: 'wynik finansowy netto', metric: 'gus_fin_net_result', name: 'Wynik finansowy netto firm 50+ (GUS)', unit: 'mln zł', scale: 0.001 },
  { n2: 'wskaźnik rentowności obrotu brutto', metric: 'gus_fin_gross_margin_pct', name: 'Rentowność obrotu brutto (GUS)', unit: '%', scale: 1 },
  { n2: 'wskaźnik rentowności obrotu netto', metric: 'gus_fin_net_margin_pct', name: 'Rentowność obrotu netto (GUS)', unit: '%', scale: 1 },
  { n2: 'udział liczby przedsiębiorstw wykazujących zysk netto w ogólnej liczbie przedsiębiorstw', metric: 'gus_fin_profitable_pct', name: 'Odsetek firm z zyskiem netto (GUS)', unit: '%', scale: 1 },
  { n2: 'wskaźnik płynności finansowej I stopnia', metric: 'gus_fin_liquidity1_pct', name: 'Płynność finansowa I stopnia (GUS)', unit: '%', scale: 1 }
];
const BY_N2 = {}; IND.forEach((i) => { BY_N2[i.n2] = i; });

// Nazwa sekcji w GUS (n3) -> litera sekcji = id segmentu w hierarchii Flaglera.
const SECTIONS = [
  [/^Górnictwo i wydobywanie/i, 'B'], [/^Przetwórstwo przemysłowe/i, 'C'], [/^Wytwarzanie i zaopatrywanie w energię/i, 'D'],
  [/^Dostawa wody/i, 'E'], [/^Budownictwo/i, 'F'], [/^Handel hurtowy i detaliczny/i, 'G'], [/^Transport i gospodarka magazynowa/i, 'H'],
  [/zakwaterowaniem i usługami gastronomicznymi/i, 'I'], [/^Informacja i komunikacja/i, 'J'], [/obsługą rynku nieruchomości/i, 'L'],
  [/^Działalność profesjonalna, naukowa i techniczna/i, 'M'], [/usług administrowania/i, 'N'], [/^Edukacja/i, 'P'],
  [/^Opieka zdrowotna i pomoc społeczna/i, 'Q'], [/kulturą, rozrywką i rekreacją/i, 'R'], [/^Pozostała działalność usługowa/i, 'S']
];
const sectionOf = (n3) => { for (const [re, id] of SECTIONS) if (re.test(String(n3 || '').trim())) return id; return null; };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Lista zmiennych tematu (stronicowana) -> tylko dane roczne i wybrane wskaźniki, z sekcją PKD.
function pickVariables(list) {
  return list.filter((v) => v.n1 === 'rok' && BY_N2[v.n2] && sectionOf(v.n3))
    .map((v) => ({ id: v.id, ind: BY_N2[v.n2], section: sectionOf(v.n3), n3: v.n3, unit: v.measureUnitName }));
}

async function discover(opts) {
  const o = opts || {}; const all = [];
  for (let page = 0; page < 60; page++) {
    const raw = await L.fetchRaw(BASE + 'variables?subject-id=' + SUBJECT + '&format=json&page-size=100&lang=pl&page=' + page, 'bdl-' + SUBJECT + '-vars-' + page, o);
    const j = JSON.parse(raw.text);
    all.push(...(j.results || []));
    if (!j.links || !j.links.next) break;
    await sleep(o.delay === undefined ? 300 : o.delay);
  }
  return pickVariables(all);
}

// Odpowiedź /data/by-unit/000000000000?var-id=... -> { varId: [{period, value|null, attr}] }
function parseByUnit(json) {
  const out = {};
  (json.results || []).forEach((r) => {
    out[r.id] = (r.values || []).map((v) => ({ period: String(v.year), value: v.attrId === 91 || v.val === null || v.val === undefined ? null : Number(v.val), attr: v.attrId }));
  });
  return out;
}

function ensureMetrics(db) {
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  IND.forEach((i) => ins.run(i.metric, i.name, i.unit, i.name + '. ' + SCOPE + '. GUS BDL, temat ' + SUBJECT + ', dane roczne.'));
}

function save(db, spec, points, raw, stats, years) {
  if (!db.prepare('SELECT 1 FROM segment WHERE id=?').get(spec.section)) { stats.noSegment = (stats.noSegment || 0) + 1; return; }
  const url = BASE + 'data/by-variable/' + spec.id + '?format=json&unit-level=0&lang=pl';
  const title = spec.ind.name + ', sekcja ' + spec.section + ' (' + spec.n3 + ')';
  const src = L.upsertSource(db, { name: 'GUS BDL: ' + title + ' (zmienna ' + spec.id + ')', publisher: 'GUS, Bank Danych Lokalnych', url,
    published_on: null, classification_id: 'PKD2007', license: LICENSE, content_hash: raw.hash, raw_path: raw.file });
  points.filter((p) => !years || years.includes(p.period)).forEach((p) => {
    const value = p.value === null ? null : Math.round(p.value * spec.ind.scale * 1000) / 1000;
    L.putObservation(db, { segment_id: spec.section, metric_id: spec.ind.metric, value, period: p.period, status: value === null ? 'ai' : 'ok',
      source_id: src, source_locator: 'BDL zmienna ' + spec.id + ' (' + SUBJECT + ', rok), jednostka: Polska, rok ' + p.period,
      src_code: spec.section, src_system: 'PKD2007',
      definition_note: [spec.ind.name, SCOPE, spec.unit && spec.ind.scale !== 1 ? 'Źródło w ' + spec.unit + ', przeliczone na ' + spec.ind.unit : null,
        value === null ? 'Wartość zapisana celowo jako n/d (tajemnica statystyczna lub brak)' : null].filter(Boolean).join('. ') }, stats);
  });
}

async function run(db, opts) {
  const o = opts || {}; const stats = L.newStats(); const delay = o.delay === undefined ? 300 : o.delay;
  ensureMetrics(db);
  const vars = o.variables || await discover(o);
  stats.variables = vars.length;
  // Rok bieżący bywa niepełny w BDL: zapisujemy lata zakończone (domyślnie do roku poprzedniego).
  const lastYear = o.lastYear || new Date().getFullYear() - 1;
  const years = []; for (let y = lastYear - 9; y <= lastYear; y++) years.push(String(y));
  for (let i = 0; i < vars.length; i += 40) {
    const chunk = vars.slice(i, i + 40);
    // page-size=100: bez niego API zwraca tylko 10 pierwszych zmiennych z listy var-id.
    const url = BASE + 'data/by-unit/000000000000?format=json&lang=pl&page-size=100&' + chunk.map((v) => 'var-id=' + v.id).join('&');
    const raw = await L.fetchRaw(url, 'bdl-' + SUBJECT + '-data-' + i, o);
    const data = parseByUnit(JSON.parse(raw.text));
    const missing = chunk.filter((spec) => !data[spec.id]);
    if (missing.length) stats.missingVars = (stats.missingVars || 0) + missing.length;
    chunk.forEach((spec) => save(db, spec, data[spec.id] || [], raw, stats, years));
    await sleep(delay);
  }
  return stats;
}

module.exports = { run, discover, pickVariables, parseByUnit, sectionOf, IND, SCOPE };
