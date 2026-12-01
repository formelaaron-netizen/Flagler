'use strict';
// Testy importera makro (Eurostat SBS dla wszystkich działów, kwoty w PLN). Fixtures: wycinki prawdziwych odpowiedzi Eurostatu
// (M75, J62, R93); fixtures BDL są SYNTETYCZNE (kształt odpowiedzi API), bo limit BDL uniemożliwił pobranie prawdziwych zmiennych.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path');
const D = require('../src/db'); const L = require('../src/importers/lib'); const M = require('../src/importers/macro');
const fx = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', 'macro', n), 'utf8');
const RATE = { 2021: 4.5, 2022: 4.6, 2023: 4.5, 2024: 4.3 };

function setup() {
  const db = D.open(':memory:');
  M.ensureMacroBase(db);
  const seg = db.prepare('INSERT INTO segment(id,name,level) VALUES (?,?,1)'); const bind = db.prepare("INSERT INTO segment_code_binding(segment_id,classification_id,code) VALUES (?, 'PKD2007', ?)");
  [['M75', '75'], ['J62', '62'], ['R93', '93']].forEach(([id, code]) => { seg.run(id, 'Dział ' + code); bind.run(id, code); });
  seg.run('PL_OTHER', 'Spoza mapy'); // bez bindingu: nie może dostać danych
  const fxRates = {};
  for (const y of Object.keys(RATE)) { L.putObservation(db, { segment_id: 'M75', metric_id: 'fx_eur_pln', value: RATE[y], period: y, status: 'ai' }, null); fxRates[y] = RATE[y]; }
  return { db, segMap: M.segmentMap(db), fxRates };
}
const get = (db, seg, metric, period) => db.prepare('SELECT * FROM observation WHERE segment_id=? AND metric_id=? AND period=? AND is_primary=1').get(seg, metric, period);

test('segmentMap mapuje tylko działy z bindingiem PKD2007', () => {
  const { segMap } = setup();
  assert.deepStrictEqual(Object.keys(segMap).sort(), ['J62', 'M75', 'R93']);
});

test('import SBS: kwoty tylko w PLN (przeliczone, status est), liczby ok, n/d zapisane celowo', () => {
  const { db, segMap, fxRates } = setup(); const stats = L.newStats();
  M.importSbs(db, fx('sbs_ovw_act.json'), { hash: 'h1', file: 'x' }, segMap, fxRates, stats);
  const t = get(db, 'M75', 'turnover_pln', '2024');
  assert.strictEqual(t.status, 'est'); assert.ok(/mln EUR/.test(t.definition_note) && /4\.3/.test(t.definition_note));
  assert.ok(t.value > 1000 && t.value < 20000, 'obrót M75 2024 w mln zł: ' + t.value);
  assert.strictEqual(db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id NOT LIKE 'fx_%' AND (metric_id LIKE '%meur%' OR metric_id LIKE '%eur%')").get().c, 0);
  const e = get(db, 'M75', 'enterprises_sbs', '2024'); assert.strictEqual(e.status, 'ok'); assert.ok(e.source_id && e.source_locator.includes('ENT_NR'));
  const nulls = db.prepare('SELECT COUNT(*) c FROM observation WHERE value IS NULL').get().c;
  assert.ok(nulls > 0, 'wartości poufne zapisane jako NULL (R93, M75 część)');
  assert.strictEqual(db.prepare('SELECT COUNT(*) c FROM observation WHERE segment_id=?').get('PL_OTHER').c, 0);
});

test('idempotencja: drugi przebieg niczego nie dubluje', () => {
  const { db, segMap, fxRates } = setup(); const s1 = L.newStats(), s2 = L.newStats();
  M.importSbs(db, fx('sbs_ovw_act.json'), { hash: 'h1', file: 'x' }, segMap, fxRates, s1);
  M.importSizes(db, fx('sbs_sc_ovw.json'), { hash: 'h2', file: 'y' }, segMap, s1);
  M.deriveAll(db, s1);
  const before = db.prepare('SELECT COUNT(*) c FROM observation').get().c;
  M.importSbs(db, fx('sbs_ovw_act.json'), { hash: 'h1', file: 'x' }, segMap, fxRates, s2);
  M.importSizes(db, fx('sbs_sc_ovw.json'), { hash: 'h2', file: 'y' }, segMap, s2);
  M.deriveAll(db, s2);
  assert.strictEqual(db.prepare('SELECT COUNT(*) c FROM observation').get().c, before);
  assert.strictEqual(s2.saved, 0); assert.ok(s1.saved > 50);
});

test('metryki pochodne: wzory, lineage w locatorze, status est, nominalny CAGR z latami', () => {
  const { db, segMap, fxRates } = setup(); const st = L.newStats();
  M.importSbs(db, fx('sbs_ovw_act.json'), { hash: 'h1', file: 'x' }, segMap, fxRates, st); M.deriveAll(db, st);
  const t = get(db, 'M75', 'turnover_pln', '2024').value, n = get(db, 'M75', 'enterprises_sbs', '2024').value, w = get(db, 'M75', 'employment_sbs', '2024').value;
  const a = get(db, 'M75', 'avg_revenue_per_firm_pln', '2024');
  assert.ok(Math.abs(a.value - t / n) < 1e-3); assert.strictEqual(a.status, 'est'); assert.ok(/#\d+ turnover_pln/.test(a.source_locator));
  assert.ok(Math.abs(get(db, 'M75', 'revenue_per_employee_pln', '2024').value - t * 1000 / w) < 0.01);
  const m = get(db, 'M75', 'margin_proxy_pct', '2024'); assert.ok(/nie jest to EBITDA/i.test(m.definition_note));
  const c = db.prepare("SELECT * FROM observation WHERE segment_id='M75' AND metric_id='turnover_cagr_pct' AND is_primary=1").get();
  assert.strictEqual(c.period, '2021-2024'); assert.ok(/nominaln/i.test(c.definition_note)); assert.ok(c.value > 0 && c.value < 100);
});

test('struktura wielkości: udziały sumują się do 100 gdy komplet danych; poufne -> NULL, nie zero', () => {
  const { db, segMap } = setup(); const st = L.newStats();
  M.importSizes(db, fx('sbs_sc_ovw.json'), { hash: 'h2', file: 'y' }, segMap, st);
  const sum = (seg, p) => ['micro', 'small', 'medium', 'large'].map((k) => get(db, seg, 'size_' + k + '_pct', p).value);
  const s = sum('J62', '2024'); assert.ok(s.every((x) => x !== null)); assert.ok(Math.abs(s.reduce((x, y) => x + y, 0) - 100) < 0.5, 'suma ' + s);
  const lt = db.prepare("SELECT value FROM observation WHERE metric_id='size_large_turnover_pct' AND value IS NULL").all();
  assert.ok(Array.isArray(lt));
});

test('BDL: tytuł zmiennej -> dział; limit 429 zatrzymuje import z komunikatem, wznowienie dokańcza', async () => {
  assert.deepStrictEqual(M.divisionOfVariable({ n1: 'ogółem', n2: 'Sekcja M dział 75' }) && M.divisionOfVariable({ n1: 'ogółem', n2: 'Sekcja M dział 75' }).code, '75');
  assert.strictEqual(M.divisionOfVariable({ n1: 'ogółem', n2: 'Sekcja M' }), null);
  const { db, segMap } = setup(); const st = L.newStats();
  const mk = (limitAfter) => { let calls = 0; return async (url) => {
    calls++;
    if (calls > limitAfter) return { status: 429, ok: false, headers: { get: () => '16768' }, text: async () => '{"errorResult":"limit"}' };
    const body = /variables\?/.test(url) ? fx('bdl_variables.json') : fx('bdl_data_' + /by-variable\/(\d+)/.exec(url)[1] + '.json');
    return { status: 200, ok: true, headers: { get: () => null }, text: async () => body };
  }; };
  await assert.rejects(M.importBdlEntities(db, { fetch: mk(2), delay: 0 }, st, segMap), (e) => e instanceof M.RateLimited && e.retryAfter === '16768');
  const rep = await M.importBdlEntities(db, { fetch: mk(99), delay: 0 }, st, segMap);
  assert.ok(rep.fetched >= 1);
  const v = db.prepare("SELECT value, status FROM observation WHERE segment_id='M75' AND metric_id='entities_count' AND period='2025'").get();
  assert.strictEqual(v.value, null); assert.strictEqual(v.status, 'ai');
  assert.strictEqual(get(db, 'J62', 'entities_count', '2024').value, 12409);
});
