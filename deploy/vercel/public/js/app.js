import { h, link, note, loading, getSelected } from './ui.js';
import { getDb, getMe } from './api.js';
import { consumeRedirect, currentUser } from './sb.js';

const ROUTES = [
  { re: /^\/start$/, key: 'pulpit', mod: () => import('./views/pulpit.js') },
  { re: /^\/mapa(?:\/(.+))?$/, key: 'mapa', mod: () => import('./views/mapa.js') },
  { re: /^\/rynek(?:\/(.+))?$/, key: 'rynek', mod: () => import('./views/rynek.js') },
  { re: /^\/gielda(?:\/(.+))?$/, key: 'gielda', mod: () => import('./views/gielda.js') },
  { re: /^\/zrodla$/, key: 'zrodla', mod: () => import('./views/zrodla.js') },
  { re: /^\/porownanie$/, key: 'porownanie', mod: () => import('./views/porownanie.js') },
  { re: /^\/kapital$/, key: 'kapital', mod: () => import('./views/kapital.js') },
  { re: /^\/firma$/, key: 'firma', mod: () => import('./views/firma.js') },
  { re: /^\/(?:potencjal)?$/, key: 'potencjal', mod: () => import('./views/potencjal.js') },
  { re: /^\/zapis$/, key: 'zapis', mod: () => import('./views/zapis.js') }
];
// Nawigacja według zadań użytkownika (nie według źródeł danych). Ikony: proste ścieżki SVG 24×24.
const ICON = {
  firma: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4',
  potencjal: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  pulpit: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  mapa: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  rynek: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  porownanie: 'M8 3v18M16 3v18M3 8h5M16 8h5M3 16h5M16 16h5',
  gielda: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  kapital: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  zrodla: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4'
};
const NAV = [
  ['Twoja firma', [['firma', '#/firma', 'Moja firma']]],
  ['Rynki', [['potencjal', '#/potencjal', 'Mapa potencjału'], ['mapa', '#/mapa', 'Przegląd rynków'], ['rynek', null, 'Profil rynku'], ['porownanie', '#/porownanie', 'Porównanie rynków']]],
  ['Konkurencja i kapitał', [['gielda', '#/gielda', 'Spółki giełdowe'], ['kapital', '#/kapital', 'Kapitał VC']]],
  ['Zaufanie', [['zrodla', '#/zrodla', 'Źródła danych']]]
];
const GROUP_OF = {}; NAV.forEach(([g, items]) => items.forEach(([k]) => { GROUP_OF[k] = g; }));
let me = null;
let lastPath = null;

function icon(k) {
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'svg'); g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', ICON[k] || ''); g.appendChild(p); return g;
}
function renderNav(active) {
  const nav = document.getElementById('nav');
  nav.replaceChildren(
    h('a', { class: 'brand', href: '#/', 'aria-label': 'Flagler, strona główna' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, 'F'), 'Flagler', h('small', null, 'beta')),
    ...NAV.map(([t, items]) => [
      h('h3', null, t),
      ...items.map(([k, href, label]) => h('a', Object.assign({ class: 'nav', href: href || ('#/rynek/' + (getSelected() || 'M75')) }, k === active ? { 'aria-current': 'page' } : {}), icon(k), label))
    ]).flat(),
    h('div', { class: 'who' }, me && me.email ? 'Zalogowano: ' + me.email : 'Wersja beta. Część danych jest demonstracyjna i jest tak oznaczona.', h('br'), h('a', { href: '#/zapis' }, 'Lista oczekujących'))
  );
}

async function route() {
  let path = (location.hash || '#/').slice(1) || '/';
  // Strona startowa: Mapa potencjału (centralne pytanie: gdzie jest największy potencjał).
  const main = document.getElementById('main');
  let hit = null, m = null;
  for (const r of ROUTES) { m = path.match(r.re); if (m) { hit = r; break; } }
  renderNav(hit ? hit.key : '');
  // Ponowne renderowanie tej samej strony (filtry, zakładki): bez ekranu ładowania i bez przewijania na górę.
  const samePage = path === lastPath; lastPath = path;
  if (!samePage) main.replaceChildren(loading());
  if (!hit) { main.replaceChildren(h('h1', null, 'Nie ma takiej strony'), h('p', null, link('#/', 'Wróć na Pulpit'))); return; }
  try {
    const [mod, db] = await Promise.all([hit.mod(), hit.key === 'zapis' ? Promise.resolve(null) : getDb()]);
    const node = await mod.render({ db, arg: m[1] ? decodeURIComponent(m[1]) : null, rerender: route });
    // Etykieta sekcji nad tytułem (jak na landingu): "RYNKI", "TWOJA FIRMA"...
    const h1 = node.querySelector && node.querySelector('h1');
    if (h1 && GROUP_OF[hit.key] && !node.querySelector('.eyebrow')) h1.parentNode.insertBefore(h('span', { class: 'eyebrow' }, GROUP_OF[hit.key]), h1);
    main.replaceChildren(node);
    document.title = (node.dataset && node.dataset.title ? node.dataset.title + ' | ' : '') + 'Flagler';
    if (!samePage) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  } catch (e) {
    main.replaceChildren(h('h1', null, 'Nie udało się wczytać widoku'), note('err', e.message || String(e)),
      h('button', { class: 'btn', type: 'button', onClick: () => { location.reload(); } }, 'Spróbuj ponownie'));
  }
}
window.addEventListener('hashchange', route);
// Link potwierdzający konto (Supabase) wraca z tokenami we fragmencie adresu: najpierw je odbieramy.
consumeRedirect().catch(() => null).then(() => getMe()).then((u) => { me = u && u.email ? u : null; }).finally(route);
