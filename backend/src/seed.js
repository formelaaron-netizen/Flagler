'use strict';
// Seed bazy ze szkieletu makiety. Wartości demo są jawnie oznaczone "DEMO:" i źródłem
// "Dane demonstracyjne makiety (nie fakty)". Idempotentny; --reset czyści dane (poza waitlist).
const path = require('node:path');
const D = require('./db');
const { migrate } = require('./migrate');

require(path.join(__dirname, '..', '..', 'mockup', 'canvas', 'flagler-db.js'));
const F = globalThis.FlaglerDB;

const DEMO = 'Dane demonstracyjne makiety (nie fakty)';
const LOC = 'DEMO (makieta): lokalizacja w dokumencie nie podana';

const METRICS = [
  ['market_value', 'Wartość rynku', 'mld zł', 'Przychody ze sprzedaży działu wg GUS, ceny bieżące. Założenie robocze do potwierdzenia przez właściciela.'],
  ['ebitda_margin', 'Marża EBITDA', '%', 'EBITDA / przychody ze sprzedaży; definicja konkretnej marży w node.mdef.'],
  ['forecast_cagr', 'Prognozowany roczny wzrost', '%', 'Średnioroczny wzrost wartości rynku w okresie prognozy.'],
  ['entities_count', 'Liczba podmiotów', 'szt.', 'Podmioty gospodarcze w rejestrze REGON wg działu.'],
  ['employment', 'Zatrudnienie', 'osoby', 'Przeciętne zatrudnienie wg działu.'],
  ['avg_wage', 'Przeciętne wynagrodzenie', 'zł', 'Przeciętne miesięczne wynagrodzenie brutto wg działu.'],
  ['cpi', 'Wskaźnik cen konsumpcyjnych', 'indeks', 'CPI do deflacji wartości.'],
  ['eu_turnover', 'Obrót (Eurostat SBS)', 'mln EUR', 'Obrót przedsiębiorstw wg Eurostat SBS.'],
  ['eu_value_added', 'Wartość dodana (Eurostat SBS)', 'mln EUR', 'Wartość dodana wg kosztów czynników produkcji, Eurostat SBS.'],
  ['eu_employment', 'Zatrudnienie (Eurostat SBS)', 'osoby', 'Zatrudnienie wg Eurostat SBS.'],
  ['eu_enterprises', 'Liczba przedsiębiorstw (Eurostat SBS)', 'szt.', 'Liczba przedsiębiorstw wg Eurostat SBS.'],
  ['fx_eur_pln', 'Kurs EUR/PLN', 'PLN', 'Średni kurs NBP.'],
  ['company_revenue', 'Przychody firmy na rynku', 'mln zł', 'Przychody firmy ze sprzedaży na wskazanym rynku.'],
  ['company_growth', 'Wzrost przychodów firmy', '%', 'Roczny wzrost przychodów firmy.']
];

const CLEAR_ORDER = ['observation', 'manual_input', 'company', 'segment_code_binding', 'source_document', 'segment', 'metric', 'classification', 'edit_log'];

function ensureReference(db) {
  const ins = db.prepare('INSERT OR IGNORE INTO classification(id,name,valid_from,valid_to) VALUES (?,?,?,?)');
  ins.run('PKD2007', 'PKD 2007 (aktywna wewnętrznie w szkielecie)', '2007-12-24', '2026-12-31');
  ins.run('PKD2025', 'PKD 2025', '2025-01-01', null);
  ins.run('NACE2', 'NACE Rev. 2', null, null);
  ins.run('NACE21', 'NACE Rev. 2.1', '2025-01-01', null);
  const m = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  METRICS.forEach((r) => m.run(...r));
}

const numStr = (s) => F.num(s);

function seed(db, opts) {
  opts = opts || {};
  migrate(db);
  if (opts.reset) {
    db.exec('PRAGMA foreign_keys = OFF');
    CLEAR_ORDER.forEach((t) => db.exec('DELETE FROM ' + t));
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('observation','source_document','edit_log')");
    db.exec('PRAGMA foreign_keys = ON');
  }
  ensureReference(db);
  if (db.prepare('SELECT COUNT(*) c FROM segment').get().c > 0) return { skipped: true };

  const s = F.seed();
  const sources = {};   // klucz -> id
  function source(key, rec) {
    if (!sources[key]) sources[key] = D.addSource(db, Object.assign({ publisher: DEMO, classification_id: 'PKD2007', license: 'demo' }, rec));
    return sources[key];
  }
  const generic = source('generic', { name: DEMO });

  db.exec('BEGIN');
  try {
    const insSeg = db.prepare('INSERT INTO segment(id,parent_id,name,level,group_key,aliases,is_profiled) VALUES (?,?,?,?,?,?,?)');
    const insBind = db.prepare('INSERT OR IGNORE INTO segment_code_binding(segment_id,classification_id,code,relation) VALUES (?,?,?,?)');
    const insMan = db.prepare('INSERT OR REPLACE INTO manual_input(segment_id,key,value_json,entered_by) VALUES (?,?,?,?)');
    const insObs = db.prepare(`INSERT INTO observation(segment_id,company_id,market_id,metric_id,value,period,status,source_id,source_locator,src_code,src_system,definition_note,is_primary,entered_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const nodeById = {};
    s.nodes.forEach((n) => { nodeById[n.id] = n; });
    // parent musi istnieć przed dzieckiem: seed() zwraca porządek rodzic-przed-dzieckiem
    s.nodes.forEach((n) => {
      const aliases = n.aliases ? JSON.stringify(String(n.aliases).split(', ')) : null;
      insSeg.run(n.id, n.parent || null, n.name, n.level, F.groupOf(s, n), aliases, n.p ? 1 : 0);
      if (n.code && n.code !== '—') insBind.run(n.id, 'PKD2007', n.code, '1:1');
    });
    s.nodes.forEach((n) => {
      if (n.mdef && n.mdef !== 'EBITDA') insMan.run(n.id, 'mdef', JSON.stringify(n.mdef), 'seed');
      if (n.bar !== undefined && n.bar !== '') insMan.run(n.id, 'barriers', JSON.stringify(String(n.bar)), 'seed');
      if (n.chain) insMan.run(n.id, 'chain', JSON.stringify(n.chain), 'seed');
      if (n.hyp) insMan.run(n.id, 'hyp', JSON.stringify(n.hyp), 'seed');

      let st = n.status || 'ai';
      const hasLink = F.validLink(n.link);
      if (st === 'ok' && !hasLink) st = 'ai';
      let sid = generic;
      let loc = null;
      if (hasLink || n.src) {
        const rec = { name: n.src ? n.src.name : DEMO, url: hasLink ? n.link.trim() : null, published_on: n.src ? n.src.pub : null };
        sid = source('node:' + n.id, rec);
      }
      if (st === 'ok') loc = LOC;
      const defNote = 'DEMO: ' + (n.src && n.src.def ? n.src.def : 'wartość z makiety');
      const put = (metric, value, period, status, sourceId, locator, note, primary) => {
        if (value === null) return;
        insObs.run(n.id, null, null, metric, value, period, status, sourceId, locator, n.code === '—' ? null : n.code, 'PKD2007', note, primary ? 1 : 0, 'seed');
      };
      put('market_value', numStr(n.v20), '2020', st, sid, loc, defNote, true);
      put('market_value', numStr(n.v25), (n.src && n.src.period) || '2025', st, sid, loc, defNote, true);
      put('ebitda_margin', numStr(n.eb), '2025', st, sid, loc, 'DEMO: ' + (n.mdef || 'EBITDA'), true);
      put('forecast_cagr', numStr(n.fcg), '2026-2030', st, sid, loc, 'DEMO: prognoza', true);
      (n.alts || []).forEach((a) => {
        const aLink = F.validLink(a.link);
        const asid = source('alt:' + n.id + ':' + a.source, { name: a.source, url: aLink ? a.link.trim() : null, published_on: a.pub });
        const ast = a.status === 'ok' && !aLink ? 'ai' : (a.status || 'ai');
        put('market_value', numStr(a.v), a.period || '2025', ast, asid, ast === 'ok' ? LOC : null, 'DEMO: ' + (a.def || 'druga wartość z makiety'), false);
      });
    });

    const insCo = db.prepare('INSERT INTO company(id,name,note) VALUES (?,?,?)');
    s.companies.forEach((c) => {
      insCo.run(c.id, c.name, 'DEMO: firma z makiety');
      let st = c.status || 'ai';
      const hasLink = F.validLink(c.link);
      if (st === 'ok' && !hasLink) st = 'ai';
      const sid = hasLink ? source('co:' + c.id, { name: c.name + ' (źródło demo)', url: c.link.trim() }) : generic;
      Object.keys(c.rev || {}).forEach((mk) => {
        const v = numStr(c.rev[mk]);
        if (v === null) return;
        insObs.run(null, c.id, mk, 'company_revenue', v, '2025', st, sid, st === 'ok' ? LOC : null, null, null, 'DEMO: przychody firmy na rynku', 1, 'seed');
      });
      const g = numStr(c.g);
      if (g !== null) insObs.run(null, c.id, null, 'company_growth', g, '2025', st, sid, st === 'ok' ? LOC : null, null, null, 'DEMO: wzrost przychodów', 1, 'seed');
    });
    D.logEdit(db, 'seed', 'seed', 'db', 'flagler', { segments: s.nodes.length, companies: s.companies.length });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { skipped: false, segments: s.nodes.length, companies: s.companies.length };
}

module.exports = { seed, DEMO, LOC, METRICS, ensureReference };

if (require.main === module) {
  const db = D.open();
  const r = seed(db, { reset: process.argv.includes('--reset') });
  console.log(r.skipped ? 'Baza ma już dane (użyj --reset, aby zaczać od nowa).' : 'Seed OK: ' + r.segments + ' węzłów, ' + r.companies + ' firm → ' + D.DEFAULT_FILE);
}
