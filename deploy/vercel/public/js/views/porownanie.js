import { h, card, badge, note, link, setSelected, getCompare, setCompare } from '../ui.js';
import { derive, score, fmt, num, indexDb, scoreText } from '../model.js';

export async function render({ db, rerender }) {
  const byId = indexDb(db);
  const ids = getCompare().filter((i) => byId[i]);
  // Lista pogrupowana wg poziomu, z kodem PKD przy nazwie (rozróżnia rynki o tej samej nazwie na różnych poziomach).
  const cands = db.nodes.filter((n) => n.p || num(n.v25) !== null).filter((n) => !ids.includes(n.id)).sort((a, b) => (num(b.v25) || 0) - (num(a.v25) || 0));
  const label = (n) => n.name + (/^[0-9A-Z]/.test(n.code) ? ' · PKD ' + n.code : '');
  const LEVELS = [['p', 'Rynki z profilem', (n) => n.p], [0, 'Sekcje PKD', (n) => !n.p && n.level === 0], [1, 'Działy PKD', (n) => !n.p && n.level === 1], [2, 'Klasy i podklasy PKD', (n) => !n.p && n.level === 2], [3, 'Nisze (poziom pomocniczy)', (n) => !n.p && n.level >= 3]];
  const sel = h('select', { 'aria-label': 'Dodaj rynek do porównania', disabled: ids.length >= 5 ? 'disabled' : null }, h('option', { value: '' }, 'Wybierz rynek...'),
    LEVELS.map(([, lab, fn]) => { const list = cands.filter(fn); return list.length ? h('optgroup', { label: lab }, list.map((n) => h('option', { value: n.id }, label(n)))) : null; }));
  const add = h('button', { class: 'btn', type: 'button', disabled: ids.length >= 5 ? 'disabled' : null, onClick: () => { if (sel.value) { setCompare(ids.concat([sel.value])); rerender(); } } }, 'Dodaj');

  const data = ids.map((id) => ({ id, d: derive(db, id), s: score(db, id) }));
  const metrics = [
    ['Wartość rynku, mld zł', (x) => x.d.size === null ? 'n/d' : fmt(x.d.size), (x) => x.d.size, 1],
    ['Wzrost nominalny w PLN, % rocznie', (x) => x.d.cagr === null ? 'n/d' : fmt(x.d.cagr), (x) => x.d.cagr, 1],
    ['CR5, %', (x) => x.d.cr5 === null ? 'n/d' : fmt(x.d.cr5), (x) => x.d.cr5, -1],
    ['Struktura', (x) => x.d.structure.label],
    ['Marża EBITDA, %', (x) => x.d.ebitda === null ? 'n/d' : fmt(x.d.ebitda), (x) => x.d.ebitda, 1],
    ['Ocena atrakcyjności (0–100)', (x) => scoreText(x.s), (x) => x.s.total, 1],
    ['Pewność danych (0–100)', (x) => fmt(x.s.confidence, 0), (x) => x.s.confidence, 1]
  ];
  const best = (m) => { if (!m[2] || data.length < 2) return null; const v = data.map((x) => m[2](x)).filter((v) => v !== null && v !== undefined); if (v.length < 2) return null; return m[3] > 0 ? Math.max.apply(null, v) : Math.min.apply(null, v); };

  const warn = data.filter((x) => x.s.total === null).map((x) => byId[x.id].name);
  return h('div', { 'data-title': 'Porównanie' },
    h('h1', null, 'Porównanie rynków'),
    h('p', { class: 'lead' }, 'Do pięciu rynków obok siebie. Wszystkie liczby dotyczą Polski, kwoty w złotych. Wybór zapisuje się na czas tej sesji przeglądarki.'),
    h('div', { class: 'row', style: 'margin-bottom:12px' }, sel, add),
    ids.length === 0 ? note('info', 'Nie wybrano jeszcze rynków. Wybierz z listy powyżej albo dodaj rynek na ', link('#/mapa', 'Mapie rynków'), '.') :
      card(null, h('div', { class: 'tbl-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', null, 'Metryka'), data.map((x) => h('th', null, h('a', { href: '#/rynek/' + encodeURIComponent(x.id), onClick: () => setSelected(x.id) }, byId[x.id].name), h('div', null, h('button', { class: 'chip', type: 'button', 'aria-label': 'Usuń z porównania: ' + byId[x.id].name, onClick: () => { setCompare(ids.filter((i) => i !== x.id)); rerender(); } }, 'Usuń')))))),
        h('tbody', null, metrics.map((m) => { const b = best(m); return h('tr', null, h('th', { scope: 'row' }, m[0]), data.map((x) => { const t = m[1](x); const win = b !== null && m[2](x) === b; return h('td', { style: win ? 'font-weight:700;color:#0b6b41' : null }, t, win ? ' ✓' : ''); })); }),
          h('tr', null, h('th', { scope: 'row' }, 'Status wartości rynku'), data.map((x) => h('td', null, x.d.size === null ? 'n/d' : badge(x.d.sizeSt)))))))),
    ids.length === 1 ? note('info', 'Dodaj jeszcze jeden rynek, żeby zobaczyć, który wypada lepiej.') : null,
    warn.length ? note('warn', 'Bez oceny atrakcyjności (brakuje danych): ' + warn.join(', ') + '. Flagler nie zgaduje brakujących liczb.') : null,
    h('p', { class: 'small muted' }, '✓ oznacza najlepszą wartość w wierszu (wyższa, a dla CR5 niższa = więcej miejsca dla nowego gracza). To porównanie, nie rekomendacja.'));
}
