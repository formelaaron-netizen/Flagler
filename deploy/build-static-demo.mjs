// Buduje statyczną migawkę aplikacji web/ z danymi z backendu (tylko odczyt).
// Użycie: node deploy/build-static-demo.mjs [katalog_docelowy]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.resolve(process.argv[2] || '/tmp/claude-0/-home-user-Flagler/8fba467e-50d6-5fe7-9e32-d04edd9f4d96/scratchpad/app-demo');
const LIMIT_BYTES = 12 * 1024 * 1024;
const MAX_COMPANIES = Number(process.env.MAX_COMPANIES || 0); // 0 = wszystkie z przychodami
const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, '_');
const SNAPSHOT_DATE = process.env.SNAPSHOT_DATE || new Date().toISOString().slice(0, 10);

process.env.FLAGLER_QUIET = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flagler-demo-'));
const dbFile = path.join(tmp, 'flagler.sqlite');
fs.copyFileSync(path.join(ROOT, 'backend/data/flagler.sqlite'), dbFile);
const D = require(path.join(ROOT, 'backend/src/db.js'));
const { createServer } = require(path.join(ROOT, 'backend/src/server.js'));
const db = D.open(dbFile);
const server = createServer(db, { rate: { general: 1000000, strict: 1000000 } });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const get = async (p) => { const r = await fetch(base + p); if (!r.ok) return null; return r.json(); };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
const put = (name, obj) => fs.writeFileSync(path.join(OUT, 'data', name + '.json'), JSON.stringify(obj));
const stats = { files: 0 };
const save = (name, obj) => { if (obj === null || obj === undefined) return false; put(name, obj); stats.files++; return true; };

save('health', await get('/api/health'));
save('flagler-db', await get('/api/flagler-db'));
save('review-queue', await get('/api/review-queue'));
save('me', { user: null, anonymous: true });
for (const lv of [0, 1, 2]) save('ms_list_' + lv, await get('/api/market-stats?level=' + lv + '&sort=turnover_pln'));
// wskaźniki dla segmentów, które mają dane
const have = new Set();
for (const lv of [0, 1, 2]) {
  const l = await get('/api/market-stats?level=' + lv + '&sort=turnover_pln');
  if (l && l.rows) l.rows.forEach((r) => { if (r.has_data) have.add(r.id); });
}
for (const n of ((await get('/api/flagler-db')) || { nodes: [] }).nodes) if (n.p) have.add(n.id);
let msCount = 0;
const msAll = {};
for (const id of have) { const d = await get('/api/market-stats/' + encodeURIComponent(id)); if (d) { msAll[id] = d; msCount++; } }
save('ms_all', msAll);
// spółki
const listed = await get('/api/listed?sort=revenue');
let companies = (listed.companies || []).filter((c) => c.revenue_mln !== null && c.revenue_mln !== undefined);
if (MAX_COMPANIES) companies = companies.slice(0, MAX_COMPANIES);
let coCount = 0;
const kept = new Set();
const coAll = {};
for (const c of companies) { const d = await get('/api/listed/' + encodeURIComponent(c.id)); if (d) { coAll[c.id] = d; kept.add(c.id); coCount++; } }
save('co_all', coAll);
listed.companies = listed.companies.filter((c) => kept.has(c.id) || c.revenue_mln === null || c.revenue_mln === undefined);
save('listed', listed);
server.close();

// kopiuj web/, podmień index.html na relatywne ścieżki i dodaj shim
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const walk = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === 'test' ? [] : walk(path.join(dir, e.name), path.join(rel, e.name))) : [path.join(rel, e.name)]);
for (const f of walk(path.join(ROOT, 'web'))) copy(path.join(ROOT, 'web', f), path.join(OUT, f));
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
html = html.replace('href="/css/app.css"', 'href="css/app.css"').replace('<script type="module" src="/js/app.js"></script>', '<script src="js/demo-shim.js"></script>\n<script type="module" src="js/app.js"></script>');
if (!html.includes('demo-shim')) throw new Error('Nie udało się wstawić shimu do index.html');
html = html.replace(/<body([^>]*)>/, '<body$1>\n<div class="demo-banner" role="note">Wersja demo: migawka danych z ' + SNAPSHOT_DATE + ', tylko do odczytu. Część wartości to DEMO.</div>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.appendFileSync(path.join(OUT, 'css/app.css'), '\n.demo-banner{background:#fff4d6;color:#5c3b00;border-bottom:1px solid #e2c36a;padding:6px 12px;font-size:13px;line-height:1.4;text-align:center}\n');
fs.writeFileSync(path.join(OUT, 'js/demo-shim.js'), `/* Migawka demo: zamienia fetch('/api/...') na odczyt plików data/*.json. Tylko odczyt. */
(function () {
  var realFetch = window.fetch.bind(window);
  var safe = function (s) { return String(s).replace(/[^A-Za-z0-9_-]/g, '_'); };
  var cache = {};
  var base = (function () { var s = document.currentScript; return s ? s.src.replace(/js\\/demo-shim\\.js.*$/, '') : ''; })();
  function load(name) {
    if (!cache[name]) cache[name] = realFetch(base + 'data/' + name + '.json').then(function (r) { if (!r.ok) throw new Error('brak'); return r.json(); });
    return cache[name];
  }
  function json(status, body) { return Promise.resolve(new Response(JSON.stringify(body), { status: status, headers: { 'Content-Type': 'application/json' } })); }
  var NF = function () { return json(404, { error: 'Tego elementu nie ma w migawce demo.' }); };
  function group(c) {
    if (c.segment_id) return 'seg:' + c.segment_id;
    var div = c.pkd ? String(c.pkd).replace(/\\D/g, '').slice(0, 2) : '';
    return div ? 'pkd:' + div : '';
  }
  function listed(u) {
    return load('listed').then(function (all) {
      var q = (u.searchParams.get('q') || '').trim().toLowerCase();
      var seg = u.searchParams.get('segment') || '';
      var sort = u.searchParams.get('sort') || 'revenue';
      var list = all.companies.slice();
      if (q) list = list.filter(function (c) { return c.name.toLowerCase().indexOf(q) >= 0; });
      if (seg) list = list.filter(function (c) { return group(c) === seg; });
      var key = { revenue: 'revenue_mln', margin: 'ebitda_margin_pct', growth: 'growth_pct' }[sort];
      var nm = function (a, b) { return a.name.localeCompare(b.name, 'pl'); };
      if (key) list.sort(function (a, b) { return ((a[key] === null) - (b[key] === null)) || (b[key] - a[key]) || nm(a, b); });
      else list.sort(nm);
      return json(200, { total: list.length, companies: list, groups: all.groups, empty_hint: null });
    });
  }
  function route(url, opts) {
    var u = new URL(url, location.href);
    var p = u.pathname.replace(/^.*?(\\/api\\/)/, '/api/');
    var method = ((opts && opts.method) || 'GET').toUpperCase();
    if (method !== 'GET') return json(503, { error: 'Wersja demo tylko do odczytu.' });
    var m;
    if (p === '/api/health') return load('health').then(function (b) { return json(200, b); });
    if (p === '/api/flagler-db') return load('flagler-db').then(function (b) { return json(200, b); });
    if (p === '/api/review-queue') return load('review-queue').then(function (b) { return json(200, b); });
    if (p === '/api/auth/me') return json(401, { error: 'Niezalogowany (wersja demo).' });
    if (p === '/api/market-stats') { var lv = u.searchParams.get('level'); lv = lv === null || lv === '' ? '1' : lv; return load('ms_list_' + lv).then(function (b) { return json(200, b); }, NF); }
    if ((m = p.match(/^\\/api\\/market-stats\\/([^/]+)$/))) return load('ms_all').then(function (all) { var b = all[decodeURIComponent(m[1])]; return b ? json(200, b) : NF(); });
    if (p === '/api/listed') return listed(u);
    if ((m = p.match(/^\\/api\\/listed\\/([^/]+)\\/notes$/))) return json(200, { notes: [] });
    if ((m = p.match(/^\\/api\\/listed\\/([^/]+)$/))) return load('co_all').then(function (all) { var b = all[decodeURIComponent(m[1])]; return b ? json(200, b) : NF(); });
    return NF();
  }
  window.fetch = function (url, opts) {
    var s = typeof url === 'string' ? url : (url && url.url) || '';
    if (s.indexOf('/api/') >= 0) return route(s, opts);
    return realFetch(url, opts);
  };
})();
`);

const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
const total = size(OUT);
console.log(JSON.stringify({ out: OUT, bytes: total, files: stats.files, marketStats: msCount, companies: coCount, withinLimit: total <= LIMIT_BYTES }));
if (total > LIMIT_BYTES) { console.error('Przekroczono limit 12 MB: ustaw MAX_COMPANIES=120 i uruchom ponownie.'); process.exit(2); }
