'use strict';
const crypto = require('node:crypto');

const TTL_DAYS = 14;
const COOKIE = 'flagler_session';
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64);
  return 'scrypt$' + salt.toString('hex') + '$' + key.toString('hex');
}
function verifyPassword(pw, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex'), want = Buffer.from(parts[2], 'hex');
  const got = crypto.scryptSync(pw, salt, want.length);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

function createSession(db, userId, now) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date((now === undefined ? Date.now() : now) + TTL_DAYS * 86400000).toISOString();
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,?)').run(sha256(token), userId, exp);
  return { token, expires: exp };
}
function cookieHeader(token, maxAgeSec) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return COOKIE + '=' + token + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAgeSec + secure;
}
function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = c.slice(i + 1).trim(); });
  return out;
}
// Zwraca {id,email,role} albo null. Wygasłe sesje są usuwane.
function userFromRequest(db, req, now) {
  const tok = parseCookies(req)[COOKIE];
  if (!tok || !/^[0-9a-f]{64}$/.test(tok)) return null;
  const row = db.prepare('SELECT u.id,u.email,u.role,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?').get(sha256(tok));
  if (!row) return null;
  if (Date.parse(row.expires_at) <= (now === undefined ? Date.now() : now)) { db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha256(tok)); return null; }
  return { id: row.id, email: row.email, role: row.role };
}
function destroySession(db, req) {
  const tok = parseCookies(req)[COOKIE];
  if (tok) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha256(tok));
}
const MIN_PW = 10;
module.exports = { hashPassword, verifyPassword, createSession, cookieHeader, userFromRequest, destroySession, sha256, COOKIE, MIN_PW };
