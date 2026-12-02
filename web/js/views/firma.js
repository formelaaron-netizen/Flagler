// "Moja firma": firma użytkownika w centrum. Dane prywatne zapisywane w Supabase (RLS: widzi je tylko właściciel),
// porównywane na bieżąco z danymi publicznymi Flaglera (GUS, Eurostat, KRS, raporty spółek).
import { h, card, badge, note, link, ext, setSelected } from '../ui.js';
import { fmt, indexDb, pathOf } from '../model.js';
import * as SB from '../sb.js';
import { getMarketStats, getListed } from '../api.js';
import { compare } from '../bench.js';

const st = { companyId: null, tab: 'login', msg: null, err: null, lookup: null, adding: false, industry: null, busy: false };
const METRICS = [['revenue_pln', 'Przychody netto ze sprzedaży', 'zł'], ['net_profit_pln', 'Zysk (strata) netto', 'zł'], ['employees', 'Średnie zatrudnienie', 'osób']];
const zl = (v) => (v === null || v === undefined || isNaN(v) ? 'n/d' : Math.abs(v) >= 1e9 ? fmt(v / 1e9, 2) + ' mld zł' : Math.abs(v) >= 1e6 ? fmt(v / 1e6, 2) + ' mln zł' : fmt(v, 0) + ' zł');
const page = (...kids) => h('div', { 'data-title': 'Moja firma' }, h('h1', null, 'Moja firma'), ...kids);
const flash = () => [st.msg ? note('ok', st.msg) : null, st.err ? note('err', st.err) : null];
function done(rerender, msg, err) { st.msg = msg || null; st.err = err || null; st.busy = false; rerender(); }

export async function render({ db, rerender }) {
  if (!(await SB.enabled())) return page(note('warn', 'Konta użytkowników nie są jeszcze włączone na tym serwerze (brak konfiguracji Supabase).'));
  if (!SB.currentUser()) return authView(rerender);
  let companies;
  try { companies = await SB.rest('GET', 'user_company?select=*,user_company_industry(*),user_company_category(*),user_company_kpi(*)&order=created_at'); }
  catch (e) { if (e.auth) return authView(rerender, e.message); return page(note('err', e.message)); }
  if (!companies.length || st.adding) return onboarding(db, rerender, companies.length > 0);
  const c = companies.find((x) => x.id === st.companyId) || companies[0];
  st.companyId = c.id;
  return dashboard(db, c, companies, rerender);
}

// ---------- logowanie ----------
function authView(rerender, why) {
  const email = h('input', { type: 'email', required: true, autocomplete: 'email', 'aria-label': 'Adres e-mail', placeholder: 'adres e-mail' });
  const pass = h('input', { type: 'password', required: true, minlength: '8', autocomplete: st.tab === 'login' ? 'current-password' : 'new-password', 'aria-label': 'Hasło', placeholder: 'hasło (min. 8 znaków)' });
  const submit = async (e) => {
    e.preventDefault();
    if (pass.value.length < 8) return done(rerender, null, 'Hasło musi mieć co najmniej 8 znaków.');
    st.busy = true;
    try {
      if (st.tab === 'login') { await SB.signIn(email.value.trim(), pass.value); done(rerender, null); }
      else { const r = await SB.signUp(email.value.trim(), pass.value); st.tab = 'login'; done(rerender, r.needsConfirmation ? 'Konto założone. Kliknij link w wiadomości, którą wysłaliśmy na ' + email.value.trim() + ', żeby je potwierdzić.' : 'Konto założone.'); }
    } catch (err) { done(rerender, null, err.message); }
  };
  return page(
    h('p', { class: 'lead' }, 'Wpisz swoją firmę, a Flagler na bieżąco pokaże ją na tle branży i konkurentów: wielkość, wydajność, rentowność i dynamikę. Twoje liczby widzisz tylko Ty.'),
    why ? note('warn', why) : null, ...flash(),
    card(null,
      h('div', { class: 'chips', role: 'tablist', style: 'margin-bottom:12px' }, [['login', 'Zaloguj się'], ['register', 'Załóż konto']].map(([k, l]) => h('button', { class: 'chip', type: 'button', role: 'tab', 'aria-selected': String(st.tab === k), 'aria-pressed': String(st.tab === k), onClick: () => { st.tab = k; st.msg = st.err = null; rerender(); } }, l))),
      h('form', { class: 'stackform', onSubmit: submit },
        h('label', { class: 'f' }, 'E-mail', email), h('label', { class: 'f' }, 'Hasło', pass),
        h('button', { class: 'btn', type: 'submit', disabled: st.busy ? 'disabled' : null }, st.busy ? 'Chwila...' : st.tab === 'login' ? 'Zaloguj się' : 'Załóż konto')),
      h('p', { class: 'small muted' }, 'Dane firmy są przechowywane w UE (Supabase, Irlandia) i chronione na poziomie bazy: inni użytkownicy nie mają do nich dostępu.')));
}

// ---------- dodanie firmy ----------
function segmentSelect(db, attrs, selected) {
  const byId = indexDb(db);
  const groups = [[0, 'Sekcje PKD'], [1, 'Działy PKD'], [2, 'Klasy PKD'], [3, 'Nisze']];
  return h('select', attrs, h('option', { value: '' }, 'Wybierz branżę...'),
    groups.map(([lv, lab]) => h('optgroup', { label: lab }, db.nodes.filter((n) => (lv === 3 ? n.level >= 3 : n.level === lv)).sort((a, b) => a.name.localeCompare(b.name, 'pl'))
      .map((n) => h('option', Object.assign({ value: n.id }, selected === n.id ? { selected: 'selected' } : {}), n.name + (/^[0-9A-Z]/.test(n.code) ? ' · ' + n.code : '') + (n.parent && lv >= 2 && byId[n.parent] ? ' (' + byId[n.parent].name + ')' : ''))))));
}

async function saveCompany(row, industries) {
  const [c] = await SB.rest('POST', 'user_company', row, 'return=representation');
  const seen = new Set();
  const ind = industries.filter((x) => x.segment_id && !seen.has(x.segment_id) && seen.add(x.segment_id)).map((x) => Object.assign({ company_id: c.id }, x));
  if (ind.length) await SB.rest('POST', 'user_company_industry', ind);
  return c;
}

function onboarding(db, rerender, hasCompanies) {
  const krs = h('input', { inputmode: 'numeric', 'aria-label': 'Numer KRS', placeholder: 'np. 0000033391', value: st.lookup ? st.lookup.krs : '' });
  const find = async (e) => {
    e.preventDefault();
    const n = krs.value.replace(/\D/g, '');
    if (!n || n.length > 10) return done(rerender, null, 'Wpisz numer KRS (do 10 cyfr).');
    st.busy = true; st.err = null; rerender();
    try { const r = await fetch('/api/lookup/krs/' + n); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Błąd'); st.lookup = j; done(rerender); }
    catch (err) { st.lookup = null; done(rerender, null, err.message); }
  };
  const L = st.lookup;
  const checks = L ? L.pkd.map((p) => ({ p, box: h('input', { type: 'checkbox', checked: (p.is_primary && p.segment) ? 'checked' : null, disabled: p.segment ? null : 'disabled' }) })) : [];
  const saveKrs = async () => {
    st.busy = true; rerender();
    try {
      const nip = /^\d{10}$/.test(L.nip || '') ? L.nip : null;
      const ind = checks.filter((x) => x.box.checked).map((x) => ({ segment_id: x.p.segment.id, pkd_code: x.p.code, is_primary: x.p.is_primary, source: 'krs' }));
      const c = await saveCompany({ name: L.name, nip, krs: L.krs, regon: L.regon || null, legal_form: L.legal_form || null, source: 'krs', source_fetched_at: L.source.fetched_at }, ind);
      st.companyId = c.id; st.lookup = null; st.adding = false; done(rerender, 'Firma dodana. Wpisz jej wskaźniki, żeby zobaczyć porównanie z branżą.');
    } catch (err) { done(rerender, null, err.message); }
  };
  const name = h('input', { 'aria-label': 'Nazwa firmy', placeholder: 'nazwa firmy' });
  const nipIn = h('input', { inputmode: 'numeric', 'aria-label': 'NIP (opcjonalnie)', placeholder: 'NIP (opcjonalnie)' });
  const seg = segmentSelect(db, { 'aria-label': 'Główna branża' });
  const saveManual = async (e) => {
    e.preventDefault();
    const nip = nipIn.value.replace(/\D/g, '');
    if (!name.value.trim()) return done(rerender, null, 'Podaj nazwę firmy.');
    if (nip && nip.length !== 10) return done(rerender, null, 'NIP ma 10 cyfr.');
    if (!seg.value) return done(rerender, null, 'Wybierz główną branżę.');
    st.busy = true; rerender();
    try { const c = await saveCompany({ name: name.value.trim(), nip: nip || null, source: 'manual' }, [{ segment_id: seg.value, is_primary: true, source: 'manual' }]); st.companyId = c.id; st.adding = false; done(rerender, 'Firma dodana. Wpisz jej wskaźniki, żeby zobaczyć porównanie z branżą.'); }
    catch (err) { done(rerender, null, err.message); }
  };
  return page(
    h('p', { class: 'lead' }, 'Dodaj firmę. Spółki z KRS uzupełnimy automatycznie (nazwa, NIP, REGON, kody PKD z oficjalnego rejestru). Jednoosobowe działalności dodaj ręcznie.'),
    ...flash(),
    h('div', { class: 'grid g2' },
      card('Z rejestru KRS',
        h('form', { class: 'row', onSubmit: find }, krs, h('button', { class: 'btn', type: 'submit', disabled: st.busy ? 'disabled' : null }, st.busy ? 'Szukam...' : 'Pobierz z KRS')),
        L ? h('div', { style: 'margin-top:12px' },
          h('strong', null, L.name), h('p', { class: 'small muted' }, [L.legal_form, L.nip ? 'NIP ' + L.nip : null, L.regon ? 'REGON ' + L.regon : null, 'KRS ' + L.krs].filter(Boolean).join(' · ')),
          h('p', { class: 'small' }, 'Branże z KRS (zaznacz, które chcesz śledzić):'),
          h('ul', { class: 'plain' }, checks.map(({ p, box }) => h('li', { class: 'small' }, h('label', { class: 'row', style: 'gap:6px;flex-wrap:nowrap;align-items:flex-start' }, box,
            h('span', null, h('strong', null, p.code), p.is_primary ? ' (przeważająca)' : '', ' ', p.description, h('br'), p.segment ? h('span', { class: 'muted' }, '→ ' + p.segment.name + (p.segment.match === 'division' ? ' (dział)' : '')) : h('span', { class: 'muted' }, 'brak odpowiednika w hierarchii Flaglera')))))),
          h('p', { class: 'small muted' }, L.note, ' Źródło: ', ext(L.source.url, 'KRS Open API'), '.'),
          h('button', { class: 'btn', type: 'button', onClick: saveKrs, disabled: st.busy ? 'disabled' : null }, 'Zapisz firmę')) : null),
      card('Ręcznie',
        h('form', { class: 'stackform', onSubmit: saveManual }, h('label', { class: 'f' }, 'Nazwa', name), h('label', { class: 'f' }, 'NIP', nipIn), h('label', { class: 'f' }, 'Główna branża', seg),
          h('button', { class: 'btn', type: 'submit', disabled: st.busy ? 'disabled' : null }, 'Zapisz firmę')))),
    hasCompanies ? h('p', null, h('button', { class: 'btn sec', type: 'button', onClick: () => { st.adding = false; st.lookup = null; done(rerender); } }, 'Wróć do moich firm')) : null,
    h('p', { class: 'small muted' }, 'Zalogowano jako ' + SB.currentUser().email + '. ', h('button', { class: 'linkbtn', type: 'button', onClick: async () => { await SB.signOut(); done(rerender); } }, 'Wyloguj')));
}

// ---------- pulpit firmy ----------
// Węzeł, dla którego są wskaźniki: dział (poziom 1) albo sekcja. Klasy i nisze przechodzą do działu nadrzędnego.
function statsNode(db, segId) {
  const path = pathOf(db, segId, indexDb(db));
  const div = path.find((n) => n.level === 1) || path[0];
  return div ? div.id : segId;
}

function kpiCard(c, rerender) {
  const thisYear = new Date().getFullYear();
  const years = [thisYear - 3, thisYear - 2, thisYear - 1].map(String);
  const have = {}; (c.user_company_kpi || []).forEach((k) => { have[k.period + ':' + k.metric] = k.value; });
  const inputs = {};
  const rows = METRICS.map(([m, lab, unit]) => h('tr', null, h('th', { scope: 'row' }, lab, h('div', { class: 'small muted' }, unit)),
    years.map((y) => { const i = h('input', { type: 'number', step: m === 'employees' ? '1' : 'any', inputmode: 'decimal', 'aria-label': lab + ' ' + y, value: have[y + ':' + m] ?? '', style: 'max-width:150px' }); inputs[y + ':' + m] = i; return h('td', null, i); })));
  const save = async () => {
    st.busy = true;
    const up = [], del = [];
    Object.keys(inputs).forEach((k) => {
      const [period, metric] = k.split(':'); const raw = inputs[k].value.trim();
      if (raw === '') { if (have[k] !== undefined) del.push({ period, metric }); return; }
      const v = Number(raw.replace(',', '.'));
      if (Number.isFinite(v)) up.push({ company_id: c.id, period, metric, value: v, source: 'user' });
    });
    try {
      if (up.length) await SB.rest('POST', 'user_company_kpi?on_conflict=company_id,period,metric', up, 'resolution=merge-duplicates');
      for (const d of del) await SB.rest('DELETE', 'user_company_kpi?company_id=eq.' + c.id + '&period=eq.' + d.period + '&metric=eq.' + d.metric);
      done(rerender, 'Zapisano wskaźniki.');
    } catch (err) { done(rerender, null, err.message); }
  };
  return card('Twoje wskaźniki',
    h('p', { class: 'small muted' }, 'Wpisz wartości ze sprawozdania finansowego (rachunek zysków i strat). Definicje są takie jak w statystyce GUS, dzięki czemu porównanie z branżą jest uczciwe. Widzisz je tylko Ty.'),
    h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Wskaźnik'), years.map((y) => h('th', null, y)))), h('tbody', null, rows))),
    h('button', { class: 'btn', type: 'button', onClick: save, disabled: st.busy ? 'disabled' : null }, 'Zapisz wskaźniki'));
}

const VERDICT = { better: ['Lepiej niż branża', 'v-better'], worse: ['Słabiej niż branża', 'v-worse'], similar: ['Podobnie jak branża', 'v-similar'], info: ['Informacyjnie', 'v-info'], unknown: ['', ''] };
function fmtVal(it, v) {
  if (v === null || v === undefined || isNaN(v)) return 'n/d';
  if (it.unit === '%') return fmt(v, it.key === 'share' && Math.abs(v) < 1 ? 3 : 1) + '%';
  if (it.unit === 'mln zł') return v >= 1000 ? fmt(v / 1000, 2) + ' mld zł' : fmt(v, v < 10 ? 2 : 1) + ' mln zł';
  return fmt(v, 0) + ' ' + it.unit;
}
// Skala pozycji: znacznik branży i Twojej firmy na wspólnej osi (od min(0, wartości) do max * 1,15).
function scale(it) {
  if (it.branch === null || it.branch === undefined || it.you === null) return null;
  const lo = Math.min(0, it.you, it.branch), hi = Math.max(it.you, it.branch) * 1.15 || 1;
  const pos = (v) => (100 * (v - lo) / (hi - lo)).toFixed(2) + '%';
  const a = Math.min(it.you, it.branch), b = Math.max(it.you, it.branch);
  return h('div', { class: 'scale', role: 'img', 'aria-label': 'Twoja firma ' + fmtVal(it, it.you) + ', branża ' + fmtVal(it, it.branch) },
    h('span', { class: 'track' }), h('span', { class: 'fill', style: 'left:' + pos(a) + ';width:calc(' + pos(b) + ' - ' + pos(a) + ')' }),
    h('span', { class: 'mk them', style: 'left:' + pos(it.branch), title: 'Branża: ' + fmtVal(it, it.branch) }),
    h('span', { class: 'mk you', style: 'left:' + pos(it.you), title: 'Twoja firma: ' + fmtVal(it, it.you) }));
}
function benchCard(res, segName) {
  if (!res.year) return card('Na tle branży', h('div', { class: 'empty' }, h('strong', null, 'Wpisz przychody za ostatni rok'), 'Najlepiej także zysk netto i zatrudnienie. Pokażemy, jak Twoja firma wypada na tle branży: wielkość, wydajność, rentowność i dynamikę.'));
  if (!res.items.length) return card('Na tle branży', note('warn', 'Dla branży „' + segName + '” nie ma jeszcze danych porównawczych. Wybierz dział PKD wyżej w hierarchii.'));
  const counts = { better: 0, worse: 0, similar: 0 };
  res.items.forEach((it) => { if (counts[it.verdict] !== undefined) counts[it.verdict]++; });
  return h('section', { class: 'card' },
    h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:6px' },
      h('h2', { style: 'margin:0' }, 'Na tle branży: ' + segName),
      h('div', { class: 'row small' }, counts.better ? h('span', { class: 'verdict v-better' }, counts.better + ' lepiej') : null, counts.similar ? h('span', { class: 'verdict v-similar' }, counts.similar + ' podobnie') : null, counts.worse ? h('span', { class: 'verdict v-worse' }, counts.worse + ' słabiej') : null)),
    h('p', { class: 'small muted', style: 'margin:0 0 4px' }, 'Twoje dane za ' + res.year + '. Niebieski znacznik to Twoja firma, szary to branża. Porównujemy tylko wskaźniki o zgodnych definicjach.'),
    res.items.map((it) => {
      const [vlab, vcls] = VERDICT[it.verdict] || ['', ''];
      const bm = it.branchMeta || {};
      const extra = it.key === 'size' && it.ratio ? 'Przychody ' + fmt(it.ratio, it.ratio < 10 ? 1 : 0) + '× ' + (it.ratio >= 1 ? 'wyższe' : 'niższe') + ' niż przeciętnej firmy.'
        : it.key === 'share' && it.extra ? 'Obrót całej branży: ' + fmtVal({ unit: 'mln zł' }, it.extra.turnover_mln) + ' (' + bm.period + ').' : null;
      return h('div', { class: 'cmp' },
        h('div', { class: 'name' }, it.label, h('span', { class: 'small muted' }, it.note)),
        h('div', null,
          h('div', { class: 'vals' },
            h('div', null, h('span', { class: 'cap' }, 'Ty · ' + it.youPeriod), h('span', { class: 'you' }, fmtVal(it, it.you))),
            it.branch !== null ? h('div', null, h('span', { class: 'cap' }, 'Branża · ' + (bm.period || '')), h('span', { class: 'them' }, fmtVal(it, it.branch))) : null),
          scale(it),
          extra ? h('div', { class: 'small muted', style: 'margin-top:4px' }, extra) : null,
          h('div', { class: 'small', style: 'margin-top:6px' }, badge(bm.status || 'est'), bm.inherited ? h('span', { class: 'muted' }, ' dotyczy: ' + bm.inherited + ' ') : ' ', bm.url ? ext(bm.url, 'źródło') : null)),
        vlab ? h('span', { class: 'verdict ' + vcls }, vlab) : h('span'));
    }));
}

function peersCard(listed, c, Y, div) {
  if (!listed || !listed.companies || !listed.companies.length) return card('Firmy do porównania', note('info', 'Brak spółek giełdowych z tego działu PKD. Prywatnych konkurentów dodamy, gdy podłączymy sprawozdania z KRS.'));
  const yrs = Object.keys(Y).filter((y) => Y[y].revenue_pln > 0).sort(); const ly = yrs[yrs.length - 1];
  const myRev = ly ? Y[ly].revenue_pln / 1e6 : null, prevRev = ly && Y[String(+ly - 1)] ? Y[String(+ly - 1)].revenue_pln / 1e6 : null;
  const mln = (v) => (v === null || v === undefined ? 'n/d' : v >= 1000 ? fmt(v / 1000, 2) + ' mld zł' : fmt(v, v < 10 ? 2 : 0) + ' mln zł');
  const list = listed.companies.filter((x) => x.revenue_mln !== null).slice(0, 10);
  return card('Firmy do porównania: spółki giełdowe z działu PKD ' + div,
    h('div', { class: 'tbl-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['Firma', 'Rok', 'Przychody', 'Wzrost r/r', 'Marża EBITDA', 'Dowód'].map((t, i) => h('th', { class: i && i < 5 ? 'n' : null }, t)))),
      h('tbody', null,
        h('tr', { class: 'hl' }, h('td', null, h('strong', null, c.name), ' (Ty)'), h('td', { class: 'n' }, ly || 'n/d'), h('td', { class: 'n' }, mln(myRev)), h('td', { class: 'n' }, myRev && prevRev ? (myRev >= prevRev ? '+' : '') + fmt(100 * (myRev / prevRev - 1)) + '%' : 'n/d'), h('td', { class: 'n' }, 'n/d'), h('td', null, h('span', { class: 'badge b-user' }, 'Twoje dane'))),
        list.map((x) => h('tr', null, h('td', null, link('#/gielda/' + encodeURIComponent(x.id), x.name), x.stale ? [' ', h('span', { class: 'badge b-warn' }, 'stary raport')] : null), h('td', { class: 'n' }, x.year || 'n/d'), h('td', { class: 'n' }, mln(x.revenue_mln)),
          h('td', { class: 'n' }, x.growth_pct === null ? 'n/d' : (x.growth_pct > 0 ? '+' : '') + fmt(x.growth_pct) + '%'), h('td', { class: 'n' }, x.ebitda_margin_pct === null ? 'n/d' : fmt(x.ebitda_margin_pct) + '%'), h('td', null, x.status ? badge(x.status) : 'brak')))))),
    h('p', { class: 'small muted' }, 'Spółki giełdowe raportują przychody skonsolidowane grup (często także zagraniczne i z innych branż). Traktuj je jako punkt odniesienia skali, nie jako bezpośrednich konkurentów.'));
}

function industriesCard(db, c, rerender) {
  const byId = indexDb(db);
  const add = segmentSelect(db, { 'aria-label': 'Dodaj branżę' });
  const ind = (c.user_company_industry || []).slice().sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
  const act = async (fn, msg) => { try { await fn(); done(rerender, msg); } catch (e) { done(rerender, null, e.message); } };
  return card('Branże firmy',
    ind.length ? h('ul', { class: 'plain' }, ind.map((i) => h('li', { class: 'row', style: 'justify-content:space-between' },
      h('span', null, i.is_primary ? '★ ' : '', link('#/rynek/' + encodeURIComponent(i.segment_id), (byId[i.segment_id] || {}).name || i.segment_id), i.pkd_code ? h('span', { class: 'small muted' }, ' · PKD ' + i.pkd_code) : null, i.source === 'krs' ? h('span', { class: 'small muted' }, ' · z KRS') : null),
      h('span', null,
        !i.is_primary ? h('button', { class: 'linkbtn', type: 'button', onClick: () => act(async () => { await SB.rest('PATCH', 'user_company_industry?company_id=eq.' + c.id, { is_primary: false }); await SB.rest('PATCH', 'user_company_industry?company_id=eq.' + c.id + '&segment_id=eq.' + encodeURIComponent(i.segment_id), { is_primary: true }); st.industry = i.segment_id; }, 'Zmieniono główną branżę.') }, 'ustaw jako główną') : null, ' ',
        h('button', { class: 'linkbtn', type: 'button', onClick: () => act(() => SB.rest('DELETE', 'user_company_industry?company_id=eq.' + c.id + '&segment_id=eq.' + encodeURIComponent(i.segment_id)), 'Usunięto branżę.') }, 'usuń'))))) : note('info', 'Dodaj co najmniej jedną branżę.'),
    h('div', { class: 'row' }, add, h('button', { class: 'btn sec', type: 'button', onClick: () => { if (add.value) act(() => SB.rest('POST', 'user_company_industry', { company_id: c.id, segment_id: add.value, is_primary: !ind.length, source: 'manual' }), 'Dodano branżę.'); } }, 'Dodaj')));
}

function categoriesCard(db, c, rerender) {
  const name = h('input', { 'aria-label': 'Nazwa kategorii', placeholder: 'np. karma dla psów premium' });
  const share = h('input', { type: 'number', min: '0', max: '100', 'aria-label': 'Udział w przychodach, %', placeholder: '% przychodów', style: 'max-width:150px' });
  const seg = segmentSelect(db, { 'aria-label': 'Branża kategorii (opcjonalnie)' });
  const cats = c.user_company_category || [];
  const byId = indexDb(db);
  const add = async (e) => {
    e.preventDefault();
    if (!name.value.trim()) return done(rerender, null, 'Podaj nazwę kategorii.');
    const s = share.value === '' ? null : Number(share.value);
    try { await SB.rest('POST', 'user_company_category', { company_id: c.id, name: name.value.trim(), segment_id: seg.value || null, revenue_share_pct: s }); done(rerender, 'Dodano kategorię.'); } catch (err) { done(rerender, null, err.message); }
  };
  return card('Kategorie produktowe',
    h('p', { class: 'small muted' }, 'Twoje linie produktów lub usług. Na ich podstawie Flagler będzie zbierał dane o kategoriach (ceny, oferta, popyt, napływ kapitału) i pokazywał zmiany.'),
    cats.length ? h('ul', { class: 'plain' }, cats.map((k) => h('li', { class: 'row', style: 'justify-content:space-between' },
      h('span', null, h('strong', null, k.name), k.revenue_share_pct !== null ? ' · ' + fmt(k.revenue_share_pct, 0) + '% przychodów' : '', k.segment_id && byId[k.segment_id] ? h('span', { class: 'small muted' }, ' · ' + byId[k.segment_id].name) : null),
      h('button', { class: 'linkbtn', type: 'button', onClick: async () => { try { await SB.rest('DELETE', 'user_company_category?id=eq.' + k.id); done(rerender, 'Usunięto kategorię.'); } catch (e) { done(rerender, null, e.message); } } }, 'usuń')))) : null,
    h('form', { class: 'row', onSubmit: add }, name, share, seg, h('button', { class: 'btn sec', type: 'submit' }, 'Dodaj kategorię')),
    note('info', 'Dane rynkowe dla kategorii (ceny i oferta w sieci, trendy wyszukiwań) są w budowie. Kategorie, które dodasz teraz, zostaną nimi objęte automatycznie.'));
}

async function dashboard(db, c, companies, rerender) {
  const byId = indexDb(db);
  const ind = (c.user_company_industry || []);
  const primary = ind.find((i) => i.is_primary) || ind[0];
  const chosen = st.industry && ind.some((i) => i.segment_id === st.industry) ? st.industry : primary && primary.segment_id;
  const node = chosen ? statsNode(db, chosen) : null;
  const divCode = node && byId[node] && /^\d{2}$/.test(byId[node].code) ? byId[node].code : null;
  const [stats, listed] = await Promise.all([node ? getMarketStats(node).catch(() => null) : null, divCode ? getListed('pkd:' + divCode).catch(() => null) : null]);
  const Y = {}; (c.user_company_kpi || []).forEach((k) => { (Y[k.period] = Y[k.period] || {})[k.metric] = Number(k.value); });
  const res = compare(c.user_company_kpi || [], stats);
  const switcher = companies.length > 1 ? h('select', { 'aria-label': 'Wybierz firmę', onChange: (e) => { st.companyId = e.target.value; st.industry = null; done(rerender); } }, companies.map((x) => h('option', Object.assign({ value: x.id }, x.id === c.id ? { selected: 'selected' } : {}), x.name))) : null;
  return h('div', { 'data-title': c.name },
    h('div', { class: 'row', style: 'justify-content:space-between' },
      h('div', { class: 'row' }, switcher, h('button', { class: 'btn sec', type: 'button', onClick: () => { st.adding = true; done(rerender); } }, '+ Dodaj firmę')),
      h('span', { class: 'small muted' }, SB.currentUser().email, ' · ', h('button', { class: 'linkbtn', type: 'button', onClick: async () => { await SB.signOut(); done(rerender); } }, 'Wyloguj'))),
    h('div', { class: 'pagehead', style: 'margin-top:14px' }, h('div', null,
      h('span', { class: 'eyebrow' }, 'Twoja firma'),
      h('h1', null, c.name),
      h('div', { class: 'meta' }, [c.legal_form, c.nip ? 'NIP ' + c.nip : null, c.krs ? 'KRS ' + c.krs : null].filter(Boolean).map((x) => h('span', null, x)),
        c.source === 'krs' ? h('span', { class: 'badge b-ok', title: 'Dane rejestrowe pobrane z KRS Open API' }, 'dane z KRS') : h('span', null, 'dodana ręcznie')))),
    ...flash(),
    ind.length > 1 ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Branża do porównania' }, ind.map((i) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(i.segment_id === chosen), onClick: () => { st.industry = i.segment_id; done(rerender); } }, (byId[i.segment_id] || {}).name || i.segment_id))) : null,
    benchCard(res, node && byId[node] ? byId[node].name : 'branża'),
    kpiCard(c, rerender),
    node ? peersCard(listed, c, Y, divCode || '') : null,
    h('div', { class: 'grid g2' }, industriesCard(db, c, rerender), categoriesCard(db, c, rerender)),
    node ? h('p', null, link('#/rynek/' + encodeURIComponent(node), 'Pełny profil branży: ' + byId[node].name, { onClick: () => setSelected(node) })) : null,
    h('details', null, h('summary', { class: 'small' }, 'Usuń firmę'),
      h('p', { class: 'small' }, 'Usunięcie jest trwałe i obejmuje wpisane wskaźniki, branże i kategorie.'),
      h('button', { class: 'btn sec', type: 'button', onClick: async () => { if (!confirm('Usunąć firmę „' + c.name + '” i wszystkie jej dane?')) return; try { await SB.rest('DELETE', 'user_company?id=eq.' + c.id); st.companyId = null; done(rerender, 'Firma usunięta.'); } catch (e) { done(rerender, null, e.message); } } }, 'Usuń firmę na stałe')));
}
