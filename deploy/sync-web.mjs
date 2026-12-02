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
console.log(JSON.stringify({ out: path.relative(ROOT, OUT), files: files.length, modules: Object.keys(imports).length }));
