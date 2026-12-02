'use strict';
// Wskaźniki rynku (Polska, PLN) i technologie w branży: tylko odczyt obserwacji segmentów.
// Dane zasilają importery macro (GUS/Eurostat) i ict (Eurostat). Ten moduł nic nie wymyśla:
// pochodne liczy wyłącznie z istniejących wejść, a technologie dziedziczy z rodzica z jawnym oznaczeniem.

const RANK = { ai: 1, est: 2, ok: 3 };
const YEAR = /^\d{4}$/;
const MIN_YEARS = 3;

const KPI = [
  { id: 'entities_count', label: 'Podmioty gospodarcze (REGON)', unit: 'podmiotów', digits: 0 },
  { id: 'enterprises_sbs', label: 'Przedsiębiorstwa (statystyka strukturalna)', unit: 'firm', digits: 0 },
  { id: 'employment_sbs', label: 'Pracujący', unit: 'osób', digits: 0 },
  { id: 'turnover_pln', label: 'Obrót rynku', unit: 'mln zł', digits: 0 },
  { id: 'value_added_pln', label: 'Wartość dodana', unit: 'mln zł', digits: 0 },
  { id: 'personnel_cost_pln', label: 'Koszty osobowe', unit: 'mln zł', digits: 0 },
  { id: 'avg_revenue_per_firm_pln', label: 'Średni przychód na firmę', unit: 'mln zł', digits: 2 },
  { id: 'revenue_per_employee_pln', label: 'Przychód na pracującego', unit: 'tys. zł', digits: 0 },
  { id: 'avg_wage_pln', label: 'Średnie wynagrodzenie roczne', unit: 'zł', digits: 0 },
  { id: 'margin_proxy_pct', label: 'Marża operacyjna (proxy)', unit: '%', digits: 1, note: 'nadwyżka operacyjna brutto / obrót, to nie EBITDA' },
  { id: 'gor_pct', label: 'Nadwyżka operacyjna brutto / obrót', unit: '%', digits: 1, note: 'to nie EBITDA' }
];
const SIZE = [
  { id: 'size_micro_pct', label: 'Mikro (0–9 pracujących)', unit: '%', digits: 1 },
  { id: 'size_small_pct', label: 'Małe (10–49)', unit: '%', digits: 1 },
  { id: 'size_medium_pct', label: 'Średnie (50–249)', unit: '%', digits: 1 },
  { id: 'size_large_pct', label: 'Duże (250+)', unit: '%', digits: 1 }
];
const TECH = [
  { id: 'ict_cloud_pct', label: 'Chmura obliczeniowa', unit: '%', digits: 0 },
  { id: 'ict_ai_pct', label: 'Sztuczna inteligencja', unit: '%', digits: 0 },
  { id: 'ict_erp_pct', label: 'ERP', unit: '%', digits: 0 },
  { id: 'ict_crm_pct', label: 'CRM', unit: '%', digits: 0 },
  { id: 'ict_ecommerce_sales_pct', label: 'Sprzedaż online (e-commerce)', unit: '%', digits: 0 },
  { id: 'ict_website_pct', label: 'Strona internetowa', unit: '%', digits: 0 },
  { id: 'ict_social_media_pct', label: 'Media społecznościowe', unit: '%', digits: 0 },
  { id: 'ict_big_data_pct', label: 'Analiza big data', unit: '%', digits: 0 },
  { id: 'ict_iot_pct', label: 'Internet rzeczy (IoT)', unit: '%', digits: 0 },
  { id: 'ict_robots_pct', label: 'Roboty', unit: '%', digits: 0 }
];
// Wyniki finansowe GUS (P2695): tylko sekcje PKD, firmy 50+; działy dziedziczą wartość sekcji z jawnym oznaczeniem.
const FIN = [
  { id: 'gus_fin_net_margin_pct', label: 'Rentowność obrotu netto', unit: '%', digits: 1, note: 'wynik netto / przychody ogółem' },
  { id: 'gus_fin_gross_margin_pct', label: 'Rentowność obrotu brutto', unit: '%', digits: 1, note: 'wynik brutto / przychody ogółem' },
  { id: 'gus_fin_profitable_pct', label: 'Firmy z zyskiem netto', unit: '%', digits: 1, note: 'odsetek firm w badaniu' },
  { id: 'gus_fin_liquidity1_pct', label: 'Płynność finansowa I stopnia', unit: '%', digits: 0, note: 'inwestycje krótkoterminowe / zobowiązania krótkoterminowe' },
  { id: 'gus_fin_net_sales', label: 'Przychody netto ze sprzedaży (firmy 50+)', unit: 'mln zł', digits: 0 },
  { id: 'gus_fin_firms', label: 'Firmy w badaniu GUS', unit: 'firm', digits: 0 }
];
const ALL = KPI.concat(SIZE, TECH, FIN);
const DEF = {};
ALL.forEach((m) => { DEF[m.id] = m; });
const TECH_IDS = new Set(TECH.map((m) => m.id));

const hasTable = (db, t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
const worst = (a, b) => (!a ? b : !b ? a : (RANK[a] <= RANK[b] ? a : b));
const round = (v, d) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * Math.pow(10, d)) / Math.pow(10, d));
const isNum = (v) => v !== null && v !== undefined && Number.isFinite(v);

function visible(note) {
  return !(process.env.NODE_ENV === 'production' && /^SYNTETYCZN/i.test(note || ''));
}

// Wiodące obserwacje roczne dla segmentów i metryk -> { segId: { metric: [point...] } }
function loadSeries(db, segIds, metricIds) {
  const out = {};
  if (!segIds.length || !metricIds.length) return out;
  const sp = segIds.map(() => '?').join(','), mp = metricIds.map(() => '?').join(',');
  const rows = db.prepare(`SELECT o.id, o.segment_id, o.metric_id, o.value, o.period, o.status, o.source_locator, o.definition_note,
      s.name AS src_name, s.url AS src_url, s.published_on
    FROM observation o LEFT JOIN source_document s ON s.id = o.source_id
    WHERE o.is_primary = 1 AND o.segment_id IN (${sp}) AND o.metric_id IN (${mp}) ORDER BY o.period, o.id`).all(...segIds, ...metricIds);
  rows.forEach((o) => {
    if (!YEAR.test(o.period) || !visible(o.definition_note)) return;
    const bySeg = (out[o.segment_id] = out[o.segment_id] || {});
    const arr = (bySeg[o.metric_id] = bySeg[o.metric_id] || []);
    const pt = {
      period: o.period, value: isNum(o.value) ? o.value : null, status: o.status,
      source: o.src_name || '', url: o.src_url || '', locator: o.source_locator || '', note: o.definition_note || '',
      published_on: o.published_on || '', demo: /^DEMO:/.test(o.definition_note || ''), derived: false
    };
    const i = arr.findIndex((x) => x.period === o.period);
    if (i >= 0) arr[i] = pt; else arr.push(pt);
  });
  Object.keys(out).forEach((sid) => Object.keys(out[sid]).forEach((m) => out[sid][m].sort((a, b) => (a.period < b.period ? -1 : 1))));
  return out;
}

// Wskaźniki pochodne tylko z istniejących wejść i tylko dla lat bez wartości bezpośredniej.
function addDerived(series) {
  const get = (m) => series[m] || [];
  const byYear = (m) => { const o = {}; get(m).forEach((p) => { if (isNum(p.value)) o[p.period] = p; }); return o; };
  const fill = (metric, years, calc, formula) => {
    const direct = get(metric);
    const have = {};
    direct.forEach((p) => { if (isNum(p.value)) have[p.period] = true; });
    const add = [];
    Object.keys(years).forEach((y) => {
      if (have[y]) return;
      const r = calc(y);
      if (!r) return;
      add.push({ period: y, value: r.value, status: r.status, source: '', url: '', locator: '', note: formula, published_on: '', demo: false, derived: true, inputs: r.inputs });
    });
    if (add.length) {
      const merged = direct.filter((p) => !(add.some((a) => a.period === p.period) && !isNum(p.value))).concat(add);
      series[metric] = merged.sort((a, b) => (a.period < b.period ? -1 : 1));
    }
  };
  const t = byYear('turnover_pln'), e = byYear('enterprises_sbs'), emp = byYear('employment_sbs'), gor = byYear('gor_pct');
  const stat = (...ps) => { const s = ps.reduce((a, p) => worst(a, p.status), null); return s === 'ai' ? 'ai' : 'est'; };
  fill('avg_revenue_per_firm_pln', t, (y) => (e[y] && e[y].value > 0 ? { value: t[y].value / e[y].value, status: stat(t[y], e[y]), inputs: ['turnover_pln', 'enterprises_sbs'] } : null),
    'Obliczone: obrót (mln zł) / liczba przedsiębiorstw');
  fill('revenue_per_employee_pln', t, (y) => (emp[y] && emp[y].value > 0 ? { value: t[y].value / emp[y].value * 1000, status: stat(t[y], emp[y]), inputs: ['turnover_pln', 'employment_sbs'] } : null),
    'Obliczone: obrót (mln zł) / pracujący × 1000 (tys. zł)');
  fill('margin_proxy_pct', gor, (y) => ({ value: gor[y].value, status: gor[y].status, inputs: ['gor_pct'] }),
    'Nadwyżka operacyjna brutto / obrót (Eurostat), to nie EBITDA');
}

function growth(points) {
  const nums = points.filter((p) => isNum(p.value));
  if (nums.length < MIN_YEARS) return { cagr: null, years: nums.length, reason: 'za mało lat danych (' + nums.length + ' z ' + MIN_YEARS + ' wymaganych)' };
  const a = nums[0], b = nums[nums.length - 1];
  const n = Number(b.period) - Number(a.period);
  if (!(a.value > 0) || !(b.value > 0) || n < 1) return { cagr: null, years: nums.length, reason: 'nie da się policzyć wzrostu z tych wartości' };
  return { cagr: round((Math.pow(b.value / a.value, 1 / n) - 1) * 100, 1), years: nums.length, from: a.period, to: b.period, reason: null };
}

function describe(def, points, inherited) {
  const last5 = points.slice(-5);
  const nums = last5.filter((p) => isNum(p.value));
  const latest = nums.length ? nums[nums.length - 1] : null;
  const nullYears = last5.filter((p) => !isNum(p.value)).map((p) => p.period);
  const g = def.unit === '%' ? null : growth(last5);
  return {
    metric: def.id, label: def.label, unit: def.unit, digits: def.digits, note: def.note || '',
    series: last5.map((p) => ({ period: p.period, value: p.value, status: p.status, derived: p.derived, demo: p.demo })),
    latest: latest ? { period: latest.period, value: round(latest.value, 4), status: latest.status, source: latest.source, url: latest.url, locator: latest.locator, note: latest.note, derived: latest.derived, demo: latest.demo, inputs: latest.inputs || null } : null,
    confidential_years: nullYears,
    growth: g,
    inherited: inherited || null
  };
}

function ancestors(db, id) {
  const out = [];
  let cur = db.prepare('SELECT id, name, parent_id, level FROM segment WHERE id=?').get(id), guard = 0;
  while (cur && guard++ < 10) { out.push(cur); cur = cur.parent_id ? db.prepare('SELECT id, name, parent_id, level FROM segment WHERE id=?').get(cur.parent_id) : null; }
  return out;
}

function reasonMissing(def, own) {
  if (own && own.length && own.every((p) => !isNum(p.value))) return 'wartość poufna lub niedostępna w źródle (tajemnica statystyczna)';
  if (TECH_IDS.has(def.id)) return 'Eurostat nie podaje tego wskaźnika dla tej branży ani jej agregatu';
  if (/^gus_fin_/.test(def.id)) return 'GUS publikuje wyniki finansowe tylko dla sekcji PKD; ta sekcja nie ma ich w badaniu (np. rolnictwo, finanse)';
  return 'brak zaimportowanych danych dla tego działu';
}

function statsFor(db, id) {
  const chain = ancestors(db, id);
  if (!chain.length) return null;
  const self = chain[0];
  const ids = chain.map((c) => c.id);
  const series = loadSeries(db, ids, ALL.map((m) => m.id));
  const own = series[self.id] || {};
  addDerived(own);
  const code = (db.prepare("SELECT code FROM segment_code_binding WHERE segment_id=? ORDER BY (classification_id='PKD2007') DESC LIMIT 1").get(self.id) || {}).code || null;
  const missing = [];
  const build = (defs, allowInherit) => defs.map((def) => {
    const pts = own[def.id] || [];
    if (pts.some((p) => isNum(p.value))) return describe(def, pts, null);
    if (allowInherit) {
      for (let i = 1; i < chain.length; i++) {
        const sp = (series[chain[i].id] || {})[def.id] || [];
        if (sp.some((p) => isNum(p.value))) return describe(def, sp, { node_id: chain[i].id, node_name: chain[i].name, label: 'dotyczy agregatu: ' + chain[i].name });
      }
    }
    missing.push({ metric: def.id, label: def.label, reason: reasonMissing(def, pts) });
    return null;
  }).filter(Boolean);
  const kpi = build(KPI, false), size = build(SIZE, false), tech = build(TECH, true), fin = build(FIN, true);
  return {
    segment: { id: self.id, name: self.name, level: self.level, code, parent_id: self.parent_id },
    kpi, size, tech, fin, missing,
    coverage: { kpi_have: kpi.length, kpi_total: KPI.length, size_have: size.length, size_total: SIZE.length, tech_have: tech.length, tech_total: TECH.length, fin_have: fin.length, fin_total: FIN.length },
    notes: {
      currency: 'Wszystkie kwoty w PLN, dane dotyczą Polski.',
      tech: 'Eurostat podaje odsetek firm stosujących typ technologii, nie konkretne produkty ani dostawców.',
      margin: 'Marża operacyjna jest przybliżeniem (nadwyżka operacyjna brutto / obrót), to nie EBITDA.',
      fin: 'Wyniki finansowe GUS dotyczą przedsiębiorstw niefinansowych objętych badaniem F-01/I-01 (zasadniczo 50+ pracujących) i są publikowane dla sekcji PKD, nie dla działów.'
    }
  };
}

const LIST_METRICS = ['entities_count', 'enterprises_sbs', 'employment_sbs', 'turnover_pln', 'avg_revenue_per_firm_pln', 'revenue_per_employee_pln', 'margin_proxy_pct', 'gor_pct'];
const LIST_OUT = ['entities_count', 'enterprises_sbs', 'turnover_pln', 'avg_revenue_per_firm_pln', 'margin_proxy_pct'];

function listStats(db, opts) {
  const level = Number.isFinite(opts.level) ? opts.level : 1;
  const q = String(opts.q || '').toLowerCase().trim();
  const sort = LIST_OUT.includes(opts.sort) ? opts.sort : 'turnover_pln';
  const dir = opts.dir === 'asc' ? 1 : -1;
  let segs = db.prepare('SELECT s.id, s.name, s.parent_id, s.level, s.aliases, (SELECT code FROM segment_code_binding b WHERE b.segment_id = s.id ORDER BY (b.classification_id=\'PKD2007\') DESC LIMIT 1) AS code FROM segment s WHERE s.level = ? ORDER BY s.rowid').all(level);
  const total = segs.length;
  const series = loadSeries(db, segs.map((s) => s.id), LIST_METRICS);
  const rows = segs.map((s) => {
    const ser = series[s.id] || {};
    addDerived(ser);
    const metrics = {};
    LIST_OUT.forEach((m) => {
      const nums = (ser[m] || []).filter((p) => isNum(p.value));
      const l = nums[nums.length - 1];
      metrics[m] = l ? { value: round(l.value, 4), period: l.period, status: l.status, derived: l.derived, demo: l.demo, url: l.url } : null;
    });
    const g = growth((ser.turnover_pln || []).slice(-5));
    const turnover_growth = g.cagr === null ? null : { cagr: g.cagr, from: g.from, to: g.to };
    return { id: s.id, name: s.name, code: s.code, level: s.level, parent_id: s.parent_id, aliases: s.aliases || '', metrics, turnover_growth, has_data: LIST_OUT.some((m) => metrics[m]) };
  });
  const per = {};
  LIST_OUT.forEach((m) => { per[m] = rows.filter((r) => r.metrics[m]).length; });
  let out = rows;
  if (q) out = out.filter((r) => (r.name + ' ' + r.aliases + ' ' + (r.code || '')).toLowerCase().includes(q));
  const val = (r) => (r.metrics[sort] ? r.metrics[sort].value : null);
  out = out.slice().sort((a, b) => {
    const x = val(a), y = val(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return dir * (x - y);
  });
  out.forEach((r) => { delete r.aliases; });
  return { rows: out, sort, dir: dir === 1 ? 'asc' : 'desc', coverage: { segments_total: total, with_data: rows.filter((r) => r.has_data).length, per_metric: per } };
}

function handle(ctx) {
  const { db, p, m, url, send, HttpError, needLogin } = ctx;
  if (m !== 'GET') throw new HttpError(405, 'Metoda niedozwolona');
  needLogin();
  if (!hasTable(db, 'observation')) throw new HttpError(500, 'Brak tabeli obserwacji');
  const mm = p.match(/^\/api\/market-stats(?:\/([^/]+))?$/);
  if (!mm) throw new HttpError(404, 'Nie ma takiego zasobu');
  if (mm[1]) {
    const id = decodeURIComponent(mm[1]);
    const r = statsFor(db, id);
    if (!r) throw new HttpError(404, 'Nie ma takiego segmentu');
    return send(res(ctx), 200, r);
  }
  const lv = url.searchParams.get('level');
  const out = listStats(db, { level: lv === null || lv === '' ? 1 : Number(lv), sort: url.searchParams.get('sort'), dir: url.searchParams.get('dir'), q: url.searchParams.get('q') });
  return send(res(ctx), 200, out);
}
const res = (ctx) => ctx.res;

module.exports = { handle, statsFor, listStats, KPI, SIZE, TECH, FIN };
