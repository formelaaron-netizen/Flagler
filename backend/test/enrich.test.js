const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
const D = require('../src/db');
const { ensure } = require('../src/enrich/schema');
const { parseGleif } = require('../src/enrich/gleif');
const { parseKrs, pkdVersion } = require('../src/enrich/krs');
const { findSegment, assignCompany } = require('../src/enrich/assign');
const { enrich } = require('../src/enrich/run');
const fx = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', 'enrich', n), 'utf8');

test('GLEIF: polski KRS rozpoznany, inny rejestr nie', () => {
  const g = parseGleif(fx('gleif_pl.json'));
  assert.equal(g.krs, '0000123456');
  assert.equal(parseGleif(fx('gleif_foreign.json')).krs, null);
});
test('KRS: PKD, NIP, REGON; osoby pominięte', () => {
  const k = parseKrs(fx('krs_old.json'));
  assert.equal(k.pkd[0].code, '75.00.Z'); assert.equal(k.pkd[0].is_primary, 1);
  assert.equal(k.pkd[1].code, '62.01.Z');
  assert.equal(k.nip, '5260001246'); assert.equal(k.last_entry_date, '2023-03-15');
  assert.ok(!JSON.stringify(k).includes('NIE-ZAPISUJ'));
});
test('wersja PKD ustalana tylko dla wpisów sprzed 2025', () => {
  assert.equal(pkdVersion('2023-03-15'), 'PKD2007');
  assert.equal(pkdVersion('2026-02-10'), 'PKD?');
  assert.equal(pkdVersion(null), 'PKD?');
});
function mkdb() {
  const db = D.open(':memory:');
  db.exec("INSERT INTO classification(id,name) VALUES ('PKD2007','x'); INSERT INTO segment(id,name,level) VALUES ('M75','Wet',1),('J62','IT',1),('J6201','Oprog',2);" +
    "INSERT INTO segment_code_binding(segment_id,classification_id,code) VALUES ('M75','PKD2007','75'),('J62','PKD2007','62'),('J6201','PKD2007','62.01.Z');");
  ensure(db); return db;
}
test('przypisanie: klasa przed działem, niepewna wersja nie przypisuje', () => {
  const db = mkdb();
  assert.equal(findSegment(db, 'PKD2007', '62.01.Z'), 'J6201');
  assert.equal(findSegment(db, 'PKD2007', '62.09.Z'), 'J62');
  assert.equal(findSegment(db, 'PKD?', '62.01.Z'), null);
  db.prepare("INSERT INTO company(id,name) VALUES ('lei-A','A')").run();
  assert.equal(assignCompany(db, 'lei-A', 'PKD2007', '75.00.Z'), 'M75');
  assert.equal(assignCompany(db, 'lei-A', 'PKD2007', '62.01.Z'), null); // nie nadpisuje
});
test('enrich end-to-end na fixtures bez sieci, idempotentnie', async () => {
  const db = mkdb();
  db.prepare("INSERT INTO company(id,name) VALUES ('lei-TESTLEI0000000000001','T')").run();
  const net = { dir: 'x', refresh: true, fetch: async (url) => ({ ok: true, status: 200, text: async () => (/gleif/.test(url) ? fx('gleif_pl.json') : fx('krs_old.json')) }) };
  const tmpRaw = require('../src/enrich/util').RAW; // zapisuje do data/raw/{gleif,krs}; sprzątamy poniżej
  const ents = [{ lei: 'TESTLEI0000000000001', name: 'T' }];
  const s1 = await enrich(db, { entities: ents, net: Object.assign({}, net, { delayMs: 0 }) });
  const s2 = await enrich(db, { entities: ents, net: Object.assign({}, net, { delayMs: 0 }) });
  assert.equal(s1.pkd, 1); assert.equal(s1.assigned, 1); assert.equal(s2.assigned, 0);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM company_pkd').get().c, 2);
  assert.equal(db.prepare("SELECT segment_id s FROM company WHERE id='lei-TESTLEI0000000000001'").get().s, 'M75');
  for (const f of ['gleif/gleif_TESTLEI0000000000001.json', 'krs/krs_0000123456.json']) fs.rmSync(path.join(tmpRaw, f), { force: true });
});
