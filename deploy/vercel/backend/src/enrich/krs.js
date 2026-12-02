'use strict';
// KRS Open API (MS): przedmiot działalności (PKD), NIP, REGON. Dane osób (organy, wspólnicy) są pomijane.
const { getCached } = require('./util');
const BASE = 'https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/';

const code = (p) => p.kodDzial + '.' + p.kodKlasa + '.' + p.kodPodklasa;
function parseKrs(text) {
  if (!text || !text.trim()) return null; // HTTP 204: brak aktualnego odpisu w rejestrze przedsiębiorców
  const j = JSON.parse(text);
  const od = j.odpis; if (!od) return null;
  const d = od.dane || {};
  const pod = (d.dzial1 && d.dzial1.danePodmiotu) || {};
  const prz = (d.dzial3 && d.dzial3.przedmiotDzialalnosci) || {};
  const conv = (arr, primary) => (arr || []).filter((p) => p && p.kodDzial).map((p) => ({ code: code(p), division: p.kodDzial, description: p.opis || '', is_primary: primary ? 1 : 0 }));
  const head = od.naglowekA || {};
  const toIso = (s) => (/^\d\d\.\d\d\.\d{4}$/.test(s || '') ? s.slice(6) + '-' + s.slice(3, 5) + '-' + s.slice(0, 2) : null);
  return {
    krs: head.numerKRS || null, nip: (pod.identyfikatory || {}).nip || null, regon: (pod.identyfikatory || {}).regon || null,
    legal_name: pod.nazwa || null, legal_form: pod.formaPrawna || null,
    last_entry_date: toIso(head.dataOstatniegoWpisu),
    pkd: conv(prz.przedmiotPrzewazajacejDzialalnosci, true).concat(conv(prz.przedmiotPozostalejDzialalnosci, false))
  };
}
async function lookupKrs(krs, opts) {
  const url = BASE + krs + '?rejestr=P&format=json';
  const r = await getCached(url, 'krs_' + krs, Object.assign({ dir: 'krs', delayMs: 1100 }, opts));
  return parseKrs(r.text);
}
// Wersja PKD: wpis niezmieniany od przed 2025-01-01 na pewno używa PKD 2007; inaczej wersja nieustalona.
function pkdVersion(lastEntryDate) {
  return lastEntryDate && lastEntryDate < '2025-01-01' ? 'PKD2007' : 'PKD?';
}
module.exports = { parseKrs, lookupKrs, pkdVersion };
