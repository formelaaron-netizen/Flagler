// Czysta logika liczenia na obiekcie bazy z /api/flagler-db (bez localStorage).
// Port z mockup/canvas/flagler-db.js: derive, score, eff, minStatus, groupOf.
export const THRESH = { fragmented: 40, moderate: 70 };
export const WEIGHTS = { growth: 0.30, fragmentation: 0.25, margin: 0.25, barriers: 0.20 };
const RANK = { ai: 1, est: 2, ok: 3 };
const BYRANK = [null, 'ai', 'est', 'ok'];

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
  list.forEach((s) => { const r = RANK[s] || 1; if (r < m) m = r; });
  return BYRANK[m];
}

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
  return !!(n && ((n.src && /demo/i.test(n.src.name || '')) || /example\.com/.test(n.link || '')));
}
export function isDemoCompany(c) { return /\(demo\)/i.test(c.name || '') || /example\.com/.test(c.link || ''); }

export function derive(db, id) {
  const node = db.nodes.find((n) => n.id === id);
  if (!node) return null;
  const size = num(node.v25), s20 = num(node.v20);
  const sizeSt = eff(node.status, node.link);
  const years = node.yLatest && node.yLatest > 2020 ? node.yLatest - 2020 : 5;
  const cagr = size && s20 && s20 > 0 ? (Math.pow(size / s20, 1 / Math.max(1, years)) - 1) * 100 : null;
  const fcg = num(node.fcg);
  const leaders = [];
  db.companies.forEach((c) => {
    const rev = num((c.rev || {})[id]);
    if (rev && rev > 0) leaders.push({ id: c.id, name: c.name, rev, g: num(c.g), status: eff(c.status, c.link), link: c.link, demo: isDemoCompany(c) });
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
    return { id: ch.id, name: ch.name, size: cs, cagr: cs && c20 && c20 > 0 ? (Math.pow(cs / c20, 1 / 5) - 1) * 100 : null, status: eff(ch.status, ch.link) };
  }).sort((a, b) => (b.size || 0) - (a.size || 0));
  const eb = num(node.eb);
  const coverage = size && leaders.length ? 100 * leaders.reduce((s, x) => s + x.rev, 0) / (size * 1000) : null;
  return {
    node, size, s20, sizeSt, cagr, cagrSt: cagr === null ? null : sizeSt, fcg, years,
    ebitda: eb, mdef: node.mdef || 'EBITDA', ebSt: eb === null ? null : (sizeSt === 'ok' ? 'est' : 'ai'),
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
  const pts = { ai: 30, est: 60, ok: 100 };
  const conf = used.reduce((s, x) => s + pts[x], 0) / used.length;
  return { factors: f, missing, total, confidence: conf, weights: WEIGHTS, d };
}
export const FACTOR_LABELS = { growth: 'Wzrost rynku', fragmentation: 'Rozdrobnienie (miejsce dla nowego gracza)', margin: 'Marża EBITDA', barriers: 'Bariery wejścia (ocena ręczna, bez źródła)' };
export const MISSING_TEXT = { growth: 'wzrostu (brak wartości z dwóch lat)', fragmentation: 'udziału największych firm (potrzeba 5 firm z przychodami)', margin: 'marży EBITDA', barriers: 'oceny barier wejścia' };

// Interpolacja geometryczna między v20 a v25 + prognoza o fcg
export function series(d) {
  if (!d.size || !d.s20) return null;
  const y1 = d.node.yLatest && d.node.yLatest > 2020 ? d.node.yLatest : 2025;
  const rate = Math.pow(d.size / d.s20, 1 / (y1 - 2020));
  const out = [];
  for (let y = 2020; y <= y1; y++) {
    const kind = y === 2020 || y === y1 ? 'data' : 'interp';
    out.push({ year: y, v: kind === 'data' ? (y === 2020 ? d.s20 : d.size) : d.s20 * Math.pow(rate, y - 2020), kind });
  }
  if (d.fcg !== null) for (let k = 1; k <= 3; k++) out.push({ year: y1 + k, v: d.size * Math.pow(1 + d.fcg / 100, k), kind: 'fc' });
  return out;
}

export const STATUS_LABEL = { ai: 'AI · niezweryfikowane', est: 'Szacunek', ok: 'Zweryfikowane', calc: 'Obliczone', fc: 'Prognoza' };
export const STATUS_HINT = {
  ai: 'Liczba bez sprawdzonego źródła. Traktuj jako wskazówkę, nie fakt.',
  est: 'Szacunek z podaną metodą albo źródło niepierwotne.',
  ok: 'Liczba z linkiem do źródła i miejscem w dokumencie.',
  calc: 'Liczona z innych wartości; ma status najsłabszego wejścia.',
  fc: 'Prognoza, nie dana historyczna.'
};
