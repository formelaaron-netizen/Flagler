'use strict';
// LEI -> numer KRS i dane rejestrowe z GLEIF (CC0). Polski rejestr: registeredAt.id = RA000484 (KRS).
const { getCached } = require('./util');
const BASE = 'https://api.gleif.org/api/v1/lei-records';

function parseGleif(text) {
  const j = JSON.parse(text);
  const rec = (j.data || [])[0];
  if (!rec) return null;
  const e = rec.attributes.entity || {};
  const ra = e.registeredAt && e.registeredAt.id;
  const as = e.registeredAs || null;
  const isKrs = ra === 'RA000484' && /^\d{1,10}$/.test(as || '');
  return {
    lei: rec.attributes.lei, legal_name: e.legalName && e.legalName.name, status: e.status,
    jurisdiction: e.jurisdiction, ra, registered_as: as,
    krs: isKrs ? String(as).padStart(10, '0') : null,
    country: e.legalAddress && e.legalAddress.country
  };
}
async function lookupLei(lei, opts) {
  const url = BASE + '?filter%5Blei%5D=' + encodeURIComponent(lei);
  const r = await getCached(url, 'gleif_' + lei, Object.assign({ dir: 'gleif' }, opts));
  return parseGleif(r.text);
}
module.exports = { parseGleif, lookupLei };
