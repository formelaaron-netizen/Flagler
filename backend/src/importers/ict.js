'use strict';
// Eurostat: wykorzystanie technologii ICT w przedsiębiorstwach (10+ pracujących) wg NACE Rev. 2, Polska.
// Zbiory "...n2" mają przekrój wg działalności (NACE), klasa wielkości GE10, jednostka PC_ENT (% przedsiębiorstw).
// Licencja: reuse z atrybucją (Eurostat). Dane to udział firm stosujących daną technologię, NIE konkretne narzędzia ani produkty.
const L = require('./lib');
const { parseJsonStat } = require('./jsonstat');
const BASE = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
const LICENSE = 'Eurostat (statystyki ICT w przedsiębiorstwach). Reuse z podaniem źródła; wybór i opracowanie danych oznaczono. Eurostat nie ponosi odpowiedzialności za wykorzystanie danych.';

// metryka -> [zbiór, wskaźnik, nazwa, opis]
const MAP = {
  ict_cloud_pct: ['isoc_cicce_usen2', 'E_CC1_PANY', 'Chmura (płatne usługi)', 'Odsetek firm 10+ kupujących co najmniej jedną płatną usługę chmurową'],
  ict_ai_pct: ['isoc_eb_ain2', 'E_AI_TANY', 'AI (dowolna technologia)', 'Odsetek firm 10+ używających co najmniej jednej technologii AI'],
  ict_genai_text_pct: ['isoc_eb_ain2', 'E_AI_TNLG', 'AI generująca tekst lub kod', 'Odsetek firm 10+ używających AI do generowania języka pisanego/mówionego lub kodu'],
  ict_ai_ml_pct: ['isoc_eb_ain2', 'E_AI_TML', 'Uczenie maszynowe', 'Odsetek firm 10+ używających uczenia maszynowego do analizy danych'],
  ict_autonomous_pct: ['isoc_eb_ain2', 'E_AI_TAR', 'Autonomiczne maszyny (AI)', 'Odsetek firm 10+ używających AI do autonomicznych ruchów maszyn (roboty, pojazdy, drony); to NIE jest ogólny odsetek robotyzacji'],
  ict_erp_pct: ['isoc_eb_iipn2', 'E_ERP1', 'ERP', 'Odsetek firm 10+ z pakietem ERP wymieniającym informacje między obszarami'],
  ict_crm_pct: ['isoc_eb_iipn2', 'E_CRM1', 'CRM', 'Odsetek firm 10+ używających oprogramowania CRM (definicja od 2023)'],
  ict_bi_pct: ['isoc_eb_iipn2', 'E_ITBI', 'Business Intelligence', 'Odsetek firm 10+ używających oprogramowania BI'],
  ict_ecommerce_sales_pct: ['isoc_ec_eseln2', 'E_AESELL', 'Sprzedaż e-commerce', 'Odsetek firm 10+ ze sprzedażą w e-commerce'],
  ict_website_pct: ['isoc_ciwebn2', 'E_WEB', 'Strona internetowa', 'Odsetek firm 10+ ze stroną internetową'],
  ict_chatbot_pct: ['isoc_ciwebn2', 'E_CHTB', 'Czat z botem', 'Odsetek firm 10+ z czatem obsługiwanym przez chatbota lub wirtualnego asystenta'],
  ict_mobile_app_pct: ['isoc_ciwebn2', 'E_MOBAPP', 'Aplikacja mobilna dla klientów', 'Odsetek firm 10+ z aplikacją mobilną dla klientów'],
  ict_social_media_pct: ['isoc_cismtn2', 'E_SM1_ANY', 'Media społecznościowe', 'Odsetek firm 10+ używających jakichkolwiek mediów społecznościowych'],
  ict_iot_pct: ['isoc_eb_iotn2', 'E_IOT1', 'Internet rzeczy (IoT)', 'Odsetek firm 10+ używających IoT (definicja od 2021; dostępne tylko wybrane lata)'],
  ict_big_data_pct: ['isoc_eb_bdn2', 'E_BDA', 'Analiza big data', 'Odsetek firm 10+ analizujących big data wewnętrznie lub przez zewnętrznego dostawcę (dostępne tylko wybrane lata)'],
  ict_digital_basic_pct: ['isoc_e_diin2', 'E_DI4_GELO', 'Co najmniej podstawowa intensywność cyfrowa', 'Odsetek firm 10+ z co najmniej podstawowym poziomem wskaźnika intensywności cyfrowej (DII v4)'],
  ict_digital_high_pct: ['isoc_e_diin2', 'E_DI4_HI', 'Wysoka intensywność cyfrowa', 'Odsetek firm 10+ z wysokim poziomem wskaźnika intensywności cyfrowej (DII v4)']
};

// kod NACE Rev. 2 z Eurostatu -> segment w naszej bazie (tylko dokładne dopasowania: sekcja albo pojedynczy dział).
const EXACT = { C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', H: 'H', I: 'I', J: 'J', L: 'L', M: 'M', N: 'N',
  D35: 'D35', G45: 'G45', G46: 'G46', G47: 'G47', I55: 'I55', J61: 'J61', L68: 'L68', M72: 'M72', N79: 'N79',
  C19: 'C19', C20: 'C20', C21: 'C21', C26: 'C26', C27: 'C27', C28: 'C28' };
// agregat obejmujący więcej działów użyty jako przybliżenie (status 'est', jawna nota)
const PROXY = { J62_J63: { seg: 'J62', note: 'Agregat Eurostatu obejmuje działy 62 i 63 (programowanie, doradztwo, przetwarzanie danych); użyty jako przybliżenie dla działu 62' } };

const UNIT = 'PC_ENT', SIZE = 'GE10', SINCE = 2019;

function mapSeries(rows, nace) {
  return rows.filter((r) => r.nace_r2 === nace);
}

function noteFor(label, r, extra) {
  const n = [label];
  if (extra) n.push(extra);
  if (r.flag) n.push('Flaga Eurostatu: ' + r.flag);
  if (r.value === null) n.push('Brak wartości (poufne lub niedostępne); zapisane celowo jako n/d');
  return n.join('. ');
}

function importDoc(db, text, meta, stats) {
  const j = JSON.parse(text);
  const rows = parseJsonStat(j, ['indic_is', 'nace_r2', 'time', 'unit', 'size_emp']);
  const want = Object.entries(MAP).filter(([, v]) => v[0] === meta.dataset);
  const src = L.upsertSource(db, { name: 'Eurostat ' + meta.dataset + ' (' + (j.label || meta.dataset) + ', PL, 10+ pracujących)', publisher: 'Eurostat',
    url: 'https://ec.europa.eu/eurostat/databrowser/view/' + meta.dataset + '/default/table?lang=en', published_on: (j.updated || '').slice(0, 10),
    classification_id: 'NACE2', license: LICENSE, content_hash: meta.hash, raw_path: meta.file });
  const hasSeg = db.prepare('SELECT 1 FROM segment WHERE id=?');
  const nace = Object.keys(EXACT).concat(Object.keys(PROXY));
  const asked = new Set(rows.filter((x) => x.value !== null && x.unit === UNIT && x.size_emp === SIZE).map((x) => x.indic_is + '|' + x.time));
  for (const [metric, [, indic, label]] of want) {
    for (const code of nace) {
      const proxy = PROXY[code];
      const seg = proxy ? proxy.seg : EXACT[code];
      if (!hasSeg.get(seg)) { stats.noSegment = (stats.noSegment || 0) + 1; continue; }
      for (const r of rows.filter((x) => x.indic_is === indic && x.nace_r2 === code && x.unit === UNIT && x.size_emp === SIZE)) {
        if (+r.time < SINCE) continue;
        // rok, w którym wskaźnik w ogóle nie był badany (brak wartości w żadnej branży), nie jest n/d branży: pomijamy
        if (!asked.has(indic + '|' + r.time)) { stats.notAsked = (stats.notAsked || 0) + 1; continue; }
        const estimated = proxy || (r.flag && /[eu]/.test(r.flag));
        const status = r.value === null ? 'ai' : (estimated ? 'est' : 'ok');
        L.putObservation(db, { segment_id: seg, metric_id: metric, value: r.value, period: r.time, status, source_id: src,
          source_locator: meta.dataset + ' | indic_is=' + indic + ' | nace_r2=' + code + ' | unit=' + UNIT + ' | size_emp=' + SIZE + ' | geo=PL | time=' + r.time,
          src_code: code, src_system: 'NACE2', definition_note: noteFor(label, r, proxy && proxy.note) }, stats);
      }
    }
  }
  return stats;
}

function ensureMetrics(db) {
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  Object.entries(MAP).forEach(([id, v]) => ins.run(id, v[2] + ' (odsetek firm)', '%', v[3] + '. Eurostat ' + v[0] + ', wskaźnik ' + v[1] + ', firmy 10+ pracujących, Polska, % przedsiębiorstw. Pokazuje odsetek firm stosujących technologię, nie konkretne narzędzia.'));
}

async function run(db, opts) {
  const stats = L.newStats();
  L.ensureBase(db);
  ensureMetrics(db);
  const datasets = [...new Set(Object.values(MAP).map((v) => v[0]))];
  for (const ds of datasets) {
    const url = BASE + ds + '?format=JSON&lang=EN&geo=PL&unit=' + UNIT + '&size_emp=' + SIZE + '&sinceTimePeriod=' + SINCE;
    const raw = await L.fetchRaw(url, 'ict-' + ds, opts);
    importDoc(db, raw.text, { dataset: ds, hash: raw.hash, file: raw.file }, stats);
    await new Promise((r) => setTimeout(r, 500));
  }
  return stats;
}
module.exports = { run, importDoc, ensureMetrics, MAP, EXACT, PROXY };
