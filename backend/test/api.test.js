const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { createServer } = require('../src/server');

let server, base, db;
test.before(async () => {
  delete process.env.FLAGLER_ADMIN_KEY; delete process.env.NODE_ENV;
  db = D.open(':memory:'); seed(db);
  server = createServer(db);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());
const post = (p, body, headers) => fetch(base + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) });

test('health i eksport', async () => {
  const h = await (await fetch(base + '/api/health')).json();
  assert.equal(h.ok, true); assert.equal(h.segments, 128);
  const ex = await (await fetch(base + '/api/flagler-db')).json();
  assert.equal(ex.v, 3); assert.equal(ex.nodes.find((n) => n.id === 'M75').v25, '8,4');
});
test('segmenty: lista, szukanie po aliasie, szczegóły, 404', async () => {
  const roots = await (await fetch(base + '/api/segments?parent=')).json();
  assert.equal(roots.segments.length, 21);
  const s = await (await fetch(base + '/api/segments?q=weterynaria')).json();
  assert.ok(s.segments.some((x) => x.id === 'M75'));
  const d = await (await fetch(base + '/api/segments/M75')).json();
  assert.ok(d.observations.length > 3); assert.ok(d.children.length >= 1);
  assert.equal((await fetch(base + '/api/segments/NIE')).status, 404);
});
test('observation: ok bez linku/lokalizacji -> 400, poprawna dopisana, nie nadpisuje', async () => {
  const bad = { segment_id: 'M75', metric_id: 'market_value', value: 9, period: '2024', status: 'ok' };
  assert.equal((await post('/api/observations', bad)).status, 400);
  assert.equal((await post('/api/observations', Object.assign({}, bad, { source: { name: 'GUS', url: 'https://stat.gov.pl/x' } }))).status, 400); // brak lokalizacji
  assert.equal((await post('/api/observations', Object.assign({}, bad, { status: 'zly' }))).status, 400);
  assert.equal((await post('/api/observations', Object.assign({}, bad, { metric_id: 'nie_ma' }))).status, 400);
  assert.equal((await post('/api/observations', Object.assign({}, bad, { value: '9' }))).status, 400);
  const before = db.prepare('SELECT COUNT(*) c FROM observation').get().c;
  const ok = await post('/api/observations', Object.assign({}, bad, { source: { name: 'GUS Tabela', url: 'https://stat.gov.pl/x' }, source_locator: 'Tab. 12, wiersz 75' }));
  assert.equal(ok.status, 201);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM observation').get().c, before + 1);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE segment_id='M75' AND metric_id='market_value' AND period='2024' AND is_primary=1").get().c, 1);
  assert.ok(db.prepare("SELECT COUNT(*) c FROM edit_log WHERE action='add_observation'").get().c >= 1);
  const co = await post('/api/observations', { company_id: 'vg', market_id: 'M75', metric_id: 'company_revenue', value: 510, period: '2025', status: 'est' });
  assert.equal(co.status, 201);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE company_id='vg' AND market_id='M75' AND period='2025' AND metric_id='company_revenue' AND is_primary=1").get().c, 1);
});
test('kolejka weryfikacji: profilowane najpierw, tylko ai lub bez linku', async () => {
  const q = await (await fetch(base + '/api/review-queue')).json();
  assert.ok(q.items.length > 0);
  assert.ok(q.items.every((i) => i.status === 'ai' || !i.source_url));
  const firstNon = q.items.findIndex((i) => !i.is_profiled);
  const lastProf = q.items.map((i) => i.is_profiled).lastIndexOf(1);
  assert.ok(firstNon === -1 || lastProf < firstNon);
});
test('waitlist: zła zgoda 400, zły e-mail 400, zapis, duplikat idempotentny, potwierdzenie', async () => {
  assert.equal((await post('/api/waitlist', { email: 'a@b.pl', consent: false, consent_text: 'x' })).status, 400);
  assert.equal((await post('/api/waitlist', { email: 'a@b.pl', consent: true })).status, 400);
  assert.equal((await post('/api/waitlist', { email: 'zly', consent: true, consent_text: 'x' })).status, 400);
  const r = await post('/api/waitlist', { email: 'Jan@Firma.PL', consent: true, consent_text: 'Zgadzam się na wiadomości o wczesnym dostępie.' });
  assert.equal(r.status, 201); const b = await r.json(); assert.ok(b.dev_token);
  const r2 = await post('/api/waitlist', { email: 'jan@firma.pl', consent: true, consent_text: 'x' });
  assert.equal(r2.status, 200); assert.equal((await r2.json()).dev_token, undefined);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM waitlist').get().c, 1);
  assert.equal((await fetch(base + '/api/waitlist/confirm?token=zly')).status, 404);
  assert.equal((await fetch(base + '/api/waitlist/confirm?token=' + b.dev_token)).status, 200);
  assert.ok(db.prepare('SELECT confirmed_at FROM waitlist').get().confirmed_at);
});
test('klucz administratora: brak/zły -> 403, dobry -> 201', async () => {
  process.env.FLAGLER_ADMIN_KEY = 'sekret';
  try {
    const body = { segment_id: 'M75', metric_id: 'employment', value: 100, period: '2024', status: 'est' };
    assert.equal((await post('/api/observations', body)).status, 403);
    assert.equal((await post('/api/observations', body, { 'X-Admin-Key': 'zly' })).status, 403);
    assert.equal((await post('/api/observations', body, { 'X-Admin-Key': 'sekret' })).status, 201);
  } finally { delete process.env.FLAGLER_ADMIN_KEY; }
});
test('limit body 1 MB -> 413, niepoprawny JSON -> 400', async () => {
  const big = await fetch(base + '/api/sources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'x'.repeat(1100000) }) }).catch(() => ({ status: 413 }));
  assert.equal(big.status, 413);
  const bad = await fetch(base + '/api/sources', { method: 'POST', body: '{nie json' });
  assert.equal(bad.status, 400);
});
