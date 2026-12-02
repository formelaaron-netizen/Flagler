const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
const D = require('../src/db'); const L = require('../src/importers/lib'); const W = require('../src/importers/wages');
const FX = (n) => path.join(__dirname, 'fixtures', 'wages', n);

function mkdb() {
  const db = D.open(':memory:'); W.ensureBase(db);
  db.exec("INSERT INTO segment(id,name,level) VALUES ('M','Sekcja M',1),('M75','Weterynaria',2)");
  db.exec("INSERT INTO segment_code_binding(segment_id,classification_id,code) VALUES ('M','PKD2007','M'),('M75','PKD2007','75')");
  return db;
}

test('segKeyOf i pickVariables: płace i pracujący wg sekcji/działów', () => {
  assert.equal(W.segKeyOf('Sekcja M dział 75'), 'M75'); assert.equal(W.segKeyOf('Sekcja M'), 'M'); assert.equal(W.segKeyOf('ogółem'), null);
  const v = W.pickVariables(JSON.parse(fs.readFileSync(FX('vars_syntetyczne.json'), 'utf8')).results);
  assert.deepEqual(v.wages, { M75: 9001, M: 9004, U99: 9006 }); assert.deepEqual(v.emp, { M75: 9002, M: 9005 });
});

test('parseValues: tajemnica statystyczna jako null', () => {
  const p = W.parseValues(fs.readFileSync(FX('data_wages_syntetyczne.json'), 'utf8'));
  assert.equal(p.length, 3); assert.equal(p[0].val, 600000); assert.equal(p[2].secret, true); assert.equal(p[2].val, null);
});

test('import (bez sieci, z cache) + avg_wage_pln + idempotencja', async () => {
  const db = mkdb(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wages-'));
  fs.copyFileSync(FX('vars_syntetyczne.json'), path.join(dir, 'bdl-wages-vars-P2869-p0.json'));
  for (const [id, f] of [[9001, 'data_wages_syntetyczne.json'], [9004, 'data_wages_syntetyczne.json'], [9002, 'data_emp_syntetyczne.json'], [9005, 'data_emp_syntetyczne.json']]) fs.copyFileSync(FX(f), path.join(dir, 'bdl-wages-data-' + id + '.json'));
  const noNet = () => { throw new Error('nie wolno używać sieci w teście'); };
  const s = L.newStats();
  const rep = await W.importBdlWages(db, { rawDir: dir, fetch: noNet, delay: 0 }, s);
  assert.equal(rep.divisionsWithWages, 2); assert.ok(rep.notes.some((n) => /U99/.test(n)));
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id='wages_total' AND segment_id='M75'").get().c, 3);
  const n = db.prepare("SELECT value, status FROM observation WHERE metric_id='wages_total' AND segment_id='M75' AND period='2024'").get();
  assert.equal(n.value, null); assert.equal(n.status, 'ai');
  const a = W.deriveAvgWage(db, s);
  assert.equal(a.segments, 2);
  // 600000 tys. zł * 1000 / 12000 / 12 = 4166.67 -> 4167
  const w = db.prepare("SELECT value, status, source_locator FROM observation WHERE metric_id='avg_wage_pln' AND segment_id='M75' AND period='2022'").get();
  assert.equal(w.value, 4167); assert.equal(w.status, 'est'); assert.match(w.source_locator, /wages_total/);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id='avg_wage_pln' AND segment_id='M75' AND period='2024'").get().c, 0);
  const before = db.prepare('SELECT COUNT(*) c FROM observation').get().c;
  await W.importBdlWages(db, { rawDir: dir, fetch: noNet, delay: 0 }, L.newStats()); W.deriveAvgWage(db, L.newStats());
  assert.equal(db.prepare('SELECT COUNT(*) c FROM observation').get().c, before);
});

test('429 -> RateLimited, bez zapisu', async () => {
  const db = mkdb(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wages-'));
  const f429 = async () => ({ status: 429, headers: { get: () => '1234' }, ok: false, text: async () => '' });
  await assert.rejects(() => W.importBdlWages(db, { rawDir: dir, fetch: f429, delay: 0 }, L.newStats()), /limit zapytań/);
});

test('labour_cost_per_employee_pln z personnel_cost_pln i employment_sbs', () => {
  const db = mkdb(); const add = (m, v) => D.addObservation(db, { segment_id: 'M75', metric_id: m, value: v, period: '2023', status: 'est', entered_by: 'test' });
  add('personnel_cost_pln', 600); add('employment_sbs', 12000);
  const r = W.deriveLabourCost(db, L.newStats()); assert.equal(r.segments, 1);
  const o = db.prepare("SELECT value, status, definition_note FROM observation WHERE metric_id='labour_cost_per_employee_pln'").get();
  assert.equal(o.value, 50); assert.equal(o.status, 'est'); assert.match(o.definition_note, /nie jest wynagrodzenie brutto/);
});
