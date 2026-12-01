'use strict';
// Eurostat SBS (sbs_ovw_act): przedsiębiorstwa wg NACE Rev. 2, M75 (działalność weterynaryjna). JSON-stat 2.0.
// Licencja: reuse dozwolone z atrybucją (Eurostat). Wartości z flagą 'e' (estymacja Eurostatu) dostają status 'est'.
const L = require('./lib');
const BASE = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
const DATASET = 'sbs_ovw_act';
const LICENSE = 'Eurostat, ' + DATASET + '. Reuse z podaniem źródła; dane zmodyfikowane (wybór i przeliczenia) oznaczono. Eurostat nie ponosi odpowiedzialności za wykorzystanie danych.';

// indicator -> [metryka PL, metryka UE27]
const INDICATORS = {
  NETTUR_MEUR: ['eu_turnover', 'eu27_turnover'], AV_MEUR: ['eu_value_added', 'eu27_value_added'],
  EMP_NR: ['eu_employment', 'eu27_employment'], ENT_NR: ['eu_enterprises', 'eu27_enterprises'], GOR_PC: ['eu_gor', 'eu27_gor']
};

// Parser JSON-stat 2.0 -> lista {indicator, period, value|null, flag, label}
function parseJsonStat(j) {
  const ids = j.id, size = j.size;
  const dims = {};
  ids.forEach((d) => { const c = j.dimension[d].category; dims[d] = { keys: Object.keys(c.index).sort((a, b) => c.index[a] - c.index[b]), label: c.label || {} }; });
  const indicDim = ids.find((d) => /^indic/.test(d)); const timeDim = ids.find((d) => d === 'time');
  if (!indicDim || !timeDim) throw new Error('Brak wymiaru indic lub time w JSON-stat');
  const out = [];
  const total = size.reduce((a, b) => a * b, 1);
  for (let flat = 0; flat < total; flat++) {
    let rest = flat; const pos = {};
    for (let d = ids.length - 1; d >= 0; d--) { pos[ids[d]] = rest % size[d]; rest = Math.floor(rest / size[d]); }
    const indicator = dims[indicDim].keys[pos[indicDim]];
    const v = j.value ? (Array.isArray(j.value) ? j.value[flat] : j.value[String(flat)]) : undefined;
    const flag = j.status ? (Array.isArray(j.status) ? j.status[flat] : j.status[String(flat)]) : undefined;
    out.push({ indicator, label: dims[indicDim].label[indicator], period: dims[timeDim].keys[pos[timeDim]], value: v === undefined || v === null ? null : Number(v), flag: flag || null });
  }
  return out;
}

function flagNote(r) {
  if (r.value !== null) return r.flag ? 'Flaga Eurostatu: ' + r.flag : null;
  return 'Brak wartości w Eurostat' + (r.flag ? ' (flaga ' + r.flag + ': C = dane poufne)' : ' (nie dotyczy / brak danych)') + '; zapisane celowo jako n/d';
}

function importDoc(db, text, meta, stats) {
  const j = JSON.parse(text);
  const rows = parseJsonStat(j).filter((r) => INDICATORS[r.indicator]);
  const src = L.upsertSource(db, { name: 'Eurostat ' + DATASET + ' (NACE Rev. 2 M75, ' + meta.geo + ')', publisher: 'Eurostat', url: 'https://ec.europa.eu/eurostat/databrowser/view/' + DATASET + '/default/table?lang=en',
    published_on: (j.updated || '').slice(0, 10), classification_id: 'NACE2', license: LICENSE, content_hash: meta.hash, raw_path: meta.file });
  for (const r of rows) {
    const metric = INDICATORS[r.indicator][meta.geo === 'PL' ? 0 : 1];
    const estimated = r.flag && /e/.test(r.flag);
    const status = r.value === null ? 'ai' : (estimated ? 'est' : 'ok');
    L.putObservation(db, { segment_id: 'M75', metric_id: metric, value: r.value, period: r.period, status,
      source_id: src, source_locator: DATASET + ' | indic_sbs=' + r.indicator + ' | nace_r2=M75 | geo=' + meta.geo + ' | time=' + r.period,
      src_code: 'M75', src_system: 'NACE2', definition_note: [r.label, flagNote(r)].filter(Boolean).join('. ') }, stats);
  }
  return stats;
}

async function run(db, opts) {
  const stats = L.newStats();
  L.ensureBase(db, 'M75');
  for (const geo of ['PL', 'EU27_2020']) {
    const url = BASE + DATASET + '?format=JSON&lang=EN&geo=' + geo + '&nace_r2=M75';
    const raw = await L.fetchRaw(url, 'eurostat-' + DATASET + '-' + geo, opts);
    importDoc(db, raw.text, { geo, hash: raw.hash, file: raw.file }, stats);
  }
  return stats;
}
module.exports = { run, importDoc, parseJsonStat, INDICATORS };
