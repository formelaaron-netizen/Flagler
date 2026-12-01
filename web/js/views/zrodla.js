import { h, card, badge, demoBadge, note, link, ext, setSelected } from '../ui.js';
import { fmt, num, validLink, isDemoNode, nodeStatus, subStatus, statusCounts, metricLabel, plural } from '../model.js';
import { getReviewQueue } from '../api.js';

const f = { status: 'all', nolink: false, prof: false, q: '', limit: 50 };

function buildRows(db) {
  const rows = [];
  db.nodes.forEach((n) => {
    const base = { node: n, st: nodeStatus(n), link: validLink(n.link) ? n.link : '', src: n.src || null, kind: 'value' };
    if (num(n.v25) !== null) rows.push(Object.assign({ metric: 'Wartość rynku ' + (n.yLatest || 2025) + ', mld zł', val: fmt(num(n.v25)) }, base));
    if (num(n.v20) !== null) rows.push(Object.assign({ metric: 'Wartość rynku ' + (n.y0 || 2020) + ', mld zł', val: fmt(num(n.v20)) }, base, { kind: 'base' }));
    if (num(n.eb) !== null) rows.push(Object.assign({ metric: 'Marża ' + (n.mdef || 'EBITDA') + ', %', val: fmt(num(n.eb)) }, base, { kind: 'margin', st: n.ebs ? subStatus(n.ebs) : 'ai', link: n.ebs && validLink(n.ebs.link) ? n.ebs.link : '', src: null }));
    if (num(n.fcg) !== null) rows.push(Object.assign({ metric: 'Prognozowany wzrost, % rocznie', val: fmt(num(n.fcg)) }, base, { kind: 'forecast', st: n.fcs && n.fcs.demo ? 'demo' : 'fc', link: n.fcs && validLink(n.fcs.link) ? n.fcs.link : '', src: null }));
  });
  return rows;
}

export async function render({ db, rerender }) {
  let queue = null, qerr = null;
  try { queue = await getReviewQueue(); } catch (e) { qerr = e.message; }
  const all = buildRows(db);
  // Ten sam licznik co na Pulpicie: wartości rynku, po jednej na rynek.
  const counts = statusCounts(db);
  const noLink = all.filter((r) => r.kind === 'value' && !r.link).length;
  // Rozbieżność to dwa prawdziwe źródła z różnymi liczbami; zastąpiona wartość DEMO nią nie jest.
  const conflicts = db.nodes.filter((n) => Array.isArray(n.alts) && n.alts.some((a) => !a.demo));

  let rows = all.filter((r) => (f.status === 'all' || r.st === f.status) && (!f.nolink || !r.link) && (!f.prof || r.node.p));
  const q = f.q.trim().toLowerCase();
  if (q) rows = rows.filter((r) => (r.node.name + ' ' + (r.node.aliases || '')).toLowerCase().includes(q));
  const shown = rows.slice(0, f.limit);
  const set = (o) => { Object.assign(f, o, { limit: o.limit || 50 }); rerender(); };

  const qItems = queue ? queue.items.filter((i) => !/^(eu_|eu27_|fx_)/.test(i.metric_id)) : [];
  const el = h('div', { 'data-title': 'Źródła i dowody' },
    h('h1', null, 'Źródła i dowody'),
    h('p', { class: 'lead' }, 'Skąd pochodzi każda liczba i jak bardzo jej ufać. Dane dotyczą rynku polskiego. Liczba bez sprawdzonego źródła ma status „AI niezweryfikowane”, niezależnie od tego, jak wiarygodnie wygląda.'),
    h('p', { class: 'small muted' }, 'Wartości rynku wg statusu (' + counts.total + ' ' + plural(counts.total, 'rynek', 'rynki', 'rynków') + ' z wartością, w tym ' + counts.official + ' z oficjalnej statystyki). Szacunek przy danych Eurostatu oznacza przeliczenie na złote po średnim kursie NBP.'),
    h('div', { class: 'grid g5' },
      [['ok', 'Zweryfikowane'], ['est', 'Szacunek'], ['ai', 'AI · niezweryfikowane'], ['demo', 'DEMO']].map(([k, l]) => h('div', { class: 'card kpi' }, h('div', { class: 'lbl' }, l), h('div', { class: 'val' }, counts[k]), badge(k))),
      h('div', { class: 'card kpi' }, h('div', { class: 'lbl' }, 'Bez linku do źródła'), h('div', { class: 'val' }, noLink), h('div', { class: 'sub' }, 'Rynków z rozbieżnością źródeł: ' + conflicts.length))),
    card('Kolejka do weryfikacji',
      qerr ? note('err', 'Nie udało się pobrać kolejki: ' + qerr) :
        !qItems.length ? note('ok', 'Kolejka jest pusta: wszystkie wartości mają źródło.') : [
          h('p', { class: 'small muted' }, 'Wartości o statusie AI albo bez linku, rynki z profilem najpierw. Wskaźniki wyliczone z danych oficjalnych nie trafiają do kolejki: mają źródło w swoich wejściach. Jak z AI zrobić „Zweryfikowane”: dodaj link do dokumentu, wskaż miejsce w nim (tabela, strona), sprawdź liczbę i zmień status.'),
          h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Rynek'), h('th', null, 'Metryka'), h('th', null, 'Okres'), h('th', { class: 'n' }, 'Wartość'), h('th', null, 'Powód'))),
            h('tbody', null, qItems.slice(0, 15).map((i) => h('tr', null, h('td', null, h('a', { href: '#/rynek/' + encodeURIComponent(i.segment_id), onClick: () => setSelected(i.segment_id) }, i.segment_name), i.is_profiled ? h('span', { class: 'small muted' }, ' (profil)') : null), h('td', null, metricLabel(i.metric_id, i.margin_def)), h('td', null, i.period), h('td', { class: 'n' }, i.value === null ? 'n/d' : fmt(i.value, 2)), h('td', null, i.demo ? demoBadge() : badge(i.status === 'ai' ? 'ai' : 'est'), ' ', i.demo ? 'Dane demonstracyjne do zastąpienia' : i.reason)))))),
          h('p', { class: 'small muted' }, 'W kolejce łącznie: ' + queue.total + ' ' + plural(queue.total, 'pozycja', 'pozycje', 'pozycji') + ', w tym DEMO: ' + qItems.filter((i) => i.demo).length + ' (pokazano pierwsze ' + Math.min(15, qItems.length) + ').')]),
    conflicts.length ? card('Rozbieżności źródeł', h('p', { class: 'small muted' }, 'Gdy dwa źródła podają różne liczby, Flagler pokazuje obie i nie wybiera jednej za Ciebie.'),
      conflicts.map((n) => h('div', { class: 'grid g2', style: 'margin-bottom:12px' },
        h('div', { class: 'card' }, h('strong', null, n.name + ': wartość wiodąca w profilu'), h('div', { class: 'kpi' }, h('div', { class: 'val' }, fmt(num(n.v25)) + ' mld zł')), n.src ? h('p', { class: 'small' }, n.src.name + (n.src.def ? ', definicja: ' + n.src.def : '')) : null, badge(nodeStatus(n))),
        n.alts.filter((a) => !a.demo).map((a) => h('div', { class: 'card' }, h('strong', null, 'Drugie źródło'), h('div', { class: 'kpi' }, h('div', { class: 'val' }, fmt(num(a.v)) + ' mld zł')), h('p', { class: 'small' }, (a.source || '') + (a.def ? ', definicja: ' + a.def : '')), badge(a.demo ? 'demo' : (a.status || 'ai'))))))) : null,
    card('Rejestr obserwacji',
      h('div', { class: 'row', style: 'margin-bottom:12px' },
        h('input', { type: 'search', 'aria-label': 'Szukaj rynku', placeholder: 'Szukaj rynku', value: f.q, onInput: (e) => { f.q = e.target.value; clearTimeout(render._t); render._t = setTimeout(() => { rerender(); const i = document.querySelector('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } }),
        h('select', { 'aria-label': 'Status', onChange: (e) => set({ status: e.target.value }) }, [['all', 'Wszystkie statusy'], ['ok', 'Zweryfikowane'], ['est', 'Szacunek'], ['ai', 'AI niezweryfikowane'], ['demo', 'DEMO'], ['fc', 'Prognoza']].map(([v, l]) => h('option', Object.assign({ value: v }, f.status === v ? { selected: 'selected' } : {}), l))),
        h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: f.nolink ? 'checked' : null, onChange: (e) => set({ nolink: e.target.checked }) }), ' Tylko bez linku'),
        h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: f.prof ? 'checked' : null, onChange: (e) => set({ prof: e.target.checked }) }), ' Tylko rynki z profilem')),
      rows.length === 0 ? note('warn', 'Brak wyników dla tych filtrów. Zmień status, wyłącz „Tylko bez linku” albo wyczyść wyszukiwanie.') :
        h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Rynek', 'Metryka', 'Wartość', 'Źródło', 'Publikacja', 'Okres', 'Definicja', 'Status'].map((t) => h('th', null, t)))),
          h('tbody', null, shown.map((r) => h('tr', null,
            h('td', null, r.node.p ? h('a', { href: '#/rynek/' + encodeURIComponent(r.node.id), onClick: () => setSelected(r.node.id) }, r.node.name) : r.node.name, isDemoNode(r.node) ? [' ', demoBadge()] : null),
            h('td', null, r.metric), h('td', { class: 'n' }, r.val),
            h('td', null, r.src ? r.src.name : 'brak', ' ', r.link ? ext(r.link, '(link)') : h('span', { class: 'badge b-none' }, 'brak linku')),
            h('td', null, r.src ? r.src.pub || '' : ''), h('td', null, r.src ? r.src.period || '' : ''), h('td', null, r.src ? r.src.def || '' : ''),
            h('td', null, badge(r.st), r.st !== 'ok' && r.st !== 'fc' ? null : null)))))),
      rows.length > f.limit ? h('p', null, h('button', { class: 'btn sec', type: 'button', onClick: () => set({ limit: f.limit + 50 }) }, 'Pokaż więcej (' + (rows.length - f.limit) + ')')) : null,
      h('p', { class: 'small muted' }, 'Wartości liczone z innych (CAGR, udział, CR5) mają status najsłabszego wejścia. Dane rzeczywiste z GUS są w profilu rynku w sekcji „Dane rzeczywiste”.')),
    h('p', { class: 'small muted' }, 'Kontekst, nie rynek polski: porównania z innymi krajami nie są częścią tego widoku.'));
  return el;
}
