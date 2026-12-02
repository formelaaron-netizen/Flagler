'use strict';
// Import "Supabase-first": jedno źródło prawdy dla danych publicznych.
//  1. Pobiera aktualne dane publiczne z Supabase (Management API) do SQLite w pamięci.
//  2. Uruchamia wskazane importery bez zmian (działają na tej kopii).
//  3. Wysyła do Supabase wyłącznie różnicę:
//     - tabele z kluczem naturalnym (segment, metric, company...): upsert/usunięcie po kluczu,
//     - tabele z numerami (source_document, observation, capital_investment, edit_log): NOWE wiersze bez numerów,
//       numery nadaje Supabase (brak kolizji z innymi procesami piszącymi do bazy), zmienione wiersze aktualizowane
//       po numerze pobranym z Supabase, usunięte usuwane.
//  4. Opcjonalnie zapisuje kopię zapasową dla Vercel z danych w Supabase (--snapshot plik).
// Użycie (z backend/):
//   NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=xxxx node src/pg/import_supabase.js --only hicp [--dry-run] [--snapshot ../deploy/vercel/data/flagler.sqlite]
const fs = require('node:fs');
const { sql, upsertSql, dollar } = require('./supabase_sync');
const { buildDb, PUBLIC_TABLES } = require('./hydrate');

const NATURAL = {
  classification: ['id'], segment: ['id'], segment_code_binding: ['segment_id', 'classification_id', 'code'], metric: ['id'],
  company: ['id'], company_identity: ['company_id'], company_pkd: ['company_id', 'classification_id', 'code'], manual_input: ['segment_id', 'key']
};
const NUMBERED = ['source_document', 'observation', 'capital_investment', 'edit_log'];
const PAGE = 5000;

async function loadAll(ref, opts) {
  const tables = PUBLIC_TABLES.concat([{ name: 'edit_log', order: 'id' }]);
  const data = [];
  for (const t of tables) {
    const rows = [];
    for (let off = 0; ; off += PAGE) {
      const page = await sql(ref, 'SELECT * FROM public."' + t.name + '" ORDER BY ' + t.order + ' LIMIT ' + PAGE + ' OFFSET ' + off, opts);
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    data.push(rows);
  }
  return { tables, data };
}

function snapshot(db, table, keyCols) {
  const map = new Map();
  db.prepare('SELECT * FROM "' + table + '"').all().forEach((r) => { const o = Object.assign({}, r); map.set(keyCols.map((k) => String(o[k])).join('\u0001'), o); });
  return map;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function diff(before, after) {
  const added = [], changed = [], removed = [];
  after.forEach((v, k) => { if (!before.has(k)) added.push(v); else if (!same(before.get(k), v)) changed.push(v); });
  before.forEach((v, k) => { if (!after.has(k)) removed.push(v); });
  return { added, changed, removed };
}

function pgCols(cols, table, pg) { return cols.filter((c) => pg[table] && pg[table].has(c)); }
const lit = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : dollar(String(v)));

// Główna funkcja. importers: tablica funkcji async (db) => stats. Zwraca raport różnic (i co wysłano).
async function importToSupabase(ref, importers, opts) {
  const o = opts || {}; const log = o.log || (() => {});
  const { tables, data } = await loadAll(ref, o);
  const { db } = buildDb(data.slice(0, PUBLIC_TABLES.length));
  const el = data[data.length - 1];
  if (el.length) { const ins = db.prepare('INSERT INTO edit_log (id, at, actor, action, entity, entity_id, detail_json) VALUES (?,?,?,?,?,?,?)'); el.forEach((r) => ins.run(r.id, r.at, r.actor, r.action, r.entity, r.entity_id, r.detail_json)); }
  log('pobrano z Supabase: ' + tables.map((t, i) => t.name + ' ' + data[i].length).join(', '));
  const keyOf = (t) => NATURAL[t] || ['id'];
  const before = {}; tables.forEach((t) => { before[t.name] = snapshot(db, t.name, keyOf(t.name)); });
  const stats = [];
  for (const run of importers) stats.push(await run(db));
  const report = {};
  tables.forEach((t) => { report[t.name] = diff(before[t.name], snapshot(db, t.name, keyOf(t.name))); });
  const summary = Object.fromEntries(Object.entries(report).map(([k, d]) => [k, { nowe: d.added.length, zmienione: d.changed.length, usunięte: d.removed.length }]).filter(([, v]) => v.nowe || v.zmienione || v.usunięte));
  log('różnica: ' + JSON.stringify(summary));
  if (o.dryRun) return { stats, summary, pushed: false };

  const pg = {};
  (await sql(ref, "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'", o)).forEach((r) => { (pg[r.table_name] = pg[r.table_name] || new Set()).add(r.column_name); });
  // 1) tabele z kluczem naturalnym (kolejność kluczy obcych)
  for (const t of Object.keys(NATURAL)) {
    const d = report[t]; if (!d) continue;
    const rows = d.added.concat(d.changed);
    if (rows.length) { const cols = pgCols(Object.keys(rows[0]), t, pg); for (let i = 0; i < rows.length; i += 400) await sql(ref, upsertSql(t, cols, NATURAL[t], rows.slice(i, i + 400)), o); }
    for (const r of d.removed) await sql(ref, 'DELETE FROM public."' + t + '" WHERE ' + NATURAL[t].map((k) => '"' + k + '" = ' + lit(r[k])).join(' AND '), o);
  }
  // 2) źródła: nowe pojedynczo, żeby poznać numer nadany przez Supabase
  const srcMap = new Map();
  for (const r of report.source_document.added) {
    const cols = pgCols(Object.keys(r), 'source_document', pg).filter((c) => c !== 'id');
    const res = await sql(ref, 'INSERT INTO public.source_document (' + cols.map((c) => '"' + c + '"').join(', ') + ') VALUES (' + cols.map((c) => lit(r[c])).join(', ') + ') RETURNING id', o);
    srcMap.set(r.id, res[0].id);
  }
  const mapSrc = (r) => (r.source_id !== null && srcMap.has(r.source_id) ? Object.assign({}, r, { source_id: srcMap.get(r.source_id) }) : r);
  // 3) tabele z numerami: nowe bez numeru, zmienione po numerze, usunięte po numerze
  for (const t of ['source_document', 'observation', 'capital_investment', 'edit_log']) {
    const d = report[t];
    if (t !== 'source_document' && d.added.length) {
      const rows = d.added.map((r) => { const x = mapSrc(r); delete x.id; return x; });
      const cols = pgCols(Object.keys(rows[0]), t, pg);
      for (let i = 0; i < rows.length; i += 400) {
        const list = cols.map((c) => '"' + c + '"').join(', ');
        await sql(ref, 'INSERT INTO public."' + t + '" (' + list + ') SELECT ' + list + ' FROM jsonb_populate_recordset(NULL::public."' + t + '", ' + dollar(JSON.stringify(rows.slice(i, i + 400))) + '::jsonb);', o);
      }
    }
    for (const r of d.changed) {
      const x = mapSrc(r); const cols = pgCols(Object.keys(x), t, pg).filter((c) => c !== 'id');
      await sql(ref, 'UPDATE public."' + t + '" SET ' + cols.map((c) => '"' + c + '" = ' + lit(x[c])).join(', ') + ' WHERE id = ' + Number(x.id), o);
    }
    if (t !== 'edit_log' && t !== 'source_document') for (let i = 0; i < d.removed.length; i += 500) await sql(ref, 'DELETE FROM public."' + t + '" WHERE id IN (' + d.removed.slice(i, i + 500).map((r) => Number(r.id)).join(',') + ')', o);
  }
  log('wysłano do Supabase');
  return { stats, summary, pushed: true };
}

// Kopia zapasowa dla Vercel: plik SQLite z aktualnych danych publicznych w Supabase (bez danych osobowych).
async function writeSnapshot(ref, file, opts) {
  const { data } = await loadAll(ref, opts);
  const tmp = file + '.tmp';
  try { fs.unlinkSync(tmp); } catch (e) { /* brak */ }
  const { db, counts } = buildDb(data.slice(0, PUBLIC_TABLES.length), tmp);
  db.exec('PRAGMA journal_mode = DELETE'); db.close();
  fs.renameSync(tmp, file);
  return counts;
}

async function main() {
  const a = process.argv.slice(2);
  const ref = process.env.SUPABASE_PROJECT_REF;
  if (!ref) throw new Error('Ustaw SUPABASE_PROJECT_REF.');
  const arg = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
  const log = (m) => console.log(m);
  const only = arg('--only');
  if (only) {
    const MOD = { eurostat: '../importers/eurostat', nbp: '../importers/nbp', macro: '../importers/macro', bdl: '../importers/bdl', gus_fin: '../importers/gus_fin',
      oecd_vc: '../importers/oecd_vc', hicp: '../importers/hicp', ict: '../importers/ict', esef: '../importers/esef' };
    const names = only.split(',');
    names.forEach((n) => { if (!MOD[n]) throw new Error('Nieznany importer: ' + n); });
    const runs = names.map((n) => (db) => require(MOD[n]).run(db, {}));
    await importToSupabase(ref, runs, { dryRun: a.includes('--dry-run'), log });
  }
  const snap = arg('--snapshot');
  if (snap) log('kopia zapasowa: ' + JSON.stringify(await writeSnapshot(ref, snap)));
}

if (require.main === module) main().catch((e) => { console.error('BŁĄD:', e.message); process.exit(1); });
module.exports = { importToSupabase, writeSnapshot, diff, loadAll };
