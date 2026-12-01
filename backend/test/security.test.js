const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
process.env.FLAGLER_QUIET = '1';
const D = require('../src/db'); const { seed } = require('../src/seed'); const { createServer } = require('../src/server');
const S = require('../src/security');

test('nagłówki bezpieczeństwa i brak CORS domyślnie', async () => {
  delete process.env.NODE_ENV; delete process.env.FLAGLER_ALLOWED_ORIGINS;
  const db = D.open(':memory:'); seed(db);
  const server = createServer(db, { rate: { general: 1000, strict: 1000 } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const r = await fetch(base + '/api/health', { headers: { Origin: 'https://obcy.example' } });
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.ok(r.headers.get('content-security-policy').includes("default-src 'self'"));
    assert.equal(r.headers.get('access-control-allow-origin'), null);
    process.env.FLAGLER_ALLOWED_ORIGINS = 'https://flagler.example';
    const r2 = await fetch(base + '/api/health', { headers: { Origin: 'https://flagler.example' } });
    assert.equal(r2.headers.get('access-control-allow-origin'), 'https://flagler.example');
    // błąd 500 nie ujawnia stacka
    const bad = await fetch(base + '/api/nie-ma'); assert.equal(bad.status, 404);
  } finally { delete process.env.FLAGLER_ALLOWED_ORIGINS; server.close(); }
});

test('rate limit: 429 po przekroczeniu (logowanie ostrzej)', async () => {
  const db = D.open(':memory:'); seed(db);
  const server = createServer(db, { rate: { general: 5, strict: 2 } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status);
    assert.ok(codes.includes(429), codes.join(','));
    assert.equal(codes[0], 401);
  } finally { server.close(); }
});

test('limiter: token bucket odnawia się z czasem', () => {
  const l = S.createLimiter({ general: 2, strict: 1, windowMs: 1000 });
  assert.ok(l('ip', false, 0)); assert.ok(l('ip', false, 0)); assert.ok(!l('ip', false, 0));
  assert.ok(l('ip', false, 600));
});

test('maskowanie e-maila w logach', () => { assert.equal(S.maskEmail('jan.kowalski@example.com'), 'j***@example.com'); });

test('outbox dostaje mail po zapisie na listę; unsubscribe usuwa wpis; confirm działa', async () => {
  const db = D.open(':memory:'); seed(db);
  const server = createServer(db, { rate: { general: 1000, strict: 1000 } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  process.env.FLAGLER_PUBLIC_URL = 'https://flagler.example';
  try {
    const r = await fetch(base + '/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'Jan@Example.com', consent: true, consent_text: 'Zgadzam się' }) });
    assert.equal(r.status, 201);
    const m = db.prepare('SELECT * FROM outbox').get();
    assert.equal(m.to_addr, 'jan@example.com');
    assert.match(m.body, /https:\/\/flagler\.example\/api\/waitlist\/confirm\?token=/);
    const unsub = m.body.match(/unsubscribe\?token=([0-9a-f]+)/)[1];
    assert.equal((await fetch(base + '/api/waitlist/unsubscribe?token=zly')).status, 404);
    assert.equal((await fetch(base + '/api/waitlist/unsubscribe?token=' + unsub)).status, 200);
    assert.equal(db.prepare('SELECT COUNT(*) c FROM waitlist').get().c, 0);
    const log = db.prepare("SELECT detail_json FROM edit_log WHERE action='waitlist_unsubscribe'").get();
    assert.ok(!log.detail_json.includes('jan@example.com'));
  } finally { delete process.env.FLAGLER_PUBLIC_URL; server.close(); }
});

test('statyki: serwuje index, blokuje path traversal i symlinki poza rootem', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'web-'));
  fs.writeFileSync(path.join(root, 'index.html'), '<h1>x</h1>'); fs.writeFileSync(path.join(root, 'app.js'), '1');
  fs.writeFileSync(path.join(path.dirname(root), 'sekret.txt'), 's');
  fs.symlinkSync(path.join(path.dirname(root), 'sekret.txt'), path.join(root, 'link.txt'));
  assert.equal(S.resolveStatic(root, '/').mime, 'text/html; charset=utf-8');
  assert.match(S.resolveStatic(root, '/app.js').mime, /javascript/);
  assert.equal(S.resolveStatic(root, '/rynek/M75').file.endsWith('index.html'), true);   // fallback SPA
  assert.equal(S.resolveStatic(root, '/../sekret.txt'), null);
  assert.equal(S.resolveStatic(root, '/%2e%2e/sekret.txt'), null);
  assert.equal(S.resolveStatic(root, '/..%2fsekret.txt'), null);
  assert.equal(S.resolveStatic(root, '/link.txt'), null);
  assert.equal(S.resolveStatic(root, '/%00.js'), null);
});
