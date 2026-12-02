// Importer wyników finansowych GUS (P2695): wybór zmiennych, mapowanie sekcji, jednostki, status, idempotencja. Bez sieci.
const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { migrate } = require('../src/migrate');
const G = require('../src/importers/gus_fin');

const VARS = [
  { id: 1, n1: 'rok', n2: 'wskaźnik rentowności obrotu netto', n3: 'Informacja i komunikacja', measureUnitName: '%' },
  { id: 2, n1: 'rok', n2: 'przychody netto ze sprzedaży produktów, towarów i materiałów', n3: 'Informacja i komunikacja', measureUnitName: 'tys. zł' },
  { id: 3, n1: '1 kwartał', n2: 'wskaźnik rentowności obrotu netto', n3: 'Informacja i komunikacja', measureUnitName: '%' },
  { id: 4, n1: 'rok', n2: 'wskaźnik rentowności obrotu netto', n3: 'Ogółem', measureUnitName: '%' },
  { id: 5, n1: 'rok', n2: 'zapasy', n3: 'Budownictwo', measureUnitName: 'tys. zł' }
];
const DATA = { results: [
  { id: '1', values: [{ year: '2024', val: 8.1, attrId: 1 }, { year: '2025', val: 8.0, attrId: 1 }, { year: '2026', val: 9.9, attrId: 1 }] },
  { id: '2', values: [{ year: '2024', val: 175855952, attrId: 1 }, { year: '2025', val: null, attrId: 91 }] }
] };

test('wybiera tylko dane roczne, wybrane wskaźniki i sekcje PKD', () => {
  const p = G.pickVariables(VARS);
  assert.deepEqual(p.map((x) => x.id), [1, 2]);
  assert.equal(p[0].section, 'J');
  assert.equal(G.sectionOf('Działalność związana z zakwaterowaniem i usługami gastronomicznymi'), 'I');
  assert.equal(G.sectionOf('Ogółem'), null);
});
test('zapis: tys. zł -> mln zł, status ok z lokalizatorem, n/d jako null, bez roku bieżącego, idempotentnie', async () => {
  const db = D.open(':memory:'); seed(db); migrate(db);
  if (!db.prepare("SELECT 1 FROM segment WHERE id='J'").get()) db.prepare("INSERT INTO segment(id,name,level) VALUES ('J','Informacja i komunikacja',0)").run();
  const opts = { variables: G.pickVariables(VARS), lastYear: 2025, delay: 0,
    fetch: async () => ({ ok: true, status: 200, text: async () => JSON.stringify(DATA) }) };
  const s1 = await G.run(db, opts);
  const rows = db.prepare("SELECT metric_id, period, value, status, source_locator FROM observation WHERE metric_id LIKE 'gus_fin%' ORDER BY metric_id, period").all();
  const sales = rows.find((r) => r.metric_id === 'gus_fin_net_sales' && r.period === '2024');
  assert.equal(sales.value, 175855.952); assert.equal(sales.status, 'ok'); assert.match(sales.source_locator, /BDL zmienna 2/);
  assert.equal(rows.find((r) => r.metric_id === 'gus_fin_net_sales' && r.period === '2025').value, null);
  assert.ok(!rows.some((r) => r.period === '2026'), 'rok bieżący (niepełny) pominięty');
  assert.equal(s1.saved, 4);
  const s2 = await G.run(db, opts);
  assert.equal(s2.saved, 0);
});
