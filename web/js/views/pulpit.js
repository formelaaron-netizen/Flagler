import { h, card, badge, demoBadge, link, setSelected, getCompare, setCompare, note } from '../ui.js';
import { derive, score, fmt, isDemoNode, num, MISSING_TEXT, statusCounts, scoreText, plural } from '../model.js';

export function conclusion(d, s) {
  if (!d || d.size === null) return 'Brak wartości rynku, więc nie wyliczymy wniosku.';
  const parts = [];
  if (d.structure.key !== 'none') parts.push('Rynek jest ' + d.structure.label.toLowerCase() + ' (pięć największych firm ma razem ' + fmt(d.cr5) + '%)');
  if (d.cagr !== null) parts.push((parts.length ? 'rośnie ' : 'Rynek rośnie ') + 'nominalnie w PLN ok. ' + fmt(d.cagr) + '% rocznie');
  let t = parts.join(' i ') + (parts.length ? '. ' : '');
  if (s && s.total !== null) t += 'Ocena atrakcyjności ' + scoreText(s) + '/100 (pewność danych ' + Math.round(s.confidence) + '/100' + (s.range && s.range.half >= 5 ? ', dlatego podajemy przedział' : '') + ').' + (s.demoInputs ? ' Ocena jest ilustracyjna: część wejść to dane DEMO.' : '');
  else if (s) t += 'Oceny atrakcyjności nie liczymy: brakuje ' + s.missing.length + ' z 4 czynników.';
  return t || 'Za mało danych na wniosek.';
}

export async function render({ db }) {
  const researched = db.nodes.filter((n) => n.p);
  const withValue = db.nodes.filter((n) => num(n.v25) !== null);
  const complete = researched.filter((n) => { const s = score(db, n.id); return s && s.total !== null; });
  const counts = statusCounts(db);

  const tile = (title, why, href, cta, onClick) => h('div', { class: 'card' }, h('h2', null, title), h('p', { class: 'muted' }, why), h('a', { class: 'btn', href, onClick }, cta));
  const first = researched[0];

  const gaps = [];
  researched.forEach((n) => {
    const d = derive(db, n.id);
    if (d.leaders.length < 5) gaps.push({ cost: 1, text: 'Rynek „' + n.name + '”: dodaj ' + (5 - d.leaders.length) + ' firm z przychodami, a policzymy strukturę rynku (CR5).' });
    if (num(n.v20) === null) gaps.push({ cost: 2, text: 'Rynek „' + n.name + '”: dodaj wartość rynku sprzed 5 lat, a policzymy wzrost.' });
    if (num(n.eb) === null) gaps.push({ cost: 3, text: 'Rynek „' + n.name + '”: brakuje marży EBITDA.' });
    if (num(n.bar) === null) gaps.push({ cost: 3, text: 'Rynek „' + n.name + '”: brakuje oceny barier wejścia (ocena ręczna).' });
  });
  gaps.sort((a, b) => a.cost - b.cost);

  const mkt = (n) => {
    const d = derive(db, n.id), s = score(db, n.id);
    return h('article', { class: 'card' },
      h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, n.name), isDemoNode(n) ? demoBadge() : (d.official ? h('span', { class: 'badge b-official', title: 'Wartość rynku z oficjalnej statystyki (Eurostat/GUS).' }, 'Dane oficjalne') : null)),
      h('p', { class: 'muted small' }, 'Polska · ' + (/^[0-9]/.test(n.code) ? 'PKD ' + n.code : 'poziom pomocniczy, bez kodu PKD')),
      h('div', { class: 'grid g3' },
        h('div', { class: 'kpi' }, h('div', { class: 'lbl' }, 'Wartość rynku'), h('div', { class: 'val' }, d.size === null ? 'n/d' : fmt(d.size) + ' mld zł'), badge(d.sizeSt)),
        h('div', { class: 'kpi' }, h('div', { class: 'lbl' }, 'Wzrost nominalny w PLN'), h('div', { class: 'val' }, d.cagr === null ? 'n/d' : fmt(d.cagr) + '%'), h('div', { class: 'sub' }, 'rocznie, ' + d.y0 + '–' + (n.yLatest || 2025))),
        h('div', { class: 'kpi' }, h('div', { class: 'lbl' }, 'Udział pięciu największych'), h('div', { class: 'val' }, d.cr5 === null ? 'n/d' : fmt(d.cr5) + '%'), h('div', { class: 'sub' }, d.structure.label))),
      h('p', null, conclusion(d, s)),
      s && s.total === null ? note('warn', 'Brakuje danych: ' + s.missing.map((k) => MISSING_TEXT[k]).join('; ')) : null,
      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '#/rynek/' + encodeURIComponent(n.id), onClick: () => setSelected(n.id) }, 'Otwórz profil'),
        h('button', { class: 'btn sec', type: 'button', onClick: (e) => { const c = getCompare(); if (!c.includes(n.id)) setCompare(c.concat([n.id])); e.target.textContent = 'Dodano do porównania'; } }, 'Dodaj do porównania')));
  };

  const el = h('div', { 'data-title': 'Pulpit' },
    h('h1', null, 'Pulpit'),
    h('p', { class: 'lead' }, 'Zacznij od pytania, na które chcesz odpowiedzieć. Wszystkie kwoty dotyczą rynku polskiego i są w złotych.'),
    note('info', 'Wartości rynku pochodzą przede wszystkim z oficjalnej statystyki (Eurostat, GUS). Liczby demonstracyjne mają plakietkę DEMO. Przy każdej wartości widzisz jej status dowodu.'),
    h('div', { class: 'grid g3' },
      tile('Wybieram rynek do wejścia', 'Przejrzyj hierarchię branż od największych do nisz.', '#/mapa', 'Otwórz mapę rynków'),
      tile('Sprawdzam konkurencję na rynku', 'Zobacz największe firmy i strukturę rynku.', first ? '#/rynek/' + first.id : '#/mapa', 'Otwórz profil rynku', () => first && setSelected(first.id)),
      tile('Porównuję rynki', 'Zestaw do pięciu rynków obok siebie.', '#/porownanie', 'Otwórz porównanie', () => { if (!getCompare().length) setCompare(researched.slice(0, 2).map((n) => n.id)); })),
    h('h2', null, 'Zbadane rynki'),
    researched.length ? h('div', { class: 'grid g2' }, researched.map(mkt)) : note('warn', 'Nie ma jeszcze zbadanych rynków. Dodaj dane w backendzie i odśwież stronę.'),
    card('Luki w danych',
      h('p', null, 'Z ' + db.nodes.length + ' pozycji hierarchii ' + withValue.length + ' ' + plural(withValue.length, 'ma', 'mają', 'ma') + ' wartość rynku (' + counts.official + ' z oficjalnej statystyki), a ' + complete.length + ' ' + plural(complete.length, 'ma', 'mają', 'ma') + ' komplet danych do oceny atrakcyjności.'),
      h('p', { class: 'small muted' }, 'Wartości rynku wg statusu: zweryfikowane ' + counts.ok + ', szacunek ' + counts.est + ', AI niezweryfikowane ' + counts.ai + ', DEMO ' + counts.demo + '. Te same liczby są w ', link('#/zrodla', 'Źródłach i dowodach'), '. Firm w bazie: ' + db.companies.length + '.'),
      gaps.length ? h('div', null, h('h3', null, 'Najtańsze kroki poprawy'), h('ul', { class: 'plain' }, gaps.slice(0, 3).map((g) => h('li', null, g.text)))) : h('p', null, 'Zbadane rynki mają komplet kluczowych danych.')),
    card('Jak czytać Flaglera',
      h('div', { class: 'grid g2' },
        h('div', null, h('p', null, badge('ok'), ' Liczba z linkiem do źródła i miejscem w dokumencie.'), h('p', null, badge('est'), ' Szacunek z podaną metodą albo źródło niepierwotne (np. przeliczenie na złote po kursie NBP).'), h('p', null, badge('ai'), ' Liczba bez sprawdzonego źródła. Traktuj jako wskazówkę.'), h('p', null, badge('calc'), ' Liczona z innych wartości, ma status najsłabszego wejścia.'), h('p', null, badge('demo'), ' Wartość demonstracyjna, nie fakt.')),
        h('dl', null,
          h('dt', null, h('strong', null, 'CAGR')), h('dd', null, 'średni roczny wzrost. U nas nominalny, w złotych.'),
          h('dt', null, h('strong', null, 'CR5')), h('dd', null, 'udział pięciu największych firm w rynku.'),
          h('dt', null, h('strong', null, 'EBITDA')), h('dd', null, 'zysk operacyjny przed amortyzacją.'),
          h('dt', null, h('strong', null, 'TAM')), h('dd', null, 'całkowita wartość rynku, który można obsłużyć.'),
          h('dt', null, h('strong', null, 'Pewność danych')), h('dd', null, 'ile punktów (0–100) dają statusy liczb użytych do oceny. Im niższa, tym szerszy przedział oceny atrakcyjności.')))),
    h('p', { class: 'small muted' }, 'Dane demonstracyjne i testowe. Wersja robocza. ', link('#/zapis', 'Zapisz się na listę oczekujących'), '.'));
  return el;
}
