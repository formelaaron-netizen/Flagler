// Skrypt synchronizacji SQLite -> Supabase: budowa zapytań i przebieg na atrapie API (bez sieci).
const test = require('node:test'); const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const S = require('../src/pg/supabase_sync');

test('upsert: kolumny w cudzysłowach, aktualizacja poza kluczem, JSON w bezpiecznym cudzysłowie dolarowym', () => {
  const q = S.upsertSql('metric', ['id', 'name'], ['id'], [{ id: 'x', name: "a'b $$ c" }]);
  assert.match(q, /INSERT INTO public\."metric" \("id", "name"\)/);
  assert.match(q, /ON CONFLICT \("id"\) DO UPDATE SET "name" = EXCLUDED\."name"/);
  const tag = q.match(/\$(j[0-9a-f]{10})\$/)[1];
  assert.equal(q.split('$' + tag + '$').length, 3, 'znacznik otwiera i zamyka literał');
  assert.ok(q.includes("a'b $$ c"), 'dane bez zmian, bez ucieczek');
});
test('kopiowanie: tylko kolumny istniejące w Postgresie, paczki, ustawienie sekwencji, bez tabel z danymi osobowymi', async () => {
  const lite = new DatabaseSync(':memory:');
  lite.exec("CREATE TABLE metric (id TEXT PRIMARY KEY, name TEXT, unit TEXT, definition TEXT, extra TEXT); CREATE TABLE waitlist (id INTEGER, email TEXT);");
  for (let i = 0; i < 5; i++) lite.prepare('INSERT INTO metric VALUES (?,?,?,?,?)').run('m' + i, 'n', 'u', 'd', 'x');
  lite.prepare("INSERT INTO waitlist VALUES (1,'a@b.pl')").run();
  const calls = [];
  const fake = async (url, init) => {
    const q = JSON.parse(init.body).query; calls.push(q);
    const body = /information_schema\.columns/.test(q) ? ['id', 'name', 'unit', 'definition'].map((c) => ({ table_name: 'metric', column_name: c }))
      : /count\(\*\)/.test(q) ? [{ c: 5 }] : [];
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const orig = global.fetch; global.fetch = fake;
  try {
    const out = await S.copyData('ref', lite, { tables: ['metric', 'waitlist'], batch: 2 }, () => {});
    assert.deepEqual(out.metric, { sqlite: 5, postgres: 5 });
    const inserts = calls.filter((q) => q.startsWith('INSERT INTO'));
    assert.equal(inserts.length, 3, '5 wierszy w paczkach po 2');
    assert.ok(!inserts.some((q) => q.includes('"extra"')), 'kolumna spoza schematu Postgres pominięta');
    assert.ok(!calls.some((q) => /waitlist/.test(q)), 'waitlist nie jest kopiowany');
  } finally { global.fetch = orig; }
});
