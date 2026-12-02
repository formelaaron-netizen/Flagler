'use strict';
const path = require('node:path');
const fs = require('node:fs');

// Token bucket per klucz (IP + grupa). Pamięć procesu; wystarczy dla jednej instancji.
function createLimiter(opts) {
  const o = Object.assign({ general: 60, strict: 10, windowMs: 60000 }, opts || {});
  const buckets = new Map();
  return function take(ip, strict, now) {
    const t = now === undefined ? Date.now() : now;
    const key = (strict ? 's:' : 'g:') + ip;
    const cap = strict ? o.strict : o.general;
    let b = buckets.get(key);
    if (!b) { b = { tokens: cap, at: t }; buckets.set(key, b); }
    b.tokens = Math.min(cap, b.tokens + ((t - b.at) / o.windowMs) * cap);
    b.at = t;
    if (buckets.size > 10000) { for (const [k, v] of buckets) if (t - v.at > o.windowMs * 5) buckets.delete(k); }
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}

const STRICT = [/^\/api\/auth\/login$/, /^\/api\/waitlist$/, /^\/api\/lookup\//];
const isStrict = (p) => STRICT.some((r) => r.test(p));

function baseHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; connect-src 'self'" + (process.env.SUPABASE_URL ? ' ' + process.env.SUPABASE_URL : '')
  };
}

function allowedOrigins() { return String(process.env.FLAGLER_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean); }
function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins().includes(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
}

function maskEmail(e) {
  const s = String(e || ''); const i = s.indexOf('@');
  return i < 1 ? '***' : s[0] + '***' + s.slice(i);
}
function log(rec) {
  if (process.env.FLAGLER_QUIET === '1') return;
  const r = Object.assign({ t: new Date().toISOString() }, rec);
  delete r.password; delete r.token;
  if (r.email) r.email = maskEmail(r.email);
  console.log(JSON.stringify(r));
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

// Zwraca {file, mime} albo null (404). Blokuje wyjście poza rootDir.
function resolveStatic(rootDir, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch (e) { return null; }
  if (rel.includes('\0')) return null;
  const root = path.resolve(rootDir);
  let target = path.resolve(root, '.' + path.posix.normalize('/' + rel));
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  if (!path.extname(target)) target = path.join(root, 'index.html');   // fallback SPA
  if (target === root) target = path.join(root, 'index.html');
  let real;
  try { real = fs.realpathSync(target); } catch (e) { return null; }
  const realRoot = fs.realpathSync(root);
  if (real !== realRoot && !real.startsWith(realRoot + path.sep)) return null;
  if (!fs.statSync(real).isFile()) return null;
  return { file: real, mime: MIME[path.extname(real).toLowerCase()] || 'application/octet-stream' };
}
module.exports = { createLimiter, isStrict, baseHeaders, corsHeaders, maskEmail, log, resolveStatic };
