'use strict';
// Eurostat prc_hicp_aind: roczna średnia zmiana cen konsumpcyjnych (HICP) w Polsce, %.
// Służy do liczenia wzrostu REALNEGO rynków (obrót nominalny w PLN deflowany inflacją).
// Uwaga: HICP mierzy ceny konsumpcyjne; dla branż B2B lepszy byłby deflator cen producentów (do rozważenia).
const L = require('./lib');
const URL = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_aind?geo=PL&unit=RCH_A_AVG&coicop=CP00&sinceTimePeriod=2010&lang=en';
const HUMAN = 'https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_aind/default/table?lang=en';

function parse(json) {
  const idx = json.dimension.time.category.index, inv = {};
  Object.keys(idx).forEach((k) => { inv[idx[k]] = k; });
  return Object.keys(json.value || {}).map((k) => ({ period: inv[+k], value: json.value[k] })).filter((p) => /^\d{4}$/.test(p.period)).sort((a, b) => (a.period < b.period ? -1 : 1));
}

async function run(db, opts) {
  const o = opts || {}; const stats = L.newStats();
  db.prepare("INSERT OR IGNORE INTO segment(id,name,level) VALUES ('PL_MACRO','Polska: dane makro',0)").run();
  db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run('hicp_rate_pl', 'Inflacja HICP, Polska (średnioroczna)', '%',
    'Zharmonizowany wskaźnik cen konsumpcyjnych (HICP), ogółem, roczna średnia zmiana w %, Eurostat prc_hicp_aind');
  const raw = o.raw || await L.fetchRaw(URL, 'eurostat-hicp-pl', o);
  const pts = parse(JSON.parse(raw.text));
  const src = L.upsertSource(db, { name: 'Eurostat prc_hicp_aind: HICP, Polska, roczna średnia zmiana (%)', publisher: 'Eurostat', url: HUMAN,
    published_on: null, classification_id: null, license: 'Eurostat: ponowne wykorzystanie dozwolone ze wskazaniem źródła', content_hash: raw.hash, raw_path: raw.file });
  pts.forEach((p) => L.putObservation(db, { segment_id: 'PL_MACRO', metric_id: 'hicp_rate_pl', value: p.value, period: p.period, status: 'ok', source_id: src,
    source_locator: 'prc_hicp_aind | geo=PL | unit=RCH_A_AVG | coicop=CP00 | ' + p.period, definition_note: 'Średnioroczna zmiana HICP, %' }, stats));
  return stats;
}
module.exports = { run, parse };
