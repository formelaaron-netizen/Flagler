import { h, link, note, loading, getSelected } from './ui.js';
import { getDb, getMe } from './api.js';
import { consumeRedirect } from './sb.js';

const ROUTES = [
  { re: /^\/?$/, key: 'pulpit', mod: () => import('./views/pulpit.js') },
  { re: /^\/mapa(?:\/(.+))?$/, key: 'mapa', mod: () => import('./views/mapa.js') },
  { re: /^\/rynek(?:\/(.+))?$/, key: 'rynek', mod: () => import('./views/rynek.js') },
  { re: /^\/gielda(?:\/(.+))?$/, key: 'gielda', mod: () => import('./views/gielda.js') },
  { re: /^\/zrodla$/, key: 'zrodla', mod: () => import('./views/zrodla.js') },
  { re: /^\/porownanie$/, key: 'porownanie', mod: () => import('./views/porownanie.js') },
  { re: /^\/kapital$/, key: 'kapital', mod: () => import('./views/kapital.js') },
  { re: /^\/firma$/, key: 'firma', mod: () => import('./views/firma.js') },
  { re: /^\/zapis$/, key: 'zapis', mod: () => import('./views/zapis.js') }
];
const NAV = [
  ['Twoja firma', [['firma', '#/firma', 'Moja firma']]],
  ['Odkrywaj', [['pulpit', '#/', 'Pulpit'], ['mapa', '#/mapa', 'Mapa rynków']]],
  ['Analizuj', [['rynek', null, 'Profil rynku'], ['gielda', '#/gielda', 'Spółki giełdowe'], ['porownanie', '#/porownanie', 'Porównanie'], ['kapital', '#/kapital', 'Kapitał VC']]],
  ['Zaufanie', [['zrodla', '#/zrodla', 'Źródła i dowody']]],
  ['Dostęp', [['zapis', '#/zapis', 'Lista oczekujących']]]
];
let me = null;

function renderNav(active) {
  const nav = document.getElementById('nav');
  nav.replaceChildren(
    h('a', { class: 'brand', href: '#/', 'aria-label': 'Flagler, strona główna' }, 'Flagler'),
    ...NAV.map(([t, items]) => [
      h('h3', null, t),
      ...items.map(([k, href, label]) => h('a', Object.assign({ class: 'nav', href: href || ('#/rynek/' + (getSelected() || 'M75')) }, k === active ? { 'aria-current': 'page' } : {}), label))
    ]).flat(),
    h('div', { class: 'who' }, me && me.email ? 'Zalogowano: ' + me.email : 'Dane demonstracyjne i testowe. Wersja robocza.')
  );
}

async function route() {
  const path = (location.hash || '#/').slice(1) || '/';
  const main = document.getElementById('main');
  let hit = null, m = null;
  for (const r of ROUTES) { m = path.match(r.re); if (m) { hit = r; break; } }
  renderNav(hit ? hit.key : '');
  main.replaceChildren(loading());
  if (!hit) { main.replaceChildren(h('h1', null, 'Nie ma takiej strony'), h('p', null, link('#/', 'Wróć na Pulpit'))); return; }
  try {
    const [mod, db] = await Promise.all([hit.mod(), hit.key === 'zapis' ? Promise.resolve(null) : getDb()]);
    const node = await mod.render({ db, arg: m[1] ? decodeURIComponent(m[1]) : null, rerender: route });
    main.replaceChildren(node);
    document.title = (node.dataset && node.dataset.title ? node.dataset.title + ' | ' : '') + 'Flagler';
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (e) {
    main.replaceChildren(h('h1', null, 'Nie udało się wczytać widoku'), note('err', e.message || String(e)),
      h('button', { class: 'btn', type: 'button', onClick: () => { location.reload(); } }, 'Spróbuj ponownie'));
  }
}
window.addEventListener('hashchange', route);
// Link potwierdzający konto (Supabase) wraca z tokenami we fragmencie adresu: najpierw je odbieramy.
consumeRedirect().catch(() => null).then(() => getMe()).then((u) => { me = u && u.email ? u : null; }).finally(route);
