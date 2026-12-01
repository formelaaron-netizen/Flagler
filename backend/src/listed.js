'use strict';
// Spółki giełdowe (publiczne): lista, profil z szeregiem lat i wskaźnikami, notatki analityków.
// Dane pochodzą z importu ESEF (company 'lei-<LEI>'); ten moduł tylko czyta i liczy.
const D = require('./db');

const CATEGORIES = ['strategia', 'M&A', 'inwestycje', 'ryzyko', 'ESG', 'wyniki'];
const METRICS = ['company_revenue', 'company_ebit', 'company_net_profit', 'company_assets', 'company_ebitda', 'company_ebitda_margin', 'company_employment'];
const RANK = { ai: 1, est: 2, ok: 3 };
const MIN_YEARS = 3;
const YEAR = /^\d{4}$/;

function ensure(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS listed_note (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id TEXT NOT NULL REFERENCES company(id),
    title TEXT NOT NULL, body TEXT NOT NULL, category TEXT NOT NULL,
    source_url TEXT, published_on TEXT,
    author TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS listed_note_co ON listed_note(company_id)');
}
const hasTable = (db, t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
const round = (v, d) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * Math.pow(10, d)) / Math.pow(10, d));
const worst = (a, b) => (!a ? b : !b ? a : (RANK[a] <= RANK[b] ? a : b));
function median(arr) {
  const s = arr.filter((v) => v !== null && Number.isFinite(v)).sort((x, y) => x - y);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Wczytuje wszystkie spółki publiczne wraz z wiodącymi obserwacjami rocznymi.
function loadAll(db) {
  const prod = process.env.NODE_ENV === 'production';
  const cos = db.prepare("SELECT id, name, note, segment_id FROM company WHERE id LIKE 'lei-%' ORDER BY name").all()
    .filter((c) => !(prod && /^SYNTETYCZN/i.test(c.note || '')));
  const byId = {};
  cos.forEach((c) => { byId[c.id] = { id: c.id, name: c.name, note: c.note, segment_id: c.segment_id, series: {}, pkd: null }; });
  if (!cos.length) return byId;
  const ph = METRICS.map(() => '?').join(',');
  const rows = db.prepare(`SELECT o.company_id, o.metric_id, o.value, o.period, o.status, o.source_locator, o.definition_note,
      s.name AS src_name, s.url AS src_url, s.published_on
    FROM observation o LEFT JOIN source_document s ON s.id = o.source_id
    WHERE o.company_id LIKE 'lei-%' AND o.is_primary = 1 AND o.metric_id IN (${ph}) ORDER BY o.period, o.id`).all(...METRICS);
  rows.forEach((o) => {
    const c = byId[o.company_id];
    if (!c || !YEAR.test(o.period)) return;
    (c.series[o.metric_id] = c.series[o.metric_id] || []).push({
      period: o.period, value: o.value, status: o.status, source: o.src_name || '', url: o.src_url || '',
      locator: o.source_locator || '', note: o.definition_note || '', published_on: o.published_on || ''
    });
  });
  if (hasTable(db, 'company_pkd')) {
    db.prepare('SELECT company_id, code, classification_id, is_primary FROM company_pkd ORDER BY is_primary DESC').all().forEach((p) => {
      const c = byId[p.company_id];
      if (c && !c.pkd) c.pkd = { code: p.code, classification: p.classification_id };
    });
  }
  const segs = {}, divName = {};
  db.prepare('SELECT id, name FROM segment').all().forEach((s) => { segs[s.id] = s.name; });
  // Nazwy działów PKD (dwie cyfry) z hierarchii, żeby filtr pokazywał "62 · Oprogramowanie...", a nie sam numer.
  db.prepare("SELECT b.code, s.name FROM segment_code_binding b JOIN segment s ON s.id=b.segment_id WHERE s.level=1").all().forEach((r) => {
    if (/^\d{2}$/.test(r.code) && !divName[r.code]) divName[r.code] = r.name;
  });
  Object.values(byId).forEach((c) => {
    c.segment_name = c.segment_id ? segs[c.segment_id] || null : null;
    const div = c.pkd && c.pkd.code ? String(c.pkd.code).replace(/\D/g, '').slice(0, 2) : '';
    c.group = c.segment_id ? 'seg:' + c.segment_id : (div ? 'pkd:' + div : null);
    c.group_label = c.segment_name || (div ? (divName[div] ? div + ' · ' + divName[div] : 'Dział PKD ' + div) : null);
    // 70.10 (działalność firm centralnych) i 64.20 (holdingi) opisują strukturę grupy, nie branżę działalności.
    c.holding_pkd = !!(c.pkd && /^(70\.?1|64\.?2)/.test(String(c.pkd.code)));
  });
  return byId;
}

const val = (c, m, year) => { const r = (c.series[m] || []).find((x) => x.period === String(year)); return r ? r.value : null; };
const latest = (c, m) => { const a = (c.series[m] || []).filter((x) => x.value !== null); return a.length ? a[a.length - 1] : null; };

function summary(c) {
  const rev = latest(c, 'company_revenue');
  const year = rev ? +rev.period : null;
  const prev = year ? val(c, 'company_revenue', year - 1) : null;
  const mar = year ? val(c, 'company_ebitda_margin', year) : null;
  const emp = year ? val(c, 'company_employment', year) : null;
  return {
    id: c.id, name: c.name, year,
    revenue_mln: rev ? round(rev.value, 1) : null,
    ebitda_margin_pct: mar === null ? null : round(mar, 1),
    growth_pct: rev && prev && prev > 0 ? round((rev.value / prev - 1) * 100, 1) : null,
    employment: emp === null ? null : Math.round(emp),
    revenue_per_employee_tys: rev && emp && emp > 0 ? round(rev.value * 1000 / emp, 0) : null,
    segment_id: c.segment_id || null, industry: c.group_label || null, pkd: c.pkd ? c.pkd.code : null,
    status: rev ? rev.status : null, source_url: rev ? rev.url : '', holding_pkd: !!c.holding_pkd,
    years: (c.series.company_revenue || []).filter((x) => x.value !== null).length
  };
}

function indicators(c, all) {
  const revs = (c.series.company_revenue || []).filter((x) => x.value !== null);
  const years = revs.length;
  const out = { years_of_data: years, enough_years: years >= MIN_YEARS };
  const first = revs[0], last = revs[revs.length - 1];
  const span = first && last ? +last.period - +first.period : 0;
  out.revenue_cagr_pct = out.enough_years && first.value > 0 && last.value > 0 && span > 0 ? round((Math.pow(last.value / first.value, 1 / span) - 1) * 100, 1) : null;
  out.revenue_cagr_span = out.enough_years ? { from: first.period, to: last.period, years: span } : null;
  const mars = (c.series.company_ebitda_margin || []).filter((x) => x.value !== null);
  out.margin_trend_pp = mars.length >= MIN_YEARS ? round(mars[mars.length - 1].value - mars[0].value, 1) : null;
  out.margin_trend_span = mars.length >= MIN_YEARS ? { from: mars[0].period, to: mars[mars.length - 1].period } : null;
  const y = last ? +last.period : null;
  const assets = y ? val(c, 'company_assets', y) : null;
  out.asset_turnover = last && assets && assets > 0 ? round(last.value / assets, 2) : null;
  const emp = y ? val(c, 'company_employment', y) : null;
  out.revenue_per_employee_tys = last && emp && emp > 0 ? round(last.value * 1000 / emp, 0) : null;
  out.year = y;
  // pozycja w grupie branżowej
  const peers = c.group ? Object.values(all).filter((p) => p.group === c.group).map((p) => summary(p)).filter((s) => s.revenue_mln !== null) : [];
  const me = summary(c);
  const peer = { group: c.group_label || null, n: peers.length, enough: peers.length >= 3 };
  if (peers.length && me.revenue_mln !== null) {
    peer.revenue_rank = 1 + peers.filter((p) => p.revenue_mln > me.revenue_mln).length;
    peer.revenue_median_mln = round(median(peers.map((p) => p.revenue_mln)), 1);
    const withM = peers.filter((p) => p.ebitda_margin_pct !== null);
    peer.margin_n = withM.length;
    peer.margin_rank = me.ebitda_margin_pct !== null ? 1 + withM.filter((p) => p.ebitda_margin_pct > me.ebitda_margin_pct).length : null;
    peer.margin_median_pct = round(median(withM.map((p) => p.ebitda_margin_pct)), 1);
    peer.note = 'Porównanie tylko ze spółkami giełdowymi w bazie, nie z całym rynkiem.';
  }
  out.peer = peer;
  return out;
}

function handle(ctx) {
  const { db, req, res, p, m, url, send, requireWriter, HttpError, readBody, needLogin } = ctx;
  ensure(db);
  let mm;
  if (m === 'GET') needLogin();
  if (m === 'GET' && p === '/api/listed') {
    const all = loadAll(db);
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const seg = url.searchParams.get('segment') || '';
    const sort = url.searchParams.get('sort') || 'revenue';
    let list = Object.values(all).map(summary);
    const groups = {};
    Object.values(all).forEach((c) => { if (c.group) groups[c.group] = c.group_label; });
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));
    if (seg) list = list.filter((s) => (all[s.id].group || '') === seg);
    const key = { revenue: 'revenue_mln', margin: 'ebitda_margin_pct', growth: 'growth_pct' }[sort];
    if (key) list.sort((a, b) => (a[key] === null) - (b[key] === null) || (b[key] - a[key]) || a.name.localeCompare(b.name, 'pl'));
    else list.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    // Najnowszy rok raportu w bazie: spółki z raportem starszym o 2+ lata są oznaczane jako nieaktualne.
    const latestYear = list.reduce((mx, s) => (s.year && s.year > mx ? s.year : mx), 0) || null;
    list.forEach((s) => { s.stale = !!(latestYear && s.year && s.year <= latestYear - 2); });
    const years = [...new Set(list.map((s) => s.year).filter(Boolean))].sort((a, b) => b - a);
    const yr = url.searchParams.get('year');
    if (yr === 'latest' && latestYear) list = list.filter((s) => s.year === latestYear);
    else if (/^\d{4}$/.test(yr || '')) list = list.filter((s) => s.year === +yr);
    return send(res, 200, {
      total: list.length, companies: list.slice(0, 500), latest_year: latestYear, years,
      groups: Object.keys(groups).map((k) => ({ key: k, label: groups[k] })).sort((a, b) => a.label.localeCompare(b.label, 'pl')),
      empty_hint: Object.keys(all).length ? null : 'Dane spółek giełdowych są w trakcie importu: uruchom npm run import -- --only esef'
    });
  }
  if ((mm = p.match(/^\/api\/listed\/([^/]+)(\/notes)?$/))) {
    const id = decodeURIComponent(mm[1]);
    const all = loadAll(db);
    const c = all[id];
    if (!c) throw new HttpError(404, 'Nie ma takiej spółki giełdowej w bazie');
    if (!mm[2] && m === 'GET') {
      const series = {};
      METRICS.forEach((k) => { if (c.series[k]) series[k] = { years: c.series[k].filter((x) => x.value !== null).length, points: c.series[k] }; });
      const ident = hasTable(db, 'company_identity') ? db.prepare('SELECT lei, krs FROM company_identity WHERE company_id=?').get(id) : null;
      return send(res, 200, { company: summary(c), identity: ident || null, series, indicators: indicators(c, all),
        status_floor: Object.values(c.series).flat().reduce((a, o) => worst(a, o.status), null) });
    }
    if (mm[2] && m === 'GET') {
      const notes = db.prepare('SELECT id, title, body, category, source_url, published_on, author, created_at FROM listed_note WHERE company_id=? ORDER BY COALESCE(published_on, created_at) DESC, id DESC').all(id);
      return send(res, 200, { notes, kind: 'notatka analityka, nie dane z raportu', categories: CATEGORIES });
    }
    if (mm[2] && m === 'POST') {
      const actor = requireWriter(db, req);
      return readBody(req).then((b) => {
        const title = typeof b.title === 'string' ? b.title.trim() : '', body = typeof b.body === 'string' ? b.body.trim() : '';
        if (!title || title.length > 200) throw new HttpError(400, 'Tytuł jest wymagany (do 200 znaków)');
        if (!body || body.length > 5000) throw new HttpError(400, 'Treść jest wymagana (do 5000 znaków)');
        if (!CATEGORIES.includes(b.category)) throw new HttpError(400, 'Kategoria musi być jedną z: ' + CATEGORIES.join(', '));
        if (b.source_url && !D.validLink(b.source_url)) throw new HttpError(400, 'Niepoprawny link źródła');
        if (b.published_on && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(b.published_on)) throw new HttpError(400, 'Data publikacji w formacie RRRR, RRRR-MM lub RRRR-MM-DD');
        const r = db.prepare('INSERT INTO listed_note(company_id,title,body,category,source_url,published_on,author) VALUES (?,?,?,?,?,?,?)')
          .run(id, title, body, b.category, b.source_url || null, b.published_on || null, actor);
        D.logEdit(db, actor, 'add_listed_note', 'company', id, { category: b.category });
        return send(res, 201, { id: Number(r.lastInsertRowid) });
      });
    }
  }
  throw new HttpError(404, 'Nie ma takiego zasobu');
}

module.exports = { handle, ensure, CATEGORIES, loadAll, summary, indicators };
