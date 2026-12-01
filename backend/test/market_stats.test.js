const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { createServer } = require('../src/server');
// Dane w tym teście są SYNTETYCZNE (nie są prawdziwymi wskaźnikami żadnego rynku).
let server, base, db;
const metric = (id, unit) => db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(id, id, unit, 'SYNTETYCZNA definicja');
const obs = (seg, m, period, value, status, extra) => {
  const sid = D.addSource(db, { name: 'SYNTETYCZNE źródło ' + m, url: 'https://example.org/synt-' + m });
  return D.addObservation(db, Object.assign({ segment_id: seg, metric_id: m, value, period, status: status || 'ok', source_id: sid, source_locator: 'SYNT ' + m, definition_note: 'SYNTETYCZNE' }, extra || {}));
};
test.before(async () => {
  delete process.env.FLAGLER_ADMIN_KEY; delete process.env.NODE_ENV; delete process.env.FLAGLER_REQUIRE_LOGIN;
  db = D.open(':memory:'); seed(db);
  server = createServer(db);
  ['turnover_pln', 'enterprises_sbs', 'employment_sbs', 'entities_count', 'gor_pct', 'avg_revenue_per_firm_pln', 'margin_proxy_pct', 'ict_cloud_pct', 'ict_ai_pct', 'size_micro_pct'].forEach((m) => metric(m, 'x'));
  // M75: 4 lata obrotu i firm, jedna wartość poufna, brak marży bezpośredniej, GOR jest
  [[2021, 1000, 100], [2022, 1200, 110], [2023, 1500, 120], [2024, 1800, 130]].forEach(([y, t, e]) => { obs('M75', 'turnover_pln', String(y), t, 'est'); obs('M75', 'enterprises_sbs', String(y), e, 'ok'); });
  obs('M75', 'gor_pct', '2024', 18.8, 'ok');
  obs('M75', 'entities_count', '2023', 10, 'ok'); obs('M75', 'entities_count', '2024', null, 'ok', { definition_note: 'SYNTETYCZNE poufne' });
  // technologie tylko na sekcji M (agregat)
  obs('M', 'ict_cloud_pct', '2024', 42, 'ok', { definition_note: 'SYNTETYCZNE agregat M' });
  // dział J62: tylko jeden rok obrotu (za mało na wzrost)
  obs('J62', 'turnover_pln', '2024', 500, 'est');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());
const get = async (p) => { const r = await fetch(base + p); return { s: r.status, j: await r.json() }; };

test('profil: wskaźniki, pochodne tylko z istniejących wejść, status najsłabszego', async () => {
  const { s, j } = await get('/api/market-stats/M75');
  assert.equal(s, 200);
  const by = (a) => Object.fromEntries(a.map((x) => [x.metric, x]));
  const k = by(j.kpi);
  assert.equal(k.turnover_pln.latest.value, 1800);
  assert.equal(k.turnover_pln.latest.period, '2024');
  // pochodna: 1800 / 130
  assert.ok(Math.abs(k.avg_revenue_per_firm_pln.latest.value - 1800 / 130) < 0.001);
  assert.equal(k.avg_revenue_per_firm_pln.latest.derived, true);
  assert.equal(k.avg_revenue_per_firm_pln.latest.status, 'est');
  // brak zatrudnienia => brak przychodu na pracującego
  assert.ok(!k.revenue_per_employee_pln);
  assert.ok(j.missing.some((x) => x.metric === 'revenue_per_employee_pln'));
  // marża proxy z GOR, z jawnym opisem
  assert.equal(k.margin_proxy_pct.latest.value, 18.8);
  assert.match(k.margin_proxy_pct.latest.note, /nie jest EBITDA|to nie EBITDA/);
  assert.match(j.notes.margin, /nie EBITDA/);
});
test('wzrost: licz tylko przy >=3 latach; poufne lata nie są zerem', async () => {
  const k = (await get('/api/market-stats/M75')).j.kpi.find((x) => x.metric === 'turnover_pln');
  assert.equal(k.growth.years, 4); assert.equal(k.growth.reason, null);
  assert.equal(k.growth.cagr, Math.round((Math.pow(1.8, 1 / 3) - 1) * 1000) / 10);
  const e = (await get('/api/market-stats/M75')).j.kpi.find((x) => x.metric === 'entities_count');
  assert.deepEqual(e.confidential_years, ['2024']);
  assert.equal(e.latest.period, '2023'); assert.equal(e.latest.value, 10);
  const j62 = (await get('/api/market-stats/J62')).j.kpi.find((x) => x.metric === 'turnover_pln');
  assert.equal(j62.growth.cagr, null); assert.match(j62.growth.reason, /za mało lat/);
});
test('technologie: dziedziczenie z rodzica tylko z oznaczeniem agregatu', async () => {
  const j = (await get('/api/market-stats/M75')).j;
  const cloud = j.tech.find((x) => x.metric === 'ict_cloud_pct');
  assert.ok(cloud.inherited); assert.equal(cloud.inherited.node_id, 'M'); assert.match(cloud.inherited.label, /dotyczy agregatu/);
  assert.equal(cloud.latest.value, 42);
  // kpi nigdy nie dziedziczą
  assert.ok(!j.kpi.some((x) => x.inherited));
  assert.ok(j.missing.some((x) => x.metric === 'ict_ai_pct'));
});
test('lista: jedno zapytanie, sortowanie, pokrycie, wyszukiwanie', async () => {
  const { j } = await get('/api/market-stats?level=1&sort=turnover_pln');
  assert.equal(j.coverage.segments_total, 88);
  assert.equal(j.rows[0].id, 'M75'); assert.equal(j.rows[1].id, 'J62');
  assert.ok(j.coverage.with_data >= 2);
  assert.equal(j.coverage.per_metric.turnover_pln, 2);
  const rev = j.rows[0].metrics.avg_revenue_per_firm_pln; assert.equal(rev.derived, true);
  const asc = (await get('/api/market-stats?sort=turnover_pln&dir=asc')).j;
  assert.equal(asc.rows[0].id, 'J62');
  const q = (await get('/api/market-stats?q=weteryn')).j;
  assert.equal(q.rows.length, 1); assert.equal(q.rows[0].id, 'M75');
});
test('nieznany segment 404, zła metoda 405, wymagane logowanie', async () => {
  assert.equal((await get('/api/market-stats/NIEMA')).s, 404);
  assert.equal((await fetch(base + '/api/market-stats/M75', { method: 'POST' })).status, 405);
  process.env.FLAGLER_REQUIRE_LOGIN = '1';
  try { assert.equal((await get('/api/market-stats/M75')).s, 401); } finally { delete process.env.FLAGLER_REQUIRE_LOGIN; }
});
