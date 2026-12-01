'use strict';
// Lista emitentów z polskimi sprawozdaniami ESEF z filings.xbrl.org (publiczny rejestr; LEI + nazwa).
const { getCached } = require('./util');
const BASE = 'https://filings.xbrl.org';

async function listPolishEntities(opts) {
  const o = opts || {};
  const filter = encodeURIComponent(JSON.stringify([{ name: 'filings.country', op: 'eq', val: 'PL' }]));
  let url = BASE + '/api/entities?filter=' + filter + '&page%5Bsize%5D=200';
  const out = []; let page = 1;
  while (url && page < 50) {
    const r = await getCached(url, 'xbrl_entities_p' + page, Object.assign({ dir: 'enrich' }, o));
    const j = JSON.parse(r.text);
    (j.data || []).forEach((d) => out.push({ lei: d.attributes.identifier, name: d.attributes.name }));
    url = j.links && j.links.next ? j.links.next : null; page++;
  }
  const seen = new Set();
  return out.filter((e) => e.lei && !seen.has(e.lei) && seen.add(e.lei));
}
module.exports = { listPolishEntities };
