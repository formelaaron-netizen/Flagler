'use strict';
// Cienka warstwa na node:sqlite (wbudowane w Node 22; bez zależności npm).
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA = path.join(__dirname, '..', 'db', 'schema.sql');
const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'flagler.sqlite');

function open(file) {
  const f = file === undefined ? DEFAULT_FILE : file;   // ':memory:' dla testów
  if (f !== ':memory:') fs.mkdirSync(path.dirname(f), { recursive: true });
  const db = new DatabaseSync(f);
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  return db;
}

// jedno miejsce do zapisu z logiem zmian
function logEdit(db, actor, action, entity, entityId, detail) {
  db.prepare('INSERT INTO edit_log(actor,action,entity,entity_id,detail_json) VALUES (?,?,?,?,?)')
    .run(actor || 'system', action, entity || null, entityId == null ? null : String(entityId), detail ? JSON.stringify(detail) : null);
}

function validLink(u) { return typeof u === 'string' && /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(u.trim()); }

// Dopisuje obserwację (nigdy nie nadpisuje). Poprzednią wiodącą dla tej samej trójki oznacza is_primary=0.
function addObservation(db, o) {
  const status = o.status;
  if (status === 'ok' && !(o.source_id && o.source_locator)) throw new Error('Status "ok" wymaga źródła i lokalizacji w dokumencie');
  if (o.segment_id && o.company_id) throw new Error('Obserwacja dotyczy segmentu ALBO firmy');
  db.exec('BEGIN');
  try {
    if (o.make_primary !== false) {
      db.prepare('UPDATE observation SET is_primary=0 WHERE metric_id=? AND period=? AND is_primary=1 AND ' +
        (o.segment_id ? 'segment_id=?' : 'company_id=?')).run(o.metric_id, o.period, o.segment_id || o.company_id);
    }
    const r = db.prepare(`INSERT INTO observation(segment_id,company_id,metric_id,value,period,status,source_id,source_locator,src_code,src_system,definition_note,is_primary,entered_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      o.segment_id || null, o.company_id || null, o.metric_id, o.value == null ? null : o.value, String(o.period), status,
      o.source_id || null, o.source_locator || null, o.src_code || null, o.src_system || null, o.definition_note || null,
      o.make_primary === false ? 0 : 1, o.entered_by || 'system');
    logEdit(db, o.entered_by, 'add_observation', o.segment_id ? 'segment' : 'company', o.segment_id || o.company_id, { metric: o.metric_id, period: o.period, value: o.value, status });
    db.exec('COMMIT');
    return Number(r.lastInsertRowid);
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function addSource(db, s) {
  if (s.url && !validLink(s.url)) throw new Error('Niepoprawny link źródła: ' + s.url);
  const r = db.prepare(`INSERT INTO source_document(name,publisher,url,published_on,classification_id,license,fetched_at,content_hash,raw_path)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(s.name, s.publisher || null, s.url || null, s.published_on || null, s.classification_id || null,
    s.license || null, s.fetched_at || new Date().toISOString(), s.content_hash || null, s.raw_path || null);
  return Number(r.lastInsertRowid);
}

module.exports = { open, logEdit, addObservation, addSource, validLink, DEFAULT_FILE };
