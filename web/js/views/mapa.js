import { h, card, demoBadge, note, setSelected, getCompare, setCompare } from '../ui.js';
import { STATUS_LABEL as STATUS_TXT } from '../model.js';
import { getMarketList } from '../api.js';
import { money } from './stats_blocks.js';
import { derive, fmt, num, GROUPS, groupOf, indexDb, pathOf, isDemoNode, nodeStatus, plausibility } from '../model.js';

const state = { q: '', grp: 'all', only: false, sortD: -1, sortK: 'v25', onlyStats: false };
// Wartość rynku i wzrost liczy model z danych oficjalnych, więc obrotu nie dublujemy osobną kolumną.
const STAT_COLS = [['firms', 'Firmy'], ['avg_revenue_per_firm_pln', 'Śr. przychód na firmę'], ['margin_proxy_pct', 'Marża operacyjna (proxy)']];

export async function render({ db, arg, rerender }) {
  const stats = {}; let cov = null, statsErr = null;
  try {
    const [l0, l1] = await Promise.all([getMarketList(0), getMarketList(1)]);
    l0.rows.concat(l1.rows).forEach((r) => { stats[r.id] = Object.assign({ firms: r.metrics.enterprises_sbs || r.metrics.entities_count || null }, r.metrics); });
    cov = { total: l1.coverage.segments_total, withData: l1.coverage.with_data, sections: l0.coverage.with_data };
  } catch (e) { statsErr = e; }
  const byId = indexDb(db);
  const cur = arg && byId[arg] ? arg : null;
  const norm = (s) => String(s || '').toLowerCase();
  const kids = (id) => db.nodes.filter((n) => (n.parent || null) === id);
  const cmp = getCompare();
  const inside = (id) => { let c = 0; db.nodes.forEach((n) => { let x = n, g = 0; while (x && g++ < 8) { if (x.parent === id) { if (n.p) c++; break; } x = byId[x.parent]; } }); return c; };

  let rows;
  const q = norm(state.q).trim();
  if (q) rows = db.nodes.filter((n) => norm(n.name + ' ' + (n.aliases || '') + ' ' + n.code).includes(q));
  else { rows = kids(cur); if (!cur && state.grp !== 'all') rows = rows.filter((n) => groupOf(db, n, byId) === state.grp); }
  if (state.only && !q) rows = rows.filter((n) => n.p || inside(n.id) > 0);
  if (state.onlyStats) rows = rows.filter((n) => stats[n.id] && Object.values(stats[n.id]).some(Boolean));
  const sval = (n) => (state.sortK === 'v25' ? num(n.v25) : state.sortK === 'cagr' ? derive(db, n.id).cagr : (stats[n.id] && stats[n.id][state.sortK] ? stats[n.id][state.sortK].value : null));
  rows = rows.slice().sort((a, b) => { const x = sval(a), y = sval(b); if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1; return state.sortD * (x - y); });
  const total = rows.length;
  rows = rows.slice(0, 60);

  const set = (o) => { Object.assign(state, o); rerender(); };
  const sortTh = (k, lab) => h('th', { class: 'n', 'aria-sort': state.sortK === k ? (state.sortD === -1 ? 'descending' : 'ascending') : 'none' }, h('button', { type: 'button', onClick: () => set({ sortK: k, sortD: state.sortK === k ? -state.sortD : -1 }) }, lab));
  const search = h('input', { type: 'search', 'aria-label': 'Szukaj rynku', placeholder: 'Szukaj, np. weterynaria, fitness, IT', value: state.q, onInput: (e) => { state.q = e.target.value; clearTimeout(render._t); render._t = setTimeout(() => { rerender(); const i = document.querySelector('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
  const crumbs = cur ? pathOf(db, cur, byId) : [];

  const trs = rows.map((n) => {
    const d = derive(db, n.id), st = nodeStatus(n), hasKids = kids(n.id).length > 0;
    const ins = inside(n.id);
    const warnG = plausibility('cagr', d.cagr);
    const cell = (m) => {
      const c = stats[n.id] && stats[n.id][m];
      if (!c) return h('td', { class: 'n', title: 'brak danych w źródle' }, h('span', { class: 'muted' }, '—'));
      const val = m === 'firms' ? fmt(c.value, 0) : money(m, c.value);
      return h('td', { class: 'n', title: 'rok ' + c.period + (c.derived ? ', obliczone' : '') }, val, c.derived ? h('sup', { 'aria-label': 'obliczone' }, ' ~') : null, h('div', { class: 'small muted' }, c.period));
    };
    return h('tr', null,
      h('td', { class: 'name' }, hasKids ? h('a', { href: '#/mapa/' + encodeURIComponent(n.id) }, n.name) : n.name, h('div', { class: 'small muted' }, 'PKD ' + n.code + (q && n.parent && byId[n.parent] ? ' · w: ' + byId[n.parent].name : ''))),
      h('td', { class: 'n' }, num(n.v25) === null ? h('span', { class: 'muted' }, '—') : [fmt(num(n.v25)) + ' mld zł', h('div', { class: 'small' }, h('span', { class: 'dot d-' + st, title: STATUS_TXT[st] || '' }), ' ', n.yLatest ? String(n.yLatest) : '', isDemoNode(n) ? [' ', demoBadge()] : null)]),
      h('td', { class: 'n' }, d.cagr === null ? h('span', { class: 'muted' }, '—') : [fmt(d.cagr) + '%', warnG ? h('span', { class: 'warn-ic', title: warnG }, ' !') : null, h('div', { class: 'small muted' }, d.y0 + '–' + n.yLatest)]),
      STAT_COLS.map(([m]) => cell(m)),
      h('td', null, n.p ? h('a', { href: '#/rynek/' + encodeURIComponent(n.id), onClick: () => setSelected(n.id) }, 'Profil') : (ins ? h('span', { class: 'small' }, ins + ' w środku') : h('span', { class: 'small muted' }, '—'))),
      h('td', null, num(n.v25) !== null || n.p ? h('input', { type: 'checkbox', 'aria-label': 'Porównaj: ' + n.name, checked: cmp.includes(n.id) ? 'checked' : null, onChange: (e) => { const c = getCompare(); if (e.target.checked) { if (c.length >= 5) { e.target.checked = false; return; } setCompare(c.concat([n.id])); } else setCompare(c.filter((x) => x !== n.id)); rerender(); } }) : null));
  });

  const el = h('div', { 'data-title': 'Mapa rynków' },
    h('h1', null, 'Mapa rynków'),
    h('p', { class: 'lead' }, 'Hierarchia polskich branż według PKD, od największych do nisz. Kwoty w mld zł, dotyczą Polski.'),
    h('div', { class: 'row', style: 'margin-bottom:12px' }, search,
      h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: state.only ? 'checked' : null, onChange: (e) => set({ only: e.target.checked }) }), ' Tylko z profilem'),
      h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: state.onlyStats ? 'checked' : null, onChange: (e) => set({ onlyStats: e.target.checked }) }), ' Tylko z wskaźnikami GUS/Eurostat'),
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.sortD === -1), onClick: () => set({ sortD: -state.sortD }) }, state.sortD === -1 ? 'Sortuj: od największych' : 'Sortuj: od najmniejszych')),
    statsErr ? note('warn', 'Nie udało się wczytać wskaźników GUS/Eurostat: ' + statsErr.message + '. Tabela pokazuje tylko dane z bazy profili.') : (cov ? note(cov.withData === 0 ? 'warn' : 'info', cov.withData === 0 ? 'Wskaźniki GUS/Eurostat (w PLN) nie są jeszcze zaimportowane. Uruchom: npm run import -- --only macro.' : 'Dane oficjalne (Eurostat/GUS, PLN, tylko Polska) dla ' + cov.withData + ' z ' + cov.total + ' działów PKD i ' + cov.sections + ' sekcji. „—” oznacza brak danych w źródle (często tajemnica statystyczna), „~” wartość obliczoną z innych danych.') : null),
    !cur && !q ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Grupa branż' }, [{ id: 'all', label: 'Wszystkie' }].concat(GROUPS).map((g) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.grp === g.id), onClick: () => set({ grp: g.id }) }, g.label))) : null,
    cur ? h('div', { class: 'crumbs' }, h('a', { href: '#/mapa' }, 'Wszystkie'), crumbs.map((c) => [' › ', c.id === cur ? c.name : h('a', { href: '#/mapa/' + encodeURIComponent(c.id) }, c.name)])) : null,
    h('p', { class: 'small muted', role: 'status' }, q ? 'Wyniki wyszukiwania: ' + total : 'Pozycji na tym poziomie: ' + total),
    total === 0 ? note('warn', 'Brak wyników. Zmień frazę, wyłącz filtr „Tylko z profilem” albo wybierz grupę „Wszystkie”.') :
      card(null, h('div', { class: 'tbl-wrap' }, h('table', { class: 'map' }, h('caption', { class: 'small muted', style: 'text-align:left;padding-bottom:6px' }, 'Wartość rynku w Polsce = obrót przedsiębiorstw z działu (Eurostat/GUS, ostatni dostępny rok), wzrost nominalny w PLN (CAGR). Kropka przy wartości to status dowodu.'),
        h('thead', null, h('tr', null, h('th', null, 'Rynek'), sortTh('v25', 'Wartość'), sortTh('cagr', 'Wzrost (CAGR)'), STAT_COLS.map(([m, lab]) => sortTh(m, lab)), h('th', null, 'Profil'), h('th', null, 'Porównaj'))),
        h('tbody', null, trs)))),
    total > 60 ? h('p', { class: 'small muted' }, 'Pokazano 60 z ' + total + '. Zawęź wyszukiwanie.') : null,
    getCompare().length ? h('p', null, h('a', { class: 'btn', href: '#/porownanie' }, 'Przejdź do porównania (' + getCompare().length + ')')) : null);
  return el;
}
