'use strict';
// /api/capital: inwestycje VC/PE (tabela capital_investment). Tylko odczyt.
// Zwraca: kraje w ostatnim pełnym roku (kwota i % PKB, ranking), szeregi Polski wg etapów,
// porównanie z sumą krajów w zbiorze i dane sektorowe (jeśli zaimportowane z raportów).
const { migrate } = require('./migrate');

const NAMES = { AUS: 'Australia', AUT: 'Austria', BEL: 'Belgia', BGR: 'Bułgaria', CAN: 'Kanada', CHE: 'Szwajcaria', CZE: 'Czechy', DEU: 'Niemcy',
  DNK: 'Dania', ESP: 'Hiszpania', EST: 'Estonia', FIN: 'Finlandia', FRA: 'Francja', GBR: 'Wielka Brytania', GRC: 'Grecja', HRV: 'Chorwacja',
  HUN: 'Węgry', IRL: 'Irlandia', ISR: 'Izrael', ITA: 'Włochy', JPN: 'Japonia', KOR: 'Korea Płd.', LTU: 'Litwa', LUX: 'Luksemburg', LVA: 'Łotwa',
  NLD: 'Holandia', NOR: 'Norwegia', NZL: 'Nowa Zelandia', POL: 'Polska', PRT: 'Portugalia', ROU: 'Rumunia', RUS: 'Rosja', SVK: 'Słowacja',
  SVN: 'Słowenia', SWE: 'Szwecja', USA: 'Stany Zjednoczone', ZAF: 'RPA' };
const CEE = ['POL', 'CZE', 'HUN', 'SVK', 'ROU', 'BGR', 'HRV', 'SVN', 'EST', 'LVA', 'LTU'];

function capital(db) {
  migrate(db);
  const rows = db.prepare(`SELECT c.*, s.name AS src_name, s.url AS src_url, s.publisher FROM capital_investment c
    LEFT JOIN source_document s ON s.id = c.source_id WHERE c.kind = 'vc' ORDER BY c.period`).all();
  if (!rows.length) return { empty: true };
  const total = rows.filter((r) => r.sector === '' && r.stage === 'total');
  // Rok referencyjny: ostatni, dla którego dane ma co najmniej 20 krajów (najnowsze lata uzupełniają się stopniowo).
  const perYear = {};
  total.filter((r) => r.measure === 'usd_mln' && r.value !== null).forEach((r) => { perYear[r.period] = (perYear[r.period] || 0) + 1; });
  const year = Object.keys(perYear).filter((y) => perYear[y] >= 20).sort().pop();
  const at = (c, m, y, st) => total.concat(rows).find((r) => r.country === c && r.measure === m && r.period === y && r.stage === (st || 'total') && r.sector === '');
  const countries = [...new Set(total.map((r) => r.country))].map((c) => {
    const usd = at(c, 'usd_mln', year), pct = at(c, 'pct_gdp', year);
    return { code: c, name: NAMES[c] || c, cee: CEE.includes(c), usd_mln: usd ? usd.value : null, pct_gdp: pct ? pct.value : null, status: usd ? usd.status : null };
  }).filter((c) => c.usd_mln !== null);
  const rank = (key) => countries.slice().sort((a, b) => (b[key] || 0) - (a[key] || 0)).map((c) => c.code);
  const rUsd = rank('usd_mln'), rPct = rank('pct_gdp');
  countries.forEach((c) => { c.rank_usd = rUsd.indexOf(c.code) + 1; c.rank_pct = rPct.indexOf(c.code) + 1; });
  countries.sort((a, b) => (b.pct_gdp || 0) - (a.pct_gdp || 0));

  const series = (c) => {
    const ys = [...new Set(rows.filter((r) => r.country === c && r.sector === '').map((r) => r.period))].sort();
    return ys.map((y) => ({ period: y, total: (at(c, 'usd_mln', y) || {}).value ?? null, seed: (at(c, 'usd_mln', y, 'seed') || {}).value ?? null,
      start: (at(c, 'usd_mln', y, 'start') || {}).value ?? null, later: (at(c, 'usd_mln', y, 'later') || {}).value ?? null, pct_gdp: (at(c, 'pct_gdp', y) || {}).value ?? null }));
  };
  const sumBy = (codes) => {
    const ys = [...new Set(total.map((r) => r.period))].sort();
    return ys.map((y) => {
      const vals = total.filter((r) => codes.includes(r.country) && r.period === y && r.measure === 'usd_mln' && r.value !== null);
      return { period: y, usd_mln: vals.length ? vals.reduce((a, r) => a + r.value, 0) : null, countries: vals.length };
    });
  };
  const all = countries.map((c) => c.code);
  const src = rows.find((r) => r.publisher === 'OECD');
  const sectors = rows.filter((r) => r.sector !== '').map((r) => ({ country: r.country, sector: r.sector, segment_id: r.segment_id, stage: r.stage, period: r.period,
    measure: r.measure, value: r.value, status: r.status, source: r.src_name, url: r.src_url, locator: r.source_locator, note: r.note }));
  return {
    year, countries,
    poland: { series: series('POL'), latest: countries.find((c) => c.code === 'POL') || null },
    usa: series('USA'),
    totals: { all: sumBy(all), cee: sumBy(CEE), europe: sumBy(all.filter((c) => !['USA', 'CAN', 'ISR', 'AUS', 'JPN', 'KOR', 'NZL', 'ZAF', 'RUS'].includes(c))) },
    sectors,
    source: src ? { name: src.src_name, url: src.src_url, locator_example: src.source_locator } : null,
    national: { name: 'PFR Ventures i Inovo Venture Partners: Polish VC market outlook 2025', url: 'https://pfrventures.pl/en/artykul/polish-vc-market-outlook-2025' },
    notes: {
      scope: 'OECD: inwestycje funduszy VC w spółki z danego kraju (statystyki rynkowe stowarzyszeń VC, w Europie Invest Europe), etapy seed, start-up i later stage. Kwoty w mln USD po bieżącym kursie.',
      sectors: 'OECD nie publikuje podziału na sektory. Dane sektorowe pochodzą z raportów (np. PFR Ventures i Inovo dla Polski) i są dodawane ręcznie z numerem strony.',
      divergence: 'PFR Ventures i Inovo podają dla Polski w 2025 r. ok. 3,4 mld zł (183 transakcje, 166 spółek), czyli ok. 2,5 raza więcej niż OECD. Różnica wynika najpewniej z zakresu i metodologii (np. jakie fundusze i rundy są liczone); do potwierdzenia w opisach metod obu źródeł.'
    }
  };
}

function handle(ctx) {
  const { db, p, m, send, HttpError, needLogin, res } = ctx;
  if (m !== 'GET') throw new HttpError(405, 'Metoda niedozwolona');
  needLogin();
  if (p !== '/api/capital') throw new HttpError(404, 'Nie ma takiego zasobu');
  return send(res, 200, capital(db));
}

module.exports = { handle, capital, NAMES };
