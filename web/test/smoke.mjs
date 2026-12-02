// Smoke test: backend + przeglądarka. Uruchom: node web/test/smoke.mjs
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = 8799, BASE = 'http://localhost:' + PORT;
const SHOTS = '/tmp/claude-0/-home-user-Flagler/8fba467e-50d6-5fe7-9e32-d04edd9f4d96/scratchpad/shots';
fs.mkdirSync(SHOTS, { recursive: true });
// Kopia backend/ i web/ do katalogu tymczasowego: test nie dotyka prawdziwej bazy ani zapisu na listę.
const ROOT = new URL('../../', import.meta.url).pathname;
const TMP = '/tmp/flagler-smoke';
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
fs.cpSync(ROOT + 'backend', TMP + '/backend', { recursive: true });
fs.cpSync(ROOT + 'web', TMP + '/web', { recursive: true });
fs.mkdirSync(TMP + '/mockup/canvas', { recursive: true });
fs.cpSync(ROOT + 'mockup/canvas/flagler-db.js', TMP + '/mockup/canvas/flagler-db.js');
fs.rmSync(TMP + '/backend/data/flagler.sqlite-wal', { force: true });
const env = Object.assign({}, process.env, { PORT: String(PORT), NODE_ENV: 'test' });
if (!fs.existsSync(TMP + '/backend/data/flagler.sqlite')) execSync('node src/seed.js', { cwd: TMP + '/backend', env, stdio: 'ignore' });
const srv = spawn('node', ['src/server.js'], { cwd: TMP + '/backend', env, stdio: 'ignore' });
// Profil rynku ma zakładki: zbieramy tekst ze wszystkich.
const allTabs = async (page) => { let out = await page.locator('main').innerText(); const n = await page.locator('[role=tab]').count(); for (let i = 0; i < n; i++) { await page.locator('[role=tab]').nth(i).click(); await page.waitForTimeout(150); out += '\n' + await page.locator('main').innerText(); } await page.locator('[role=tab]').first().click().catch(() => {}); return out; };
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
try {
  for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const views = [['pulpit', '#/'], ['mapa', '#/mapa'], ['rynek', '#/rynek/M75'], ['zrodla', '#/zrodla'], ['porownanie', '#/porownanie'], ['kapital', '#/kapital'], ['zapis', '#/zapis']];
  for (const [name, hash] of views) {
    await page.goto(BASE + '/' + hash); await page.waitForSelector('main h1', { timeout: 8000 });
    await page.waitForTimeout(250);
    const txt = await page.locator('main').innerText();
    ok(!/Nie udało się wczytać/.test(txt), 'widok ' + name + ' wczytany');
    await page.screenshot({ path: SHOTS + '/web-' + name + '.png', fullPage: true });
  }
  await page.goto(BASE + '/#/rynek/M75'); await page.waitForSelector('main h1');
  const t = await allTabs(page);
  ok(/Wniosek dla Ciebie/.test(t), 'Profil M75: karta "Wniosek dla Ciebie"');
  ok(/Wartość rynku w Polsce/.test(t) && /mld zł/.test(t), 'Profil M75: KPI wartości w mld zł');
  ok(/Dane rzeczywiste \(Polska, PLN\)/.test(t), 'Profil M75: sekcja danych rzeczywistych');
  ok(!/EUR|€/.test(t), 'Profil M75: brak kwot w EUR');
  ok(!/UE27|EU27/.test(t), 'Profil M75: brak benchmarku UE');
  await page.goto(BASE + '/#/mapa'); await page.waitForSelector('main table');
  await page.fill('input[type=search]', 'weterynaria'); await page.waitForTimeout(600);
  ok(/Działalność weterynaryjna/.test(await page.locator('main').innerText()), 'Mapa: wyszukiwanie po aliasie "weterynaria"');
  await page.goto(BASE + '/#/zapis'); await page.waitForSelector('form');
  await page.click('button[type=submit]'); await page.waitForTimeout(200);
  ok(/poprawny adres/.test(await page.locator('main').innerText()), 'Zapis: walidacja e-mail');
  await page.fill('#em', 'test@example.pl'); await page.click('button[type=submit]'); await page.waitForTimeout(200);
  ok(/zgodę/.test(await page.locator('main').innerText()), 'Zapis: wymagana zgoda');
  await page.check('#co'); await page.click('button[type=submit]'); await page.waitForTimeout(800);
  ok(/Dziękujemy/.test(await page.locator('main').innerText()), 'Zapis: sukces po zgodzie');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(BASE + '/#/rynek/M75'); await page.waitForSelector('main h1');
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw <= 362, 'Profil 360 px: brak poziomego przewijania (scrollWidth=' + sw + ')');
  await page.screenshot({ path: SHOTS + '/web-rynek-360.png', fullPage: false });
  ok(errors.length === 0, 'brak błędów konsoli' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
} finally { srv.kill(); }
console.log(fail ? fail + ' błędów' : 'wszystko OK'); process.exit(fail ? 1 : 0);
