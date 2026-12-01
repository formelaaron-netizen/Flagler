const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path');
const D = require('../src/db'); const L = require('../src/importers/lib');
const E = require('../src/importers/eurostat'); const B = require('../src/importers/bdl');
const N = require('../src/importers/nbp'); const C = require('../src/importers/csv_manual');
const fx = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');
const fresh = () => { const db = D.open(':memory:'); L.ensureBase(db, 'M75'); return db; };

test('JSON-stat: wartości, flagi i null dla poufnych', () => {
  const rows = E.parseJsonStat(JSON.parse(fx('eurostat_sbs_ovw_act_EU27_M75.json')));
  const t23 = rows.find((r) => r.indicator === 'NETTUR_MEUR' && r.period === '2023');
  assert.strictEqual(t23.value, null);
  assert.match(t23.flag, /C/);
  const pl = E.parseJsonStat(JSON.parse(fx('eurostat_sbs_ovw_act_PL_M75.json')));
  assert.strictEqual(pl.find((r) => r.indicator === 'NETTUR_MEUR' && r.period === '2024').value, 1725.06);
});

test('Eurostat import: idempotentny, null zapisany celowo, status est dla flagi e', () => {
  const db = fresh(); const s1 = L.newStats(); const s2 = L.newStats();
  const meta = { geo: 'EU27_2020', hash: 'h1', file: 'f' };
  E.importDoc(db, fx('eurostat_sbs_ovw_act_EU27_M75.json'), meta, s1);
  E.importDoc(db, fx('eurostat_sbs_ovw_act_EU27_M75.json'), meta, s2);
  assert.ok(s1.saved > 0 && s1.nulls > 0); assert.strictEqual(s2.saved, 0); assert.strictEqual(s2.skipped, s1.saved);
  const o22 = db.prepare("SELECT status FROM observation WHERE metric_id='eu27_turnover' AND period='2022'").get();
  assert.strictEqual(o22.status, 'est');
  const o23 = db.prepare("SELECT value,definition_note FROM observation WHERE metric_id='eu27_turnover' AND period='2023'").get();
  assert.strictEqual(o23.value, null); assert.match(o23.definition_note, /celowo/);
});

test('BDL: x (attr 91) daje null, nie zero', () => {
  const vals = B.parseData(JSON.parse(fx('bdl_155390_employment.json')));
  const y20 = vals.find((v) => v.period === '2020'); assert.strictEqual(y20.value, null); assert.match(y20.note, /tajemnica/);
  assert.strictEqual(vals.find((v) => v.period === '2024').value, 19611);
  const db = fresh(); const s = L.newStats();
  const raw = { text: fx('bdl_155390_employment.json'), hash: 'b1', file: 'f' };
  B.importVar(db, B.VARS.find((v) => v.id === 155390), raw, s);
  B.importVar(db, B.VARS.find((v) => v.id === 155390), raw, L.newStats());
  assert.strictEqual(db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id='employment'").get().c, vals.length);
});

test('NBP: średnia roczna', () => {
  const m = N.yearlyMean(JSON.parse(fx('nbp_eur_2024.json')));
  assert.ok(m.mean > 4 && m.mean < 5 && m.n > 200);
});

test('CSV ręczny: ok tylko z linkiem i tabelą, inaczej est; puste = n/d', () => {
  const db = fresh(); const s = L.newStats();
  const rows = C.parseCsv('rok,wartosc_mln_zl,tabela,link,uwagi\n2022,"1 234,5",Tabl. 5,https://stat.gov.pl/x.xlsx,PKD 2007\n2023,900,,https://stat.gov.pl/y.xlsx,bez tabeli\n2024,,,,"x w publikacji"\n');
  C.importRows(db, rows, 'hash', s);
  const g = (p) => db.prepare("SELECT value,status FROM observation WHERE metric_id='market_value' AND period=?").get(p);
  assert.deepStrictEqual([g('2022').value, g('2022').status], [1234.5, 'ok']);
  assert.strictEqual(g('2023').status, 'est');
  assert.strictEqual(g('2024').value, null);
});
