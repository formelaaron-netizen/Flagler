// Bloki "Wskaźniki rynku (Polska, PLN)" i "Technologie w branży" (dane z /api/market-stats).
import { h, svg, card, badge, demoBadge, note, link, ext } from '../ui.js';
import { fmt } from '../model.js';

const KPI_TILES = ['entities_count', 'turnover_pln', 'avg_revenue_per_firm_pln', 'revenue_per_employee_pln', 'avg_wage_pln', 'margin_proxy_pct'];
const SIZE_COLORS = ['#abbff3', '#86a0ee', '#3d68e0', '#1a43bd'];
const SIZE_LABELS = { size_micro_pct: 'mikro', size_small_pct: 'małe', size_medium_pct: 'średnie', size_large_pct: 'duże' };

// Kwoty w mln zł pokazujemy jako mld zł od 1000.
export function money(metric, v, digits) {
  if (v === null || v === undefined) return 'n/d';
  if (metric === 'turnover_pln' || metric === 'value_added_pln' || metric === 'personnel_cost_pln') return v >= 1000 ? fmt(v / 1000, 1) + ' mld zł' : fmt(v, 0) + ' mln zł';
  if (metric === 'avg_revenue_per_firm_pln') return fmt(v, v < 10 ? 2 : 1) + ' mln zł';
  if (metric === 'revenue_per_employee_pln') return fmt(v, 0) + ' tys. zł';
  if (metric === 'avg_wage_pln') return fmt(v, 0) + ' zł rocznie';
  if (metric === 'entities_count' || metric === 'gus_fin_firms') return fmt(v, 0);
  if (metric === 'gus_fin_net_sales' || metric === 'gus_fin_revenue' || metric === 'gus_fin_net_result') return Math.abs(v) >= 1000 ? fmt(v / 1000, 1) + ' mld zł' : fmt(v, 0) + ' mln zł';
  if (/_pct$/.test(metric)) return fmt(v, digits === undefined ? 1 : digits) + '%';
  return fmt(v, digits === undefined ? 1 : digits);
}

function spark(points) {
  const nums = points.filter((p) => p.value !== null && p.value !== undefined);
  if (nums.length < 2) return null;
  const W = 120, H = 34, min = Math.min.apply(null, nums.map((p) => p.value)), max = Math.max.apply(null, nums.map((p) => p.value));
  const span = max - min || 1;
  const xs = (i) => 4 + i * (W - 8) / (points.length - 1);
  const d = points.map((p, i) => (p.value === null ? null : [xs(i), H - 5 - (p.value - min) / span * (H - 10)])).filter(Boolean)
    .map((c, i) => (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join(' ');
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Trend ' + points[0].period + '–' + points[points.length - 1].period + ', ' + nums.length + ' lat danych' });
  g.appendChild(svg('path', { d, fill: 'none', stroke: '#1f4fd8', 'stroke-width': '2', 'stroke-linejoin': 'round' }));
  return g;
}

function tile(m) {
  const l = m.latest;
  const st = l.derived ? 'calc' : l.status;
  const gr = m.growth;
  return h('div', { class: 'card kpi', style: 'margin-bottom:0' },
    h('div', { class: 'lbl' }, m.label),
    h('div', { class: 'val' }, money(m.metric, l.value, m.digits)),
    h('div', { class: 'sub' }, 'rok ' + l.period + (m.note ? ' · ' + m.note : '')),
    spark(m.series), 
    gr ? h('div', { class: 'sub' }, gr.cagr === null ? gr.reason : 'wzrost nominalny w PLN: ' + fmt(gr.cagr) + '% rocznie (' + gr.from + '–' + gr.to + ', ' + gr.years + ' lat)') : null,
    m.confidential_years.length ? h('div', { class: 'sub' }, 'poufne w źródle: ' + m.confidential_years.join(', ')) : null,
    h('div', { style: 'margin-top:6px' }, badge(st), ' ', l.demo ? demoBadge() : null, ' ',
      l.url ? ext(l.url, 'źródło') : h('span', { class: 'small muted' }, l.derived ? 'obliczone z: ' + (l.inputs || []).join(', ') : 'brak linku')));
}

function sizeBar(size) {
  if (!size.length) return null;
  const total = size.reduce((a, m) => a + (m.latest ? m.latest.value : 0), 0);
  const per = size.map((m) => m.latest.value);
  return h('div', { style: 'margin-top:16px' },
    h('h3', null, 'Struktura wielkości firm'),
    h('div', { class: 'stack', role: 'img', 'aria-label': size.map((m, i) => SIZE_LABELS[m.metric] + ' ' + fmt(per[i]) + '%').join(', ') },
      size.map((m, i) => h('span', { style: 'width:' + (100 * per[i] / (total || 1)) + '%;background:' + SIZE_COLORS[i % 4], title: SIZE_LABELS[m.metric] + ' ' + fmt(per[i]) + '%' }))),
    h('p', { class: 'small' }, size.map((m, i) => SIZE_LABELS[m.metric] + ' ' + fmt(per[i]) + '%').join(' · ') + ' (rok ' + size[0].latest.period + ')'),
    size.length < 4 ? h('p', { class: 'small muted' }, 'Pokazane są tylko klasy dostępne w źródle.') : null);
}

export function missingList(stats, ids, title) {
  const miss = stats.missing.filter((x) => !ids || ids.includes(x.metric));
  if (!miss.length) return null;
  return h('details', null, h('summary', null, title || ('Czego brakuje (' + miss.length + ')')),
    h('ul', { class: 'plain' }, miss.map((x) => h('li', { class: 'small' }, h('strong', null, x.label + ': '), x.reason))));
}

export function statsCard(stats, parentLink) {
  const tiles = KPI_TILES.map((id) => stats.kpi.find((m) => m.metric === id)).filter(Boolean);
  const head = 'Wskaźniki rynku (Polska, PLN)';
  if (!tiles.length) {
    return card(head,
      note('info', 'Dla tego rynku brak zaimportowanych wskaźników z GUS i Eurostatu. Źródła podają dane dla działów PKD, więc węższe rynki ich nie mają. ',
        parentLink || 'Aby wypełnić działy, uruchom import: npm run import -- --only macro.'),
      missingList(stats, KPI_TILES.concat(['value_added_pln']), 'Co dokładnie brakuje'));
  }
  return card(head,
    h('p', { class: 'small muted' }, 'Dane GUS i Eurostatu dla działu ' + (stats.segment.code ? 'PKD ' + stats.segment.code + ' ' : '') + '(' + stats.segment.name + '), wyłącznie Polska, kwoty w złotych, ceny bieżące. Wzrost jest nominalny. Status i link przy każdej liczbie.'),
    h('div', { class: 'grid g3' }, tiles.map(tile)),
    sizeBar(stats.size),
    missingList(stats, KPI_TILES.concat(['size_micro_pct']), 'Czego brakuje i dlaczego'));
}

export function techCard(stats) {
  const head = 'Technologie w branży';
  if (!stats.tech.length) {
    return card(head, note('info', 'Brak danych o stosowanych technologiach dla tej branży. Eurostat podaje je tylko dla wybranych agregatów branżowych (np. sekcji PKD), więc część działów nie ma własnej wartości.'),
      missingList(stats, null, 'Co dokładnie brakuje'));
  }
  const sorted = stats.tech.slice().sort((a, b) => b.latest.value - a.latest.value);
  const scope = (m) => (m.inherited ? 'dotyczy agregatu: ' + m.inherited.node_name : 'w tym dziale');
  return card(head,
    h('p', { class: 'small muted' }, '% przedsiębiorstw 10+ pracujących, które stosują daną technologię. Wartość często dotyczy szerszego agregatu branżowego, co jest zaznaczone przy każdym wierszu.'),
    sorted.map((m) => h('div', { style: 'margin:10px 0' },
      h('div', { class: 'row', style: 'justify-content:space-between' }, h('strong', null, m.label), h('span', null, fmt(m.latest.value, 0) + '%')),
      h('div', { class: 'bar', role: 'img', 'aria-label': m.label + ': ' + fmt(m.latest.value, 0) + '% firm' }, h('i', { style: 'width:' + Math.max(0, Math.min(100, m.latest.value)) + '%' })),
      h('div', { class: 'small muted' }, '% przedsiębiorstw 10+ · ' + scope(m) + ' · rok ' + m.latest.period + ' ', badge(m.latest.status), ' ', m.latest.url ? ext(m.latest.url, 'źródło') : null))),
    note('info', 'Czego NIE wiemy: Eurostat podaje typy technologii (np. „chmura”, „AI”), nie konkretne produkty ani dostawców, i nie pokazuje, które firmy z branży je stosują.'),
    missingList(stats, null, 'Technologie bez danych'));
}

export function parentHint(db, node, byIdFn) {
  // Dla węższych rynków wskazujemy dział nadrzędny, nie dziedziczymy liczb.
  let x = node.parent && byIdFn[node.parent], g = 0;
  while (x && g++ < 6) { if (x.level === 1 || x.level === 0) return link('#/rynek/' + encodeURIComponent(x.id), 'Zobacz wskaźniki działu nadrzędnego: ' + x.name + '.'); x = x.parent && byIdFn[x.parent]; }
  return null;
}

// Wyniki finansowe branży z GUS (P2695): dane zweryfikowane, ale dla sekcji PKD i firm 50+.
const FIN_TILES = ['gus_fin_net_margin_pct', 'gus_fin_profitable_pct', 'gus_fin_gross_margin_pct', 'gus_fin_liquidity1_pct', 'gus_fin_net_sales', 'gus_fin_firms'];
export function finCard(stats) {
  const head = 'Rentowność i kondycja finansowa branży (GUS)';
  const fin = (stats.fin || []);
  const tiles = FIN_TILES.map((id) => fin.find((m) => m.metric === id)).filter(Boolean);
  if (!tiles.length) return card(head, note('info', 'GUS nie publikuje wyników finansowych dla tej sekcji PKD (np. rolnictwo, finanse i ubezpieczenia, administracja publiczna).'));
  const inh = tiles[0].inherited;
  return card(head,
    h('p', { class: 'small muted' }, 'Dane GUS w złotych, z linkiem do źródła. Obejmują przedsiębiorstwa niefinansowe w badaniu F-01/I-01 (zasadniczo 50+ pracujących), więc pokazują kondycję średnich i dużych firm, a nie wielkość całego rynku.'),
    inh ? note('warn', 'GUS publikuje te dane tylko dla sekcji PKD. Liczby dotyczą całej sekcji „' + inh.node_name + '”, a nie tego rynku. Traktuj je jako tło porównawcze.') : null,
    h('div', { class: 'grid g3' }, tiles.map(tile)));
}
