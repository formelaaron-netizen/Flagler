// Kopiuje web/ do paczki Vercel (deploy/vercel/public) i wersjonuje zasoby hashem zawartości.
// Import map w index.html mapuje każdy moduł /js/*.js na /js/*.js?v=<hash>, więc przeglądarka
// nigdy nie połączy nowego widoku ze starym model.js (także przy dynamicznym import()).
// Użycie: node deploy/sync-web.mjs [katalog_docelowy]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'web');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'deploy/vercel/public'));

const walk = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === 'test' ? [] : walk(path.join(dir, e.name), path.posix.join(rel, e.name))) : [path.posix.join(rel, e.name)]);
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10);

fs.rmSync(OUT, { recursive: true, force: true });
const files = walk(SRC);
for (const f of files) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.copyFileSync(path.join(SRC, f), path.join(OUT, f)); }

const imports = {};
files.filter((f) => f.startsWith('js/') && f.endsWith('.js')).sort().forEach((f) => { imports['/' + f] = '/' + f + '?v=' + hash(path.join(SRC, f)); });
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const map = '<script type="importmap">' + JSON.stringify({ imports }) + '</script>\n';
const appTag = '<script type="module" src="/js/app.js"></script>';
if (!html.includes(appTag) || !html.includes('href="/css/app.css"')) throw new Error('index.html: nie znaleziono tagów app.js / app.css');
html = html.replace(appTag, map + '<script type="module" src="' + imports['/js/app.js'] + '"></script>')
  .replace('href="/css/app.css"', 'href="/css/app.css?v=' + hash(path.join(SRC, 'css/app.css')) + '"');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// CSP: wbudowany import map musi mieć swój skrót w script-src, inaczej przeglądarka go zablokuje.
const mapBody = JSON.stringify({ imports });
const mapHash = "'sha256-" + crypto.createHash('sha256').update(mapBody).digest('base64') + "'";
const vjPath = path.join(OUT, '..', 'vercel.json');
if (fs.existsSync(vjPath)) {
  const vj = JSON.parse(fs.readFileSync(vjPath, 'utf8'));
  for (const h of vj.headers || []) for (const kv of h.headers || []) {
    if (kv.key === 'Content-Security-Policy') kv.value = kv.value.replace(/script-src [^;]*/, "script-src 'self' " + mapHash);
  }
  fs.writeFileSync(vjPath, JSON.stringify(vj, null, 2) + '\n');
}
console.log(JSON.stringify({ out: path.relative(ROOT, OUT), files: files.length, modules: Object.keys(imports).length, importmap_hash: mapHash }));
