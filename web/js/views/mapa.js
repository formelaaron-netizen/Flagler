import { h, card, badge, demoBadge, note, setSelected, getCompare, setCompare } from '../ui.js';
import { getMarketList } from '../api.js';
import { money } from './stats_blocks.js';
import { derive, fmt, eff, num, GROUPS, groupOf, indexDb, pathOf, isDemoNode } from '../model.js';

const state = { q: '', grp: 'all', only: false, sortD: -1, sortK: 'v25', onlyStats: false };
const STAT_COLS = [['entities_count', 'Podmioty'], ['turnover_pln', 'Obrót (GUS/Eurostat)'], ['avg_revenue_per_firm_pln', 'Śr. przychód na firmę'], ['margin_proxy_pct', 'Marża (proxy)']];

export async function render({ db, arg, rerender }) {
  const stats = {}; let cov = null, statsErr = null;
  try {
    const [l0, l1] = await Promise.all([getMarketList(0), getMarketList(1)]);
    l0.rows.concat(l1.rows).forEach((r) => { stats[r.id] = r.metrics; });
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
  const sval = (n) => (state.sortK === 'v25' ? num(n.v25) : (stats[n.id] && stats[n.id][state.sortK] ? stats[n.id][state.sortK].value : null));
  rows = rows.slice().sort((a, b) => { const x = sval(a), y = sval(b); if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1; return state.sortD * (x - y); });
  const total = rows.length;
  rows = rows.slice(0, 60);

  const set = (o) => { Object.assign(state, o); rerender(); };
  const search = h('input', { type: 'search', 'aria-label': 'Szukaj rynku', placeholder: 'Szukaj, np. weterynaria, fitness, IT', value: state.q, onInput: (e) => { state.q = e.target.value; clearTimeout(render._t); render._t = setTimeout(() => { rerender(); const i = document.querySelector('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
  const crumbs = cur ? pathOf(db, cur, byId) : [];

  const trs = rows.map((n) => {
    const d = derive(db, n.id), st = eff(n.status, n.link), hasKids = kids(n.id).length > 0;
    const ins = inside(n.id);
    return h('tr', null,
      h('td', null, hasKids ? h('a', { href: '#/mapa/' + encodeURIComponent(n.id) }, n.name) : n.name, h('div', { class: 'small muted' }, 'PKD ' + n.code + (q && n.parent && byId[n.parent] ? ' · w: ' + byId[n.parent].name : ''))),
      h('td', { class: 'n' }, num(n.v25) === null ? 'n/d' : fmt(num(n.v25)) + ' mld zł'),
      h('td', { class: 'n' }, d.cagr === null ? 'n/d' : fmt(d.cagr) + '%'),
      STAT_COLS.map(([m]) => { const c = stats[n.id] && stats[n.id][m]; return h('td', { class: 'n', title: c ? 'rok ' + c.period + (c.derived ? ', obliczone' : '') : 'brak danych w źródle' }, c ? [money(m, c.value), c.derived ? h('sup', { 'aria-label': 'obliczone' }, ' ~') : null, h('div', { class: 'small muted' }, c.period)] : h('span', { class: 'muted' }, 'brak')); }),
      h('td', null, num(n.v25) === null ? h('span', { class: 'badge b-none' }, 'brak') : [badge(st), ' ', isDemoNode(n) ? demoBadge() : null]),
      h('td', null, n.p ? h('a', { href: '#/rynek/' + encodeURIComponent(n.id), onClick: () => setSelected(n.id) }, 'Otwórz profil') : (ins ? h('span', { class: 'small' }, ins + ' z profilem w środku') : h('span', { class: 'small muted' }, 'brak profilu'))),
      h('td', null, n.p ? h('input', { type: 'checkbox', 'aria-label': 'Porównaj: ' + n.name, checked: cmp.includes(n.id) ? 'checked' : null, onChange: (e) => { const c = getCompare(); if (e.target.checked) { if (c.length >= 5) { e.target.checked = false; return; } setCompare(c.concat([n.id])); } else setCompare(c.filter((x) => x !== n.id)); rerender(); } }) : null));
  });

  const el = h('div', { 'data-title': 'Mapa rynków' },
    h('h1', null, 'Mapa rynków'),
    h('p', { class: 'lead' }, 'Hierarchia polskich branż według PKD, od największych do nisz. Kwoty w mld zł, dotyczą Polski.'),
    h('div', { class: 'row', style: 'margin-bottom:12px' }, search,
      h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: state.only ? 'checked' : null, onChange: (e) => set({ only: e.target.checked }) }), ' Tylko z profilem'),
      h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: state.onlyStats ? 'checked' : null, onChange: (e) => set({ onlyStats: e.target.checked }) }), ' Tylko z wskaźnikami GUS/Eurostat'),
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.sortD === -1), onClick: () => set({ sortD: -state.sortD }) }, state.sortD === -1 ? 'Sortuj: od największych' : 'Sortuj: od najmniejszych')),
    statsErr ? note('warn', 'Nie udało się wczytać wskaźników GUS/Eurostat: ' + statsErr.message + '. Tabela pokazuje tylko dane z bazy profili.') : (cov ? note(cov.withData === 0 ? 'warn' : 'info', cov.withData === 0 ? 'Wskaźniki GUS/Eurostat (w PLN) nie są jeszcze zaimportowane. Uruchom: npm run import -- --only macro.' : 'Wskaźniki GUS/Eurostat (PLN, tylko Polska) dostępne dla ' + cov.withData + ' z ' + cov.total + ' działów PKD i ' + cov.sections + ' sekcji. Pozostałe pokazują „brak”. „~” oznacza wartość obliczoną z innych danych.') : null),
    !cur && !q ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Grupa branż' }, [{ id: 'all', label: 'Wszystkie' }].concat(GROUPS).map((g) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.grp === g.id), onClick: () => set({ grp: g.id }) }, g.label))) : null,
    cur ? h('div', { class: 'crumbs' }, h('a', { href: '#/mapa' }, 'Wszystkie'), crumbs.map((c) => [' › ', c.id === cur ? c.name : h('a', { href: '#/mapa/' + encodeURIComponent(c.id) }, c.name)])) : null,
    h('p', { class: 'small muted', role: 'status' }, q ? 'Wyniki wyszukiwania: ' + total : 'Pozycji na tym poziomie: ' + total),
    total === 0 ? note('warn', 'Brak wyników. Zmień frazę, wyłącz filtr „Tylko z profilem” albo wybierz grupę „Wszystkie”.') :
      card(null, h('div', { class: 'tbl-wrap' }, h('table', null, h('caption', { class: 'small muted', style: 'text-align:left;padding-bottom:6px' }, 'Wartość rynku w Polsce (ostatni dostępny rok), wzrost nominalny w PLN'),
        h('thead', null, h('tr', null, h('th', null, 'Rynek'), h('th', { class: 'n', 'aria-sort': state.sortK === 'v25' ? (state.sortD === -1 ? 'descending' : 'ascending') : 'none' }, h('button', { type: 'button', onClick: () => set({ sortK: 'v25', sortD: state.sortK === 'v25' ? -state.sortD : -1 }) }, 'Wartość')), h('th', { class: 'n' }, 'Wzrost'), STAT_COLS.map(([m, lab]) => h('th', { class: 'n', 'aria-sort': state.sortK === m ? (state.sortD === -1 ? 'descending' : 'ascending') : 'none' }, h('button', { type: 'button', onClick: () => set({ sortK: m, sortD: state.sortK === m ? -state.sortD : -1 }) }, lab))), h('th', null, 'Status'), h('th', null, 'Profil'), h('th', null, 'Porównaj'))),
        h('tbody', null, trs)))),
    total > 60 ? h('p', { class: 'small muted' }, 'Pokazano 60 z ' + total + '. Zawęź wyszukiwanie.') : null,
    getCompare().length ? h('p', null, h('a', { class: 'btn', href: '#/porownanie' }, 'Przejdź do porównania (' + getCompare().length + ')')) : null);
  return el;
}
