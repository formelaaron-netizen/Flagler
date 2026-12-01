const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path');
const D = require('../src/db');
const L = require('../src/importers/lib');
const ICT = require('../src/importers/ict');
const { parseJsonStat } = require('../src/importers/jsonstat');
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'ict', 'isoc_eb_ain2_pl.json'), 'utf8');

function mkdb() {
  const db = D.open(':memory:');
  L.ensureBase(db);
  ICT.ensureMetrics(db);
  const ins = db.prepare('INSERT INTO segment(id,name,level) VALUES (?,?,?)');
  ins.run('J', 'Informacja i komunikacja', 0); ins.run('M', 'Działalność profesjonalna', 0); ins.run('J62', 'Programowanie', 1); ins.run('M75', 'Weterynaria', 1);
  return db;
}
const meta = { dataset: 'isoc_eb_ain2', hash: 'h1', file: 'data/raw/x.json' };

test('parser JSON-stat zwraca kody wymiarów i wartości', () => {
  const rows = parseJsonStat(JSON.parse(FX), ['indic_is', 'nace_r2', 'time', 'unit', 'size_emp']);
  assert.ok(rows.length > 0);
  const r = rows.find((x) => x.nace_r2 === 'J' && x.indic_is === 'E_AI_TANY' && x.time === '2025');
  assert.ok(r && typeof r.value === 'number');
});

test('import: sekcja J dostaje wartość ze źródłem, linkiem i lokalizacją (status ok)', () => {
  const db = mkdb(); const st = L.newStats();
  ICT.importDoc(db, FX, meta, st);
  const o = db.prepare("SELECT o.*, s.url FROM observation o JOIN source_document s ON s.id=o.source_id WHERE o.segment_id='J' AND o.metric_id='ict_ai_pct' AND o.period='2025'").get();
  assert.ok(o); assert.equal(o.status, 'ok'); assert.match(o.url, /^https:\/\/ec\.europa\.eu\/eurostat\/databrowser\/view\/isoc_eb_ain2/);
  assert.match(o.source_locator, /isoc_eb_ain2 \| indic_is=E_AI_TANY \| nace_r2=J /); assert.equal(o.src_system, 'NACE2');
});

test('import: agregat J62_J63 trafia na J62 jako przybliżenie (est) z notą', () => {
  const db = mkdb(); ICT.importDoc(db, FX, meta, L.newStats());
  const o = db.prepare("SELECT * FROM observation WHERE segment_id='J62' AND metric_id='ict_ai_pct' AND period='2025'").get();
  assert.ok(o); assert.equal(o.status, 'est'); assert.match(o.definition_note, /działy 62 i 63/);
});

test('import: agregat M73-M75 (zawiera weterynarię) NIE jest przypisywany do M75 ani do M', () => {
  const db = mkdb(); ICT.importDoc(db, FX, meta, L.newStats());
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE segment_id='M75'").get().c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE segment_id='M' AND src_code='M73-M75'").get().c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE segment_id='M' AND src_code='M'").get().c > 0, true);
});

test('import jest idempotentny', () => {
  const db = mkdb(); const a = L.newStats(); ICT.importDoc(db, FX, meta, a);
  const b = L.newStats(); ICT.importDoc(db, FX, meta, b);
  assert.ok(a.saved > 0); assert.equal(b.saved, 0); assert.equal(b.skipped, a.saved);
});

test('lata, w których wskaźnika w ogóle nie badano, nie dają n/d', () => {
  const j = JSON.parse(FX); // usuń wszystkie wartości z 2024 dla E_AI_TNLG (rok nie badany) i sprawdź brak null
  const ids = j.id; const size = j.size; const tk = Object.keys(j.dimension.time.category.index);
  const ii = Object.keys(j.dimension.indic_is.category.index).indexOf('E_AI_TNLG');
  const ti = tk.indexOf('2024');
  const total = size.reduce((a, b) => a * b, 1);
  for (let f = 0; f < total; f++) {
    let rest = f; const pos = {}; for (let d = ids.length - 1; d >= 0; d--) { pos[ids[d]] = rest % size[d]; rest = Math.floor(rest / size[d]); }
    if (pos.indic_is === ii && pos.time === ti) delete j.value[String(f)];
  }
  const db = mkdb(); const st = L.newStats(); ICT.importDoc(db, JSON.stringify(j), meta, st);
  const n = db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id='ict_genai_text_pct' AND period='2024'").get().c;
  assert.equal(n, 0);
});
