// Import OECD VC (parser SDMX-CSV, jednostki, status, idempotencja, zastępowanie wersji) i /api/capital. Bez sieci.
const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed');
const O = require('../src/importers/oecd_vc'); const { capital } = require('../src/capital');

const HEAD = 'DATAFLOW,REF_AREA,MEASURE,BUSINESS_DEVELOPMENT_STAGE,UNIT_MEASURE,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS,UNIT_MULT,CURRENCY,DECIMALS';
const row = (c, st, u, y, v, mult, obs) => ['"OECD.SDD.TPS:DSD_VC@DF_VC_INV(1.0)"', c, 'VC_INV_MKT', st, u, 'A', y, v, obs || 'A', mult, u === 'USD_EXC' ? 'USD' : '_Z', 2].join(',');
function csv(extra) {
  const r = [HEAD];
  for (let i = 0; i < 22; i++) { const c = 'C' + i; r.push(row(c, '_T', 'USD_EXC', '2025', 100 + i, 6), row(c, '_T', 'PT_B1GQ', '2025', 0.01 * i, 0)); }
  r.push(row('POL', '_T', 'USD_EXC', '2025', 350.7, 6), row('POL', '_T', 'PT_B1GQ', '2025', 0.034, 0), row('POL', 'LATER', 'USD_EXC', '2025', 275.5, 6),
    row('POL', '_T', 'USD_EXC', '2024', 107.7, 6), row('CZE', '_T', 'USD_EXC', '2025', 39, 6, 'E'), row('POL', '_T', 'USD_EXC', '2025', 1, 6).replace(',A,2025', ',Q,2025'));
  return r.concat(extra || []).join('\n');
}

test('parser SDMX-CSV i rekordy: mln USD, % PKB, status est dla wartości szacunkowych', () => {
  const recs = O.parseCsv(csv()).map(O.toRecord).filter(Boolean);
  const pl = recs.find((r) => r.country === 'POL' && r.stage === 'total' && r.measure === 'usd_mln' && r.period === '2025');
  assert.equal(pl.value, 350.7); assert.equal(pl.status, 'ok');
  assert.equal(recs.find((r) => r.country === 'CZE').status, 'est');
  assert.ok(!recs.some((r) => r.value === 1), 'wiersz z inną częstotliwością pominięty');
});
test('import idempotentny, nowa wersja OECD zastępuje starą; /api/capital liczy ranking i CEE', async () => {
  const db = D.open(':memory:'); seed(db);
  const raw = (t) => ({ text: t, hash: require('node:crypto').createHash('sha256').update(t).digest('hex'), file: 'x' });
  const s1 = await O.run(db, { raw: raw(csv()) });
  assert.ok(s1.saved > 40);
  assert.equal((await O.run(db, { raw: raw(csv()) })).saved, 0);
  await O.run(db, { raw: raw(csv([row('POL', 'SEED', 'USD_EXC', '2025', 36.3, 6)])) });
  const n = db.prepare("SELECT COUNT(*) c FROM capital_investment WHERE country='POL' AND stage='total' AND measure='usd_mln' AND period='2025'").get().c;
  assert.equal(n, 1, 'bez duplikatów po ponownym pobraniu');
  const c = capital(db);
  assert.equal(c.year, '2025');
  assert.equal(c.poland.latest.usd_mln, 350.7);
  assert.ok(c.poland.latest.rank_pct >= 1);
  assert.equal(c.poland.series.find((p) => p.period === '2025').later, 275.5);
  assert.equal(c.sectors.length, 0);
});
