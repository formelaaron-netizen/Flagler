'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/db');
const E = require('../src/importers/esef');

const FX = path.join(__dirname, 'fixtures', 'esef');
const load = (n) => JSON.parse(fs.readFileSync(path.join(FX, n), 'utf8'));

test('parseFilingsPage + pickLatest: bierze najnowszy raport emitenta, preferuje JSON', () => {
  const f = E.parseFilingsPage(load('list.json'));
  assert.equal(f.length, 2);
  assert.ok(f[0].lei && f[0].name);
  const a = { id: '1', lei: 'X', period_end: '2022-12-31', date_added: '2023-03-01', json_url: '/a.json' };
  const b = { id: '2', lei: 'X', period_end: '2023-12-31', date_added: '2024-03-01', json_url: '/b.json' };
  const c = { id: '3', lei: 'X', period_end: '2024-12-31', date_added: '2025-03-01', json_url: null };
  assert.equal(E.pickLatest([a, b]).length, 1);
  assert.equal(E.pickLatest([a, b])[0].id, '2');
  assert.equal(E.pickLatest([a, b, c])[0].id, '2', 'raport bez JSON nie wygrywa z raportem z JSON');
});

test('extractFacts na prawdziwym wycinku raportu: okresy roczne, bez faktów z wymiarami', () => {
  const ex = E.extractFacts(load('forte-facts.json'));
  assert.equal(ex.skippedDim, 1, 'fakt-wabik z osią SeparateMember pominięty');
  // jedyny okres roczny (350-380 dni) to 2023-04-01..2024-03-31; okres 15-mies. (2022-01-01..2023-03-31) jest pominięty
  assert.equal(ex.periods.length, 1);
  const p = ex.periods[0];
  assert.equal(p.range, '2023-04-01..2024-03-31');
  assert.equal(p.year, 2024);
  assert.equal(p.revenue.value, 1030669000);
  assert.equal(p.ebit.value, -2467000);
  assert.equal(p.net.value, -60779000);
  assert.equal(p.assets.value, 1438382000);
  assert.equal(p.revenue.unit, 'iso4217:PLN');
});

test('importFiling: PLN wprost = ok, linki i lokalizacje, idempotencja', () => {
  const db = D.open(':memory:');
  const filing = { id: '9', lei: 'TESTLEI0000000000001', name: 'FORTE TEST', period_end: '2024-03-31', date_added: '2024-06-01 00:00:00',
    json_url: '/x/fte.json', viewer_url: '/x/reports/ixbrlviewer.html', sha256: 'abc123', report_url: null, package_url: null };
  const ex = E.extractFacts(load('forte-facts.json'));
  const st = { saved: 0, skipped: 0, nulls: 0 };
  db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run('x', 'x', 'x', 'x');
  E.METRICS.forEach((m) => db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(...m));
  const n = E.importFiling(db, filing, ex, {}, st);
  assert.equal(n, 6, 'przychody, EBIT, zysk netto, aktywa, EBITDA i marża');
  const rev = db.prepare("SELECT o.value, o.status, o.source_locator, o.period, s.url, s.license FROM observation o JOIN source_document s ON s.id=o.source_id WHERE o.company_id='lei-TESTLEI0000000000001' AND o.metric_id='company_revenue'").get();
  assert.equal(rev.value, 1030.669);
  assert.equal(rev.status, 'ok');
  assert.equal(rev.period, '2024');
  assert.match(rev.source_locator, /ifrs-full:Revenue/);
  assert.equal(rev.url, 'https://filings.xbrl.org/x/reports/ixbrlviewer.html');
  assert.match(rev.license, /do potwierdzenia/);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM company WHERE id='lei-TESTLEI0000000000001'").get().c, 1);
  // drugi przebieg: nic nowego
  const st2 = { saved: 0, skipped: 0, nulls: 0 };
  assert.equal(E.importFiling(db, filing, ex, {}, st2), 0);
  assert.equal(st2.saved, 0);
  assert.ok(st2.skipped >= 6);
});

test('waluta obca: przeliczenie po kursie NBP = est, EBITDA i marża obliczone, brak kursu = brak wartości', () => {
  const db = D.open(':memory:');
  E.METRICS.forEach((m) => db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(...m));
  const ex = E.extractFacts(load('synthetic-eur.json'));
  assert.equal(ex.periods.length, 1, 'okres 3-miesięczny pominięty');
  const filing = { id: '1', lei: 'SYNTHEURLEI000000001', name: 'SYNTETYCZNA', period_end: '2023-12-31', date_added: '2024-04-01 00:00:00', json_url: '/s.json', viewer_url: null, report_url: '/s/report', sha256: 'zz' };
  // brak kursu: nic pieniężnego, tylko zatrudnienie
  const st0 = { saved: 0, skipped: 0, nulls: 0 };
  E.importFiling(db, filing, ex, {}, st0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM observation WHERE metric_id='company_revenue'").get().c, 0);
  assert.equal(db.prepare("SELECT value FROM observation WHERE metric_id='company_employment'").get().value, 312);
  // z kursem 4,5
  const st = { saved: 0, skipped: 0, nulls: 0 };
  E.importFiling(db, filing, ex, { EUR2023: { mean: 4.5, n: 255 } }, st);
  const g = (m) => db.prepare('SELECT value, status, definition_note FROM observation WHERE metric_id=?').get(m);
  assert.equal(g('company_revenue').value, 450);
  assert.equal(g('company_revenue').status, 'est');
  assert.match(g('company_revenue').definition_note, /kursie NBP/);
  assert.equal(g('company_ebit').value, 90);
  assert.equal(g('company_ebitda').value, 112.5);
  assert.equal(g('company_ebitda').status, 'est');
  assert.equal(g('company_ebitda_margin').value, 25);
});

test('run: lista i fakty z zapisanych odpowiedzi, bez sieci', async () => {
  const db = D.open(':memory:');
  const list = E.parseFilingsPage(load('list.json'));
  const facts = {};
  list.forEach((f) => { facts[f.json_url] = load('forte-facts.json'); });
  const s = await E.run(db, { filings: list, facts, sleep: null });
  assert.ok(s.summary.selected >= 1);
  assert.ok(s.saved > 0);
  assert.equal(s.summary.failed, 0);
  assert.ok(s.summary.companies >= 1);
});
