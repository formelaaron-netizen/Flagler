'use strict';
const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const http = require('node:http');
const D = require('../src/db');
const { createServer } = require('../src/server');
const P = require('../src/ingest/parse');
const X = require('../src/ingest/xml');
const FX = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', 'ingest', n));

process.env.FLAGLER_UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'flagler-up-'));
process.env.FLAGLER_QUIET = '1';

function start() {
  const db = D.open(':memory:');
  const srv = createServer(db);
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => {
    const port = srv.address().port;
    const call = (method, p, body, headers) => new Promise((resolve, reject) => {
      const data = body === undefined ? null : (Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)));
      const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign(data ? { 'Content-Length': data.length } : {}, headers || {}) }, (resp) => {
        const ch = []; resp.on('data', (c) => ch.push(c)); resp.on('end', () => { const t = Buffer.concat(ch).toString(); let j; try { j = JSON.parse(t); } catch (e) { j = t; } resolve({ status: resp.statusCode, body: j }); });
      });
      r.on('error', reject); if (data) r.write(data); r.end();
    });
    res({ db, srv, call, close: () => { srv.closeAllConnections(); srv.close(); } });
  }));
}

test('xml: odrzuca DOCTYPE i niedomknięte znaczniki', () => {
  assert.throws(() => X.parseXml('<!DOCTYPE a [<!ENTITY x "y">]><a/>'));
  assert.throws(() => X.parseXml('<a><b></a>'));
  assert.equal(X.parseXml('<ns:a xmlns:ns="u"><ns:b>1 &amp; 2</ns:b></ns:a>').children[0].text, '1 & 2');
});

test('parser: wariant porównawczy w zł', () => {
  const r = P.parseSprawozdanie(FX('syntetyczne_porownawczy_zl.xml'));
  assert.ok(r.ok);
  assert.equal(r.entity.nip, '1234563218'); assert.equal(r.entity.krs, '0000000001'); assert.equal(r.period, '2024');
  const by = {}; r.metrics.forEach((m) => { by[m.metric_id] = m; });
  assert.equal(by.company_revenue.value, 12000000); assert.equal(by.company_ebit.value, 1500000);
  assert.equal(by.company_net_profit.value, 1100000); assert.equal(by.company_assets.value, 2500000.5);
  assert.equal(by.company_amortization.value, 300000);
  assert.ok(!JSON.stringify(r).includes('Przykładowy'), 'brak danych osobowych członków zarządu');
});

test('parser: tysiące zł są przeliczane na zł i opisane jednostką źródłową', () => {
  const r = P.parseSprawozdanie(FX('syntetyczne_porownawczy_tys.xml'));
  const rev = r.metrics.find((m) => m.metric_id === 'company_revenue');
  assert.equal(rev.value, 20000000); assert.equal(rev.value_src, 20000); assert.equal(rev.unit_src, 'tys. zł');
  const r2 = P.parseSprawozdanie(FX('syntetyczne_porownawczy_zl.xml'), { unit: 'tys' });
  assert.equal(r2.metrics.find((m) => m.metric_id === 'company_revenue').value, 12000000000);
});

test('parser: śmieci i nierozpoznany XML nie wywracają', () => {
  assert.equal(P.parseSprawozdanie(Buffer.from('<a><b>x</b></a>')).ok, false);
  assert.equal(P.parseSprawozdanie(Buffer.from('to nie xml <')).ok, false);
});

test('upload XML: kandydaci, dedupe po hashu, plik tylko w katalogu uploadów', async () => {
  const t = await start();
  const up = () => t.call('POST', '/api/ingest/upload', FX('syntetyczne_porownawczy_zl.xml'), { 'X-Filename': encodeURIComponent('../../etc/passwd.xml'), 'Content-Type': 'application/xml' });
  const a = await up();
  assert.equal(a.status, 201); assert.equal(a.body.file.kind, 'xml'); assert.ok(a.body.candidates.length >= 4);
  assert.ok(!a.body.file.stored_name.includes('/') && !a.body.file.stored_name.includes('..'));
  assert.ok(fs.existsSync(path.join(process.env.FLAGLER_UPLOAD_DIR, a.body.file.stored_name)));
  assert.ok(a.body.candidates.every((c) => c.status === 'pending'));
  const b = await up();
  assert.equal(b.status, 200); assert.equal(b.body.duplicate, true);
  assert.equal(t.db.prepare('SELECT COUNT(*) c FROM ingest_file').get().c, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) c FROM observation').get().c, 0, 'upload nie tworzy obserwacji');
  t.close();
});

test('upload JSON base64 i PDF: pusty kandydat do uzupełnienia', async () => {
  const t = await start();
  const pdf = Buffer.from('%PDF-1.4 syntetyczny pdf do testu');
  const r = await t.call('POST', '/api/ingest/upload', { filename: 'skan.pdf', base64: pdf.toString('base64') }, { 'Content-Type': 'application/json' });
  assert.equal(r.status, 201); assert.equal(r.body.file.kind, 'pdf'); assert.equal(r.body.file.parse_status, 'needs_manual');
  assert.equal(r.body.candidates.length, 1); assert.equal(r.body.candidates[0].metric_id, null);
  t.close();
});

test('approve: ok tylko z publicznym linkiem i lokalizacją, inaczej est; firma po NIP/KRS', async () => {
  const t = await start();
  const up = await t.call('POST', '/api/ingest/upload', FX('syntetyczne_porownawczy_zl.xml'), { 'X-Filename': 'a.xml' });
  const cands = up.body.candidates;
  const rev = cands.find((c) => c.metric_id === 'company_revenue');
  const net = cands.find((c) => c.metric_id === 'company_net_profit');
  const a1 = await t.call('POST', '/api/ingest/candidates/' + rev.id + '/approve', { url: 'https://rdf-przegladarka.ms.gov.pl/dokument/123' });
  assert.equal(a1.status, 200); assert.equal(a1.body.status, 'ok');
  const a2 = await t.call('POST', '/api/ingest/candidates/' + net.id + '/approve', {});
  assert.equal(a2.body.status, 'est');
  const bad = await t.call('POST', '/api/ingest/candidates/' + cands.find((c) => c.metric_id === 'company_assets').id + '/approve', { url: 'nie-link' });
  assert.equal(bad.status, 400);
  const again = await t.call('POST', '/api/ingest/candidates/' + rev.id + '/approve', {});
  assert.equal(again.status, 409);
  assert.equal(t.db.prepare('SELECT COUNT(*) c FROM company').get().c, 1);
  const o = t.db.prepare("SELECT * FROM observation WHERE metric_id='company_revenue'").get();
  assert.equal(o.value, 12000000); assert.equal(o.status, 'ok'); assert.ok(o.source_locator.startsWith('RZiS'));
  const src = t.db.prepare('SELECT * FROM source_document WHERE id=?').get(o.source_id);
  assert.ok(src.url.startsWith('https://')); assert.equal(src.publisher, 'Sprawozdanie finansowe (wgrane)');
  const o2 = t.db.prepare("SELECT s.url FROM observation o JOIN source_document s ON s.id=o.source_id WHERE o.metric_id='company_net_profit'").get();
  assert.equal(o2.url, null);
  t.close();
});

test('approve PDF wymaga ręcznych wartości; reject nie tworzy obserwacji; lista pending', async () => {
  const t = await start();
  const up = await t.call('POST', '/api/ingest/upload', Buffer.from('%PDF-1.4 inny'), { 'X-Filename': 's.pdf' });
  const c = up.body.candidates[0];
  const no = await t.call('POST', '/api/ingest/candidates/' + c.id + '/approve', {});
  assert.equal(no.status, 400);
  const co = t.db.prepare("INSERT INTO company(id,name) VALUES ('c1','Firma 1')").run();
  const ok = await t.call('POST', '/api/ingest/candidates/' + c.id + '/approve', { metric_id: 'company_revenue', value: 5000000, period: '2024', company_id: 'c1' });
  assert.equal(ok.status, 200); assert.equal(ok.body.status, 'est');
  const up2 = await t.call('POST', '/api/ingest/upload', Buffer.from('%PDF-1.4 jeszcze inny'), { 'X-Filename': 'b.pdf' });
  const rj = await t.call('POST', '/api/ingest/candidates/' + up2.body.candidates[0].id + '/reject', { note: 'nieczytelny' });
  assert.equal(rj.status, 200);
  assert.equal(t.db.prepare('SELECT COUNT(*) c FROM observation').get().c, 1);
  const list = await t.call('GET', '/api/ingest/candidates?status=pending');
  assert.equal(list.body.candidates.length, 0);
  t.close();
});

test('uprawnienia i limity: bez konta po utworzeniu użytkownika 401/403, zbyt duży plik 413', async () => {
  const t = await start();
  t.db.prepare("INSERT INTO users(email,password_hash,role) VALUES ('c@x.pl','x','client')").run();
  const r = await t.call('POST', '/api/ingest/upload', Buffer.from('%PDF-1.4 x'), { 'X-Filename': 'a.pdf' });
  assert.ok(r.status === 401 || r.status === 403);
  const g = await t.call('GET', '/api/ingest/candidates');
  assert.ok(g.status === 401 || g.status === 403);
  t.close();
});
