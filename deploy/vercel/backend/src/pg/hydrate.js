'use strict';
// Ładowanie danych publicznych z Supabase (Data API, klucz publiczny anon) do SQLite w pamięci.
// Dzięki temu wszystkie istniejące moduły API (synchroniczny node:sqlite) działają bez zmian,
// a jedynym źródłem prawdy jest Postgres w Supabase. Dane prywatne użytkowników NIE są tu ładowane:
// przeglądarka czyta je bezpośrednio z Supabase z tokenem użytkownika (RLS).
const D = require('../db');
const { migrate } = require('../migrate');

// Tabele publiczne w kolejności kluczy obcych (te same co w supabase_sync).
const PUBLIC_TABLES = [
  { name: 'classification', order: 'id' },
  { name: 'segment', order: 'level,id' },
  { name: 'segment_code_binding', order: 'segment_id,classification_id,code' },
  { name: 'metric', order: 'id' },
  { name: 'source_document', order: 'id' },
  { name: 'company', order: 'id' },
  { name: 'company_identity', order: 'company_id' },
  { name: 'company_pkd', order: 'company_id,classification_id,code' },
  { name: 'observation', order: 'id' },
  { name: 'manual_input', order: 'segment_id,key' },
  { name: 'capital_investment', order: 'id' }
];
const PAGE = 1000; // domyślny limit wierszy Data API Supabase

async function fetchAll(base, key, table, order, f) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const url = base.replace(/\/+$/, '') + '/rest/v1/' + table + '?select=*&order=' + order + '&limit=' + PAGE + '&offset=' + from;
    const res = await f(url, { headers: { apikey: key, Authorization: 'Bearer ' + key, Accept: 'application/json' } });
    if (!res.ok) throw new Error('Supabase ' + table + ': HTTP ' + res.status + ' ' + (await res.text()).slice(0, 200));
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

// Buduje bazę SQLite (w pamięci albo w pliku) z pobranych wierszy tabel publicznych: data[i] odpowiada PUBLIC_TABLES[i].
function buildDb(data, file) {
  const db = D.open(file || ':memory:');
  migrate(db);
  // Tabele tożsamości i PKD spółek (w SQLite tworzone przez moduł enrich, którego nie ma w paczce Vercel).
  db.exec(`CREATE TABLE IF NOT EXISTS company_identity (company_id TEXT PRIMARY KEY, lei TEXT, krs TEXT, nip TEXT, regon TEXT, legal_name TEXT,
      last_entry_date TEXT, source TEXT, fetched_at TEXT);
    CREATE TABLE IF NOT EXISTS company_pkd (company_id TEXT NOT NULL, classification_id TEXT NOT NULL, code TEXT NOT NULL, description TEXT,
      is_primary INTEGER NOT NULL DEFAULT 0, source TEXT, source_url TEXT, fetched_at TEXT, PRIMARY KEY (company_id, classification_id, code));
    CREATE INDEX IF NOT EXISTS company_pkd_code ON company_pkd(code);`);
  db.exec('PRAGMA foreign_keys = OFF');
  const counts = {};
  db.exec('BEGIN');
  try {
    PUBLIC_TABLES.forEach((t, i) => {
      const rows = data[i];
      counts[t.name] = rows.length;
      if (!rows.length) return;
      const cols = db.prepare('PRAGMA table_info("' + t.name + '")').all().map((c) => c.name).filter((c) => c in rows[0]);
      db.exec('DELETE FROM "' + t.name + '"');
      const ins = db.prepare('INSERT INTO "' + t.name + '" (' + cols.map((c) => '"' + c + '"').join(',') + ') VALUES (' + cols.map(() => '?').join(',') + ')');
      rows.forEach((r) => ins.run(...cols.map((c) => (r[c] === undefined ? null : typeof r[c] === 'boolean' ? (r[c] ? 1 : 0) : r[c]))));
    });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  db.exec('PRAGMA foreign_keys = ON');
  return { db, counts };
}

// Zwraca bazę SQLite w pamięci z danymi publicznymi (Data API, klucz publiczny). Rzuca błąd, gdy któraś tabela się nie pobierze.
async function hydrate(opts) {
  const o = opts || {};
  const base = o.url || process.env.SUPABASE_URL, key = o.key || process.env.SUPABASE_ANON_KEY;
  if (!base || !key) throw new Error('Brak SUPABASE_URL lub SUPABASE_ANON_KEY');
  const f = o.fetch || fetch;
  const started = Date.now();
  const data = await Promise.all(PUBLIC_TABLES.map((t) => fetchAll(base, key, t.name, t.order, f)));
  const { db, counts } = buildDb(data);
  return { db, counts, ms: Date.now() - started };
}

module.exports = { hydrate, buildDb, PUBLIC_TABLES };
