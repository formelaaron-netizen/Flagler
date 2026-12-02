'use strict';
// Serwer API Flaglera: node:http, bez zależności.
const http = require('node:http');
const crypto = require('node:crypto');
const D = require('./db');
const { migrate } = require('./migrate');
const { exportFlaglerDb } = require('./export');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./auth');
const S = require('./security');
const mailer = require('./mailer');
const WEB_DIR = path.join(__dirname, '..', '..', 'web');

const MAX_BODY = 1024 * 1024;
const STATUSES = ['ai', 'est', 'ok'];
const PERIOD = /^(\d{4}|\d{4}-Q[1-4]|\d{4}-\d{2}|\d{4}-\d{4})$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@.]{2,}$/;

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

function send(res, code, body) {
  const s = JSON.stringify(body);
  const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(s), 'Cache-Control': 'no-store' }, S.baseHeaders(), res._h || {});
  if (res._cookie) h['Set-Cookie'] = res._cookie;
  res.writeHead(code, h);
  res.end(s);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Treść żądania przekracza 1 MB')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(new HttpError(400, 'Niepoprawny JSON')); }
    });
    req.on('error', reject);
  });
}

function isLocal(req) {
  const a = req.socket.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}
const isWriter = (u) => !!u && (u.role === 'analyst' || u.role === 'admin');
// Zapis: sesja analityka/admina; skrypty: X-Admin-Key (gdy FLAGLER_ADMIN_KEY ustawione);
// lokalnie bez logowania tylko w dev, bez klucza i gdy nie ma jeszcze żadnego konta.
function requireWriter(db, req) {
  const u = A.userFromRequest(db, req);
  if (isWriter(u)) return u.email;
  const key = process.env.FLAGLER_ADMIN_KEY;
  if (key && req.headers['x-admin-key']) {
    const a = Buffer.from(String(req.headers['x-admin-key'])), b = Buffer.from(key);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return 'admin-key';
    throw new HttpError(403, 'Brak uprawnień: nieprawidłowy klucz administratora');
  }
  const noUsers = db.prepare('SELECT COUNT(*) c FROM users').get().c === 0;
  if (!key && noUsers && process.env.NODE_ENV !== 'production' && isLocal(req)) return 'local-dev';
  throw new HttpError(u || key ? 403 : 401, u || key ? 'Brak uprawnień: wymagana rola analityka lub klucz' : 'Wymagane logowanie');
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function createServer(db, opts) {
  migrate(db);
  const limiter = S.createLimiter((opts && opts.rate) || {});
  const PUBLIC_URL = () => (process.env.FLAGLER_PUBLIC_URL || 'http://localhost:' + (process.env.PORT || 8787)).replace(/\/+$/, '');
  const q = (sql, ...a) => db.prepare(sql).all(...a);
  const one = (sql, ...a) => db.prepare(sql).get(...a);

  function resolveSource(b) {
    if (b.source && typeof b.source === 'object') {
      if (!b.source.name) throw new HttpError(400, 'Źródło wymaga nazwy');
      try { return D.addSource(db, b.source); } catch (e) { throw new HttpError(400, e.message); }
    }
    if (b.source_id !== undefined && b.source_id !== null) {
      if (!one('SELECT id FROM source_document WHERE id=?', b.source_id)) throw new HttpError(400, 'Nie ma takiego źródła');
      return Number(b.source_id);
    }
    return null;
  }

  function postObservation(b, actor) {
    if (!b || typeof b !== 'object') throw new HttpError(400, 'Brak treści');
    if (!b.metric_id || !one('SELECT id FROM metric WHERE id=?', b.metric_id)) throw new HttpError(400, 'Nieznana metryka');
    if (!STATUSES.includes(b.status)) throw new HttpError(400, 'Status musi być jednym z: ai, est, ok');
    if (b.value !== null && !isNum(b.value)) throw new HttpError(400, 'Wartość musi być liczbą albo null (n/d)');
    if (typeof b.period !== 'string' || !PERIOD.test(b.period)) throw new HttpError(400, 'Okres w formacie 2024, 2024-Q3, 2024-05 albo 2021-2025');
    if (!!b.segment_id === !!b.company_id) throw new HttpError(400, 'Podaj dokładnie jedno z: segment_id, company_id');
    if (b.segment_id && !one('SELECT id FROM segment WHERE id=?', b.segment_id)) throw new HttpError(404, 'Nie ma takiego segmentu');
    if (b.company_id && !one('SELECT id FROM company WHERE id=?', b.company_id)) throw new HttpError(404, 'Nie ma takiej firmy');
    if (b.market_id && !one('SELECT id FROM segment WHERE id=?', b.market_id)) throw new HttpError(404, 'Nie ma takiego rynku');
    if (b.market_id && !b.company_id) throw new HttpError(400, 'market_id dotyczy tylko obserwacji firmy');
    const sourceId = resolveSource(b);
    if (b.status === 'ok') {
      const src = sourceId ? one('SELECT url FROM source_document WHERE id=?', sourceId) : null;
      if (!src || !D.validLink(src.url)) throw new HttpError(400, 'Status "ok" wymaga źródła z poprawnym linkiem http(s)');
      if (!b.source_locator || !String(b.source_locator).trim()) throw new HttpError(400, 'Status "ok" wymaga lokalizacji w dokumencie (source_locator)');
    }
    if (b.segment_id || !b.market_id) {
      try {
        return D.addObservation(db, Object.assign({}, b, { source_id: sourceId, entered_by: actor }));
      } catch (e) { throw new HttpError(400, e.message); }
    }
    // obserwacja firmy na rynku: wiodąca per (firma, metryka, okres, rynek)
    db.exec('BEGIN');
    try {
      if (b.make_primary !== false) {
        db.prepare('UPDATE observation SET is_primary=0 WHERE company_id=? AND metric_id=? AND period=? AND market_id=? AND is_primary=1')
          .run(b.company_id, b.metric_id, b.period, b.market_id);
      }
      const r = db.prepare(`INSERT INTO observation(company_id,market_id,metric_id,value,period,status,source_id,source_locator,definition_note,is_primary,entered_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(b.company_id, b.market_id, b.metric_id, b.value, b.period, b.status, sourceId,
        b.source_locator || null, b.definition_note || null, b.make_primary === false ? 0 : 1, actor);
      D.logEdit(db, actor, 'add_observation', 'company', b.company_id, { metric: b.metric_id, market: b.market_id, period: b.period, value: b.value });
      db.exec('COMMIT');
      return Number(r.lastInsertRowid);
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  async function route(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const m = req.method;
    res._h = S.corsHeaders(req);
    const ip = req.socket.remoteAddress || 'x';
    if (p.startsWith('/api') && !limiter(ip, S.isStrict(p))) { res._h['Retry-After'] = '60'; throw new HttpError(429, 'Zbyt wiele żądań, spróbuj za chwilę'); }
    if (m === 'OPTIONS') { res.writeHead(204, Object.assign({}, S.baseHeaders(), res._h)); return res.end(); }
    const needLogin = () => { if (process.env.FLAGLER_REQUIRE_LOGIN === '1' && !A.userFromRequest(db, req)) throw new HttpError(401, 'Wymagane logowanie'); };

    // --- konta ---
    if (m === 'POST' && p === '/api/auth/register') {
      if (process.env.FLAGLER_OPEN_REGISTRATION !== '1') throw new HttpError(403, 'Rejestracja jest zamknięta');
      const b = await readBody(req);
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!EMAIL.test(email)) throw new HttpError(400, 'Niepoprawny adres e-mail');
      if (typeof b.password !== 'string' || b.password.length < A.MIN_PW) throw new HttpError(400, 'Hasło musi mieć co najmniej ' + A.MIN_PW + ' znaków');
      if (one('SELECT id FROM users WHERE email=?', email)) throw new HttpError(409, 'Konto już istnieje');
      const boot = String(process.env.FLAGLER_BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
      const first = one('SELECT COUNT(*) c FROM users').c === 0;
      const role = first && boot && boot === email ? 'admin' : 'client';
      const r = db.prepare('INSERT INTO users(email,password_hash,role) VALUES (?,?,?)').run(email, A.hashPassword(b.password), role);
      D.logEdit(db, 'public', 'register', 'user', Number(r.lastInsertRowid), { role });
      S.log({ ev: 'register', email, role });
      return send(res, 201, { ok: true, role });
    }
    if (m === 'POST' && p === '/api/auth/login') {
      const b = await readBody(req);
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      const u = email ? one('SELECT * FROM users WHERE email=?', email) : null;
      // stały koszt także dla nieistniejącego konta
      const ok = A.verifyPassword(String(b.password || ''), u ? u.password_hash : 'scrypt$00$00');
      if (!u || !ok) { S.log({ ev: 'login_fail', email }); throw new HttpError(401, 'Nieprawidłowy e-mail lub hasło'); }
      const s = A.createSession(db, u.id);
      res._cookie = A.cookieHeader(s.token, 14 * 86400);
      S.log({ ev: 'login', email, role: u.role });
      return send(res, 200, { ok: true, user: { email: u.email, role: u.role } });
    }
    if (m === 'POST' && p === '/api/auth/logout') {
      A.destroySession(db, req);
      res._cookie = A.cookieHeader('', 0);
      return send(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/auth/me') {
      const u = A.userFromRequest(db, req);
      return send(res, 200, { user: u ? { email: u.email, role: u.role } : null });
    }

    if (m === 'GET' && p === '/api/health') return send(res, 200, { ok: true, segments: one('SELECT COUNT(*) c FROM segment').c, observations: one('SELECT COUNT(*) c FROM observation').c });
    if (m === 'GET' && p === '/api/flagler-db') { needLogin(); return send(res, 200, exportFlaglerDb(db)); }

    if (m === 'GET' && p.startsWith('/api/segments')) needLogin();
    if (m === 'GET' && p === '/api/segments') {
      const where = [], args = [];
      if (url.searchParams.has('parent')) {
        const par = url.searchParams.get('parent');
        if (par === '' || par === 'root') where.push('s.parent_id IS NULL'); else { where.push('s.parent_id = ?'); args.push(par); }
      }
      const term = (url.searchParams.get('q') || '').trim();
      if (term) { where.push("(LOWER(s.name) LIKE ? OR LOWER(COALESCE(s.aliases,'')) LIKE ? OR LOWER(s.id) LIKE ?)"); const l = '%' + term.toLowerCase().replace(/[%_]/g, '') + '%'; args.push(l, l, l); }
      const rows = q(`SELECT s.id, s.parent_id, s.name, s.level, s.group_key, s.is_profiled,
        (SELECT COUNT(*) FROM segment c WHERE c.parent_id = s.id) AS children
        FROM segment s ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY s.rowid LIMIT 500`, ...args);
      return send(res, 200, { segments: rows });
    }
    let mm;
    if (m === 'GET' && (mm = p.match(/^\/api\/segments\/([^/]+)$/))) {
      const id = decodeURIComponent(mm[1]);
      const seg = one('SELECT * FROM segment WHERE id=?', id);
      if (!seg) throw new HttpError(404, 'Nie ma takiego segmentu');
      const observations = q(`SELECT o.id, o.metric_id, o.value, o.period, o.status, o.is_primary, o.source_locator, o.src_code, o.src_system, o.definition_note, o.entered_at,
        s.id AS source_id, s.name AS source_name, s.url AS source_url, s.published_on, s.publisher
        FROM observation o LEFT JOIN source_document s ON s.id=o.source_id WHERE o.segment_id=? ORDER BY o.metric_id, o.period, o.id`, id);
      const manual = {};
      q('SELECT key, value_json FROM manual_input WHERE segment_id=?', id).forEach((r) => { manual[r.key] = JSON.parse(r.value_json); });
      return send(res, 200, {
        segment: Object.assign({}, seg, { aliases: seg.aliases ? JSON.parse(seg.aliases) : [] }),
        bindings: q('SELECT classification_id, code, relation FROM segment_code_binding WHERE segment_id=?', id),
        observations, manual,
        children: q('SELECT id, name, level, is_profiled FROM segment WHERE parent_id=? ORDER BY rowid', id),
        sources: q(`SELECT DISTINCT s.id, s.name, s.url, s.published_on FROM source_document s JOIN observation o ON o.source_id=s.id WHERE o.segment_id=?`, id)
      });
    }

    if (m === 'GET' && p === '/api/review-queue') {
      // Kolejka to liczby, które człowiek musi sprawdzić u źródła. Wskaźniki wyliczone z danych oficjalnych
      // (lokalizator "obliczone z obserwacji") i pomocnicze kwoty w EUR/kursy nie trafiają do kolejki.
      const where = `o.segment_id IS NOT NULL AND o.is_primary=1 AND o.value IS NOT NULL AND (o.status='ai' OR s.url IS NULL)
          AND COALESCE(o.source_locator,'') NOT LIKE 'obliczone z obserwacji%'
          AND o.metric_id NOT LIKE 'eu\\_%' ESCAPE '\\' AND o.metric_id NOT LIKE 'eu27\\_%' ESCAPE '\\' AND o.metric_id NOT LIKE 'fx\\_%' ESCAPE '\\'`;
      const rows = q(`SELECT o.id, o.segment_id, sg.name AS segment_name, sg.is_profiled, o.metric_id, o.value, o.period, o.status,
          s.url AS source_url, s.name AS source_name, o.definition_note,
          CASE WHEN s.name='Dane demonstracyjne makiety (nie fakty)' OR s.name LIKE '%(demo)%' OR s.url LIKE '%example.com%' OR o.definition_note LIKE 'DEMO:%' THEN 1 ELSE 0 END AS demo,
          CASE WHEN o.status='ai' THEN 'AI niezweryfikowane' ELSE 'Brak linku do źródła' END AS reason
        FROM observation o JOIN segment sg ON sg.id=o.segment_id LEFT JOIN source_document s ON s.id=o.source_id
        WHERE ${where}
        ORDER BY sg.is_profiled DESC, demo ASC, o.value DESC LIMIT 200`);
      const mdef = {};
      q("SELECT segment_id, value_json FROM manual_input WHERE key='mdef'").forEach((r) => { try { mdef[r.segment_id] = JSON.parse(r.value_json); } catch (e) { /* pomiń */ } });
      rows.forEach((r) => { r.demo = !!r.demo; if (r.metric_id === 'ebitda_margin' && mdef[r.segment_id]) r.margin_def = mdef[r.segment_id]; });
      return send(res, 200, { total: one(`SELECT COUNT(*) c FROM observation o LEFT JOIN source_document s ON s.id=o.source_id WHERE ${where}`).c, items: rows });
    }

    if (m === 'POST' && p === '/api/observations') {
      const actor = requireWriter(db, req);
      const id = postObservation(await readBody(req), actor);
      return send(res, 201, { id });
    }
    if (m === 'POST' && p === '/api/sources') {
      const actor = requireWriter(db, req);
      const b = await readBody(req);
      if (!b.name || typeof b.name !== 'string') throw new HttpError(400, 'Źródło wymaga nazwy');
      let id; try { id = D.addSource(db, b); } catch (e) { throw new HttpError(400, e.message); }
      D.logEdit(db, actor, 'add_source', 'source_document', id, { name: b.name });
      return send(res, 201, { id });
    }

    if (m === 'POST' && p === '/api/waitlist') {
      const b = await readBody(req);
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!EMAIL.test(email)) throw new HttpError(400, 'Niepoprawny adres e-mail');
      if (b.consent !== true || typeof b.consent_text !== 'string' || !b.consent_text.trim()) throw new HttpError(400, 'Wymagana zgoda wraz z treścią zgody');
      if (one('SELECT id FROM waitlist WHERE email=?', email)) return send(res, 200, { ok: true, message: 'Jeśli adres jest poprawny, wyślemy wiadomość potwierdzającą.' });
      const token = crypto.randomBytes(24).toString('hex');
      const unsub = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO waitlist(email,consent_text,confirm_token,unsub_token,role,price_answer) VALUES (?,?,?,?,?,?)')
        .run(email, b.consent_text.trim(), token, unsub, b.role ? String(b.role).slice(0, 100) : null, b.price_answer ? String(b.price_answer).slice(0, 200) : null);
      D.logEdit(db, 'public', 'waitlist_signup', 'waitlist', null, { consent: true, email_hash: A.sha256(email).slice(0, 16) });
      await mailer.send(db, { to: email, subject: 'Potwierdź zapis na listę oczekujących Flaglera',
        text: 'Potwierdź zapis: ' + PUBLIC_URL() + '/api/waitlist/confirm?token=' + token + '\n\nJeśli to nie Ty, zignoruj tę wiadomość albo wypisz się: ' + PUBLIC_URL() + '/api/waitlist/unsubscribe?token=' + unsub + '\n' });
      const out = { ok: true, message: 'Jeśli adres jest poprawny, wyślemy wiadomość potwierdzającą.' };
      if (process.env.NODE_ENV !== 'production') out.dev_token = token;
      return send(res, 201, out);
    }
    if (m === 'GET' && p === '/api/waitlist/confirm') {
      const token = url.searchParams.get('token') || '';
      const row = token ? one('SELECT id, confirmed_at FROM waitlist WHERE confirm_token=?', token) : null;
      if (!row) throw new HttpError(404, 'Nieprawidłowy lub wygasły token');
      if (!row.confirmed_at) { db.prepare("UPDATE waitlist SET confirmed_at=datetime('now') WHERE id=?").run(row.id); D.logEdit(db, 'public', 'waitlist_confirm', 'waitlist', row.id, null); }
      return send(res, 200, { ok: true, confirmed: true });
    }
    if (m === 'GET' && p === '/api/waitlist/unsubscribe') {
      const token = url.searchParams.get('token') || '';
      const row = token ? one('SELECT id, email FROM waitlist WHERE unsub_token=?', token) : null;
      if (!row) throw new HttpError(404, 'Nieprawidłowy lub wygasły token');
      db.prepare('DELETE FROM waitlist WHERE id=?').run(row.id);
      D.logEdit(db, 'public', 'waitlist_unsubscribe', 'waitlist', row.id, { email_hash: A.sha256(row.email).slice(0, 16) });
      return send(res, 200, { ok: true, unsubscribed: true });
    }
    if (p.startsWith('/api/listed')) return require('./listed').handle({ db, req, res, p, m, url, send, requireWriter, HttpError, readBody, needLogin });
    if (p.startsWith('/api/market-stats')) return require('./market_stats').handle({ db, req, res, p, m, url, send, HttpError, needLogin });
    if (p === '/api/capital') return require('./capital').handle({ db, req, res, p, m, url, send, HttpError, needLogin });
    if (p === '/api/config' || p.startsWith('/api/lookup/')) return require('./lookup').handle({ db, req, res, p, m, url, send, HttpError, needLogin });
    if (p === '/api/opportunities') return require('./opportunities').handle({ db, req, res, p, m, url, send, HttpError, needLogin });
    if (p.startsWith('/api/ingest')) return require('./ingest/routes').handle({ db, req, res, p, m, url, send, requireWriter, HttpError });
    if (p.startsWith('/api')) throw new HttpError(404, 'Nie ma takiego zasobu');

    // --- statyki z ../web ---
    if ((m === 'GET' || m === 'HEAD') && fs.existsSync(WEB_DIR)) {
      const f = S.resolveStatic(WEB_DIR, url.pathname);
      if (!f) throw new HttpError(404, 'Nie ma takiego zasobu');
      const data = fs.readFileSync(f.file);
      res.writeHead(200, Object.assign({ 'Content-Type': f.mime, 'Content-Length': data.length, 'Cache-Control': 'no-cache' }, S.baseHeaders()));
      return res.end(m === 'HEAD' ? undefined : data);
    }
    throw new HttpError(404, 'Nie ma takiego zasobu');
  }

  return http.createServer((req, res) => {
    route(req, res).catch((e) => {
      if (e instanceof HttpError) return send(res, e.code, { error: e.message });
      S.log({ ev: 'server_error', msg: String(e && e.message).slice(0, 200) });
      send(res, 500, { error: 'Błąd serwera' });
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const { seed } = require('./seed');
  const db = D.open();
  seed(db);
  const port = Number(process.env.PORT) || 8787;
  createServer(db).listen(port, () => console.log('Flagler API: http://localhost:' + port + '/api/health'));
}
