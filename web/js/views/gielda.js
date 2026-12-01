import { h, svg, card, badge, note, link, ext } from '../ui.js';
import { fmt, validLink, minStatus } from '../model.js';
import { getMe } from '../api.js';

async function get(path) {
  let res;
  try { res = await fetch(path); } catch (e) { throw new Error('Brak połączenia z serwerem. Sprawdź, czy backend działa.'); }
  let b = null; try { b = await res.json(); } catch (e) { /* brak treści */ }
  if (!res.ok) throw new Error((b && b.error) || ('Błąd serwera (' + res.status + ')'));
  return b;
}
const mln = (v) => (v === null || v === undefined ? 'n/d' : (Math.abs(v) >= 1000 ? fmt(v / 1000, 2) + ' mld zł' : fmt(v, 1) + ' mln zł'));
const pct = (v, d) => (v === null || v === undefined ? 'n/d' : fmt(v, d === undefined ? 1 : d) + '%');
const signed = (v, unit) => (v === null || v === undefined ? 'n/d' : (v > 0 ? '+' : '') + fmt(v, 1) + unit);
const lat = (n) => (n === 1 ? 'rok' : (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'lata' : 'lat'));
const f = { q: '', sort: 'revenue', group: '', year: '' };
const EMPTY = 'Dane spółek giełdowych są w trakcie importu: uruchom npm run import -- --only esef';
const CATS = ['strategia', 'M&A', 'inwestycje', 'ryzyko', 'ESG', 'wyniki'];

export async function render({ arg, rerender }) {
  return arg ? profile(arg, rerender) : list(rerender);
}

async function list(rerender) {
  const qs = new URLSearchParams({ q: f.q, sort: f.sort, segment: f.group, year: f.year });
  const j = await get('/api/listed?' + qs.toString());
  const reload = (o) => { Object.assign(f, o); rerender(); };
  const el = h('div', { 'data-title': 'Spółki giełdowe' },
    h('h1', null, 'Spółki giełdowe'),
    h('p', { class: 'lead' }, 'Wyniki spółek publicznych z raportów rocznych, w złotych. Przy każdej liczbie widać źródło i poziom pewności. Porównujesz tylko spółki giełdowe, a nie cały rynek: duże firmy bez notowań nie są tu uwzględnione.'),
    j.empty_hint ? note('info', EMPTY) : null,
    h('div', { class: 'row', style: 'margin-bottom:12px' },
      h('input', { type: 'search', 'aria-label': 'Szukaj spółki', placeholder: 'Szukaj spółki', value: f.q, onInput: (e) => { f.q = e.target.value; clearTimeout(list._t); list._t = setTimeout(() => { rerender(); setTimeout(() => { const i = document.querySelector('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 50); }, 300); } }),
      h('select', { 'aria-label': 'Sortowanie', onChange: (e) => reload({ sort: e.target.value }) },
        [['revenue', 'Sortuj: przychód'], ['margin', 'Sortuj: marża EBITDA'], ['growth', 'Sortuj: wzrost r/r'], ['name', 'Sortuj: nazwa']].map(([v, l]) => h('option', Object.assign({ value: v }, f.sort === v ? { selected: 'selected' } : {}), l))),
      j.groups.length ? h('select', { 'aria-label': 'Branża', onChange: (e) => reload({ group: e.target.value }) },
        [h('option', { value: '' }, 'Wszystkie branże')].concat(j.groups.map((g) => h('option', Object.assign({ value: g.key }, f.group === g.key ? { selected: 'selected' } : {}), g.label)))) : null,
      Array.isArray(j.years) && j.years.length > 1 ? h('select', { 'aria-label': 'Rok raportu', onChange: (e) => reload({ year: e.target.value }) },
        [h('option', { value: '' }, 'Wszystkie lata raportów')].concat(j.years.map((y) => h('option', Object.assign({ value: String(y) }, f.year === String(y) ? { selected: 'selected' } : {}), 'Tylko rok ' + y)))) : null),
    !f.year && Array.isArray(j.years) && j.years.length > 1 ? note('info', 'Lista łączy raporty z różnych lat (' + j.years[j.years.length - 1] + '–' + j.years[0] + '), bo każda spółka ma swój ostatni dostępny raport. Do rankingu wybierz jeden rok raportu.') : null,
    card(null, j.total === 0 && !j.empty_hint
      ? note('warn', 'Brak spółek dla tych filtrów. Wyczyść wyszukiwanie albo wybierz „Wszystkie branże”.')
      : j.total === 0 ? null
        : h('div', { class: 'tbl-wrap' }, h('table', null,
          h('thead', null, h('tr', null, ['Spółka', 'Branża', 'Rok', 'Przychód', 'Wzrost r/r', 'Marża EBITDA', 'Zatrudnienie', 'Przychód na pracownika', 'Dowód'].map((t, i) => h('th', { class: i >= 2 && i <= 7 ? 'n' : null }, t)))),
          h('tbody', null, j.companies.map((c) => h('tr', null,
            h('td', null, link('#/gielda/' + encodeURIComponent(c.id), c.name), c.stale ? [' ', h('span', { class: 'badge b-warn', title: 'Ostatni raport w bazie jest sprzed co najmniej dwóch lat. Spółka mogła zmienić strukturę albo zostać przejęta.' }, 'stary raport')] : null),
            h('td', null, c.industry || h('span', { class: 'muted small' }, 'nieprzypisana'), c.holding_pkd ? h('div', { class: 'small muted', title: 'PKD 70.10 / 64.20 opisuje spółkę dominującą (zarządzanie grupą), a nie branżę działalności grupy.' }, 'kod spółki holdingowej, branża grupy może być inna') : null),
            h('td', { class: 'n' }, c.year || 'n/d'),
            h('td', { class: 'n' }, mln(c.revenue_mln)),
            h('td', { class: 'n' }, signed(c.growth_pct, '%')),
            h('td', { class: 'n' }, pct(c.ebitda_margin_pct)),
            h('td', { class: 'n' }, c.employment === null ? 'n/d' : fmt(c.employment, 0)),
            h('td', { class: 'n' }, c.revenue_per_employee_tys === null ? 'n/d' : fmt(c.revenue_per_employee_tys, 0) + ' tys. zł'),
            h('td', null, c.status ? badge(c.status) : h('span', { class: 'muted small' }, 'brak')))))),
        h('p', { class: 'small muted' }, 'Pokazano ' + j.companies.length + ' z ' + j.total + ' spółek. Marża EBITDA jest obliczona (zysk operacyjny + amortyzacja) i ma status szacunku.'))));
  return el;
}

function chart(rev, mar) {
  const pts = rev.points.filter((p) => p.value !== null);
  if (!pts.length) return null;
  const W = 640, H = 240, pl = 44, pr = 44, pt = 22, pb = 34;
  const max = Math.max(...pts.map((p) => p.value)) * 1.1 || 1;
  const step = (W - pl - pr) / pts.length, bw = Math.min(56, step * 0.6);
  const mm = mar ? mar.points.filter((p) => p.value !== null) : [];
  const mmax = mm.length ? Math.max(30, ...mm.map((p) => p.value)) * 1.1 : 1;
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Przychody w mln zł i marża EBITDA w latach ' + pts[0].period + '–' + pts[pts.length - 1].period });
  [0, .5, 1].forEach((fr) => {
    const y = pt + (H - pt - pb) * (1 - fr);
    g.appendChild(svg('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: '#e1e5ec' }));
    g.appendChild(svg('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#566170' }, fmt(fr * max / 1.1, 0)));
  });
  const xs = [];
  pts.forEach((p, i) => {
    const hh = Math.max(1, p.value / max * (H - pt - pb)), x = pl + i * step + (step - bw) / 2, y = H - pb - hh;
    xs.push(x + bw / 2);
    g.appendChild(svg('rect', { x, y, width: bw, height: hh, fill: p.status === 'ok' ? '#1f4fd8' : '#7da2ff', rx: 3 }));
    g.appendChild(svg('text', { x: x + bw / 2, y: y - 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#0f1a2e' }, fmt(p.value, 0)));
    g.appendChild(svg('text', { x: x + bw / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 11, fill: '#566170' }, p.period));
  });
  const line = [];
  pts.forEach((p, i) => { const m = mm.find((q) => q.period === p.period); if (m) line.push([xs[i], pt + (H - pt - pb) * (1 - m.value / mmax), m.value]); });
  if (line.length) {
    g.appendChild(svg('polyline', { points: line.map((q) => q[0] + ',' + q[1]).join(' '), fill: 'none', stroke: '#b45309', 'stroke-width': 2 }));
    line.forEach((q) => {
      g.appendChild(svg('circle', { cx: q[0], cy: q[1], r: 3.5, fill: '#b45309' }));
      g.appendChild(svg('text', { x: q[0] + 6, y: q[1] - 6, 'font-size': 11, fill: '#7a3b05', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' }, fmt(q[2], 1) + '%'));
    });
  }
  return g;
}

async function profile(id, rerender) {
  let j;
  try { j = await get('/api/listed/' + encodeURIComponent(id)); } catch (e) {
    return h('div', null, h('h1', null, 'Nie znaleziono spółki'), note('err', e.message), h('p', null, link('#/gielda', 'Wróć do listy spółek')));
  }
  const [nj, me] = await Promise.all([get('/api/listed/' + encodeURIComponent(id) + '/notes').catch(() => ({ notes: [] })), getMe()]);
  const c = j.company, ind = j.indicators, S = j.series, peer = ind.peer || {};
  const latest = (k) => { const a = S[k] ? S[k].points.filter((p) => p.value !== null) : []; return a.length ? a[a.length - 1] : null; };
  const kpi = (label, k, render) => {
    const p = latest(k);
    return h('div', { class: 'card kpi' }, h('div', { class: 'lbl' }, label), h('div', { class: 'val' }, p ? render(p.value) : 'n/d'),
      p ? h('div', { class: 'sub' }, 'Rok ' + p.period + ' ', badge(p.status)) : h('div', { class: 'sub' }, 'brak w raportach'));
  };
  const srcs = [];
  Object.keys(S).forEach((k) => S[k].points.forEach((p) => { if (validLink(p.url) && !srcs.some((s) => s.url === p.url)) srcs.push({ url: p.url, name: p.source || p.url, period: p.period }); }));
  const canWrite = me && (me.role === 'analyst' || me.role === 'admin');
  const years = ind.years_of_data;
  const el = h('div', { 'data-title': c.name },
    h('div', { class: 'crumbs' }, link('#/gielda', 'Spółki giełdowe'), ' / ', c.name),
    h('h1', null, c.name),
    h('p', { class: 'lead' }, (c.industry ? 'Branża: ' + c.industry + '. ' : 'Branża nieprzypisana. ') + (years ? 'Lata danych: ' + years + '. ' : '') + 'Kwoty w złotych (mln i mld zł), dane z raportów rocznych spółki.'),
    h('div', { class: 'grid g4' },
      kpi('Przychody', 'company_revenue', mln), kpi('EBITDA (obliczona)', 'company_ebitda', mln),
      kpi('Marża EBITDA', 'company_ebitda_margin', (v) => pct(v)), kpi('Zysk netto', 'company_net_profit', mln),
      kpi('Zatrudnienie', 'company_employment', (v) => fmt(v, 0))),
    card('Przychody i marża po latach',
      S.company_revenue ? [chart(S.company_revenue, S.company_ebitda_margin),
        h('p', { class: 'small muted' }, 'Słupki: przychody (mln zł), ciemniejszy kolor oznacza wartość zweryfikowaną z raportu. Linia: marża EBITDA (%), wartość obliczona.')]
        : note('warn', 'Brak szeregu przychodów dla tej spółki.')),
    card('Wskaźniki',
      h('div', { class: 'grid g3' },
        h('div', null, h('div', { class: 'lbl muted small' }, 'Wzrost przychodów (CAGR)'), h('div', { class: 'val', style: 'font-size:22px;font-weight:700' }, ind.enough_years ? pct(ind.revenue_cagr_pct) : 'za mało lat danych'),
          h('div', { class: 'small muted' }, ind.enough_years && ind.revenue_cagr_span ? 'nominalny w PLN, ' + ind.revenue_cagr_span.from + '–' + ind.revenue_cagr_span.to + ' (' + ind.revenue_cagr_span.years + ' ' + lat(ind.revenue_cagr_span.years) + ')' : 'Potrzeba co najmniej 3 lat; jest ' + years + '.')),
        h('div', null, h('div', { class: 'lbl muted small' }, 'Zmiana marży EBITDA'), h('div', { style: 'font-size:22px;font-weight:700' }, ind.margin_trend_pp === null ? 'za mało lat danych' : signed(ind.margin_trend_pp, ' pkt proc.')),
          h('div', { class: 'small muted' }, ind.margin_trend_span ? ind.margin_trend_span.from + '–' + ind.margin_trend_span.to : 'Potrzeba co najmniej 3 lat marży.')),
        h('div', null, h('div', { class: 'lbl muted small' }, 'Rotacja aktywów'), h('div', { style: 'font-size:22px;font-weight:700' }, ind.asset_turnover === null ? 'n/d' : fmt(ind.asset_turnover, 2) + ' x'),
          h('div', { class: 'small muted' }, 'Przychody / suma aktywów, rok ' + (ind.year || 'n/d') + '. Wyższa wartość oznacza, że spółka mniej kapitału wiąże w aktywach.')),
        h('div', null, h('div', { class: 'lbl muted small' }, 'Przychód na pracownika'), h('div', { style: 'font-size:22px;font-weight:700' }, ind.revenue_per_employee_tys === null ? 'n/d' : fmt(ind.revenue_per_employee_tys, 0) + ' tys. zł')))),
    card('Jak wypada na tle branży',
      !peer.n ? note('warn', 'Spółka nie ma przypisanej branży albo brakuje danych, więc nie ma z kim jej porównać. Przypisanie branży robi import danych rejestrowych.')
        : [peer.enough ? null : note('warn', 'W tej grupie jest tylko ' + peer.n + ' spółka/spółek giełdowych w bazie. To za mało, żeby mediana coś mówiła.'),
          h('div', { class: 'grid g3' },
            h('div', null, h('div', { class: 'lbl muted small' }, 'Przychody: miejsce'), h('strong', null, peer.revenue_rank + ' z ' + peer.n), h('div', { class: 'small muted' }, 'mediana grupy: ' + mln(peer.revenue_median_mln))),
            h('div', null, h('div', { class: 'lbl muted small' }, 'Marża EBITDA: miejsce'), h('strong', null, peer.margin_rank ? peer.margin_rank + ' z ' + peer.margin_n : 'n/d'), h('div', { class: 'small muted' }, 'mediana grupy: ' + pct(peer.margin_median_pct))),
            h('div', null, h('div', { class: 'lbl muted small' }, 'Grupa'), h('strong', null, peer.group || 'n/d'))),
          h('p', { class: 'small muted' }, peer.note)]),
    card('Strategia i zdarzenia',
      note('info', 'Notatki poniżej to ręczne notatki analityków, a nie dane z raportu. Streszczenia strategii z raportów zarządu są planowane (wsparcie AI), jeszcze nie działają.'),
      nj.notes.length ? nj.notes.map((n) => h('div', { class: 'hyp' }, h('strong', null, n.title), ' ', h('span', { class: 'badge b-none' }, n.category),
        h('div', { class: 'small muted' }, 'Notatka analityka, nie dane z raportu' + (n.published_on ? ' · ' + n.published_on : '') + (n.author ? ' · ' + n.author : '')),
        h('p', { style: 'margin:4px 0' }, n.body), validLink(n.source_url) ? ext(n.source_url, 'Źródło notatki') : null))
        : h('p', { class: 'muted' }, 'Brak notatek dla tej spółki.'),
      canWrite ? noteForm(id, rerender) : h('p', { class: 'small muted' }, 'Dodawanie notatek wymaga konta analityka.')),
    card('Źródła',
      srcs.length ? h('ul', { class: 'plain' }, srcs.slice(0, 12).map((s) => h('li', null, ext(s.url, s.name), ' ', h('span', { class: 'small muted' }, '(okres ' + s.period + ')'))))
        : h('p', { class: 'muted' }, 'Brak linków do raportów źródłowych.'),
      h('p', { class: 'small muted' }, 'Najniższy status w danych tej spółki: ', j.status_floor ? badge(j.status_floor) : 'n/d')));
  return el;
}

function noteForm(id, rerender) {
  const msg = h('div', { role: 'status' });
  const t = h('input', { type: 'text', id: 'nt', maxlength: '200', required: 'required' });
  const b = h('textarea', { id: 'nb', rows: '4', maxlength: '5000', required: 'required', style: 'width:100%;font:inherit;padding:8px;border:1px solid #b9c1ce;border-radius:10px' });
  const cat = h('select', { id: 'nc' }, CATS.map((c) => h('option', { value: c }, c)));
  const u = h('input', { type: 'url', id: 'nu', placeholder: 'https://...' });
  const d = h('input', { type: 'text', id: 'nd', placeholder: 'RRRR-MM-DD' });
  const form = h('form', { onSubmit: async (e) => {
    e.preventDefault();
    const body = { title: t.value, body: b.value, category: cat.value };
    if (u.value) body.source_url = u.value; if (d.value) body.published_on = d.value;
    const r = await fetch('/api/listed/' + encodeURIComponent(id) + '/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { rerender(); return; }
    let m = ''; try { m = (await r.json()).error; } catch (x) { /* brak */ }
    msg.replaceChildren(note('err', m || 'Nie udało się zapisać notatki.'));
  } },
    h('h3', null, 'Dodaj notatkę analityka'),
    h('label', { class: 'f', for: 'nt' }, 'Tytuł', t), h('label', { class: 'f', for: 'nb' }, 'Treść', b),
    h('div', { class: 'row' }, h('label', { class: 'f', for: 'nc' }, 'Kategoria', cat), h('label', { class: 'f', for: 'nu' }, 'Link do źródła', u), h('label', { class: 'f', for: 'nd' }, 'Data publikacji', d)),
    msg, h('button', { class: 'btn', type: 'submit', style: 'margin-top:10px' }, 'Zapisz notatkę'));
  return form;
}
