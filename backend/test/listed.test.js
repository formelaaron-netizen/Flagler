const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { createServer } = require('../src/server');
// Dane w tym teście są SYNTETYCZNE (nie są prawdziwymi spółkami ani wynikami).
let server, base, db;
const mk = (id, name, seg, rows) => {
  db.prepare('INSERT OR IGNORE INTO company(id,name,note,segment_id) VALUES (?,?,?,?)').run(id, name, 'SYNTETYCZNE, test', seg);
  const sid = D.addSource(db, { name: 'SYNTETYCZNY raport ' + name, url: 'https://example.org/raport-' + id });
  rows.forEach(([metric, period, value, status]) => D.addObservation(db, { company_id: id, metric_id: metric, value, period, status: status || 'ok', source_id: sid, source_locator: 'SYNT ' + metric }));
};
test.before(async () => {
  delete process.env.FLAGLER_ADMIN_KEY; delete process.env.NODE_ENV; delete process.env.FLAGLER_REQUIRE_LOGIN;
  db = D.open(':memory:'); seed(db);
  server = createServer(db);
  ['company_revenue', 'company_ebitda_margin', 'company_employment', 'company_assets', 'company_net_profit'].forEach((m) =>
    db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(m, m, 'x', 'x'));
  mk('lei-TESTA', 'Alfa SYNT SA', 'M75', [['company_revenue', '2022', 100], ['company_revenue', '2023', 120], ['company_revenue', '2024', 150], ['company_ebitda_margin', '2022', 10, 'est'], ['company_ebitda_margin', '2023', 12, 'est'], ['company_ebitda_margin', '2024', 14, 'est'], ['company_employment', '2024', 500], ['company_assets', '2024', 300]]);
  mk('lei-TESTB', 'Beta SYNT SA', 'M75', [['company_revenue', '2023', 80], ['company_revenue', '2024', 90], ['company_ebitda_margin', '2024', 20, 'est']]);
  mk('lei-TESTC', 'Gamma SYNT SA', 'M75', [['company_revenue', '2024', 40]]);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());
const post = (p, body, h) => fetch(base + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify(body) });

test('lista: tylko spółki giełdowe, sortowanie, wzrost r/r, szukanie', async () => {
  const j = await (await fetch(base + '/api/listed')).json();
  assert.equal(j.total, 3); assert.equal(j.companies[0].name, 'Alfa SYNT SA');
  const a = j.companies[0];
  assert.equal(a.revenue_mln, 150); assert.equal(a.growth_pct, 25); assert.equal(a.ebitda_margin_pct, 14);
  assert.equal(a.revenue_per_employee_tys, 300);
  const g = await (await fetch(base + '/api/listed?sort=margin')).json();
  assert.equal(g.companies[0].name, 'Beta SYNT SA');
  const s = await (await fetch(base + '/api/listed?q=gam')).json();
  assert.equal(s.total, 1);
  assert.ok(!j.companies.some((c) => /demo/i.test(c.name)));
});
test('profil: CAGR tylko przy >=3 latach, pozycja w grupie, mediany', async () => {
  const a = await (await fetch(base + '/api/listed/lei-TESTA')).json();
  assert.equal(a.indicators.enough_years, true);
  assert.equal(a.indicators.revenue_cagr_pct, 22.5);
  assert.equal(a.indicators.margin_trend_pp, 4);
  assert.equal(a.indicators.asset_turnover, 0.5);
  assert.equal(a.indicators.peer.n, 3); assert.equal(a.indicators.peer.revenue_rank, 1);
  assert.equal(a.indicators.peer.revenue_median_mln, 90);
  assert.equal(a.series.company_revenue.years, 3);
  const b = await (await fetch(base + '/api/listed/lei-TESTB')).json();
  assert.equal(b.indicators.enough_years, false); assert.equal(b.indicators.revenue_cagr_pct, null);
  assert.equal(b.indicators.margin_trend_pp, null);
  assert.equal((await fetch(base + '/api/listed/lei-NIE')).status, 404);
});
test('notatki: odczyt publiczny, zapis wymaga uprawnień, walidacja', async () => {
  const n0 = await (await fetch(base + '/api/listed/lei-TESTA/notes')).json();
  assert.equal(n0.notes.length, 0); assert.match(n0.kind, /notatka analityka/);
  const note = { title: 'Nowa strategia', body: 'Zarząd zapowiada ekspansję.', category: 'strategia', source_url: 'https://example.org/x', published_on: '2024-05' };
  assert.equal((await post('/api/listed/lei-TESTA/notes', Object.assign({}, note, { category: 'zla' }))).status, 400);
  assert.equal((await post('/api/listed/lei-TESTA/notes', Object.assign({}, note, { source_url: 'nie-link' }))).status, 400);
  assert.equal((await post('/api/listed/lei-TESTA/notes', Object.assign({}, note, { title: '' }))).status, 400);
  // z kontami: gość dostaje 401
  db.prepare("INSERT INTO users(email,password_hash,role) VALUES ('c@example.com','x','client')").run();
  assert.equal((await post('/api/listed/lei-TESTA/notes', note)).status, 401);
  process.env.FLAGLER_ADMIN_KEY = 'k-test';
  assert.equal((await post('/api/listed/lei-TESTA/notes', note, { 'X-Admin-Key': 'zly' })).status, 403);
  const ok = await post('/api/listed/lei-TESTA/notes', note, { 'X-Admin-Key': 'k-test' });
  delete process.env.FLAGLER_ADMIN_KEY;
  assert.equal(ok.status, 201);
  const n1 = await (await fetch(base + '/api/listed/lei-TESTA/notes')).json();
  assert.equal(n1.notes.length, 1); assert.equal(n1.notes[0].category, 'strategia');
});
test('pusta baza: stan pusty z podpowiedzią importu', async () => {
  const d2 = D.open(':memory:'); seed(d2);
  const s2 = createServer(d2); await new Promise((r) => s2.listen(0, '127.0.0.1', r));
  const j = await (await fetch('http://127.0.0.1:' + s2.address().port + '/api/listed')).json();
  s2.close();
  assert.equal(j.total, 0); assert.match(j.empty_hint, /npm run import -- --only esef/);
});
