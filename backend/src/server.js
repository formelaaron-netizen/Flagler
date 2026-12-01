'use strict';
// Serwer API Flaglera: node:http, bez zależności.
const http = require('node:http');
const crypto = require('node:crypto');
const D = require('./db');
const { migrate } = require('./migrate');
const { exportFlaglerDb } = require('./export');

const MAX_BODY = 1024 * 1024;
const STATUSES = ['ai', 'est', 'ok'];
const PERIOD = /^(\d{4}|\d{4}-Q[1-4]|\d{4}-\d{2}|\d{4}-\d{4})$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@.]{2,}$/;

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

function send(res, code, body) {
  const s = JSON.stringify(body);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(s),
    'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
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
function requireAdmin(req) {
  const key = process.env.FLAGLER_ADMIN_KEY;
  if (key) {
    const got = String(req.headers['x-admin-key'] || '');
    const a = Buffer.from(got), b = Buffer.from(key);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(403, 'Brak uprawnień: nieprawidłowy klucz administratora');
  } else if (!isLocal(req)) throw new HttpError(403, 'Zapis dozwolony tylko lokalnie albo z kluczem X-Admin-Key');
  return 'admin';
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function createServer(db) {
  migrate(db);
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
    if (m === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' }); return res.end(); }

    if (m === 'GET' && p === '/api/health') return send(res, 200, { ok: true, segments: one('SELECT COUNT(*) c FROM segment').c, observations: one('SELECT COUNT(*) c FROM observation').c });
    if (m === 'GET' && p === '/api/flagler-db') return send(res, 200, exportFlaglerDb(db));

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
      const rows = q(`SELECT o.id, o.segment_id, sg.name AS segment_name, sg.is_profiled, o.metric_id, o.value, o.period, o.status,
          s.url AS source_url, s.name AS source_name,
          CASE WHEN o.status='ai' THEN 'AI niezweryfikowane' ELSE 'Brak linku do źródła' END AS reason
        FROM observation o JOIN segment sg ON sg.id=o.segment_id LEFT JOIN source_document s ON s.id=o.source_id
        WHERE o.is_primary=1 AND o.value IS NOT NULL AND (o.status='ai' OR s.url IS NULL)
        ORDER BY sg.is_profiled DESC, o.value DESC LIMIT 200`);
      return send(res, 200, { total: one(`SELECT COUNT(*) c FROM observation o LEFT JOIN source_document s ON s.id=o.source_id
        WHERE o.segment_id IS NOT NULL AND o.is_primary=1 AND o.value IS NOT NULL AND (o.status='ai' OR s.url IS NULL)`).c, items: rows });
    }

    if (m === 'POST' && p === '/api/observations') {
      const actor = requireAdmin(req);
      const id = postObservation(await readBody(req), actor);
      return send(res, 201, { id });
    }
    if (m === 'POST' && p === '/api/sources') {
      const actor = requireAdmin(req);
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
      db.prepare('INSERT INTO waitlist(email,consent_text,confirm_token,role,price_answer) VALUES (?,?,?,?,?)')
        .run(email, b.consent_text.trim(), token, b.role ? String(b.role).slice(0, 100) : null, b.price_answer ? String(b.price_answer).slice(0, 200) : null);
      D.logEdit(db, 'public', 'waitlist_signup', 'waitlist', null, { consent: true });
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
    throw new HttpError(404, 'Nie ma takiego zasobu');
  }

  return http.createServer((req, res) => {
    route(req, res).catch((e) => {
      if (e instanceof HttpError) return send(res, e.code, { error: e.message });
      console.error(e);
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
