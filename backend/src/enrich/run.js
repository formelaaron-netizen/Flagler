'use strict';
// node src/enrich/run.js [--limit N] [--refresh]
const D = require('../db');
const { ensure } = require('./schema');
const { listPolishEntities } = require('./entities');
const { lookupLei } = require('./gleif');
const { lookupKrs, pkdVersion } = require('./krs');
const { assignCompany } = require('./assign');

async function enrich(db, opts) {
  const o = opts || {};
  ensure(db);
  const entities = o.entities || await listPolishEntities(o.net);
  const list = o.limit ? entities.slice(0, o.limit) : entities;
  const st = { entities: list.length, lei: 0, krs: 0, pkd: 0, assigned: 0, versionUnknown: 0, errors: [] };
  const now = new Date().toISOString();
  for (const e of list) {
    const cid = 'lei-' + e.lei;
    try {
      const g = await lookupLei(e.lei, o.net);
      if (!g) { st.errors.push(e.lei + ': brak w GLEIF'); continue; }
      st.lei++;
      db.prepare(`INSERT INTO company_identity(company_id,lei,krs,legal_name,source,fetched_at) VALUES (?,?,?,?,?,?)
        ON CONFLICT(company_id) DO UPDATE SET lei=excluded.lei, krs=COALESCE(excluded.krs,company_identity.krs), legal_name=excluded.legal_name, fetched_at=excluded.fetched_at`)
        .run(cid, e.lei, g.krs, g.legal_name || e.name, 'GLEIF (CC0)', now);
      if (!g.krs) { st.errors.push(e.lei + ': brak KRS w GLEIF (' + (g.ra || '?') + ')'); continue; }
      st.krs++;
      const k = await lookupKrs(g.krs, o.net);
      if (!k || !k.pkd.length) { st.errors.push(e.lei + ': KRS bez PKD'); continue; }
      st.pkd++;
      const ver = pkdVersion(k.last_entry_date);
      if (ver === 'PKD?') st.versionUnknown++;
      db.prepare('UPDATE company_identity SET nip=?, regon=?, last_entry_date=?, source=? WHERE company_id=?')
        .run(k.nip, k.regon, k.last_entry_date, 'GLEIF (CC0); KRS Open API (MS)', cid);
      const ins = db.prepare(`INSERT INTO company_pkd(company_id,classification_id,code,description,is_primary,source,source_url,fetched_at)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(company_id,classification_id,code) DO UPDATE SET description=excluded.description,is_primary=excluded.is_primary,fetched_at=excluded.fetched_at`);
      k.pkd.forEach((p) => ins.run(cid, ver, p.code, p.description, p.is_primary, 'KRS Open API (MS)', 'https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/' + g.krs, now));
      const prim = k.pkd.find((p) => p.is_primary);
      if (assignCompany(db, cid, ver, prim && prim.code)) st.assigned++;
    } catch (err) { st.errors.push(e.lei + ': ' + err.message); }
  }
  return st;
}
module.exports = { enrich };

if (require.main === module) {
  const a = process.argv.slice(2);
  const li = a.indexOf('--limit');
  const db = D.open();
  enrich(db, { limit: li >= 0 ? +a[li + 1] : 0, net: { refresh: a.includes('--refresh') } }).then((s) => {
    console.log(JSON.stringify(Object.assign({}, s, { errors: s.errors.length, sampleErrors: s.errors.slice(0, 8) }), null, 2));
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
