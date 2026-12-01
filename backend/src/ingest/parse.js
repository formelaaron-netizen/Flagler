'use strict';
// Parser polskich e-sprawozdań finansowych (XML) w trybie tolerancyjnym.
// UWAGA: mapowanie pozycji opiera się na załączniku 1 do ustawy o rachunkowości (RZiS A..L / A..O)
// i strukturze MF (Naglowek/OkresOd, Bilans/Aktywa/KwotaA, ...), ale NIE było testowane na prawdziwych plikach MF
// (strona MF z XSD nie była dostępna z tej sesji). Każdy wynik ma więc confidence i wymaga zatwierdzenia przez człowieka.
const { parseXml, find, child } = require('./xml');

const METRICS = {
  company_revenue: ['Przychody netto ze sprzedaży (RZiS)', 'zł', 'Przychody netto ze sprzedaży produktów, towarów i materiałów, RZiS pozycja A; w PLN'],
  company_net_profit: ['Zysk (strata) netto', 'zł', 'Zysk (strata) netto z RZiS, w PLN'],
  company_ebit: ['Zysk (strata) z działalności operacyjnej', 'zł', 'Zysk (strata) z działalności operacyjnej z RZiS, w PLN; nie jest EBITDA'],
  company_assets: ['Suma bilansowa (aktywa)', 'zł', 'Suma aktywów z bilansu, w PLN'],
  company_employment: ['Średnie zatrudnienie', 'osób', 'Średnioroczne zatrudnienie wg informacji dodatkowej'],
  company_amortization: ['Amortyzacja', 'zł', 'Amortyzacja z RZiS wariantu porównawczego, w PLN']
};

function num(txt) {
  if (txt === undefined || txt === null) return null;
  const t = String(txt).replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}
// kwota bieżącego okresu: KwotaA w elemencie albo sam tekst
function amount(el) {
  if (!el) return null;
  const a = child(el, 'KwotaA');
  if (a) return num(a.text);
  return num(el.text);
}
const text = (n, name) => { const e = find(n, name); return e && e.text ? e.text : ''; };

function detectUnit(root, hint) {
  if (hint === 'tys' || hint === 'zl') return hint;
  const probe = (root.ns || '') + ' ' + root.name;
  if (/Tys/i.test(probe)) return 'tys';
  return 'zl';
}
function periodOf(from, to) {
  const y = /^(\d{4})-(\d{2})-(\d{2})/.exec(to || '');
  if (!y) return { period: null, full: false };
  const f = /^(\d{4})-01-01/.test(from || '') && /-12-31/.test(to);
  return { period: y[1], full: f && (from || '').slice(0, 4) === y[1] };
}

function parseSprawozdanie(buf, opts) {
  opts = opts || {};
  let root;
  try { root = parseXml(buf); } catch (e) { return { ok: false, error: e.message }; }
  const warnings = [];
  const unit = detectUnit(root, opts.unit);
  const mult = unit === 'tys' ? 1000 : 1;
  const ident = find(root, 'DaneIdentyfikacyjne') || root;
  const entity = {
    name: text(ident, 'NazwaFirmy') || text(root, 'NazwaFirmy') || '',
    nip: (text(ident, 'NIP') || text(root, 'NIP') || '').replace(/\D/g, ''),
    krs: (text(ident, 'KRS') || text(root, 'KRS') || '').replace(/\D/g, '')
  };
  const from = text(root, 'OkresOd'), to = text(root, 'OkresDo');
  const per = periodOf(from, to);
  if (!per.period) warnings.push('Nie znaleziono okresu sprawozdawczego (OkresOd/OkresDo)');
  else if (!per.full) warnings.push('Okres sprawozdawczy nie jest pełnym rokiem kalendarzowym: ' + from + ' - ' + to);
  if (!entity.nip && !entity.krs) warnings.push('Brak NIP i KRS w pliku: przypisz firmę ręcznie');

  const metrics = [];
  const push = (metric_id, raw, locator, conf, exactUnit) => {
    if (raw === null) return;
    const v = exactUnit ? raw : raw * mult;
    metrics.push({ metric_id, value: v, value_src: raw, unit_src: exactUnit ? 'osoby' : (unit === 'tys' ? 'tys. zł' : 'zł'),
      period: per.period, source_locator: locator, confidence: per.full ? conf : 'low' });
  };

  const porown = find(root, 'RZiSPorownawczy');
  const kalk = find(root, 'RZiSKalkulacyjny');
  const rzis = porown || kalk || find(root, 'RZiS');
  if (!rzis) warnings.push('Nie znaleziono rachunku zysków i strat (RZiS)');
  else {
    const variant = porown ? 'porównawczy' : kalk ? 'kalkulacyjny' : 'nieznany';
    const loc = (k, label) => 'RZiS (' + variant + '), poz. ' + k + ' ' + label;
    push('company_revenue', amount(child(rzis, 'A')), loc('A', 'Przychody netto ze sprzedaży'), 'medium');
    if (porown) {
      push('company_ebit', amount(child(rzis, 'F')), loc('F', 'Zysk z działalności operacyjnej'), 'medium');
      push('company_net_profit', amount(child(rzis, 'L')), loc('L', 'Zysk netto'), 'medium');
      const bi = child(child(rzis, 'B'), 'B_I');
      push('company_amortization', amount(bi), loc('B.I', 'Amortyzacja'), 'medium');
    } else if (kalk) {
      push('company_ebit', amount(child(rzis, 'I')), loc('I', 'Zysk z działalności operacyjnej'), 'low');
      push('company_net_profit', amount(child(rzis, 'O')), loc('O', 'Zysk netto'), 'low');
    } else {
      warnings.push('Wariant RZiS nieznany: wyciągnięto tylko przychody (poz. A)');
    }
  }
  const bilans = find(root, 'Bilans');
  if (bilans) push('company_assets', amount(child(bilans, 'Aktywa')), 'Bilans, Aktywa razem', 'medium');
  else warnings.push('Nie znaleziono bilansu');

  const zat = find(root, 'SredniaLiczbaZatrudnionych') || find(root, 'PrzecietneZatrudnienie');
  if (zat) { const e = num(zat.text) !== null ? num(zat.text) : amount(zat); push('company_employment', e, 'Informacja dodatkowa, średnie zatrudnienie', 'low', true); }
  else warnings.push('Brak średniego zatrudnienia w pliku (informacja dodatkowa może być w osobnym załączniku)');

  if (!metrics.length) return { ok: false, error: 'Nie rozpoznano żadnej pozycji sprawozdania', warnings, entity };
  return { ok: true, entity, period: per.period, from, to, unit, metrics, warnings };
}

function looksLikeXml(buf) { const h = buf.slice(0, 200).toString('utf8').replace(/^﻿/, '').trimStart(); return h.startsWith('<'); }
function looksLikePdf(buf) { return buf.slice(0, 5).toString('latin1') === '%PDF-'; }

module.exports = { parseSprawozdanie, looksLikeXml, looksLikePdf, METRICS };
