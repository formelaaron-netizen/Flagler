// Import "Supabase-first": wykrywanie różnic (bez sieci).
const test = require('node:test'); const assert = require('node:assert');
const { diff } = require('../src/pg/import_supabase');
test('diff: nowe, zmienione i usunięte wiersze po kluczu', () => {
  const before = new Map([['1', { id: 1, v: 'a' }], ['2', { id: 2, v: 'b' }], ['3', { id: 3, v: 'c' }]]);
  const after = new Map([['1', { id: 1, v: 'a' }], ['2', { id: 2, v: 'B' }], ['4', { id: 4, v: 'd' }]]);
  const d = diff(before, after);
  assert.deepEqual(d.added.map((r) => r.id), [4]);
  assert.deepEqual(d.changed.map((r) => r.id), [2]);
  assert.deepEqual(d.removed.map((r) => r.id), [3]);
});
test('diff: identyczne dane = brak zmian', () => {
  const m = new Map([['x', { id: 'x', n: 1 }]]);
  const d = diff(m, new Map([['x', { id: 'x', n: 1 }]]));
  assert.equal(d.added.length + d.changed.length + d.removed.length, 0);
});
