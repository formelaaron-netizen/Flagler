const test = require('node:test'); const assert = require('node:assert');
const path = require('node:path');
const D = require('../src/db'); const { seed } = require('../src/seed'); const { exportFlaglerDb } = require('../src/export');
const F = globalThis.FlaglerDB;
const db = D.open(':memory:'); seed(db);
const ex = exportFlaglerDb(db); const orig = F.seed();

test('seed jest idempotentny', () => {
  const before = db.prepare('SELECT COUNT(*) c FROM observation').get().c;
  assert.equal(seed(db).skipped, true);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM observation').get().c, before);
});
test('żadne "ok" bez linku i lokalizacji; wartości demo oznaczone', () => {
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation o LEFT JOIN source_document s ON s.id=o.source_id WHERE o.status='ok' AND (s.url IS NULL OR o.source_locator IS NULL)").get().c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE definition_note NOT LIKE 'DEMO:%'").get().c, 0);
});
test('eksport ma te same węzły i firmy co seed makiety', () => {
  assert.deepEqual(ex.nodes.map((n) => n.id), orig.nodes.map((n) => n.id));
  assert.equal(ex.companies.length, orig.companies.length);
  const m75 = ex.nodes.find((n) => n.id === 'M75');
  assert.equal(m75.v25, '8,4'); assert.equal(m75.yLatest, 2025); assert.equal(m75.alts[0].v, '9,6');
  assert.equal(m75.src.name, 'Raport branżowy X (demo)');
});
test('round-trip: derive i score identyczne dla węzłów profilowanych i ich dzieci', () => {
  const ids = orig.nodes.filter((n) => n.p).map((n) => n.id).concat(['M7500', 'vd', 'J6201', 'M', 'R93']);
  ids.forEach((id) => {
    const a = F.derive(orig, id), b = F.derive(ex, id);
    ['size', 's20', 'sizeSt', 'cagr', 'fcg', 'ebitda', 'mdef', 'cr5', 'cr10', 'structSt'].forEach((k) => assert.deepEqual(b[k], a[k], id + '.' + k));
    assert.equal(b.structure.key, a.structure.key);
    assert.deepEqual(b.leaders.map((x) => [x.id, x.rev, x.status]), a.leaders.map((x) => [x.id, x.rev, x.status]), id + ' leaders');
    assert.deepEqual(b.children.map((x) => [x.id, x.size]), a.children.map((x) => [x.id, x.size]));
    const sa = F.score(orig, id), sb = F.score(ex, id);
    assert.deepEqual(sb.factors, sa.factors, id + ' factors'); assert.equal(sb.total, sa.total); assert.equal(sb.confidence, sa.confidence);
  });
});
