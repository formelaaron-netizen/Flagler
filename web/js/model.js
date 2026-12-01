// Czysta logika liczenia na obiekcie bazy z /api/flagler-db (bez localStorage).
// Port z mockup/canvas/flagler-db.js: derive, score, eff, minStatus, groupOf.
export const THRESH = { fragmented: 40, moderate: 70 };
export const WEIGHTS = { growth: 0.30, fragmentation: 0.25, margin: 0.25, barriers: 0.20 };
const RANK = { demo: 0, ai: 1, est: 2, ok: 3 };
const BYRANK = ['demo', 'ai', 'est', 'ok'];

export const GROUPS = [
  { id: 'uslugi', label: 'Usługi', sec: ['I', 'M', 'N', 'R', 'S', 'T'] },
  { id: 'przemysl', label: 'Przemysł i energia', sec: ['B', 'C', 'D', 'E'] },
  { id: 'handel', label: 'Handel', sec: ['G'] },
  { id: 'transport', label: 'Transport i logistyka', sec: ['H'] },
  { id: 'budownictwo', label: 'Budownictwo i nieruchomości', sec: ['F', 'L'] },
  { id: 'tech', label: 'Technologia i media', sec: ['J'] },
  { id: 'finanse', label: 'Finanse i ubezpieczenia', sec: ['K'] },
  { id: 'zdrowie', label: 'Zdrowie i edukacja', sec: ['P', 'Q'] },
  { id: 'rolnictwo', label: 'Rolnictwo i leśnictwo', sec: ['A'] },
  { id: 'publiczny', label: 'Sektor publiczny i inne', sec: ['O', 'U'] }
];

export function num(s) {
  if (s === undefined || s === null) return null;
  const t = String(s).trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const n = parseFloat(t);
  return isNaN(n) ? null : n;
}
export function fmt(n, d) {
  if (n === null || n === undefined || isNaN(n)) return 'n/d';
  return n.toLocaleString('pl-PL', { maximumFractionDigits: d === undefined ? 1 : d });
}
export function validLink(l) { return /^https?:\/\/[^\s.]+\.\S+/.test(String(l || '').trim()); }
export function eff(status, link) { return status === 'ok' && !validLink(link) ? 'ai' : (status || 'ai'); }
export function minStatus(list) {
  let m = 3;
  list.forEach((s) => { const r = s in RANK ? RANK[s] : 1; if (r < m) m = r; });
  return BYRANK[m];
}
// Status, który widzi użytkownik: dane DEMO nigdy nie wyglądają na zweryfikowane.
export function nodeStatus(n) { return isDemoNode(n) ? 'demo' : eff(n.status, n.link); }
export function subStatus(x) { return !x ? null : x.demo ? 'demo' : eff(x.status, x.link); }

export function indexDb(db) {
  const byId = {};
  db.nodes.forEach((n) => { byId[n.id] = n; });
  return byId;
}
export function groupOf(db, node, byId) {
  const idx = byId || indexDb(db);
  let cur = node, g = 0;
  while (cur && cur.parent && g++ < 8) cur = idx[cur.parent];
  const letter = cur ? cur.id : '';
  for (const gr of GROUPS) if (gr.sec.indexOf(letter) >= 0) return gr.id;
  return 'publiczny';
}
export function pathOf(db, id, byId) {
  const idx = byId || indexDb(db);
  const out = [];
  let cur = idx[id], g = 0;
  while (cur && g++ < 10) { out.unshift(cur); cur = cur.parent ? idx[cur.parent] : null; }
  return out;
}
// Dane demonstracyjne: w nazwie źródła/firmy "(demo)" albo link example.com
export function isDemoNode(n) {
  if (!n) return false;
  if (typeof n.demo === 'boolean') return n.demo;
  return !!((n.src && /demo/i.test(n.src.name || '')) || /example\.com/.test(n.link || ''));
}
export function isDemoCompany(c) { return /\(demo\)/i.test(c.name || '') || /example\.com/.test(c.link || ''); }

export function derive(db, id) {
  const node = db.nodes.find((n) => n.id === id);
  if (!node) return null;
  const size = num(node.v25), s20 = num(node.v20);
  const sizeSt = nodeStatus(node);
  const y0 = node.y0 || 2020;
  const years = node.yLatest && node.yLatest > y0 ? node.yLatest - y0 : 5;
  const cagr = size && s20 && s20 > 0 ? (Math.pow(size / s20, 1 / Math.max(1, years)) - 1) * 100 : null;
  const fcg = num(node.fcg);
  const leaders = [];
  db.companies.forEach((c) => {
    const rev = num((c.rev || {})[id]);
    if (rev && rev > 0) leaders.push({ id: c.id, name: c.name, rev, g: num(c.g), status: isDemoCompany(c) ? 'demo' : eff(c.status, c.link), link: c.link, demo: isDemoCompany(c) });
  });
  leaders.sort((a, b) => b.rev - a.rev);
  leaders.forEach((x, i) => { x.rank = i + 1; x.share = size ? 100 * x.rev / (size * 1000) : null; });
  const crN = (n) => {
    if (!size || leaders.length < n) return null;
    let s = 0; for (let i = 0; i < n; i++) s += leaders[i].rev;
    return 100 * s / (size * 1000);
  };
  const cr5 = crN(5), cr10 = crN(10);
  let structure = { key: 'none', label: 'Brak danych o firmach', note: 'Potrzeba co najmniej 5 firm z przychodami w tym rynku.' };
  if (cr5 !== null) {
    if (cr5 < THRESH.fragmented) structure = { key: 'fragmented', label: 'Rozdrobniony', note: 'CR5 poniżej ' + THRESH.fragmented + '%' };
    else if (cr5 < THRESH.moderate) structure = { key: 'moderate', label: 'Umiarkowanie skoncentrowany', note: 'CR5 od ' + THRESH.fragmented + '% do ' + THRESH.moderate + '%' };
    else structure = { key: 'concentrated', label: 'Skoncentrowany', note: 'CR5 od ' + THRESH.moderate + '%' };
  }
  const top5 = leaders.slice(0, 5);
  const structSt = cr5 === null ? null : minStatus([sizeSt].concat(top5.map((x) => x.status)));
  const children = db.nodes.filter((n) => n.parent === id).map((ch) => {
    const cs = num(ch.v25), c20 = num(ch.v20);
    const span = ch.yLatest && ch.y0 && ch.yLatest > ch.y0 ? ch.yLatest - ch.y0 : 5;
    return { id: ch.id, name: ch.name, size: cs, cagr: cs && c20 && c20 > 0 ? (Math.pow(cs / c20, 1 / span) - 1) * 100 : null, status: nodeStatus(ch) };
  }).sort((a, b) => (b.size || 0) - (a.size || 0));
  const eb = num(node.eb);
  const coverage = size && leaders.length ? 100 * leaders.reduce((s, x) => s + x.rev, 0) / (size * 1000) : null;
  const ebSt = eb === null ? null : (node.ebs ? subStatus(node.ebs) : (sizeSt === 'ok' ? 'est' : 'ai'));
  return {
    node, size, s20, sizeSt, cagr, cagrSt: cagr === null ? null : sizeSt, fcg, fcSt: fcg === null ? null : subStatus(node.fcs) || 'fc', years, y0,
    official: node.vsrc === 'official',
    ebitda: eb, mdef: node.mdef || 'EBITDA', ebSt,
    leaders, cr5, cr10, structure, structSt, children, coverage
  };
}

const clamp = (x) => Math.max(0, Math.min(100, x));
export function score(db, id) {
  const d = derive(db, id);
  if (!d) return null;
  const f = {
    growth: d.cagr === null ? null : clamp(d.cagr * 12),
    fragmentation: d.cr5 === null ? null : clamp(100 - 100 * d.cr5 / 60),
    margin: d.ebitda === null || d.mdef !== 'EBITDA' ? null : clamp(d.ebitda / 25 * 100),
    barriers: num(d.node.bar)
  };
  const missing = Object.keys(f).filter((k) => f[k] === null);
  let total = null;
  if (!missing.length) { total = 0; Object.keys(f).forEach((k) => { total += WEIGHTS[k] * f[k]; }); }
  const used = [d.sizeSt];
  if (d.structSt) used.push(d.structSt);
  if (d.ebSt) used.push(d.ebSt);
  const pts = { demo: 0, ai: 30, est: 60, ok: 100 };
  const conf = used.reduce((s, x) => s + (pts[x] === undefined ? 30 : pts[x]), 0) / used.length;
  return { factors: f, missing, total, confidence: conf, range: scoreRange(total, conf), demoInputs: used.indexOf('demo') >= 0, weights: WEIGHTS, d };
}
// Przy niskiej pewności danych ocena jest przedziałem, nie jedną liczbą.
// Szerokość: 0 pkt przy pewności 100, ±25 pkt przy pewności 0.
export function scoreRange(total, confidence) {
  if (total === null || total === undefined) return null;
  const half = Math.round((100 - Math.max(0, Math.min(100, confidence))) / 4);
  return { lo: Math.max(0, Math.round(total - half)), hi: Math.min(100, Math.round(total + half)), half };
}
export function scoreText(s) {
  if (!s || s.total === null) return 'n/d';
  return s.range && s.range.half >= 5 ? s.range.lo + '–' + s.range.hi : String(Math.round(s.total));
}
export const FACTOR_LABELS = { growth: 'Wzrost rynku', fragmentation: 'Rozdrobnienie (miejsce dla nowego gracza)', margin: 'Marża EBITDA', barriers: 'Bariery wejścia (ocena ręczna, bez źródła)' };
export const MISSING_TEXT = { growth: 'wzrostu (brak wartości z dwóch lat)', fragmentation: 'udziału największych firm (potrzeba 5 firm z przychodami)', margin: 'marży EBITDA', barriers: 'oceny barier wejścia' };

// Szereg wartości rynku: lata z danymi (oficjalny szereg roczny), a gdy go nie ma, interpolacja
// geometryczna między rokiem bazowym a ostatnim. Prognoza tylko z rzeczywistego źródła (nie z DEMO na danych oficjalnych).
export function series(d) {
  if (!d.size) return null;
  const out = [];
  const y1 = d.node.yLatest || 2025;
  if (Array.isArray(d.node.ser) && d.node.ser.length >= 2) {
    d.node.ser.forEach((p) => out.push({ year: p.y, v: p.v, kind: 'data' }));
  } else {
    if (!d.s20) return null;
    const y0 = d.y0 || 2020;
    if (y1 <= y0) return null;
    const rate = Math.pow(d.size / d.s20, 1 / (y1 - y0));
    for (let y = y0; y <= y1; y++) {
      const kind = y === y0 || y === y1 ? 'data' : 'interp';
      out.push({ year: y, v: kind === 'data' ? (y === y0 ? d.s20 : d.size) : d.s20 * Math.pow(rate, y - y0), kind });
    }
  }
  if (forecastUsable(d)) for (let k = 1; k <= 3; k++) out.push({ year: y1 + k, v: d.size * Math.pow(1 + d.fcg / 100, k), kind: 'fc' });
  return out;
}
// Prognoza DEMO nie jest doklejana do danych oficjalnych.
export function forecastUsable(d) { return d.fcg !== null && !(d.official && d.fcSt === 'demo'); }

// Jeden licznik statusów dla całej aplikacji (Pulpit i Źródła liczą to samo).
// Liczymy wartości rynku (po jednej na rynek), bo to one są w nagłówkach profili i na Mapie.
export function statusCounts(db) {
  const c = { ok: 0, est: 0, ai: 0, demo: 0, total: 0, official: 0 };
  db.nodes.forEach((n) => {
    if (num(n.v25) === null) return;
    c[nodeStatus(n)]++; c.total++;
    if (n.vsrc === 'official') c.official++;
  });
  return c;
}

// Kontrola wiarygodności: wartości nietypowe dostają ostrzeżenie, nie są ukrywane.
export function plausibility(kind, v, def) {
  if (v === null || v === undefined || isNaN(v)) return null;
  if (kind === 'margin') {
    const d = String(def || 'EBITDA').toLowerCase();
    if (d.indexOf('brutto') >= 0) return v > 95 || v < -50 ? 'Nietypowa marża brutto: sprawdź definicję i źródło.' : null;
    return v > 50 || v < -50 ? 'Nietypowo wysoka marża ' + (def || 'EBITDA') + ': typowe wartości w branżach to 5–35%. Sprawdź źródło.' : null;
  }
  if (kind === 'cagr') return v > 40 || v < -30 ? 'Nietypowe tempo wzrostu: sprawdź, czy lata i definicje są porównywalne.' : null;
  return null;
}

// Polska odmiana: 1 rynek, 2 rynki, 5 rynków.
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (n === 1) return one;
  if (b >= 2 && b <= 4 && !(a >= 12 && a <= 14)) return few;
  return many;
}

// Etykiety metryk dla ludzi (kolejka weryfikacji, rejestry). Klucze techniczne nie wychodzą do UI.
export const METRIC_LABELS = {
  market_value: 'Wartość rynku (mld zł)', ebitda_margin: 'Marża (%)', forecast_cagr: 'Prognozowany wzrost (% rocznie)',
  company_revenue: 'Przychód firmy (mln zł)', entities_count: 'Podmioty gospodarcze (GUS)', enterprises_sbs: 'Przedsiębiorstwa',
  employment: 'Pracujący (GUS)', employment_sbs: 'Pracujący', wages_total: 'Płace łącznie (GUS, tys. zł)', cpi: 'CPI (GUS)',
  turnover_pln: 'Obrót (mln zł)', firm_density: 'Firmy na 1000 pracujących', revenue_per_employee_pln: 'Przychód na pracującego (tys. zł)',
  avg_revenue_per_firm_pln: 'Średni przychód na firmę (mln zł)', margin_proxy_pct: 'Marża operacyjna, proxy (%)',
  labour_cost_share_pct: 'Udział kosztów pracy (%)', turnover_cagr_pct: 'Wzrost obrotu, CAGR (%)', value_added_pln: 'Wartość dodana (mln zł)',
  personnel_cost_pln: 'Koszty osobowe (mln zł)', gor_pct: 'Nadwyżka operacyjna / obrót (%)', size_large_turnover_pct: 'Udział dużych firm w obrocie (%)'
};
export function metricLabel(id, mdef) {
  if (id === 'ebitda_margin') return 'Marża ' + (mdef || 'EBITDA') + ' (%)';
  return METRIC_LABELS[id] || (/^ict_/.test(id) ? 'Technologie: ' + id.replace(/^ict_|_pct$/g, '').replace(/_/g, ' ') + ' (% firm)' : id);
}

export const STATUS_LABEL = { ai: 'AI · niezweryfikowane', est: 'Szacunek', ok: 'Zweryfikowane', calc: 'Obliczone', fc: 'Prognoza', demo: 'DEMO' };
export const STATUS_HINT = {
  ai: 'Liczba bez sprawdzonego źródła. Traktuj jako wskazówkę, nie fakt.',
  est: 'Szacunek z podaną metodą albo źródło niepierwotne.',
  ok: 'Liczba z linkiem do źródła i miejscem w dokumencie.',
  calc: 'Liczona z innych wartości; ma status najsłabszego wejścia.',
  fc: 'Prognoza, nie dana historyczna.',
  demo: 'Wartość demonstracyjna, nie fakt. Nie używaj jej do decyzji.'
};
