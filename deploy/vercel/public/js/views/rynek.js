import { h, svg, card, badge, demoBadge, note, link, ext, setSelected, getSelected, getCompare, setCompare } from '../ui.js';
import { derive, score, fmt, num, validLink, isDemoNode, pathOf, indexDb, series, forecastUsable, plausibility, scoreText, FACTOR_LABELS, MISSING_TEXT, WEIGHTS, THRESH } from '../model.js';
import { conclusion } from './pulpit.js';
import { getMarketStats, getListed } from '../api.js';
import { statsCard, techCard, finCard, parentHint } from './stats_blocks.js';

const open = { how: false, tab: 'przeglad' };

function kpi(label, value, sub, st, extra) {
  return h('div', { class: 'card kpi' }, h('div', { class: 'lbl' }, label), h('div', { class: 'val' }, value), sub ? h('div', { class: 'sub' }, sub) : null, st ? h('div', { style: 'margin-top:6px' }, badge(st)) : null, extra || null);
}

function chart(d) {
  const s = series(d);
  if (!s) return note('warn', 'Wykres wymaga wartości rynku z dwóch lat (początkowej i ostatniej). Brakuje jednej z nich.');
  const W = 640, H = 230, pl = 44, pb = 34, pt = 14, bw = Math.min(56, (W - pl) / s.length - 10);
  const max = Math.max.apply(null, s.map((x) => x.v)) * 1.1;
  const step = (W - pl) / s.length;
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Wartość rynku w mld zł w latach ' + s[0].year + '–' + s[s.length - 1].year });
  const fcIdx = s.findIndex((x) => x.kind === 'fc');
  if (fcIdx >= 0) g.appendChild(svg('rect', { x: pl + fcIdx * step, y: pt, width: (s.length - fcIdx) * step, height: H - pb - pt, fill: '#eef4f6' }));
  [0, 0.5, 1].forEach((f) => {
    const y = H - pb - f * (H - pb - pt) / 1.1;
    g.appendChild(svg('line', { x1: pl, x2: W, y1: y, y2: y, stroke: '#e1e5ec' }));
    g.appendChild(svg('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#566170' }, fmt(f * max / 1.1)));
  });
  s.forEach((p, i) => {
    const x = pl + i * step + (step - bw) / 2, hh = p.v / max * (H - pb - pt), y = H - pb - hh;
    const col = p.kind === 'fc' ? '#0a5f73' : p.kind === 'interp' ? '#8aa4ee' : '#1f4fd8';
    g.appendChild(svg('rect', { x, y, width: bw, height: hh, fill: col, rx: 3 }));
    g.appendChild(svg('text', { x: x + bw / 2, y: y - 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#0f1a2e' }, (p.kind === 'interp' ? '~' : '') + fmt(p.v)));
    g.appendChild(svg('text', { x: x + bw / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 11, fill: '#566170' }, String(p.year) + (p.kind === 'fc' ? ' (prog.)' : p.kind === 'interp' ? ' ~' : '')));
  });
  const hasInterp = s.some((x) => x.kind === 'interp'), hasFc = s.some((x) => x.kind === 'fc');
  return h('div', null, g, h('p', { class: 'small muted' }, 'Wartość rynku w Polsce, mld zł, ceny bieżące (nominalnie).' + (d.official ? ' Każdy słupek historyczny to rok z danymi Eurostat/GUS.' : '') + (hasInterp ? ' „~” oznacza interpolację między dwoma znanymi latami, nie dane.' : '') + (hasFc ? ' Ciemnozielone słupki to prognoza ze źródła o statusie ' + (d.fcSt === 'demo' ? 'DEMO' : 'prognoza') + '.' : '') + (d.official && d.fcg !== null && !forecastUsable(d) ? ' Prognozy demonstracyjnej nie doklejamy do danych oficjalnych.' : '')));
}


function realCard(n) {
  const r = n.real;
  if (!r) return card('Dane rzeczywiste (Polska, PLN)', note('info', 'Dla tego rynku nie zaimportowano jeszcze danych rzeczywistych z GUS ani Eurostatu. Wartości widoczne wyżej mogą być demonstracyjne.'));
  const last = (k, nn) => (r[k] || []).slice(-nn);
  const rows = [
    ['turnover', 'Obrót przedsiębiorstw (przeliczony na złote)', 'eu_turnover_pln', (v) => fmt(v / 1000, 2) + ' mld zł', 4, 'Przeliczone po średnim rocznym kursie NBP, nie jest wartością rynku wg GUS.'],
    ['ent', 'Podmioty gospodarcze (GUS, REGON)', 'entities_count', (v) => fmt(v, 0), 4, 'Liczba podmiotów w dziale 75 wg PKD 2007.'],
    ['emp', 'Pracujący (GUS)', 'employment', (v) => fmt(v, 0) + ' osób', 4, 'Strukturalna statystyka przedsiębiorstw, PKD 2007; rok bez wartości to tajemnica statystyczna.'],
    ['wag', 'Płace i wynagrodzenia, łącznie (GUS)', 'wages_total', (v) => fmt(v / 1000000, 2) + ' mld zł', 4, 'Źródło podaje wartość w tys. zł; tu przeliczone na mld zł.']
  ].filter((x) => (r[x[2]] || []).length);
  if (!rows.length) return card('Dane rzeczywiste (Polska, PLN)', note('info', 'Brak zaimportowanych danych rzeczywistych dla tego rynku.'));
  return card('Dane rzeczywiste (Polska, PLN)',
    h('p', { class: 'small muted' }, 'Dane z oficjalnych źródeł, osobno od wartości demonstracyjnych. Przy każdej serii widać status i link do źródła.'),
    h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Wskaźnik'), h('th', null, 'Okres'), h('th', { class: 'n' }, 'Wartość'), h('th', null, 'Status i źródło'))),
      h('tbody', null, rows.map((x) => last(x[2], x[4]).map((o, i) => h('tr', null,
        i === 0 ? h('td', { rowspan: String(last(x[2], x[4]).length) }, h('strong', null, x[1]), h('div', { class: 'small muted' }, x[5])) : null,
        h('td', null, o.period),
        h('td', { class: 'n' }, o.value === null || o.value === undefined ? 'n/d' : x[3](o.value)),
        h('td', null, badge(o.status === 'est' ? 'calc' : o.status), ' ', o.url ? ext(o.url, 'źródło') : h('span', { class: 'small muted' }, o.locator ? 'obliczone' : 'brak linku')))))))));
}

// Spółki giełdowe z działu PKD: prawdziwe liczby z raportów rocznych, bez liczenia udziału w rynku.
function listedCard(j, div) {
  if (!div) return null;
  const head = 'Spółki giełdowe z tej branży (PKD ' + div + ')';
  if (!j || !j.companies || !j.companies.length) return card(head, note('info', 'W bazie nie ma spółek giełdowych z kodem PKD ' + div + '. Prywatnych firm nie pokazujemy: ich sprawozdania z KRS nie są dostępne hurtowo.'));
  const list = j.companies.filter((c) => c.revenue_mln !== null).slice(0, 10);
  const mln = (v) => (Math.abs(v) >= 1000 ? fmt(v / 1000, 2) + ' mld zł' : fmt(v, 0) + ' mln zł');
  return card(head,
    h('p', { class: 'small muted' }, 'Dane z raportów rocznych spółek (ESEF). To przychody skonsolidowane grup kapitałowych, często także spoza Polski i z innych branż, dlatego nie liczymy z nich udziału w rynku ani CR5. Kod PKD to kod spółki dominującej.'),
    h('div', { class: 'tbl-wrap' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Spółka'), h('th', { class: 'n' }, 'Rok'), h('th', { class: 'n' }, 'Przychody'), h('th', { class: 'n' }, 'Wzrost r/r'), h('th', { class: 'n' }, 'Marża EBITDA'), h('th', null, 'Dowód'))),
      h('tbody', null, list.map((c) => h('tr', null,
        h('td', null, link('#/gielda/' + encodeURIComponent(c.id), c.name), c.stale ? [' ', h('span', { class: 'badge b-warn' }, 'stary raport')] : null),
        h('td', { class: 'n' }, c.year || 'n/d'), h('td', { class: 'n' }, mln(c.revenue_mln)),
        h('td', { class: 'n' }, c.growth_pct === null ? 'n/d' : (c.growth_pct > 0 ? '+' : '') + fmt(c.growth_pct) + '%'),
        h('td', { class: 'n' }, c.ebitda_margin_pct === null ? 'n/d' : fmt(c.ebitda_margin_pct) + '%'),
        h('td', null, c.status ? badge(c.status) : 'brak')))))),
    j.total > list.length ? h('p', { class: 'small' }, link('#/gielda', 'Wszystkie spółki z tej branży (' + j.total + ')')) : null);
}

export async function render({ db, arg, rerender }) {
  const byId = indexDb(db);
  let id = arg && byId[arg] ? arg : (getSelected() && byId[getSelected()] ? getSelected() : 'M75');
  if (!byId[id]) id = (db.nodes.find((n) => n.p) || db.nodes[0]).id;
  setSelected(id);
  const d = derive(db, id), s = score(db, id), n = d.node;
  const path = pathOf(db, id, byId);
  const profiled = db.nodes.filter((x) => x.p);
  const demo = isDemoNode(n);
  let stats = null, statsErr = null;
  // Dział PKD (2 cyfry) najbliższego przodka z kodem: do listy spółek giełdowych z tej branży.
  const div = (() => { for (let i = path.length - 1; i >= 0; i--) { const m = /^(\d{2})/.exec(path[i].code || ''); if (m) return m[1]; } return null; })();
  const [st, listed] = await Promise.all([
    getMarketStats(id).catch((e) => { statsErr = e; return null; }),
    div ? getListed('pkd:' + div).catch(() => null) : Promise.resolve(null)]);
  stats = st;

  const sel = h('select', { 'aria-label': 'Wybierz rynek', onChange: (e) => { location.hash = '#/rynek/' + encodeURIComponent(e.target.value); } },
    profiled.concat(n.p ? [] : [n]).map((x) => h('option', Object.assign({ value: x.id }, x.id === id ? { selected: 'selected' } : {}), x.name)));

  // co sprawdzić najpierw
  const check = [];
  if (d.size !== null && d.sizeSt !== 'ok') check.push('Wartość rynku (' + fmt(d.size) + ' mld zł): ' + (d.sizeSt === 'demo' ? 'wartość demonstracyjna, nie fakt' : d.sizeSt === 'ai' ? 'brak sprawdzonego źródła' : d.official ? 'dane Eurostatu przeliczone na złote po średnim kursie NBP; obejmują cały obrót firm z działu PKD' : 'szacunek, nie dana pierwotna') + (validLink(n.link) ? '' : ', brak linku'));
  const demoLeaders = d.leaders.slice(0, 5).filter((l) => l.status === 'demo').length;
  if (demoLeaders) check.push('Liderzy rynku: ' + demoLeaders + ' z ' + Math.min(5, d.leaders.length) + ' firm w top 5 to dane demonstracyjne, więc CR5 jest tylko ilustracją');
  d.leaders.slice(0, 5).forEach((l) => { if (l.status !== 'ok' && l.status !== 'demo') check.push('Przychód firmy ' + l.name + ' (' + fmt(l.rev) + ' mln zł): ' + (l.status === 'ai' ? 'niezweryfikowany' : 'szacunek')); });
  const warnM = plausibility('margin', d.ebitda, d.mdef), warnG = plausibility('cagr', d.cagr);
  if (warnM) check.push(warnM);
  if (warnG) check.push(warnG);
  if (s.missing.length) check.push('Brakuje danych do oceny: ' + s.missing.map((k) => MISSING_TEXT[k]).join('; '));
  const verdict = card('Wniosek dla Ciebie',
    h('p', { style: 'font-size:16px' }, conclusion(d, s)),
    h('p', { class: 'small muted' }, 'Wniosek wyliczony z danych poniżej, nie opinia. Hipotezy są oznaczone osobno.'),
    check.length ? h('div', null, h('h3', null, 'Co sprawdzić najpierw'), h('ul', { class: 'plain' }, check.slice(0, 5).map((c) => h('li', null, c)))) : null,
    h('p', { class: 'small' }, link('#/zrodla', 'Zobacz źródła i dowody')));

  const alt = Array.isArray(n.alts) && n.alts.length ? n.alts[0] : null;
  const altBar = !alt ? null : d.official
    ? note('info', 'Wartość wiodąca pochodzi z oficjalnej statystyki (' + (n.src ? n.src.name : 'Eurostat/GUS') + ', ' + n.yLatest + '). ' + (alt.demo ? 'Wcześniejsza wartość demonstracyjna: ' : 'Inne źródło podaje: ') + fmt(num(alt.v)) + ' mld zł za ' + alt.period + (alt.def ? ' (definicja: ' + alt.def + ')' : '') + '. Różnica może wynikać z definicji rynku. ', link('#/zrodla', 'Zobacz źródła'))
    : note('warn', 'Drugie źródło podaje ' + fmt(num(alt.v)) + ' mld zł (' + (alt.source || 'bez nazwy') + (alt.def ? '; inna definicja: ' + alt.def : '') + '). Flagler pokazuje obie wartości i nie wybiera jednej za Ciebie. ', link('#/zrodla', 'Zobacz źródła'));

  const kpis = h('div', { class: 'grid g4' },
    kpi('Wartość rynku w Polsce' + (n.yLatest ? ' (' + n.yLatest + ')' : ''), d.size === null ? 'n/d' : fmt(d.size) + ' mld zł', n.src && n.src.def ? n.src.def : 'Definicja wartości nie została podana.', d.sizeSt),
    kpi('Wzrost nominalny w PLN (CAGR)', d.cagr === null ? 'n/d' : fmt(d.cagr) + '%', d.cagr === null ? 'Brakuje wartości z dwóch lat.' : 'średnio rocznie, ' + d.y0 + '–' + (n.yLatest || 2025) + (d.official ? ', z rocznych danych Eurostat/GUS' : ''), d.cagrSt === null ? null : (d.cagrSt === 'demo' ? 'demo' : 'calc'), warnG ? h('div', { class: 'badge b-warn', style: 'margin-top:6px', title: warnG }, 'Nietypowa wartość') : null),
    kpi('CR5: udział pięciu największych', d.cr5 === null ? 'n/d' : fmt(d.cr5) + '%', d.structure.label + (d.coverage !== null ? ' · lista pokrywa ' + fmt(d.coverage, 0) + '% rynku' : ''), d.structSt ? 'calc' : null),
    kpi('Marża ' + d.mdef, d.ebitda === null ? 'n/d' : fmt(d.ebitda) + '%', /brutto/i.test(d.mdef) ? 'marża brutto: przychody minus koszt sprzedanych towarów i usług, jako % przychodów' : 'zysk operacyjny przed amortyzacją, jako % przychodów', d.ebSt, warnM ? h('div', { class: 'badge b-warn', style: 'margin-top:6px', title: warnM }, 'Nietypowa wartość') : null));

  const attr = card('Ocena atrakcyjności',
    s.total === null ? note('warn', 'Oceny nie liczymy, bo brakuje danych: ' + s.missing.map((k) => MISSING_TEXT[k]).join('; ') + '. Flagler nie zgaduje brakujących liczb.')
      : h('div', null, h('div', { class: 'row' }, h('div', { class: 'kpi' }, h('div', { class: 'val' }, scoreText(s) + '/100'), h('div', { class: 'sub' }, s.range && s.range.half >= 5 ? 'ocena atrakcyjności (przedział, środek ' + Math.round(s.total) + ')' : 'ocena atrakcyjności')), h('div', { class: 'kpi' }, h('div', { class: 'val' }, Math.round(s.confidence) + '/100'), h('div', { class: 'sub' }, 'pewność danych'))),
        s.range && s.range.half >= 5 ? h('p', { class: 'small muted' }, 'Pewność danych ' + Math.round(s.confidence) + '/100, więc ocena może się różnić o ±' + s.range.half + ' pkt. Zweryfikuj liczby z listy „Co sprawdzić najpierw”, a przedział się zawęzi.') : null),
    h('details', { open: open.how ? 'open' : null, onToggle: (e) => { open.how = e.target.open; } }, h('summary', null, 'Jak liczymy'),
      h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Czynnik'), h('th', { class: 'n' }, 'Waga'), h('th', { class: 'n' }, 'Wartość (0–100)'), h('th', { class: 'n' }, 'Wkład, pkt'))),
        h('tbody', null, Object.keys(WEIGHTS).map((k) => h('tr', null, h('td', null, FACTOR_LABELS[k]), h('td', { class: 'n' }, Math.round(WEIGHTS[k] * 100) + '%'), h('td', { class: 'n' }, s.factors[k] === null ? 'n/d' : fmt(s.factors[k], 0)), h('td', { class: 'n' }, s.factors[k] === null ? 'n/d' : fmt(WEIGHTS[k] * s.factors[k])))) ))),
      h('p', { class: 'small' }, h('strong', null, 'Mocne strony: '), Object.keys(s.factors).filter((k) => s.factors[k] !== null && s.factors[k] >= 70).map((k) => FACTOR_LABELS[k]).join(', ') || 'brak czynników z wartością co najmniej 70.'),
      h('p', { class: 'small' }, h('strong', null, 'Zastrzeżenia: '), [].concat(Object.keys(s.factors).filter((k) => s.factors[k] !== null && s.factors[k] <= 40).map((k) => FACTOR_LABELS[k] + ' niska'), s.missing.map((k) => 'brak: ' + FACTOR_LABELS[k]), s.confidence < 60 ? ['niska pewność danych (' + Math.round(s.confidence) + '/100)'] : []).join('; ') || 'brak.'),
      h('p', { class: 'small muted' }, 'Pewność danych to średnia punktów statusów liczb użytych do oceny: zweryfikowane 100, szacunek 60, AI niezweryfikowane 30, DEMO 0. Szerokość przedziału oceny: ±(100 − pewność) / 4 pkt. Bariery wejścia to ocena ręczna bez źródła.')));

  const top5 = d.leaders.slice(0, 5), top5sum = top5.reduce((a, x) => a + x.rev, 0), mk = d.size ? d.size * 1000 : 0;
  const colors = ['#1f4fd8', '#3d68e0', '#5f82e8', '#86a0ee', '#abbff3'];
  const structure = card('Struktura rynku', d.cr5 === null ? note('warn', d.structure.note) : [
    h('div', { class: 'stack', role: 'img', 'aria-label': 'Udział pięciu największych firm ' + fmt(d.cr5) + '%, pozostali ' + fmt(100 - d.cr5) + '%' }, top5.map((x, i) => h('span', { style: 'width:' + (100 * x.rev / mk) + '%;background:' + colors[i], title: x.name + ' ' + fmt(x.share) + '%' }))),
    h('p', { class: 'small' }, 'Pięć największych: ' + fmt(d.cr5) + '% rynku. Pozostali i nieznani: ' + fmt(100 - d.cr5) + '%. ' + d.structure.label + ' (' + d.structure.note + '). Progi: poniżej ' + THRESH.fragmented + '% rozdrobniony, ' + THRESH.fragmented + '–' + THRESH.moderate + '% umiarkowany, powyżej ' + THRESH.moderate + '% skoncentrowany.')]);

  const leaders = card('Liderzy rynku (top 10, wg przychodów w Polsce)',
    d.leaders.length === 0 ? note('warn', 'Brak firm z przychodami w tym rynku. Bez nich nie policzymy CR5 ani struktury.') : [
      h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, '# wg przychodów'), h('th', null, 'Firma'), h('th', { class: 'n' }, 'Przychód, mln zł'), h('th', { class: 'n' }, 'Udział'), h('th', { class: 'n' }, 'Wzrost firmy'), h('th', null, 'Status'))),
        h('tbody', null, d.leaders.slice(0, 10).map((l) => h('tr', null, h('td', null, l.rank), h('td', null, l.name), h('td', { class: 'n' }, fmt(l.rev, 0)), h('td', { class: 'n' }, l.share === null ? 'n/d' : fmt(l.share) + '%'), h('td', { class: 'n' }, l.g === null ? 'n/d' : fmt(l.g) + '%'), h('td', null, badge(l.status))))))),
      d.coverage !== null ? h('p', { class: 'small muted' }, 'Lista obejmuje ' + fmt(d.coverage, 0) + '% wartości rynku, więc CR5 to dolna granica, jeśli brakuje większych firm.') : null]);

  const chain = Array.isArray(n.chain) && n.chain.length ? card('Łańcuch wartości', h('p', { class: 'small muted' }, 'Zakres marży na etapie łańcucha, % (ocena, bez źródła).'),
    n.chain.map((c) => h('div', { style: 'margin:8px 0' }, h('div', { class: 'small' }, c.n + ': ' + c.lo + '–' + c.hi + '%'), h('div', { class: 'bar' }, h('i', { style: 'margin-left:' + c.lo * 2 + '%;width:' + (c.hi - c.lo) * 2 + '%' }))))) : card('Łańcuch wartości', note('info', 'Dla tego rynku nie ma jeszcze mapy łańcucha wartości.'));
  const hyp = Array.isArray(n.hyp) && n.hyp.length ? card('Hipotezy', h('p', { class: 'small muted' }, 'To hipotezy do sprawdzenia, nie fakty z danych.'), n.hyp.map((x) => h('div', { class: 'hyp' }, h('strong', null, x.kind === 'fakt' ? 'Fakt: ' : 'Hipoteza: '), x.text))) : null;

  const kidsCard = d.children.length ? card('Segmenty w środku', h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Segment'), h('th', { class: 'n' }, 'Wartość, mld zł'), h('th', null, 'Status'))), h('tbody', null, d.children.map((c) => h('tr', null, h('td', null, c.name), h('td', { class: 'n' }, c.size === null ? 'n/d' : fmt(c.size)), h('td', null, c.size === null ? '' : badge(c.status)))))))) : null;

  const steps = card('Następne kroki', h('div', { class: 'row' },
    h('button', { class: 'btn sec', type: 'button', onClick: () => { open.tab = 'konkurencja'; rerender(); } }, 'Zobacz konkurencję'),
    h('a', { class: 'btn sec', href: '#/porownanie', onClick: () => { const c = getCompare(); if (!c.includes(id)) setCompare(c.concat([id])); } }, 'Porównaj z innym rynkiem'),
    h('a', { class: 'btn sec', href: '#/zrodla' }, 'Sprawdź źródła')));

  // Zakładki zamiast jednej bardzo długiej strony.
  const statsBlocks = stats ? null : card('Wskaźniki rynku (Polska, PLN)', note('warn', 'Nie udało się wczytać wskaźników rynku: ' + (statsErr && statsErr.message ? statsErr.message : 'błąd serwera') + '. Reszta profilu działa.'));
  const TABS = [
    ['przeglad', 'Przegląd', () => [verdict, kpis, altBar, card('Wartość rynku w czasie', chart(d)), attr]],
    ['konkurencja', 'Konkurencja', () => [structure, leaders, listedCard(listed, div)]],
    ['finanse', 'Finanse i skala', () => (stats ? [statsCard(stats, parentHint(db, n, byId)), finCard(stats), realCard(n)] : [statsBlocks, realCard(n)])],
    ['technologie', 'Technologie', () => (stats ? [techCard(stats)] : [statsBlocks])],
    ['lancuch', 'Łańcuch wartości', () => [chain || card('Łańcuch wartości', note('info', 'Dla tego rynku nie opisano jeszcze łańcucha wartości.')), hyp]],
    ['segmenty', 'Segmenty', () => [kidsCard || card('Segmenty w środku', note('info', 'Ten rynek nie ma węższych segmentów w hierarchii.'))]]
  ];
  if (!TABS.some((t) => t[0] === open.tab)) open.tab = 'przeglad';
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Sekcje profilu rynku' },
    TABS.map(([k, lab]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(open.tab === k), onClick: () => { open.tab = k; rerender(); } }, lab)));
  const active = TABS.find((t) => t[0] === open.tab);
  return h('div', { 'data-title': n.name },
    h('div', { class: 'crumbs' }, path.map((p, i) => [i ? ' › ' : '', p.id === id ? p.name : link('#/mapa/' + encodeURIComponent(p.id), p.name)])),
    h('div', { class: 'pagehead' },
      h('div', null, h('span', { class: 'eyebrow' }, 'Profil rynku'), h('div', { class: 'row' }, h('h1', null, n.name), demo ? demoBadge() : null),
        h('div', { class: 'meta' }, h('span', null, 'Rynek polski'), h('span', null, 'PKD ' + n.code), d.official ? h('span', { class: 'badge b-official' }, 'dane oficjalne') : null)),
      h('label', { class: 'f', style: 'min-width:260px' }, 'Zmień rynek', sel)),
    demo ? note('warn', 'Dane tego profilu są w większości demonstracyjne (źródła oznaczone „demo”). Nie traktuj ich jako faktów.') : null,
    tabs, h('div', { role: 'tabpanel' }, active[2]()), steps);
}
