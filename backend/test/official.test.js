// Dane oficjalne (obrót działu PKD z Eurostat/GUS) są wartością wiodącą zamiast liczb DEMO/AI,
// a kolejka weryfikacji nie zawiera wskaźników wyliczonych z danych oficjalnych.
const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { exportFlaglerDb } = require('../src/export');
const { migrate } = require('../src/migrate');
const { createServer } = require('../src/server');

const db = D.open(':memory:'); seed(db); migrate(db);
const hasMetric = (id) => !!db.prepare('SELECT 1 FROM metric WHERE id=?').get(id);
['turnover_pln', 'firm_density'].forEach((id) => { if (!hasMetric(id)) db.prepare('INSERT INTO metric(id, name, unit, definition) VALUES (?,?,?,?)').run(id, id, 'x', 'test'); });
const src = D.addSource(db, { name: 'Eurostat sbs_ovw_act (test)', url: 'https://ec.europa.eu/eurostat/databrowser/view/sbs_ovw_act/default/table' });
[['2021', 4622], ['2022', 5483], ['2023', 6553], ['2024', 7429]].forEach(([y, v]) => D.addObservation(db, { segment_id: 'M75', metric_id: 'turnover_pln', period: y, value: v, status: 'est', source_id: src, source_locator: 'sbs_ovw_act | M75 | ' + y }));
D.addObservation(db, { segment_id: 'M75', metric_id: 'firm_density', period: '2024', value: 482.9, status: 'est', source_locator: 'obliczone z obserwacji: #1, #2' });
const ex = exportFlaglerDb(db);
const node = (id) => ex.nodes.find((n) => n.id === id);

test('obrót oficjalny zastępuje wartość DEMO jako wartość wiodąca', () => {
  const m = node('M75');
  assert.equal(m.vsrc, 'official');
  assert.equal(m.demo, false);
  assert.equal(m.v25, '7,429'); assert.equal(m.yLatest, 2024);
  assert.equal(m.v20, '4,622'); assert.equal(m.y0, 2021);
  assert.equal(m.ser.length, 4);
  assert.equal(m.status, 'est');
});
test('zastąpiona wartość DEMO trafia do alternatyw z flagą demo', () => {
  const a = node('M75').alts;
  assert.ok(a && a.length === 1);
  assert.equal(a[0].v, '8,4'); assert.equal(a[0].demo, true);
});
test('rynek bez danych oficjalnych zostaje przy wartości DEMO i jest oznaczony', () => {
  const r = node('R9313');
  assert.equal(r.vsrc, 'market_value'); assert.equal(r.demo, true);
});
test('marża i prognoza mają własny status, nie dziedziczą statusu wartości rynku', () => {
  const m = node('M75');
  assert.ok(m.ebs && m.ebs.demo === true);
  assert.ok(m.fcs && m.fcs.demo === true);
});
test('kolejka weryfikacji: bez wskaźników obliczonych, pozycje DEMO oznaczone', async () => {
  const srv = createServer(db, { rate: { general: 1e6, strict: 1e6 } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const j = await (await fetch('http://127.0.0.1:' + srv.address().port + '/api/review-queue')).json();
    assert.ok(!j.items.some((i) => i.metric_id === 'firm_density'), 'wskaźnik obliczony nie jest w kolejce');
    assert.equal(j.total, j.items.length);
    assert.ok(j.items.every((i) => typeof i.demo === 'boolean'));
    assert.ok(j.items.some((i) => i.demo));
  } finally { srv.close(); }
});
