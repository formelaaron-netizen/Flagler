'use strict';
// Kurs EUR/PLN: średnia arytmetyczna dziennych kursów średnich NBP (tabela A) w roku kalendarzowym.
// API NBP zwraca max 367 dni na zapytanie, więc pobieramy rok po roku.
const L = require('./lib');
const BASE = 'https://api.nbp.pl/api/exchangerates/rates/a/eur/';

function yearlyMean(json) {
  const r = json.rates || [];
  if (!r.length) throw new Error('Brak kursów NBP');
  const sum = r.reduce((s, x) => s + x.mid, 0);
  return { mean: Math.round((sum / r.length) * 10000) / 10000, n: r.length, from: r[0].effectiveDate, to: r[r.length - 1].effectiveDate };
}

function importYear(db, year, text, hash, file, stats) {
  const m = yearlyMean(JSON.parse(text));
  const src = L.upsertSource(db, { name: 'NBP tabela A, EUR/PLN, ' + year, publisher: 'Narodowy Bank Polski', url: BASE + year + '-01-01/' + year + '-12-31/?format=json',
    published_on: String(year), license: 'Dane NBP; do potwierdzenia warunków użycia komercyjnego', content_hash: hash, raw_path: file });
  L.putObservation(db, { segment_id: 'M75', metric_id: 'fx_eur_pln', value: m.mean, period: String(year), status: 'ok', source_id: src,
    source_locator: 'NBP tabela A, ' + m.n + ' notowań od ' + m.from + ' do ' + m.to,
    definition_note: 'Średnia arytmetyczna z ' + m.n + ' dziennych kursów średnich; kurs rynkowy, nie dotyczy segmentu (zapisany przy M75 dla przeliczeń)' }, stats);
  return m;
}

async function run(db, opts) {
  const stats = L.newStats(); L.ensureBase(db, 'M75');
  const years = (opts && opts.years) || [2021, 2022, 2023, 2024];
  for (const y of years) {
    const raw = await L.fetchRaw(BASE + y + '-01-01/' + y + '-12-31/?format=json', 'nbp-eur-' + y, opts);
    importYear(db, y, raw.text, raw.hash, raw.file, stats);
  }
  // przeliczenie: obrót EUR × kurs (obliczone, status est, jawnie)
  const rows = db.prepare("SELECT o.period, o.value v, f.value fx, o.id oid FROM observation o JOIN observation f ON f.metric_id='fx_eur_pln' AND f.period=o.period AND f.segment_id=o.segment_id AND f.is_primary=1 WHERE o.segment_id='M75' AND o.metric_id='eu_turnover' AND o.is_primary=1 AND o.value IS NOT NULL").all();
  for (const r of rows) {
    L.putObservation(db, { segment_id: 'M75', metric_id: 'eu_turnover_pln', value: Math.round(r.v * r.fx * 100) / 100, period: r.period, status: 'est',
      source_locator: 'obliczone: obserwacja #' + r.oid + ' (obrót Eurostat, EUR) × kurs średni roczny NBP ' + r.fx,
      src_code: 'calc', src_system: 'NACE2', definition_note: 'Obrót netto przedsiębiorstw NACE M75 przeliczony po średnim rocznym kursie; to nie jest wartość rynku wg GUS w PLN' }, stats);
  }
  return stats;
}
module.exports = { run, yearlyMean, importYear };
