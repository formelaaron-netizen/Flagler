const test = require('node:test'); const assert = require('node:assert');
process.env.FLAGLER_QUIET = '1';
const D = require('../src/db'); const { seed } = require('../src/seed'); const { createServer } = require('../src/server');
const A = require('../src/auth');

let server, base, db;
const J = (p, body, headers, method) => fetch(base + p, { method: method || 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: body === undefined ? undefined : JSON.stringify(body) });
const cookieOf = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
test.before(async () => {
  delete process.env.FLAGLER_ADMIN_KEY; delete process.env.NODE_ENV;
  process.env.FLAGLER_OPEN_REGISTRATION = '1'; process.env.FLAGLER_BOOTSTRAP_ADMIN_EMAIL = 'boss@example.com';
  db = D.open(':memory:'); seed(db);
  server = createServer(db, { rate: { general: 1000, strict: 1000 } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); delete process.env.FLAGLER_OPEN_REGISTRATION; delete process.env.FLAGLER_BOOTSTRAP_ADMIN_EMAIL; });

const obs = { segment_id: 'M75', metric_id: 'employment', value: 100, period: '2024', status: 'est' };

test('hasła: scrypt, sól, weryfikacja', () => {
  const h = A.hashPassword('tajne-haslo-123'); const h2 = A.hashPassword('tajne-haslo-123');
  assert.notEqual(h, h2); assert.ok(A.verifyPassword('tajne-haslo-123', h)); assert.ok(!A.verifyPassword('inne', h));
  assert.ok(!A.verifyPassword('x', 'smieci'));
});
test('rejestracja: za krótkie hasło 400; pierwszy bootstrap admin; kolejny client; zamknięta -> 403', async () => {
  assert.equal((await J('/api/auth/register', { email: 'a@example.com', password: 'krotkie' })).status, 400);
  const r1 = await J('/api/auth/register', { email: 'boss@example.com', password: 'bardzo-dlugie-haslo' });
  assert.equal(r1.status, 201); assert.equal((await r1.json()).role, 'admin');
  const r2 = await J('/api/auth/register', { email: 'klient@example.com', password: 'bardzo-dlugie-haslo' });
  assert.equal((await r2.json()).role, 'client');
  assert.equal((await J('/api/auth/register', { email: 'klient@example.com', password: 'bardzo-dlugie-haslo' })).status, 409);
  process.env.FLAGLER_OPEN_REGISTRATION = '0';
  assert.equal((await J('/api/auth/register', { email: 'z@example.com', password: 'bardzo-dlugie-haslo' })).status, 403);
  process.env.FLAGLER_OPEN_REGISTRATION = '1';
});
test('logowanie: zły -> 401, dobry -> ciastko HttpOnly SameSite, me, logout', async () => {
  assert.equal((await J('/api/auth/login', { email: 'boss@example.com', password: 'zle' })).status, 401);
  assert.equal((await J('/api/auth/login', { email: 'nikt@example.com', password: 'zle' })).status, 401);
  const r = await J('/api/auth/login', { email: 'boss@example.com', password: 'bardzo-dlugie-haslo' });
  assert.equal(r.status, 200);
  const sc = r.headers.get('set-cookie'); assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Lax/);
  const c = cookieOf(r);
  const me = await (await fetch(base + '/api/auth/me', { headers: { Cookie: c } })).json();
  assert.equal(me.user.role, 'admin');
  assert.equal(db.prepare('SELECT COUNT(*) c FROM sessions WHERE token_hash=?').get(c.split('=')[1]).c, 0); // surowy token nie jest w bazie
  await J('/api/auth/logout', {}, { Cookie: c });
  assert.equal((await (await fetch(base + '/api/auth/me', { headers: { Cookie: c } })).json()).user, null);
});
test('role: guest 401 (są już konta), client 403, analyst i admin mogą pisać', async () => {
  assert.equal((await J('/api/observations', obs)).status, 401);
  const cl = cookieOf(await J('/api/auth/login', { email: 'klient@example.com', password: 'bardzo-dlugie-haslo' }));
  assert.equal((await J('/api/observations', obs, { Cookie: cl })).status, 403);
  db.prepare("UPDATE users SET role='analyst' WHERE email='klient@example.com'").run();
  assert.equal((await J('/api/observations', obs, { Cookie: cl })).status, 201);
  const ad = cookieOf(await J('/api/auth/login', { email: 'boss@example.com', password: 'bardzo-dlugie-haslo' }));
  assert.equal((await J('/api/sources', { name: 'X', url: 'https://example.com/x' }, { Cookie: ad })).status, 201);
  db.prepare("UPDATE users SET role='client' WHERE email='klient@example.com'").run();
});
test('sesja wygasa', async () => {
  const c = cookieOf(await J('/api/auth/login', { email: 'boss@example.com', password: 'bardzo-dlugie-haslo' }));
  db.prepare("UPDATE sessions SET expires_at='2000-01-01T00:00:00.000Z'").run();
  assert.equal((await (await fetch(base + '/api/auth/me', { headers: { Cookie: c } })).json()).user, null);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM sessions WHERE token_hash=?').get(A.sha256(c.split('=')[1])).c, 0);
});
test('FLAGLER_REQUIRE_LOGIN wymaga logowania do eksportu i segmentów', async () => {
  process.env.FLAGLER_REQUIRE_LOGIN = '1';
  try {
    assert.equal((await fetch(base + '/api/flagler-db')).status, 401);
    assert.equal((await fetch(base + '/api/segments')).status, 401);
    assert.equal((await fetch(base + '/api/health')).status, 200);
    const c = cookieOf(await J('/api/auth/login', { email: 'klient@example.com', password: 'bardzo-dlugie-haslo' }));
    assert.equal((await fetch(base + '/api/flagler-db', { headers: { Cookie: c } })).status, 200);
  } finally { delete process.env.FLAGLER_REQUIRE_LOGIN; }
});
