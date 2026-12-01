'use strict';
// Funkcja Vercel: API Flaglera w trybie DEMO tylko do odczytu.
// Baza (SQLite) jest kopiowana do /tmp przy zimnym starcie; zapisy nie są trwałe.
const fs = require('node:fs');
const path = require('node:path');
let handler;
function init() {
  if (handler) return handler;
  const src = path.join(__dirname, '..', 'data', 'flagler.sqlite');
  const dst = '/tmp/flagler.sqlite';
  if (!fs.existsSync(dst)) fs.copyFileSync(src, dst);
  process.env.FLAGLER_QUIET = '1';
  process.env.FLAGLER_READONLY_DEMO = '1';
  const D = require('../backend/src/db');
  const { createServer } = require('../backend/src/server');
  const db = D.open(dst);
  const server = createServer(db);
  handler = (req, res) => server.emit('request', req, res);
  return handler;
}
module.exports = (req, res) => {
  // Wersja demo: zapisy i lista oczekujących wyłączone (brak trwałej bazy).
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'Wersja demo jest tylko do odczytu. Zapisy są wyłączone.' }));
  }
  return init()(req, res);
};
