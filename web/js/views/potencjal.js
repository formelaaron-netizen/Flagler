// "Mapa potencjału": odpowiedź na pytanie "w jakie branże warto iść?". Ranking wszystkich działów PKD z danymi
// oficjalnymi wg profilu strategii użytkownika (wagi), z uzasadnieniem, ryzykami i bliskością do jego firmy.
import { h, svg, card, note, link, ext, setSelected, getCompare, setCompare } from '../ui.js';
import { fmt, GROUPS } from '../model.js';
import * as SB from '../sb.js';

const FACTORS = {
  growth_real: { label: 'Wzrost realny', short: 'wzrost', better: 'high' },
  margin: { label: 'Marża operacyjna', short: 'marża', better: 'high' },
  size: { label: 'Wielkość rynku', short: 'skala', better: 'high' },
  openness: { label: 'Otwartość (mało dużych graczy)', short: 'otwartość', better: 'high' },
  capex: { label: 'Niska bariera kapitałowa', short: 'kapitał', better: 'low' }
};
const PRESETS = {
  balanced: ['Zrównoważony', { growth_real: 3, margin: 3, size: 2, openness: 2, capex: 2 }],
  growth: ['Wzrost', { growth_real: 5, margin: 2, size: 2, openness: 1, capex: 1 }],
  profit: ['Rentowność', { growth_real: 2, margin: 5, size: 1, openness: 1, capex: 1 }],
  entry: ['Łatwe wejście', { growth_real: 2, margin: 2, size: 0, openness: 4, capex: 4 }]
};
const st = { preset: 'balanced', w: Object.assign({}, PRESETS.balanced[1]), scope: 'all', grp: 'all', nonMarket: false, minSize: 0, limit: 15, custom: false };
let cache = null, userCtx = null;

const mln = (v) => (v >= 1000 ? fmt(v / 1000, 1) + ' mld zł' : fmt(v, 0) + ' mln zł');
function describe(k, f) {
  if (k === 'growth_real') return 'wzrost realny ' + (f.value >= 0 ? '+' : '') + fmt(f.value, 1) + '% r/r (' + f.from + '–' + f.to + ')';
  if (k === 'margin') return 'marża operacyjna ' + fmt(f.value, 1) + '%';
  if (k === 'size') return 'rynek ' + mln(f.value) + ' (' + f.period + ')';
  if (k === 'openness') return f.large_share < 1 ? 'brak dużych graczy (firmy 250+: <1% obrotu)' : 'firmy 250+ mają ' + fmt(f.large_share, 0) + '% obrotu';
  if (k === 'capex') return 'inwestycje ' + fmt(f.value, 1) + '% obrotu';
  return '';
}
// Percentyl wartości w populacji (0–100); dla "niżej = lepiej" odwrócony.
function percentiles(items) {
  const P = {};
  Object.keys(FACTORS).forEach((k) => {
    const vals = items.map((x) => (x.factors[k] ? x.factors[k].value : null)).filter((v) => v !== null).sort((a, b) => a - b);
    P[k] = (v) => {
      if (v === null || v === undefined || vals.length < 2) return null;
      let below = 0; while (below < vals.length && vals[below] < v) below++;
      const p = 100 * below / (vals.length - 1);
      return FACTORS[k].better === 'low' ? 100 - p : p;
    };
  });
  return P;
}
export function rank(items, weights) {
  const P = percentiles(items);
  return items.map((x) => {
    let sum = 0, wsum = 0; const pct = {}, missing = [];
    Object.keys(FACTORS).forEach((k) => {
      const p = x.factors[k] ? P[k](x.factors[k].value) : null;
      pct[k] = p;
      if (!weights[k]) return;
      if (p === null) { missing.push(k); return; }
      sum += weights[k] * p; wsum += weights[k];
    });
    const totalW = Object.values(weights).reduce((a, b) => a + b, 0);
    return Object.assign({}, x, { score: wsum ? sum / wsum : null, pct, missing, coverage: totalW ? wsum / totalW : 0 });
  }).filter((x) => x.score !== null).sort((a, b) => b.score - a.score);
}

function scatter(list, mine, top) {
  const pts = list.filter((x) => x.factors.growth_real && x.factors.margin);
  if (pts.length < 5) return null;
  const W = 760, H = 330, pl = 52, pr = 16, pt = 16, pb = 40;
  const xs = pts.map((x) => x.factors.margin.value), ys = pts.map((x) => x.factors.growth_real.value);
  const x0 = Math.min(0, Math.min(...xs)), x1 = Math.max(...xs) * 1.05, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const X = (v) => pl + (v - x0) / (x1 - x0) * (W - pl - pr), Y = (v) => H - pb - (v - y0) / (y1 - y0) * (H - pt - pb);
  const maxS = Math.max(...pts.map((x) => x.factors.size.value));
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Mapa branż: oś pozioma marża operacyjna, oś pionowa wzrost realny, wielkość kółka to wielkość rynku' });
  const mx = pts.map((x) => x.factors.margin.value).sort((a, b) => a - b)[Math.floor(pts.length / 2)];
  const my = pts.map((x) => x.factors.growth_real.value).sort((a, b) => a - b)[Math.floor(pts.length / 2)];
  g.appendChild(svg('rect', { x: X(mx), y: pt, width: W - pr - X(mx), height: Y(my) - pt, fill: 'currentColor', opacity: '0.04' }));
  g.appendChild(svg('line', { x1: X(mx), x2: X(mx), y1: pt, y2: H - pb, stroke: 'currentColor', opacity: '0.2', 'stroke-dasharray': '4 4' }));
  g.appendChild(svg('line', { x1: pl, x2: W - pr, y1: Y(my), y2: Y(my), stroke: 'currentColor', opacity: '0.2', 'stroke-dasharray': '4 4' }));
  if (y0 < 0 && y1 > 0) g.appendChild(svg('line', { x1: pl, x2: W - pr, y1: Y(0), y2: Y(0), stroke: 'currentColor', opacity: '0.35' }));
  g.appendChild(svg('text', { x: W - pr - 4, y: pt + 14, 'text-anchor': 'end', 'font-size': 11 }, 'szybki wzrost i wysoka marża'));
  g.appendChild(svg('text', { x: (pl + W - pr) / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11 }, 'marża operacyjna, % →'));
  g.appendChild(svg('text', { x: 14, y: (pt + H - pb) / 2, 'text-anchor': 'middle', 'font-size': 11, transform: 'rotate(-90 14 ' + (pt + H - pb) / 2 + ')' }, 'wzrost realny, % r/r →'));
  const tick = (v) => String(Math.round(v) || 0);
  [y0, (y0 + y1) / 2, y1].forEach((v) => g.appendChild(svg('text', { x: pl - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10 }, tick(v))));
  [x0, (x0 + x1) / 2, x1].forEach((v) => g.appendChild(svg('text', { x: X(v), y: H - pb + 14, 'text-anchor': 'middle', 'font-size': 10 }, tick(v))));
  const placed = [];
  const topIds = new Set(top.map((x) => x.id));
  pts.slice().sort((a, b) => (topIds.has(a.id) ? 1 : 0) - (topIds.has(b.id) ? 1 : 0)).forEach((x) => {
    const r = 3 + 13 * Math.sqrt(x.factors.size.value / maxS);
    const isTop = topIds.has(x.id), isMine = mine && mine.has(x.id);
    const c = svg('circle', { cx: X(x.factors.margin.value), cy: Y(x.factors.growth_real.value), r, fill: isMine ? '#c2410c' : isTop ? '#2563eb' : '#94a3b8', opacity: isTop || isMine ? '0.85' : '0.35', stroke: isMine ? '#c2410c' : 'none', 'stroke-width': 2 });
    c.appendChild(svg('title', null, x.name + ': wzrost realny ' + fmt(x.factors.growth_real.value, 1) + '%, marża ' + fmt(x.factors.margin.value, 1) + '%, rynek ' + mln(x.factors.size.value)));
    g.appendChild(c);
    if (isTop && top.indexOf(x) < 5) {
      // Etykieta: po lewej przy prawej krawędzi; przesunięta w pionie, gdy koliduje z poprzednią.
      const cx = X(x.factors.margin.value), right = cx > W * 0.7;
      let ly = Y(x.factors.growth_real.value) + 4;
      for (let k = 0; k < 6 && placed.some((q) => Math.abs(q.y - ly) < 12 && Math.abs(q.x - cx) < 170); k++) ly += 13;
      placed.push({ x: cx, y: ly });
      g.appendChild(svg('text', { x: right ? cx - r - 3 : cx + r + 3, y: ly, 'text-anchor': right ? 'end' : 'start', 'font-size': 10.5, 'font-weight': 600, fill: 'currentColor' }, String(top.indexOf(x) + 1) + '. ' + x.name.slice(0, 24)));
    }
  });
  return h('div', { style: 'color:var(--ink)' }, g,
    h('div', { class: 'row small muted', style: 'gap:14px' }, h('span', null, h('span', { class: 'dot', style: 'background:#2563eb' }), ' top 10 wg Twojego profilu'), mine && mine.size ? h('span', null, h('span', { class: 'dot', style: 'background:#c2410c' }), ' Twoje branże') : null, h('span', null, h('span', { class: 'dot', style: 'background:#94a3b8' }), ' pozostałe'), h('span', null, 'wielkość kółka = wielkość rynku; linie przerywane = mediany')));
}

export async function render({ db, rerender }) {
  if (!cache) cache = await fetch('/api/opportunities').then((r) => { if (!r.ok) throw new Error('Nie udało się wczytać danych (' + r.status + ')'); return r.json(); });
  const data = cache;
  // Firma użytkownika (jeśli zalogowany): jej działy PKD i obserwowane rynki.
  // Kontekst użytkownika (jego branże i obserwowane) z pamięci podręcznej na 60 s: filtry nie odpytują bazy przy każdym kliknięciu.
  let mine = null, sections = null, watched = new Set(), company = null;
  const user = SB.currentUser();
  if (user) {
    if (!userCtx || userCtx.uid !== user.id || Date.now() - userCtx.at > 60000) {
      try {
        const [cs, ws] = await Promise.all([SB.rest('GET', 'user_company?select=name,user_company_industry(segment_id)&order=created_at'), SB.rest('GET', 'user_watch?select=ref&kind=eq.segment')]);
        const byId = {}; db.nodes.forEach((n) => { byId[n.id] = n; });
        const divOf = (id) => { let n = byId[id], g = 0; while (n && n.level > 1 && g++ < 6) n = byId[n.parent]; return n && n.level === 1 ? n.id : null; };
        const m = new Set(), sc = new Set();
        cs.forEach((c) => (c.user_company_industry || []).forEach((i) => { const d = divOf(i.segment_id); if (d) { m.add(d); sc.add(byId[d].parent); } }));
        userCtx = { uid: user.id, at: Date.now(), mine: m, sections: sc, company: cs[0] ? cs[0].name : null, watched: new Set(ws.map((w) => w.ref)) };
      } catch (e) { userCtx = null; }
    }
    if (userCtx) ({ mine, sections, company, watched } = userCtx);
  }
  const relation = (x) => (!mine || !mine.size ? null : mine.has(x.id) ? 'mine' : sections.has(x.section) ? 'near' : 'new');
  const groupOf = (x) => (GROUPS.find((g) => g.sec.includes(x.section)) || {}).id;
  let pool = data.items.filter((x) => (st.nonMarket || !x.non_market) && x.factors.size.value >= st.minSize * 1000);
  const ranked = rank(pool, st.w);
  let list = ranked.filter((x) => (st.grp === 'all' || groupOf(x) === st.grp));
  if (st.scope !== 'all' && mine && mine.size) list = list.filter((x) => (st.scope === 'near' ? relation(x) !== 'new' : relation(x) === 'new'));
  const top = list.slice(0, 10);
  const set = (o) => { Object.assign(st, o); rerender(); };

  const presetChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Profil strategii' },
    Object.keys(PRESETS).map((k) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!st.custom && st.preset === k), onClick: () => set({ preset: k, w: Object.assign({}, PRESETS[k][1]), custom: false }) }, PRESETS[k][0])),
    h('button', { class: 'chip', type: 'button', 'aria-pressed': String(st.custom), onClick: () => set({ custom: !st.custom }) }, 'Własne wagi'));
  const sliders = st.custom ? h('div', { class: 'grid g5', style: 'margin-bottom:6px' }, Object.keys(FACTORS).map((k) => h('label', { class: 'f' }, FACTORS[k].label + ': ' + st.w[k],
    h('input', { type: 'range', min: '0', max: '5', step: '1', value: String(st.w[k]), 'aria-label': 'Waga: ' + FACTORS[k].label, onChange: (e) => { st.w[k] = +e.target.value; rerender(); } })))) : null;

  const rel = { mine: ['Twoja branża', 'b-user'], near: ['Sąsiednia (ta sama sekcja)', 'b-calc'], new: ['Nowy kierunek', 'b-none'] };
  const row = (x, i) => {
    const strengths = Object.keys(FACTORS).filter((k) => x.pct[k] !== null && x.pct[k] >= 70 && st.w[k] > 0).sort((a, b) => x.pct[b] - x.pct[a]).slice(0, 3);
    const risks = Object.keys(FACTORS).filter((k) => x.pct[k] !== null && x.pct[k] <= 25).slice(0, 2);
    const g = x.factors.growth_real, r = relation(x);
    return h('div', { class: 'opp' },
      h('div', { class: 'opp-rank' }, String(i + 1)),
      h('div', { class: 'opp-main' },
        h('div', { class: 'row', style: 'gap:8px' }, link('#/rynek/' + encodeURIComponent(x.id), x.name, { onClick: () => setSelected(x.id), class: 'opp-name' }), h('span', { class: 'small muted' }, 'PKD ' + x.code), r ? h('span', { class: 'badge ' + rel[r][1] }, rel[r][0]) : null),
        h('div', { class: 'opp-why' },
          strengths.map((k) => h('span', { class: 'why plus', title: FACTORS[k].label + ': lepiej niż ' + fmt(x.pct[k], 0) + '% branż' }, '▲ ' + describe(k, x.factors[k]))),
          risks.map((k) => h('span', { class: 'why minus', title: FACTORS[k].label + ': słabiej niż ' + fmt(100 - x.pct[k], 0) + '% branż' }, '▼ ' + describe(k, x.factors[k]))),
          g && g.rebound ? h('span', { class: 'why minus', title: 'Realna zmiana 2021→2022: +' + fmt(g.rebound, 0) + '%. Możliwe przyczyny: odbicie po pandemii, skok cen lub stóp procentowych. Wzrost 2022–2024 może nie być trwały.' }, '⚠ skok w 2022 r.: sprawdź, czy wzrost jest trwały') : null),
        x.missing.length ? h('div', { class: 'small muted' }, 'Brak danych: ' + x.missing.map((k) => FACTORS[k].short).join(', ') + ' (ocena z pozostałych czynników)') : null),
      h('div', { class: 'opp-score' }, h('div', { class: 'opp-num' }, fmt(x.score, 0)), h('div', { class: 'bar', style: 'width:72px' }, h('i', { style: 'width:' + x.score + '%' })), h('div', { class: 'cap' }, 'potencjał')),
      h('div', { class: 'opp-act' },
        SB.currentUser() ? h('button', { class: 'linkbtn', type: 'button', 'aria-pressed': String(watched.has(x.id)), onClick: async () => {
          try { if (watched.has(x.id)) { await SB.rest('DELETE', 'user_watch?kind=eq.segment&ref=eq.' + encodeURIComponent(x.id)); watched.delete(x.id); } else { await SB.rest('POST', 'user_watch', { kind: 'segment', ref: x.id, label: x.name }); watched.add(x.id); } rerender(); } catch (e) { alert(e.message); }
        } }, watched.has(x.id) ? '★ Obserwujesz' : '☆ Obserwuj') : null,
        h('button', { class: 'linkbtn', type: 'button', onClick: (e) => { const c = getCompare(); if (!c.includes(x.id)) setCompare(c.concat([x.id])); e.target.textContent = '✓ W porównaniu'; } }, 'Porównaj')));
  };

  return h('div', { 'data-title': 'Mapa potencjału' },
    h('span', { class: 'eyebrow' }, 'Mapa potencjału'),
    h('h1', null, 'Gdzie jest największy potencjał?'),
    h('p', { class: 'lead' }, 'Ranking ' + ranked.length + ' branż (działów PKD) z danymi oficjalnymi, ułożony według tego, co jest ważne dla Ciebie. Przy każdej branży widzisz, dlaczego jest wysoko i co jest ryzykiem.' + (company ? ' Bliskość liczymy względem firmy „' + company + '”.' : '')),
    card(null,
      h('div', { class: 'row', style: 'justify-content:space-between;align-items:flex-start' },
        h('div', null, h('div', { class: 'cap', style: 'margin-bottom:8px' }, 'Profil strategii'), presetChips, sliders),
        mine && mine.size ? h('div', null, h('div', { class: 'cap', style: 'margin-bottom:8px' }, 'Kierunek'), h('div', { class: 'chips', role: 'group', 'aria-label': 'Bliskość do Twojej firmy' },
          [['all', 'Wszystkie'], ['near', 'Blisko mojej firmy'], ['new', 'Nowe kierunki']].map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(st.scope === k), onClick: () => set({ scope: k, limit: 15 }) }, l))))
          : h('p', { class: 'small muted', style: 'max-width:280px' }, link('#/firma', 'Dodaj swoją firmę'), ', a pokażemy, które kierunki są blisko Twojej obecnej działalności.')),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Grupa branż', style: 'margin:6px 0 4px' }, [{ id: 'all', label: 'Wszystkie grupy' }].concat(GROUPS).map((g) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(st.grp === g.id), onClick: () => set({ grp: g.id, limit: 15 }) }, g.label))),
      h('div', { class: 'row small' },
        h('label', { class: 'row', style: 'gap:6px' }, 'Minimalna wielkość rynku:', h('select', { 'aria-label': 'Minimalna wielkość rynku', onChange: (e) => set({ minSize: +e.target.value }) }, [[0, 'dowolna'], [1, '1 mld zł'], [10, '10 mld zł'], [50, '50 mld zł']].map(([v, l]) => h('option', Object.assign({ value: String(v) }, st.minSize === v ? { selected: 'selected' } : {}), l)))),
        h('label', { class: 'row', style: 'gap:6px' }, h('input', { type: 'checkbox', checked: st.nonMarket ? 'checked' : null, onChange: (e) => set({ nonMarket: e.target.checked }) }), 'pokaż działy głównie publiczne i non-profit'))),
    card('Mapa branż: wzrost realny × marża', scatter(list, mine, top) || note('info', 'Za mało branż w tym filtrze, żeby narysować mapę.')),
    h('section', { class: 'card' },
      h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:4px' }, h('h2', { style: 'margin:0' }, 'Ranking potencjału'), h('span', { class: 'small muted' }, list.length + ' branż w filtrze')),
      list.length ? [list.slice(0, st.limit).map(row), list.length > st.limit ? h('p', null, h('button', { class: 'btn sec', type: 'button', onClick: () => set({ limit: st.limit + 20 }) }, 'Pokaż kolejne (' + (list.length - st.limit) + ')')) : null]
        : note('info', 'Brak branż dla tych filtrów.')),
    h('details', { class: 'card' }, h('summary', null, 'Jak liczymy potencjał i czego nie wiemy'),
      h('p', { class: 'small' }, data.method),
      h('p', { class: 'small' }, 'Każdy czynnik zamieniamy na percentyl (0–100) wśród wszystkich branż, a potencjał to średnia ważona Twoimi wagami. To ranking względny: mówi, które branże wypadają lepiej od innych, a nie ile zarobisz.'),
      h('ul', { class: 'plain small' },
        h('li', null, 'Dane: Eurostat SBS i GUS dla działów PKD 2007, lata 2022–2024, kwoty przeliczone na złote (status: szacunek). Inflacja: ', ext(data.inflation.url, data.inflation.source), '.'),
        h('li', null, 'Działy PKD są szerokie: nisze i kategorie produktowe w środku mogą zachowywać się inaczej niż średnia działu.'),
        h('li', null, 'Brakuje jeszcze: popytu na poziomie kategorii, napływu kapitału VC do sektorów, cen i oferty w sieci. Te czynniki dołączą, gdy będą dane.'),
        h('li', null, 'Bliskość do Twojej firmy jest dziś liczona po kodach PKD (ta sama sekcja = sąsiednia). Docelowo: powiązania dostawca–odbiorca z tablic przepływów międzygałęziowych.'))));
}
