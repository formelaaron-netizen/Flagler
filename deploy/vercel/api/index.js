'use strict';
// Funkcja Vercel: API Flaglera.
// Dane publiczne: źródłem prawdy jest Supabase (Postgres). Instancja startuje natychmiast z kopii zapasowej
// (data/flagler.sqlite), w tle ładuje świeże dane z Supabase i podmienia bazę; potem odświeża co 15 minut.
// Dane prywatne użytkowników ("Moja firma") nie przechodzą przez tę funkcję: przeglądarka zapisuje je
// bezpośrednio w Supabase z tokenem użytkownika, a dostęp pilnuje RLS w bazie.
const fs = require('node:fs');
const path = require('node:path');

process.env.FLAGLER_QUIET = '1';
process.env.FLAGLER_READONLY_DEMO = '1';
const D = require('../backend/src/db');
const { createServer } = require('../backend/src/server');
const { hydrate } = require('../backend/src/pg/hydrate');

const REFRESH_MS = 15 * 60 * 1000;
const state = { server: null, source: 'snapshot', loadedAt: null, refreshing: null, lastError: null };

function serve(db, source) {
  state.server = createServer(db);
  state.source = source; state.loadedAt = new Date().toISOString();
}
function boot() {
  if (state.server) return;
  const src = path.join(__dirname, '..', 'data', 'flagler.sqlite');
  const dst = '/tmp/flagler.sqlite';
  if (!fs.existsSync(dst)) fs.copyFileSync(src, dst);
  serve(D.open(dst), 'snapshot');
}
function refresh() {
  if (state.refreshing || !process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return state.refreshing;
  state.refreshing = hydrate()
    .then(({ db }) => { serve(db, 'supabase'); state.lastError = null; })
    .catch((e) => { state.lastError = e.message.slice(0, 200); })
    .finally(() => { state.refreshing = null; });
  return state.refreshing;
}

module.exports = async (req, res) => {
  boot();
  const stale = state.source !== 'supabase' || Date.now() - Date.parse(state.loadedAt) > REFRESH_MS;
  if (stale) refresh();
  // Pierwsze żądanie instancji czeka chwilę na dane z Supabase; jeśli nie zdążą, odpowiada kopia zapasowa.
  if (state.source !== 'supabase' && state.refreshing) await Promise.race([state.refreshing, new Promise((r) => setTimeout(r, 2500))]);
  res.setHeader('X-Flagler-Data', state.source + (state.loadedAt ? '; ' + state.loadedAt : ''));
  // Zapisy przez to API są wyłączone (dane publiczne zmieniają importery; dane użytkownika idą prosto do Supabase).
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'To API jest tylko do odczytu.' }));
  }
  if (req.url.split('?')[0] === '/api/data-status') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ source: state.source, loaded_at: state.loadedAt, refreshing: !!state.refreshing, last_error: state.lastError }));
  }
  return state.server.emit('request', req, res);
};
