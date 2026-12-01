'use strict';
// Wspólne narzędzia importerów: pobieranie z zapisem surowej odpowiedzi, metryki, idempotentny zapis.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../db');

const RAW_DIR = path.join(__dirname, '..', '..', 'data', 'raw');
const UA = 'FlaglerImporter/0.1 (research prototype)';

const METRICS = [
  ['market_value', 'Wartość rynku', 'mln zł', 'Przychody ze sprzedaży działu wg GUS (definicja do potwierdzenia przez właściciela)'],
  ['entities_count', 'Liczba podmiotów', 'szt.', 'Podmioty gospodarki narodowej wpisane do rejestru REGON wg działu PKD, stan na koniec roku'],
  ['local_units', 'Jednostki lokalne', 'szt.', 'Jednostki lokalne wg działu PKD 2007 (strukturalna statystyka przedsiębiorstw, BDL)'],
  ['employment', 'Pracujący', 'osoby', 'Liczba osób pracujących (SBS GUS, jednostki lokalne)'],
  ['wages_total', 'Płace i wynagrodzenia', 'tys. zł', 'Płace i wynagrodzenia ogółem (SBS GUS, jednostki lokalne)'],
  ['avg_wage', 'Przeciętne wynagrodzenie', 'zł', 'Przeciętne miesięczne wynagrodzenie brutto'],
  ['cpi', 'CPI', '%', 'Wskaźnik cen towarów i usług konsumpcyjnych, rok poprzedni = 100'],
  ['eu_turnover', 'Obrót netto (Eurostat)', 'mln EUR', 'Net turnover, Eurostat SBS, NACE Rev. 2, przedsiębiorstwa'],
  ['eu_value_added', 'Wartość dodana (Eurostat)', 'mln EUR', 'Value added at factor cost, Eurostat SBS'],
  ['eu_employment', 'Pracujący (Eurostat)', 'osoby', 'Persons employed, Eurostat SBS'],
  ['eu_enterprises', 'Przedsiębiorstwa (Eurostat)', 'szt.', 'Enterprises - number, Eurostat SBS'],
  ['eu_gor', 'Wskaźnik nadwyżki operacyjnej (Eurostat)', '%', 'Gross operating rate = brutto nadwyżka operacyjna / obrót; przybliżenie marży przed amortyzacją, NIE jest to EBITDA'],
  ['eu27_turnover', 'Obrót netto UE27 (Eurostat)', 'mln EUR', 'Net turnover, Eurostat SBS, NACE Rev. 2, UE27, benchmark'],
  ['eu27_value_added', 'Wartość dodana UE27', 'mln EUR', 'Value added at factor cost, UE27'],
  ['eu27_employment', 'Pracujący UE27', 'osoby', 'Persons employed, UE27'],
  ['eu27_enterprises', 'Przedsiębiorstwa UE27', 'szt.', 'Enterprises - number, UE27'],
  ['eu27_gor', 'Wskaźnik nadwyżki operacyjnej UE27', '%', 'Gross operating rate, UE27; nie jest to EBITDA'],
  ['eu_turnover_pln', 'Obrót netto w PLN (przeliczony)', 'mln zł', 'Obrót netto Eurostat × średni roczny kurs EUR/PLN NBP (tabela A); wartość obliczona, nie źródłowa'],
  ['fx_eur_pln', 'Kurs EUR/PLN (średni roczny)', 'zł', 'Średnia arytmetyczna dziennych kursów średnich NBP (tabela A) z dni notowań w roku']
];

function ensureBase(db, segmentId) {
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  METRICS.forEach((m) => ins.run(...m));
  db.prepare("INSERT OR IGNORE INTO classification(id,name) VALUES ('PKD2007','PKD 2007'),('PKD2025','PKD 2025'),('NACE2','NACE Rev. 2')").run();
  if (segmentId) db.prepare('INSERT OR IGNORE INTO segment(id,name,level) VALUES (?,?,?)').run(segmentId, segmentId === 'M75' ? 'Działalność weterynaryjna' : segmentId, 2);
}

async function fetchRaw(url, tag, opts) {
  const o = opts || {};
  const res = await (o.fetch || fetch)(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  const text = await res.text();
  if (!res.ok) throw new Error('HTTP ' + res.status + ' dla ' + url + ': ' + text.slice(0, 200));
  if (/Przekroczono limit/.test(text)) throw new Error('Limit API przekroczony: ' + text.slice(0, 120));
  const hash = crypto.createHash('sha256').update(text).digest('hex');
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const file = path.join(RAW_DIR, tag + '-' + hash.slice(0, 12) + '.json');
  fs.writeFileSync(file, text);
  return { text, hash, file: path.relative(path.join(__dirname, '..', '..'), file) };
}

// Znajdź lub utwórz źródło po (url, content_hash): ten sam dokument to to samo źródło.
function upsertSource(db, s) {
  const row = db.prepare('SELECT id FROM source_document WHERE url IS ? AND content_hash IS ?').get(s.url || null, s.content_hash || null);
  return row ? row.id : D.addSource(db, s);
}

// Idempotentny zapis: pomija, jeśli istnieje identyczna obserwacja (źródło+metryka+okres+podmiot+wartość).
function putObservation(db, o, stats) {
  const where = o.segment_id ? 'segment_id=?' : 'company_id=?';
  const dup = db.prepare(`SELECT id FROM observation WHERE source_id IS ? AND metric_id=? AND period=? AND ${where} AND value IS ? AND src_code IS ?`)
    .get(o.source_id || null, o.metric_id, String(o.period), o.segment_id || o.company_id, o.value == null ? null : o.value, o.src_code || null);
  if (dup) { if (stats) stats.skipped++; return null; }
  const id = D.addObservation(db, Object.assign({ entered_by: 'importer' }, o));
  if (stats) { stats.saved++; if (o.value == null) stats.nulls++; }
  return id;
}

const newStats = () => ({ saved: 0, skipped: 0, nulls: 0 });
module.exports = { METRICS, ensureBase, fetchRaw, upsertSource, putObservation, newStats, RAW_DIR };
