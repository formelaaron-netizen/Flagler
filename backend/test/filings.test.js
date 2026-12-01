const test = require('node:test'); const assert = require('node:assert'); const fs = require('node:fs'); const path = require('node:path');
const D = require('../src/db'); const { ensure } = require('../src/enrich/schema'); const { ensure2 } = require('../src/enrich/schema2');
const F = require('../src/enrich/filings'); const B = require('../src/enrich/biuletyn'); const V = require('../src/enrich/vat');
const sample = fs.readFileSync(path.join(__dirname, 'fixtures', 'filings', 'odpis_sample.json'), 'utf8');

test('parser wzmianek: trzy formaty okresów i rok bez dat', () => {
  const l = F.parseFilings(sample);
  const fin = l.filter((x) => x.doc_kind === 'sprawozdanie_finansowe');
  assert.deepStrictEqual(fin.map((x) => [x.period_from, x.period_to, x.filed_on]), [
    ['2001-01-01', '2001-12-31', '2002-06-05'], ['2003-01-01', '2003-12-31', '2004-05-20'], ['2024-01-01', '2024-12-31', '2025-07-10']]);
  assert.strictEqual(l.filter((x) => x.doc_kind === 'opinia_biegłego').length, 1);
  assert.deepStrictEqual(F.parseFilings(''), []);
});
test('zapis jest idempotentny, także dla wzmianek bez daty złożenia', () => {
  const db = D.open(':memory:'); ensure(db); ensure2(db);
  const l = F.parseFilings(sample);
  const a = F.saveFilings(db, '0000099999', 'c1', l, 't'); const b = F.saveFilings(db, '0000099999', 'c1', l, 't');
  assert.ok(a === 4 && b === 0, 'a=' + a + ' b=' + b);
});
test('raport: luki liczone od pierwszego roku', () => {
  const db = D.open(':memory:'); ensure(db); ensure2(db);
  const mk = (y) => ({ doc_kind: 'sprawozdanie_finansowe', period_from: y + '-01-01', period_to: y + '-12-31', filed_on: (y + 1) + '-06-01' });
  F.saveFilings(db, '0000000001', 'c1', [2019, 2021, 2022].map(mk), 't');
  const r = F.report(db, 2019, 2022);
  assert.strictEqual(r.perYear[2020], 0); assert.deepStrictEqual(r.gaps[0].missing, [2020]);
});
test('biuletyn: lista numerów bez zer i powtórzeń; sync tylko dla naszych spółek', async () => {
  assert.deepStrictEqual(B.parseList('["0123","123","45"]').sort(), ['123', '45']);
  const db = D.open(':memory:'); ensure(db); ensure2(db);
  db.prepare('INSERT INTO company_identity(company_id,krs) VALUES (?,?)').run('c1', '0000099999');
  const urls = [];
  const fake = async (u) => { urls.push(u); const body = /Biuletyn/.test(u) ? '["99999","7","7"]' : sample; return { ok: true, status: 200, text: async () => body }; };
  const tmp = require('node:os').tmpdir();
  const r = await B.syncDay(db, '2099-01-01', { fetch: fake });
  assert.strictEqual(r.changedTotal, 2); assert.strictEqual(r.ours, 1); assert.ok(r.newRows >= 4);
  assert.ok(urls.some((u) => /OdpisAktualny\/0000099999/.test(u)));
  require('node:fs').rmSync(require('node:path').join(__dirname, '..', 'data', 'raw', 'krs_biuletyn', 'biuletyn_2099-01-01.json'), { force: true });
  require('node:fs').rmSync(require('node:path').join(__dirname, '..', 'data', 'raw', 'krs', 'krs_0000099999.json'), { force: true });
});
test('VAT: parser nie bierze rachunków; strona ochronna zatrzymuje bez obchodzenia', async () => {
  const j = JSON.stringify({ result: { subject: { name: 'X SA', statusVat: 'Czynny', registrationLegalDate: '2000-01-02', accountNumbers: ['1'] } } });
  assert.deepStrictEqual(V.parseVat(j), { status: 'Czynny', name: 'X SA', registered_on: '2000-01-02' });
  const blocked = async () => ({ ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => '<html>Incapsula</html>' });
  await assert.rejects(() => V.lookupVat('123', '2026-12-01', blocked), (e) => e.blocked === true);
  const db = D.open(':memory:'); ensure(db); ensure2(db);
  db.prepare('INSERT INTO company_identity(company_id,nip) VALUES (?,?)').run('c1', '1234563218');
  const r = await V.run(db, { fetch: blocked, delayMs: 0 });
  assert.strictEqual(r.blocked, true); assert.strictEqual(r.checked, 0);
});
