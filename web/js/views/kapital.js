// Kapitał VC: ile funduszy venture capital inwestuje w Polsce na tle innych krajów (OECD),
// wg etapów, oraz dane sektorowe z raportów (gdy zostaną dodane).
import { h, svg, card, badge, note, ext } from '../ui.js';
import { fmt, plural } from '../model.js';
import { getCapital } from '../api.js';

const f = { scope: 'all' };
const usd = (v) => (v === null || v === undefined ? 'n/d' : v >= 1000 ? fmt(v / 1000, 1) + ' mld USD' : fmt(v, 0) + ' mln USD');
const STAGES = [['seed', 'Seed', '#abbff3'], ['start', 'Start-up (early)', '#5f82e8'], ['later', 'Later stage', '#1a43bd']];

function stageChart(series) {
  const s = series.filter((p) => p.total !== null);
  if (s.length < 2) return note('warn', 'Za mało lat danych do wykresu.');
  const W = 680, H = 250, pl = 48, pb = 30, pt = 16;
  const max = Math.max.apply(null, s.map((p) => p.total)) * 1.12;
  const step = (W - pl) / s.length, bw = Math.min(40, step * 0.62);
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Inwestycje VC w Polsce wg etapów, mln USD, ' + s[0].period + '–' + s[s.length - 1].period });
  [0, 0.5, 1].forEach((fr) => {
    const y = H - pb - fr * (H - pb - pt) / 1.12;
    g.appendChild(svg('line', { x1: pl, x2: W, y1: y, y2: y, stroke: '#e1e5ec' }));
    g.appendChild(svg('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#566170' }, fmt(fr * max / 1.12, 0)));
  });
  s.forEach((p, i) => {
    const x = pl + i * step + (step - bw) / 2; let y = H - pb;
    STAGES.forEach(([k, lab, col]) => {
      const v = p[k] || 0, hh = v / max * (H - pb - pt);
      if (hh > 0) { y -= hh; const r = svg('rect', { x, y, width: bw, height: hh, fill: col }); r.appendChild(svg('title', null, p.period + ', ' + lab + ': ' + fmt(v, 0) + ' mln USD')); g.appendChild(r); }
    });
    g.appendChild(svg('text', { x: x + bw / 2, y: y - 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#0f1a2e' }, fmt(p.total, 0)));
    g.appendChild(svg('text', { x: x + bw / 2, y: H - 10, 'text-anchor': 'middle', 'font-size': 11, fill: '#566170' }, p.period));
  });
  return h('div', null, g,
    h('div', { class: 'row small', style: 'gap:14px;margin-top:4px' }, STAGES.map(([, lab, col]) => h('span', null, h('span', { class: 'dot', style: 'background:' + col }), ' ' + lab))),
    h('p', { class: 'small muted' }, 'mln USD po bieżącym kursie. Etapy według OECD: seed, start-up i inne wczesne etapy, later stage. Pojedyncze duże rundy mocno zmieniają wynik roku.'));
}

export async function render({ rerender }) {
  const c = await getCapital();
  if (c.empty) return h('div', { 'data-title': 'Kapitał VC' }, h('h1', null, 'Kapitał VC'), note('warn', 'Dane o inwestycjach VC nie są jeszcze zaimportowane. Uruchom: npm run import -- --only oecd_vc.'));
  const pl = c.poland.latest, ser = c.poland.series;
  const prev = ser.find((p) => p.period === String(+c.year - 1));
  const yoy = pl && prev && prev.total ? (pl.usd_mln / prev.total - 1) * 100 : null;
  const cee = c.totals.cee.find((p) => p.period === c.year);
  const ceeShare = pl && cee && cee.usd_mln ? 100 * pl.usd_mln / cee.usd_mln : null;
  const n = c.countries.length;
  const last5 = ser.filter((p) => +p.period > +c.year - 5 && +p.period <= +c.year && p.total !== null);
  const avg5 = last5.length ? last5.reduce((a, p) => a + p.total, 0) / last5.length : null;

  const list = c.countries.filter((x) => f.scope === 'all' || (f.scope === 'cee' ? x.cee : !['USA', 'CAN', 'ISR', 'AUS', 'JPN', 'KOR', 'NZL', 'ZAF', 'RUS'].includes(x.code)));
  const maxPct = Math.max.apply(null, list.map((x) => x.pct_gdp || 0)) || 1;
  const set = (o) => { Object.assign(f, o); rerender(); };
  const tile = (lbl, val, sub, st) => h('div', { class: 'card kpi' }, h('div', { class: 'lbl' }, lbl), h('div', { class: 'val' }, val), sub ? h('div', { class: 'sub' }, sub) : null, st ? h('div', { style: 'margin-top:6px' }, badge(st)) : null);

  const sectors = c.sectors || [];
  return h('div', { 'data-title': 'Kapitał VC' },
    h('h1', null, 'Kapitał VC'),
    h('p', { class: 'lead' }, 'Ile funduszy venture capital inwestuje w spółki w Polsce na tle innych krajów, w jakich etapach i w jakich sektorach. Rok odniesienia: ' + c.year + '.'),
    h('div', { class: 'grid g4' },
      tile('Inwestycje VC w Polsce (' + c.year + ')', usd(pl && pl.usd_mln), yoy === null ? null : 'r/r: ' + (yoy > 0 ? '+' : '') + fmt(yoy, 0) + '% · średnio 5 lat: ' + usd(avg5), pl && pl.status),
      tile('Intensywność VC', pl ? fmt(pl.pct_gdp, 3) + '% PKB' : 'n/d', pl ? pl.rank_pct + '. miejsce z ' + n + ' ' + plural(n, 'kraju', 'krajów', 'krajów') + ' w zbiorze' : null, pl && 'ok'),
      tile('Udział Polski w regionie CEE', ceeShare === null ? 'n/d' : fmt(ceeShare, 0) + '%', cee ? 'z ' + usd(cee.usd_mln) + ' w ' + cee.countries + ' ' + plural(cee.countries, 'kraju', 'krajach', 'krajach') + ' CEE' : null, ceeShare === null ? null : 'calc'),
      tile('Dla porównania: USA', usd((c.countries.find((x) => x.code === 'USA') || {}).usd_mln), fmt((c.countries.find((x) => x.code === 'USA') || {}).pct_gdp, 3) + '% PKB', 'ok')),
    note('info', h('strong', null, 'Źródła liczą różnie. '), c.notes.divergence, ' ', c.national ? ext(c.national.url, 'Raport krajowy') : null, '. Flagler pokazuje dane OECD jako porównywalne między krajami, a liczby z raportów krajowych osobno.'),
    card('Polska: inwestycje VC wg etapów', stageChart(ser.filter((p) => +p.period >= 2015))),
    card('Kraje: intensywność VC (% PKB, ' + c.year + ')',
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Zakres krajów', style: 'margin-bottom:10px' },
        [['all', 'Wszystkie (' + c.countries.length + ')'], ['europe', 'Europa'], ['cee', 'Europa Środkowo-Wschodnia']].map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(f.scope === k), onClick: () => set({ scope: k }) }, l))),
      h('div', { class: 'tbl-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Kraj'), h('th', null, '% PKB'), h('th', { class: 'n' }, 'Inwestycje VC'), h('th', null, 'Status'))),
        h('tbody', null, list.map((x, i) => h('tr', x.code === 'POL' ? { class: 'hl' } : null,
          h('td', null, i + 1), h('td', null, x.code === 'POL' ? h('strong', null, x.name) : x.name),
          h('td', { style: 'min-width:220px' }, h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap' }, h('div', { class: 'bar', style: 'flex:1;margin:0' }, h('i', { style: 'width:' + (100 * (x.pct_gdp || 0) / maxPct) + '%' + (x.code === 'POL' ? ';background:#c2410c' : '') })), h('span', { class: 'small', style: 'min-width:52px;text-align:right' }, fmt(x.pct_gdp, 3) + '%'))),
          h('td', { class: 'n' }, usd(x.usd_mln)), h('td', null, badge(x.status))))))),
      h('p', { class: 'small muted' }, c.notes.scope, ' ', c.source ? ext(c.source.url, 'Źródło: OECD Data Explorer') : null)),
    card('Sektory: gdzie trafia kapitał',
      sectors.length ? h('div', { class: 'tbl-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Kraj', 'Sektor', 'Okres', 'Wartość', 'Źródło', 'Status'].map((t) => h('th', null, t)))),
        h('tbody', null, sectors.map((s) => h('tr', null, h('td', null, s.country), h('td', null, s.sector), h('td', null, s.period),
          h('td', { class: 'n' }, fmt(s.value) + ' ' + ({ usd_mln: 'mln USD', eur_mln: 'mln EUR', pln_mln: 'mln zł', deals: 'transakcji', companies: 'spółek', pct: '%' }[s.measure] || s.measure)),
          h('td', null, s.url ? ext(s.url, s.source || 'źródło') : (s.source || ''), s.locator ? h('div', { class: 'small muted' }, s.locator) : null), h('td', null, badge(s.status)))))))
        : [note('warn', 'Brak danych sektorowych. Żadne darmowe źródło nie udostępnia ich w formie danych (API). Są w raportach PDF: dla Polski PFR Ventures i Inovo (kwartalnie), dla Europy Invest Europe (rocznie). Strona PFR Ventures blokuje automatyczne pobieranie, więc raporty trzeba pobrać ręcznie.'),
          h('p', { class: 'small muted' }, 'Każda liczba sektorowa zostanie dodana z nazwą raportu, numerem strony i własną taksonomią źródła (np. „healthtech”), a przypisanie sektora do działu PKD będzie oznaczone jako przybliżone.')]));
}
