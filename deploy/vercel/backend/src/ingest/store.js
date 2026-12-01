'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const D = require('../db');
const P = require('./parse');

const MAX_FILE = 15 * 1024 * 1024;
const uploadDir = () => process.env.FLAGLER_UPLOAD_DIR || path.join(__dirname, '..', '..', 'data', 'uploads');

function safeName(name) {
  const base = path.basename(String(name || 'plik').replace(/\\/g, '/')).replace(/[^\w.\-ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+/g, '_').replace(/^\.+/, '');
  return (base || 'plik').slice(0, 80);
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

function saveUpload(db, buf, o) {
  if (!buf || !buf.length) throw Object.assign(new Error('Pusty plik'), { code: 400 });
  if (buf.length > MAX_FILE) throw Object.assign(new Error('Plik przekracza 15 MB'), { code: 413 });
  const hash = sha(buf);
  const dup = db.prepare('SELECT * FROM ingest_file WHERE sha256=?').get(hash);
  if (dup) return { file: dup, duplicate: true, candidates: db.prepare('SELECT * FROM ingest_candidate WHERE file_id=?').all(dup.id) };
  if (o.company_id && !db.prepare('SELECT id FROM company WHERE id=?').get(o.company_id)) throw Object.assign(new Error('Nie ma takiej firmy'), { code: 404 });

  const kind = P.looksLikePdf(buf) ? 'pdf' : P.looksLikeXml(buf) ? 'xml' : 'other';
  const name = safeName(o.filename);
  const stored = hash.slice(0, 16) + '-' + name;
  const dir = uploadDir();
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, stored);
  if (path.dirname(path.resolve(target)) !== path.resolve(dir)) throw Object.assign(new Error('Niedozwolona nazwa pliku'), { code: 400 });
  fs.writeFileSync(target, buf, { flag: 'wx' });

  let parsed = null, status = 'needs_manual', note = null;
  if (kind === 'xml') {
    parsed = P.parseSprawozdanie(buf, { unit: o.unit });
    if (parsed.ok) { status = 'parsed'; note = (parsed.warnings || []).join(' | ') || null; }
    else { status = 'error'; note = parsed.error; }
  } else if (kind === 'pdf') note = 'PDF/skan: brak automatycznej ekstrakcji. Uzupełnij wartości ręcznie lub przez asystenta AI, a potem zatwierdź.';
  else note = 'Nieobsługiwany typ pliku. Zapisano bez ekstrakcji.';

  db.exec('BEGIN');
  try {
    const r = db.prepare('INSERT INTO ingest_file(sha256,filename,stored_name,size,kind,parse_status,parse_note,company_id,uploaded_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(hash, name, stored, buf.length, kind, status, note, o.company_id || null, o.actor || null);
    const fid = Number(r.lastInsertRowid);
    const ins = db.prepare(`INSERT INTO ingest_candidate(file_id,entity_name,entity_nip,entity_krs,metric_id,value,value_src,unit_src,period,source_locator,confidence)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    if (parsed && parsed.ok) {
      parsed.metrics.forEach((m) => ins.run(fid, parsed.entity.name || null, parsed.entity.nip || null, parsed.entity.krs || null,
        m.metric_id, m.value, m.value_src, m.unit_src, m.period, m.source_locator, m.confidence));
    } else if (kind !== 'xml' || !parsed || !parsed.ok) {
      ins.run(fid, null, null, null, null, null, null, null, null, null, 'none'); // pusty kandydat do uzupełnienia
    }
    D.logEdit(db, o.actor, 'ingest_upload', 'ingest_file', fid, { kind, status, size: buf.length });
    db.exec('COMMIT');
    const file = db.prepare('SELECT * FROM ingest_file WHERE id=?').get(fid);
    return { file, duplicate: false, warnings: parsed && parsed.warnings || [], candidates: db.prepare('SELECT * FROM ingest_candidate WHERE file_id=?').all(fid) };
  } catch (e) { db.exec('ROLLBACK'); try { fs.unlinkSync(target); } catch (x) { /* ignore */ } throw e; }
}

function listCandidates(db, status) {
  const st = ['pending', 'approved', 'rejected'].includes(status) ? status : 'pending';
  return db.prepare(`SELECT c.*, f.filename, f.kind, f.parse_status FROM ingest_candidate c JOIN ingest_file f ON f.id=c.file_id
    WHERE c.status=? ORDER BY c.id`).all(st);
}

function ensureCompany(db, c, file, override) {
  if (override) { if (!db.prepare('SELECT id FROM company WHERE id=?').get(override)) throw Object.assign(new Error('Nie ma takiej firmy'), { code: 404 }); return override; }
  if (file.company_id) return file.company_id;
  const key = c.entity_krs ? 'krs' : c.entity_nip ? 'nip' : null;
  if (!key) throw Object.assign(new Error('Brak firmy: podaj company_id (plik nie zawiera NIP/KRS)'), { code: 400 });
  const found = db.prepare('SELECT id FROM company WHERE ' + key + '=?').get(key === 'krs' ? c.entity_krs : c.entity_nip);
  if (found) return found.id;
  const id = 'co_' + (key === 'krs' ? 'krs' + c.entity_krs : 'nip' + c.entity_nip);
  db.prepare('INSERT INTO company(id,name,nip,krs) VALUES (?,?,?,?)').run(id, c.entity_name || id, c.entity_nip || null, c.entity_krs || null);
  return id;
}

// body: { url?, source_locator?, company_id?, market_id?, metric_id?, value?, period?, note? }
function approve(db, id, b, actor) {
  const c = db.prepare('SELECT * FROM ingest_candidate WHERE id=?').get(id);
  if (!c) throw Object.assign(new Error('Nie ma takiego kandydata'), { code: 404 });
  if (c.status !== 'pending') throw Object.assign(new Error('Kandydat został już rozpatrzony'), { code: 409 });
  const file = db.prepare('SELECT * FROM ingest_file WHERE id=?').get(c.file_id);
  const metric = b.metric_id || c.metric_id;
  const value = b.value !== undefined ? b.value : c.value;
  const period = b.period || c.period;
  if (!metric || !db.prepare('SELECT id FROM metric WHERE id=?').get(metric)) throw Object.assign(new Error('Podaj poprawną metrykę (metric_id)'), { code: 400 });
  if (typeof value !== 'number' || !Number.isFinite(value)) throw Object.assign(new Error('Podaj wartość liczbową (value)'), { code: 400 });
  if (typeof period !== 'string' || !/^(\d{4}|\d{4}-Q[1-4]|\d{4}-\d{2}|\d{4}-\d{4})$/.test(period)) throw Object.assign(new Error('Podaj okres, np. 2024'), { code: 400 });
  if (b.market_id && !db.prepare('SELECT id FROM segment WHERE id=?').get(b.market_id)) throw Object.assign(new Error('Nie ma takiego rynku'), { code: 404 });
  const url = b.url ? String(b.url).trim() : '';
  if (url && !D.validLink(url)) throw Object.assign(new Error('Niepoprawny link źródła'), { code: 400 });
  const locator = (b.source_locator || c.source_locator || '').trim();
  const isOk = !!url && !!locator;   // "ok" tylko z publicznym linkiem i lokalizacją
  const status = isOk ? 'ok' : 'est';

  db.exec('BEGIN');
  try {
    const companyId = ensureCompany(db, c, file, b.company_id);
    const srcId = D.addSource(db, { name: file.filename, publisher: 'Sprawozdanie finansowe (wgrane)', url: url || null,
      published_on: period.slice(0, 4), content_hash: file.sha256, raw_path: 'uploads/' + file.stored_name,
      license: 'Dokument wgrany przez użytkownika; dane podmiotu, bez danych osobowych członków organów' });
    const note = 'Z wgranego sprawozdania' + (c.unit_src ? ' (jednostka źródłowa: ' + c.unit_src + ')' : '') + (isOk ? '' : '; brak publicznego linku do dokumentu, status szacunek') + (b.note ? '; ' + b.note : '');
    db.prepare('UPDATE observation SET is_primary=0 WHERE company_id=? AND metric_id=? AND period=? AND is_primary=1').run(companyId, metric, period);
    const r = db.prepare(`INSERT INTO observation(company_id,market_id,metric_id,value,period,status,source_id,source_locator,definition_note,is_primary,entered_by)
      VALUES (?,?,?,?,?,?,?,?,?,1,?)`).run(companyId, b.market_id || null, metric, value, period, status, srcId, locator || null, note, actor || null);
    const obsId = Number(r.lastInsertRowid);
    db.prepare("UPDATE ingest_candidate SET status='approved', metric_id=?, value=?, period=?, source_locator=?, decided_by=?, decided_at=datetime('now'), observation_id=? WHERE id=?")
      .run(metric, value, period, locator || null, actor || null, obsId, id);
    D.logEdit(db, actor, 'ingest_approve', 'ingest_candidate', id, { observation: obsId, status });
    db.exec('COMMIT');
    return { observation_id: obsId, status, company_id: companyId };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function reject(db, id, b, actor) {
  const c = db.prepare('SELECT * FROM ingest_candidate WHERE id=?').get(id);
  if (!c) throw Object.assign(new Error('Nie ma takiego kandydata'), { code: 404 });
  if (c.status !== 'pending') throw Object.assign(new Error('Kandydat został już rozpatrzony'), { code: 409 });
  db.prepare("UPDATE ingest_candidate SET status='rejected', note=?, decided_by=?, decided_at=datetime('now') WHERE id=?").run((b && b.note) ? String(b.note).slice(0, 300) : null, actor || null, id);
  D.logEdit(db, actor, 'ingest_reject', 'ingest_candidate', id, null);
  return { ok: true };
}

module.exports = { saveUpload, listCandidates, approve, reject, safeName, MAX_FILE };
