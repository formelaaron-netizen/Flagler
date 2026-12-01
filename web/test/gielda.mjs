// Smoke test zakładki "Spółki giełdowe". Uruchom: node web/test/gielda.mjs
// Dane spółek w tym teście są SYNTETYCZNE (tworzone w tymczasowej kopii bazy, nie w prawdziwej).
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = 8798, BASE = 'http://localhost:' + PORT;
const SHOTS = '/tmp/claude-0/-home-user-Flagler/8fba467e-50d6-5fe7-9e32-d04edd9f4d96/scratchpad/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = new URL('../../', import.meta.url).pathname;
const TMP = '/tmp/flagler-gielda';
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
fs.cpSync(ROOT + 'backend', TMP + '/backend', { recursive: true, filter: (s) => !/\/data\//.test(s) || /\/data$/.test(s) });
fs.cpSync(ROOT + 'web', TMP + '/web', { recursive: true });
fs.mkdirSync(TMP + '/mockup/canvas', { recursive: true });
fs.cpSync(ROOT + 'mockup/canvas/flagler-db.js', TMP + '/mockup/canvas/flagler-db.js');
const env = Object.assign({}, process.env, { PORT: String(PORT), NODE_ENV: 'test', FLAGLER_QUIET: '1' });
fs.rmSync(TMP + '/backend/data', { recursive: true, force: true });
execSync('node src/seed.js', { cwd: TMP + '/backend', env, stdio: 'ignore' });
let srv = null, fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const start = async () => { srv = spawn('node', ['src/server.js'], { cwd: TMP + '/backend', env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 200)); } };
const stop = async () => { if (srv) { srv.kill(); await new Promise((r) => setTimeout(r, 400)); srv = null; } };
const addData = () => execSync(`node -e "
const D=require('./src/db');const db=D.open();const {migrate}=require('./src/migrate');migrate(db);
const mk=(id,name,seg,rows)=>{db.prepare('INSERT OR IGNORE INTO company(id,name,note,segment_id) VALUES (?,?,?,?)').run(id,name,'SYNTETYCZNE, test',seg);
 const sid=D.addSource(db,{name:'SYNTETYCZNY raport '+name,url:'https://example.org/raport-'+id});
 rows.forEach(r=>D.addObservation(db,{company_id:id,metric_id:r[0],value:r[2],period:r[1],status:r[3]||'ok',source_id:sid,source_locator:'SYNT '+r[0]}));};
['company_revenue','company_ebitda','company_ebitda_margin','company_employment','company_assets','company_net_profit'].forEach(m=>db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(m,m,'x','x'));
mk('lei-TESTA','Alfa <b>SYNT</b> SA','M75',[['company_revenue','2022',1200],['company_revenue','2023',1500],['company_revenue','2024',1800],['company_ebitda','2024',270,'est'],['company_ebitda_margin','2022',10,'est'],['company_ebitda_margin','2023',12,'est'],['company_ebitda_margin','2024',15,'est'],['company_employment','2024',900],['company_assets','2024',2400],['company_net_profit','2024',120]]);
mk('lei-TESTB','Beta SYNT SA','M75',[['company_revenue','2023',800],['company_revenue','2024',900],['company_ebitda_margin','2024',20,'est']]);
mk('lei-TESTC','Gamma SYNT SA','M75',[['company_revenue','2024',400]]);
"`, { cwd: TMP + '/backend', env });
try {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  // 1) pusta baza
  await start();
  await page.goto(BASE + '/#/gielda'); await page.waitForSelector('main h1');
  await page.waitForTimeout(300);
  ok(/trakcie importu: uruchom npm run import -- --only esef/.test(await page.locator('main').innerText()), 'pusta baza: komunikat o imporcie');
  ok(/Spółki giełdowe/.test(await page.locator('nav').innerText()), 'nawigacja ma "Spółki giełdowe"');
  await stop();
  // 2) dane syntetyczne
  addData(); await start();
  await page.goto(BASE + '/#/gielda'); await page.waitForSelector('main table');
  let t = await page.locator('main').innerText();
  ok(/Alfa/.test(t) && /Beta SYNT/.test(t) && /Gamma SYNT/.test(t), 'lista: trzy spółki');
  ok(/1,8 mld zł/.test(t), 'lista: przychód w mld zł (1,8 mld zł)');
  ok(/\+20%|\+20,0%/.test(t) || /\+12,5%/.test(t), 'lista: wzrost r/r');
  ok(!/EUR|€/.test(t), 'lista: brak kwot w EUR');
  ok((await page.locator('main b').count()) === 0, 'escape: znaczniki w nazwie spółki nie tworzą elementów');
  await page.screenshot({ path: SHOTS + '/gielda-lista.png', fullPage: true });
  await page.selectOption('select[aria-label="Sortowanie"]', 'margin'); await page.waitForTimeout(500);
  const first = await page.locator('main tbody tr').first().innerText();
  ok(/Beta/.test(first), 'sortowanie po marży: Beta pierwsza');
  await page.fill('input[type=search]', 'gamm'); await page.waitForTimeout(900);
  ok((await page.locator('main tbody tr').count()) === 1, 'wyszukiwanie: jedna spółka');
  // 3) profil
  await page.goto(BASE + '/#/gielda/lei-TESTA'); await page.waitForSelector('main svg');
  await page.waitForTimeout(300);
  t = await page.locator('main').innerText();
  ok(/Przychody i marża po latach/.test(t) && /Jak wypada na tle branży/.test(t) && /Strategia i zdarzenia/.test(t), 'profil: sekcje');
  ok(/CAGR/.test(t) && /22,5%|22,47%/.test(t), 'profil: CAGR przy 3 latach (' + (t.match(/\d+,\d%/g) || []).slice(0, 4).join(' ') + ')');
  ok(/nominalny w PLN/.test(t), 'profil: wzrost nominalny w PLN');
  ok(/planowane/.test(t) && /notatki poniżej/i.test(t), 'profil: uczciwa informacja o planowanym AI i notatkach');
  ok(/1 z 3/.test(t), 'profil: miejsce w grupie 1 z 3');
  ok(await page.locator('a[href^="https://example.org/raport"]').count() > 0, 'profil: link do raportu źródłowego');
  await page.screenshot({ path: SHOTS + '/gielda-profil.png', fullPage: true });
  await page.goto(BASE + '/#/gielda/lei-TESTB'); await page.waitForSelector('main svg'); await page.waitForTimeout(200);
  t = await page.locator('main').innerText();
  ok(/za mało lat danych/.test(t), 'profil z 2 latami: "za mało lat danych" zamiast CAGR');
  await page.goto(BASE + '/#/gielda/lei-NIE'); await page.waitForSelector('main h1'); await page.waitForTimeout(200);
  ok(/Nie znaleziono spółki/.test(await page.locator('main').innerText()), '404: komunikat');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(BASE + '/#/gielda/lei-TESTA'); await page.waitForSelector('main svg'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 362, 'profil 360 px: brak poziomego przewijania');
  ok(errors.length === 0, 'brak błędów konsoli' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
} finally { await stop(); }
console.log(fail ? fail + ' błędów' : 'wszystko OK'); process.exit(fail ? 1 : 0);
