'use strict';
// GET /api/opportunities: czynniki potencjału dla wszystkich działów PKD z danymi oficjalnymi (Eurostat SBS/GUS).
// Serwer liczy surowe wartości czynników ze źródłem i statusem; ważenie i ranking robi przeglądarka (suwaki profilu).
// Czynniki (wszystkie z tych samych lat i definicji dla każdego działu):
//   growth_real  realny wzrost obrotu, CAGR (obrót nominalny w PLN deflowany inflacją HICP)
//   margin       nadwyżka operacyjna brutto / obrót (Eurostat gross operating rate; przybliżenie marży, nie EBITDA)
//   size         obrót działu w mln zł (ostatni rok)
//   openness     100 − udział firm 250+ w obrocie (im wyżej, tym mniej rynek należy do dużych graczy)
//   capex        inwestycje / obrót, % (im niżej, tym niższa bariera kapitałowa wejścia)
const YEAR = /^\d{4}$/;
const NON_MARKET = ['84', '85', '87', '88', '91', '94', '99'];
const METRICS = ['turnover_pln', 'gor_pct', 'size_large_turnover_pct', 'investment_pln', 'enterprises_sbs', 'size_micro_pct'];

function opportunities(db) {
  const segs = db.prepare("SELECT s.id, s.name, s.parent_id, (SELECT code FROM segment_code_binding b WHERE b.segment_id=s.id ORDER BY (b.classification_id='PKD2007') DESC LIMIT 1) code FROM segment s WHERE s.level=1").all();
  const ph = METRICS.map(() => '?').join(',');
  const rows = db.prepare(`SELECT o.segment_id, o.metric_id, o.period, o.value, o.status, s.url FROM observation o LEFT JOIN source_document s ON s.id=o.source_id
    WHERE o.is_primary=1 AND o.value IS NOT NULL AND o.metric_id IN (${ph}) AND o.segment_id IN (SELECT id FROM segment WHERE level=1) ORDER BY o.period`).all(...METRICS);
  const by = {};
  rows.forEach((r) => { if (!YEAR.test(r.period)) return; ((by[r.segment_id] = by[r.segment_id] || {})[r.metric_id] = by[r.segment_id][r.metric_id] || []).push(r); });
  const hicp = {};
  db.prepare("SELECT period, value FROM observation WHERE metric_id='hicp_rate_pl' AND is_primary=1 AND value IS NOT NULL").all().forEach((r) => { hicp[r.period] = r.value; });
  const sections = {};
  db.prepare('SELECT id, name FROM segment WHERE level=0').all().forEach((s) => { sections[s.id] = s.name; });
  const last = (arr) => (arr && arr.length ? arr[arr.length - 1] : null);

  const items = segs.map((s) => {
    const m = by[s.id] || {};
    const t = (m.turnover_pln || []).filter((r) => r.value > 0);
    const f = {};
    // Wzrost realny: domyślnie od 2022 r., bo 2021 to odbicie po pandemii (zawyża wzrost branż zamkniętych w lockdownach).
    const real = (a, b) => {
      let infl = 1;
      for (let y = +a.period + 1; y <= +b.period; y++) { if (hicp[String(y)] === undefined) return null; infl *= 1 + hicp[String(y)] / 100; }
      const n = +b.period - +a.period;
      return n >= 1 ? 100 * (Math.pow(b.value / a.value / infl, 1 / n) - 1) : null;
    };
    if (t.length >= 3) {
      const end = t[t.length - 1];
      const base = t.find((r) => +r.period >= 2022 && +r.period < +end.period) || t[0];
      const first = t[0], second = t[1];
      const rebound = first.period === '2021' ? real(first, second) : null; // realna zmiana 2021 -> 2022
      const v = real(base, end);
      if (v !== null) f.growth_real = { value: v, from: base.period, to: end.period, nominal: 100 * (Math.pow(end.value / base.value, 1 / (+end.period - +base.period)) - 1),
        long: real(first, end), long_from: first.period, rebound: rebound !== null && rebound > 20 ? rebound : null, status: 'calc' };
    }
    const lt = last(t);
    if (lt) f.size = { value: lt.value, period: lt.period, status: lt.status, url: lt.url };
    const g = last(m.gor_pct); if (g) f.margin = { value: g.value, period: g.period, status: g.status, url: g.url };
    const lg = last(m.size_large_turnover_pct); if (lg) f.openness = { value: 100 - lg.value, large_share: lg.value, period: lg.period, status: lg.status === 'ai' ? 'ai' : 'calc' };
    const inv = last(m.investment_pln);
    if (inv && lt && inv.period === lt.period && lt.value > 0) f.capex = { value: 100 * inv.value / lt.value, period: inv.period, status: 'calc' };
    const ent = last(m.enterprises_sbs), micro = last(m.size_micro_pct);
    return {
      id: s.id, name: s.name, code: s.code, section: s.parent_id, section_name: sections[s.parent_id] || null, factors: f,
      // Działy z przewagą sektora publicznego lub non-profit: domyślnie poza rankingiem (można włączyć).
      non_market: NON_MARKET.includes(String(s.code)),
      context: { enterprises: ent ? ent.value : null, avg_revenue_mln: ent && lt && ent.period === lt.period && ent.value > 0 ? lt.value / ent.value : null, micro_share: micro ? micro.value : null }
    };
  }).filter((x) => x.factors.size && x.factors.growth_real);
  return {
    items,
    inflation: { source: 'Eurostat prc_hicp_aind (HICP, Polska)', url: 'https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_aind/default/table?lang=en', rates: hicp },
    method: 'Czynniki liczone z danych Eurostat SBS/GUS dla działów PKD. Wzrost realny = CAGR obrotu w PLN za lata 2022–2024 skorygowany o inflację HICP (ceny konsumpcyjne; dla branż B2B to przybliżenie). Rok 2021 pomijamy, bo zawiera odbicie po pandemii. Marża = nadwyżka operacyjna brutto / obrót (nie EBITDA). Otwartość = 100 − udział firm 250+ w obrocie. Bariera kapitałowa = inwestycje / obrót.'
  };
}

function handle(ctx) {
  const { db, m, res, send, HttpError, needLogin } = ctx;
  if (m !== 'GET') throw new HttpError(405, 'Metoda niedozwolona');
  needLogin();
  return send(res, 200, opportunities(db));
}
module.exports = { handle, opportunities };
