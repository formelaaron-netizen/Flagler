'use strict';
// Synchronizacja SQLite -> Supabase (Postgres) przez Supabase Management API (POST /v1/projects/{ref}/database/query).
// Token dostępu dokleja proxy środowiska albo zmienna SUPABASE_ACCESS_TOKEN (nigdy w repo).
// Użycie (z backend/):
//   SUPABASE_PROJECT_REF=xxxx node src/pg/supabase_sync.js [--db plik.sqlite] [--schema-only] [--tables a,b]
// Idempotentne: migracje są pisane jako IF NOT EXISTS, a dane wchodzą przez upsert po kluczu głównym.
// Dane osobowe (waitlist, outbox, users, sessions) NIE są kopiowane.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const API = 'https://api.supabase.com/v1/projects/';
// Kolejność zgodna z kluczami obcymi. pk: kolumny klucza głównego (do upsertu).
const TABLES = [
  { name: 'classification', pk: ['id'] },
  { name: 'segment', pk: ['id'], order: 'level, rowid' },
  { name: 'segment_code_binding', pk: ['segment_id', 'classification_id', 'code'] },
  { name: 'metric', pk: ['id'] },
  { name: 'source_document', pk: ['id'], identity: true, key: ['name'] },
  { name: 'company', pk: ['id'] },
  { name: 'company_identity', pk: ['company_id'] },
  { name: 'company_pkd', pk: ['company_id', 'classification_id', 'code'] },
  { name: 'observation', pk: ['id'], identity: true, key: ['segment_id', 'company_id', 'metric_id', 'period'] },
  { name: 'manual_input', pk: ['segment_id', 'key'] },
  { name: 'capital_investment', pk: ['id'], identity: true, key: ['country', 'stage', 'period', 'measure'] },
  { name: 'edit_log', pk: ['id'], identity: true, insertOnly: true }
];

async function sql(ref, query, opts) {
  const o = opts || {};
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.SUPABASE_ACCESS_TOKEN) headers.Authorization = 'Bearer ' + process.env.SUPABASE_ACCESS_TOKEN;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await (o.fetch || fetch)(API + ref + '/database/query', { method: 'POST', headers, body: JSON.stringify({ query }) });
    const text = await res.text();
    if (res.ok) { try { return JSON.parse(text); } catch (e) { return text; } }
    if (res.status < 500 && res.status !== 429) throw new Error('Supabase SQL HTTP ' + res.status + ': ' + text.slice(0, 400));
    if (attempt === 4) throw new Error('Supabase SQL HTTP ' + res.status + ' po 4 próbach: ' + text.slice(0, 200));
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

// Literał JSON w dolarowym cudzysłowie z losowym znacznikiem (nie może wystąpić w danych).
function dollar(json) {
  let tag;
  do { tag = 'j' + crypto.randomBytes(5).toString('hex'); } while (json.includes('$' + tag + '$'));
  return '$' + tag + '$' + json + '$' + tag + '$';
}

function upsertSql(table, cols, pk, rows) {
  const list = cols.map((c) => '"' + c + '"').join(', ');
  const upd = cols.filter((c) => !pk.includes(c)).map((c) => '"' + c + '" = EXCLUDED."' + c + '"').join(', ');
  return 'INSERT INTO public."' + table + '" (' + list + ') SELECT ' + list + ' FROM jsonb_populate_recordset(NULL::public."' + table + '", ' +
    dollar(JSON.stringify(rows)) + '::jsonb) ON CONFLICT (' + pk.map((c) => '"' + c + '"').join(', ') + ') ' +
    (upd ? 'DO UPDATE SET ' + upd : 'DO NOTHING') + ';';
}

async function applyMigrations(ref, log) {
  const dir = path.join(__dirname, '..', '..', 'db', 'supabase');
  const files = fs.readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  for (const f of files) { await sql(ref, fs.readFileSync(path.join(dir, f), 'utf8')); log('migracja ' + f + ': OK'); }
  return files;
}

async function copyData(ref, sqlite, opts, log) {
  const o = opts || {}; const out = {};
  const pgCols = {};
  (await sql(ref, "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'")).forEach((r) => {
    (pgCols[r.table_name] = pgCols[r.table_name] || new Set()).add(r.column_name);
  });
  for (const t of TABLES) {
    if (o.tables && !o.tables.includes(t.name)) continue;
    const exists = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t.name);
    if (!exists) { out[t.name] = 'brak w SQLite'; continue; }
    const cols = sqlite.prepare('PRAGMA table_info("' + t.name + '")').all().map((c) => c.name).filter((c) => pgCols[t.name] && pgCols[t.name].has(c));
    const rows = sqlite.prepare('SELECT ' + cols.map((c) => '"' + c + '"').join(', ') + ' FROM "' + t.name + '" ORDER BY ' + (t.order || 'rowid')).all();
    const batch = o.batch || 400;
    for (let i = 0; i < rows.length; i += batch) {
      const part = rows.slice(i, i + batch).map((r) => Object.assign({}, r));
      // Ochrona przed kolizją: do Supabase piszą też inne procesy (np. sesje badawcze). Jeśli rekord o tym samym id
      // opisuje coś innego (inna nazwa źródła, inna metryka/okres), przerywamy zamiast nadpisywać cudze dane.
      if (t.key) {
        const ids = part.map((r) => Number(r.id)).filter(Number.isFinite);
        const existing = ids.length ? await sql(ref, 'SELECT id, ' + t.key.map((k) => '"' + k + '"').join(', ') + ' FROM public."' + t.name + '" WHERE id IN (' + ids.join(',') + ')') : [];
        const local = new Map(part.map((r) => [Number(r.id), r]));
        const clash = existing.filter((e) => t.key.some((k) => String(e[k] ?? '') !== String(local.get(Number(e.id))[k] ?? '')));
        if (clash.length) throw new Error('Kolizja identyfikatorów w ' + t.name + ' (id: ' + clash.slice(0, 10).map((e) => e.id).join(', ') + '): w Supabase są pod nimi inne dane. Synchronizacja przerwana, nic nie nadpisano w tej paczce.');
      }
      const q = upsertSql(t.name, cols, t.pk, part);
      await sql(ref, t.insertOnly ? q.replace(/DO UPDATE SET [\s\S]*;$/, 'DO NOTHING;') : q);
    }
    if (t.identity && rows.length) await sql(ref, "SELECT setval(pg_get_serial_sequence('public.\"" + t.name + "\"', 'id'), (SELECT max(id) FROM public.\"" + t.name + '"));');
    const cnt = await sql(ref, 'SELECT count(*)::int AS c FROM public."' + t.name + '"');
    out[t.name] = { sqlite: rows.length, postgres: cnt[0].c };
    log(t.name + ': SQLite ' + rows.length + ' -> Postgres ' + cnt[0].c);
  }
  return out;
}

async function main() {
  const a = process.argv.slice(2);
  const ref = process.env.SUPABASE_PROJECT_REF;
  if (!ref) throw new Error('Ustaw SUPABASE_PROJECT_REF (identyfikator projektu, nie sekret).');
  const file = a.includes('--db') ? a[a.indexOf('--db') + 1] : path.join(__dirname, '..', '..', 'data', 'flagler.sqlite');
  const tables = a.includes('--tables') ? a[a.indexOf('--tables') + 1].split(',') : null;
  const log = (m) => console.log(m);
  await applyMigrations(ref, log);
  if (a.includes('--schema-only')) return;
  // Kopiowanie danych z pliku SQLite to tryb historyczny (pierwsza migracja). Dane publiczne importujemy teraz przez
  // src/pg/import_supabase.js (Supabase jako jedyne źródło prawdy, numery nadaje baza). Ten tryb wymaga jawnej flagi.
  if (!a.includes('--legacy-copy')) throw new Error('Kopiowanie danych z SQLite jest wyłączone. Użyj src/pg/import_supabase.js (albo --legacy-copy, jeśli naprawdę wiesz, co robisz).');
  const sqlite = new DatabaseSync(file, { readOnly: true });
  const res = await copyData(ref, sqlite, { tables }, log);
  const bad = Object.entries(res).filter(([, v]) => typeof v === 'object' && v.postgres < v.sqlite);
  if (bad.length) { console.error('UWAGA: mniej rekordów w Postgresie niż w SQLite:', bad.map(([k]) => k).join(', ')); process.exitCode = 1; }
}

if (require.main === module) main().catch((e) => { console.error('BŁĄD:', e.message); process.exit(1); });
module.exports = { sql, upsertSql, dollar, applyMigrations, copyData, TABLES };
