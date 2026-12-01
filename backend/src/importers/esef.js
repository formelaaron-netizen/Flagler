'use strict';
// Import danych finansowych polskich spółek publicznych z otwartego rejestru raportów ESEF (https://filings.xbrl.org).
// Lista: JSON:API /api/filings (country=PL). Fakty: xBRL-JSON (json_url) per raport.
// Dla każdego emitenta bierzemy NAJNOWSZY raport roczny (ostatni period_end) i z niego fakty obu lat (bieżący + porównawczy).
// Zapis: company (id 'lei-<LEI>') + observation per company_id. Idempotentnie.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../db');
const L = require('./lib');

const BASE = 'https://filings.xbrl.org';
const NBP = 'https://api.nbp.pl/api/exchangerates/rates/a/';
const UA = 'FlaglerImporter/0.1 (research prototype)';
const ESEF_DIR = path.join(L.RAW_DIR, 'esef');
const MAX_BYTES = 30 * 1024 * 1024;
const LICENSE = 'filings.xbrl.org (XBRL International): publiczny indeks raportów ESEF składanych przez emitentów; brak jawnej licencji danych na stronie (robots.txt i strona warunków zwracają 404), licencja do potwierdzenia przed użyciem komercyjnym';

const METRICS = [
  ['company_revenue', 'Przychody spółki', 'mln zł', 'Przychody (ifrs-full:Revenue lub RevenueFromContractsWithCustomers) za okres roczny z raportu ESEF; rok = rok zakończenia okresu; przeliczone na PLN jeśli raport w innej walucie'],
  ['company_ebit', 'Zysk operacyjny spółki', 'mln zł', 'ifrs-full:ProfitLossFromOperatingActivities, okres roczny, ESEF'],
  ['company_net_profit', 'Zysk netto spółki', 'mln zł', 'ifrs-full:ProfitLoss (zysk netto łącznie z udziałami niekontrolującymi), okres roczny, ESEF'],
  ['company_assets', 'Suma aktywów spółki', 'mln zł', 'ifrs-full:Assets na koniec okresu rocznego, ESEF'],
  ['company_ebitda', 'EBITDA spółki (obliczona)', 'mln zł', 'Zysk operacyjny + amortyzacja (ifrs-full:DepreciationAndAmortisationExpense lub AdjustmentsForDepreciationAndAmortisationExpense); wartość obliczona, nie źródłowa'],
  ['company_ebitda_margin', 'Marża EBITDA spółki (obliczona)', '%', 'EBITDA / przychody × 100; wartość obliczona'],
  ['company_employment', 'Średnie zatrudnienie spółki', 'osoby', 'ifrs-full:AverageNumberOfEmployees (jeśli raportowane bez wymiarów)']
];

const REVENUE = ['ifrs-full:Revenue', 'ifrs-full:RevenueFromContractsWithCustomers', 'ifrs-full:Revenues'];
const DA = ['ifrs-full:DepreciationAndAmortisationExpense', 'ifrs-full:AdjustmentsForDepreciationAndAmortisationExpense'];
const WANTED = new Set([].concat(REVENUE, DA, ['ifrs-full:ProfitLossFromOperatingActivities', 'ifrs-full:ProfitLoss', 'ifrs-full:Assets', 'ifrs-full:AverageNumberOfEmployees']));

const sleepDefault = (ms) => new Promise((r) => setTimeout(r, ms));

// --- sieć z limitem rozmiaru i uprzejmym tempem ---
async function getText(url, opts, maxBytes) {
  const o = opts || {};
  if (o.sleep !== null) await (o.sleep || sleepDefault)(o.delayMs === undefined ? 2000 : o.delayMs);
  let res;
  for (let attempt = 0; ; attempt++) {
    res = await (o.fetch || fetch)(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(o.timeoutMs || 120000) });
    if (res.status !== 429 || attempt >= 5) break;
    const ra = Number(res.headers && res.headers.get && res.headers.get('retry-after'));
    try { await res.text(); } catch (e) { /* ignore */ }
    const wait = ((ra && ra < 120) ? ra : 15 * (attempt + 1)) * 1000;   // uprzejmy backoff po 429
    await (o.sleep === null ? Promise.resolve() : (o.sleep || sleepDefault)(o.backoffMs === undefined ? wait : o.backoffMs));
  }
  if (!res.ok) { const t = await res.text(); throw new Error('HTTP ' + res.status + ' dla ' + url + ': ' + t.slice(0, 120)); }
  const len = Number(res.headers && res.headers.get && res.headers.get('content-length'));
  const cap = maxBytes || MAX_BYTES;
  if (len && len > cap) { const e = new Error('za duży plik: ' + len + ' B'); e.tooBig = true; throw e; }
  if (!res.body || !res.body.getReader) { const t = await res.text(); if (t.length > cap) { const e = new Error('za duży plik'); e.tooBig = true; throw e; } return t; }
  const reader = res.body.getReader(); const chunks = []; let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > cap) { try { await reader.cancel(); } catch (e) { /* ignore */ } const e = new Error('za duży plik (> ' + cap + ' B)'); e.tooBig = true; throw e; }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// --- lista raportów ---
function parseFilingsPage(json) {
  const ent = {};
  (json.included || []).forEach((e) => { if (e.type === 'entity') ent[e.id] = e.attributes; });
  return (json.data || []).map((f) => {
    const a = f.attributes || {};
    const eid = f.relationships && f.relationships.entity && f.relationships.entity.data && f.relationships.entity.data.id;
    const e = ent[eid] || {};
    return { id: f.id, lei: e.identifier || null, name: e.name || null, period_end: a.period_end, date_added: a.date_added,
      json_url: a.json_url || null, viewer_url: a.viewer_url || null, report_url: a.report_url || null, package_url: a.package_url || null, sha256: a.sha256 || null };
  });
}

function pickLatest(filings) {
  const best = {};
  filings.forEach((f) => {
    if (!f.lei) return;
    const cur = best[f.lei];
    const key = (x) => String(x.period_end || '') + '|' + String(x.date_added || '') + '|' + String(x.id).padStart(10, '0');
    // preferuj raport z JSON; potem najnowszy okres
    const rank = (x) => (x.json_url ? '1' : '0') + '|' + key(x);
    if (!cur || rank(f) > rank(cur)) best[f.lei] = f;
  });
  return Object.values(best);
}

async function listFilings(opts) {
  const o = opts || {};
  fs.mkdirSync(ESEF_DIR, { recursive: true });
  const filter = encodeURIComponent('[{"name":"country","op":"eq","val":"PL"}]');
  const all = []; let page = 1; let last = 1; let count = null;
  do {
    const url = BASE + '/api/filings?filter=' + filter + '&page%5Bsize%5D=100&page%5Bnumber%5D=' + page + '&include=entity&sort=period_end';
    const text = await getText(url, o, 8 * 1024 * 1024);
    const hash = sha(text);
    fs.writeFileSync(path.join(ESEF_DIR, 'list-p' + String(page).padStart(2, '0') + '-' + hash.slice(0, 12) + '.json'), text);
    const json = JSON.parse(text);
    if (count === null && json.meta) count = json.meta.count;
    if (page === 1 && count) last = Math.ceil(count / 100);
    parseFilingsPage(json).forEach((f) => all.push(f));
    page++;
  } while (page <= last);
  return { filings: all, count };
}

// --- ekstrakcja faktów ---
const DAY = 86400000;
const toDate = (s) => new Date(String(s).slice(0, 10) + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);

function extractFacts(xbrl) {
  const facts = (xbrl && xbrl.facts) || {};
  const duration = {}; // 'start..end' -> concept -> {value, unit, decimals}
  const instant = {};  // 'endLabel' -> concept -> ...
  let skippedDim = 0, conflicts = 0;
  Object.keys(facts).forEach((id) => {
    const f = facts[id]; const d = f.dimensions || {};
    if (!WANTED.has(d.concept)) return;
    if (Object.keys(d).length !== 4) { skippedDim++; return; } // tylko fakty bez wymiarów dodatkowych (skonsolidowane lub jedyny zestaw)
    const per = String(d.period || '');
    const num = Number(f.value);
    if (!isFinite(num)) return;
    const rec = { value: num, unit: String(d.unit || ''), decimals: f.decimals };
    let bucket, key;
    if (per.indexOf('/') > 0) {
      const [s, e] = per.split('/');
      const days = (toDate(e) - toDate(s)) / DAY;
      if (days < 350 || days > 380) return; // tylko okresy roczne
      key = iso(toDate(s)) + '..' + iso(new Date(toDate(e) - DAY)); bucket = duration;
    } else { key = iso(new Date(toDate(per) - DAY)); bucket = instant; }
    bucket[key] = bucket[key] || {};
    const prev = bucket[key][d.concept];
    if (prev && prev.value !== rec.value) conflicts++;
    if (!prev || (rec.decimals > prev.decimals)) bucket[key][d.concept] = rec;
  });
  const periods = Object.keys(duration).sort().map((k) => {
    const end = k.split('..')[1]; const c = duration[k];
    const pick = (list) => { for (const n of list) if (c[n]) return Object.assign({ concept: n }, c[n]); return null; };
    const ins = instant[end] || {};
    return { range: k, end, year: Number(end.slice(0, 4)),
      revenue: pick(REVENUE), ebit: c['ifrs-full:ProfitLossFromOperatingActivities'] ? Object.assign({ concept: 'ifrs-full:ProfitLossFromOperatingActivities' }, c['ifrs-full:ProfitLossFromOperatingActivities']) : null,
      net: c['ifrs-full:ProfitLoss'] ? Object.assign({ concept: 'ifrs-full:ProfitLoss' }, c['ifrs-full:ProfitLoss']) : null,
      da: pick(DA), employees: c['ifrs-full:AverageNumberOfEmployees'] ? Object.assign({ concept: 'ifrs-full:AverageNumberOfEmployees' }, c['ifrs-full:AverageNumberOfEmployees']) : null,
      assets: ins['ifrs-full:Assets'] ? Object.assign({ concept: 'ifrs-full:Assets' }, ins['ifrs-full:Assets']) : null };
  });
  return { periods, skippedDim, conflicts };
}

const currencyOf = (unit) => (/^iso4217:([A-Z]{3})$/.exec(unit || '') || [])[1] || null;

// --- kursy NBP (średni roczny, tabela A) ---
async function getRate(code, year, opts, cache) {
  const k = code + year;
  if (cache[k] !== undefined) return cache[k];
  try {
    const url = NBP + code.toLowerCase() + '/' + year + '-01-01/' + year + '-12-31/?format=json';
    const text = await getText(url, Object.assign({}, opts, { delayMs: (opts && opts.delayMs) === undefined ? 300 : opts.delayMs }), 2 * 1024 * 1024);
    const r = JSON.parse(text).rates || [];
    cache[k] = r.length ? { mean: Math.round(r.reduce((s, x) => s + x.mid, 0) / r.length * 10000) / 10000, n: r.length } : null;
  } catch (e) { cache[k] = null; }
  return cache[k];
}

// --- zapis ---
const r3 = (x) => Math.round(x * 1000) / 1000;

function filingUrl(f) {
  const rel = f.viewer_url || f.report_url || f.package_url;
  if (!rel) return null;
  const u = encodeURI(rel.indexOf('http') === 0 ? rel : BASE + rel);
  return D.validLink(u) ? u : null;
}

function importFiling(db, filing, ex, rates, stats) {
  if (!filing.lei) return 0;
  const cid = 'lei-' + filing.lei;
  db.prepare('INSERT OR IGNORE INTO company(id,name,note) VALUES (?,?,?)').run(cid, filing.name || filing.lei, 'spółka publiczna, ESEF (LEI ' + filing.lei + ')');
  const url = filingUrl(filing);
  const srcId = L.upsertSource(db, { name: 'Raport ESEF: ' + (filing.name || filing.lei) + ', okres do ' + filing.period_end,
    publisher: 'Emitent (raport ESEF), indeks: filings.xbrl.org', url, published_on: (filing.date_added || '').slice(0, 10) || null,
    license: LICENSE, content_hash: filing.sha256 || null, classification_id: null });
  let n = 0;
  for (const p of ex.periods) {
    const put = (metric, rec, valueMln, status, locator, note, src) => {
      if (valueMln == null) return;
      const id = L.putObservation(db, { company_id: cid, metric_id: metric, value: valueMln, period: String(p.year), status, source_id: src === undefined ? srcId : src,
        source_locator: locator, src_code: rec ? rec.concept : 'calc', src_system: 'IFRS/ESEF',
        definition_note: 'Okres ' + p.range + '; rok = rok zakończenia okresu. ' + note }, stats);
      if (id) n++;
    };
    // przelicznik na PLN dla faktu pieniężnego
    const conv = (rec) => {
      if (!rec) return null;
      const cur = currencyOf(rec.unit);
      if (!cur) return null;
      if (cur === 'PLN') return { mln: r3(rec.value / 1e6), est: false, note: 'Waluta raportu: PLN, wartość wprost z raportu.' };
      const rt = rates[cur + p.year];
      if (!rt) return null;
      return { mln: r3(rec.value * rt.mean / 1e6), est: true, note: 'Oryginał: ' + rec.value + ' ' + cur + '; przeliczono po średnim rocznym kursie NBP (tabela A) roku ' + p.year + ': ' + rt.mean + ' (' + rt.n + ' notowań).' };
    };
    const loc = (rec) => 'ESEF xBRL-JSON, ' + rec.concept + ', okres ' + p.range;
    const items = [['company_revenue', p.revenue], ['company_ebit', p.ebit], ['company_net_profit', p.net], ['company_assets', p.assets]];
    const cv = {};
    items.forEach(([metric, rec]) => {
      const c = conv(rec); cv[metric] = c;
      if (c) put(metric, rec, c.mln, c.est ? 'est' : 'ok', loc(rec) + (rec.concept === 'ifrs-full:Assets' ? ' (stan na koniec okresu)' : ''), c.note);
    });
    const cda = conv(p.da);
    if (cv.company_ebit && cda) {
      const ebitda = r3(cv.company_ebit.mln + cda.mln);
      put('company_ebitda', null, ebitda, 'est', 'obliczone: ' + p.ebit.concept + ' + ' + p.da.concept + ', okres ' + p.range, 'EBITDA = zysk operacyjny + amortyzacja (' + p.da.concept + '); wartość obliczona.');
      if (cv.company_revenue && cv.company_revenue.mln > 0) {
        put('company_ebitda_margin', null, Math.round(ebitda / cv.company_revenue.mln * 10000) / 100, 'est', 'obliczone: EBITDA / przychody × 100, okres ' + p.range, 'Marża EBITDA = EBITDA / przychody; wartość obliczona.');
      }
    }
    if (p.employees) put('company_employment', p.employees, Math.round(p.employees.value), 'ok', loc(p.employees), 'Średnie zatrudnienie wg raportu.');
  }
  return n;
}

async function run(db, opts) {
  const o = opts || {};
  const stats = L.newStats();
  try { db.exec('PRAGMA busy_timeout = 30000'); } catch (e) { /* ignore */ }
  const ins = db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)');
  METRICS.forEach((m) => ins.run(...m));
  const { filings, count } = o.filings ? { filings: o.filings, count: o.filings.length } : await listFilings(o);
  const latest = pickLatest(filings);
  const sum = { reports: filings.length, reportsReported: count, entities: new Set(filings.map((f) => f.lei)).size, selected: latest.length,
    noJson: 0, tooBig: 0, failed: 0, withRevenue: 0, companies: 0, errors: [] };
  const rateCache = {};
  fs.mkdirSync(ESEF_DIR, { recursive: true });
  for (const f of latest) {
    if (!f.json_url) { sum.noJson++; continue; }
    const cacheFile = path.join(ESEF_DIR, 'facts-' + (f.sha256 || sha(f.json_url)).slice(0, 16) + '.json');
    let ex;
    try {
      if (o.facts && o.facts[f.json_url]) ex = extractFacts(o.facts[f.json_url]);
      else if (fs.existsSync(cacheFile)) ex = JSON.parse(fs.readFileSync(cacheFile, 'utf8')).ex;
      else {
        const text = await getText(BASE + encodeURI(f.json_url), o, MAX_BYTES);
        ex = extractFacts(JSON.parse(text));
        fs.writeFileSync(cacheFile, JSON.stringify({ json_url: f.json_url, sha256: f.sha256, fetched_at: new Date().toISOString(), ex }));
      }
    } catch (e) {
      if (o.log) o.log('POMINIĘTO ' + (f.name || f.lei) + ': ' + e.message.slice(0, 80));
      if (e.tooBig) sum.tooBig++; else { sum.failed++; if (sum.errors.length < 10) sum.errors.push((f.name || f.lei) + ': ' + e.message.slice(0, 120)); }
      continue;
    }
    // kursy dla walut innych niż PLN
    const need = new Set();
    ex.periods.forEach((p) => [p.revenue, p.ebit, p.net, p.assets, p.da].forEach((r) => { const c = r && currencyOf(r.unit); if (c && c !== 'PLN') need.add(c + '|' + p.year); }));
    const rates = {};
    for (const k of need) { const [c, y] = k.split('|'); rates[c + y] = await getRate(c, y, o, rateCache); }
    importFiling(db, f, ex, rates, stats);
    if (o.log) o.log((f.name || f.lei) + ' ' + ex.periods.length + ' okres(y)');
    if (ex.periods.some((p) => p.revenue)) sum.withRevenue++;
  }
  sum.companies = db.prepare("SELECT COUNT(*) c FROM company WHERE id LIKE 'lei-%'").get().c;
  stats.summary = sum;
  return stats;
}

module.exports = { run, parseFilingsPage, pickLatest, extractFacts, importFiling, listFilings, getText, METRICS, filingUrl };
