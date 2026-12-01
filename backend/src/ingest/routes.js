'use strict';
// Trasy /api/ingest/*. Rejestracja z server.js: require('./ingest/routes').handle(ctx).
const S = require('./store');

function readRaw(req, limit, HttpError) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Plik przekracza 15 MB')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const wrap = (HttpError, fn) => { try { return fn(); } catch (e) { if (e && e.code && Number.isInteger(e.code) && !(e instanceof HttpError)) throw new HttpError(e.code, e.message); throw e; } };

async function handle(ctx) {
  const { db, req, res, p, m, url, send, requireWriter, HttpError } = ctx;
  if (m === 'POST' && p === '/api/ingest/upload') {
    const actor = requireWriter(db, req);
    let buf = await readRaw(req, S.MAX_FILE + 2 * 1024 * 1024, HttpError);
    let filename = req.headers['x-filename'], companyId = req.headers['x-company-id'], unit = req.headers['x-unit'];
    if (String(req.headers['content-type'] || '').startsWith('application/json')) {
      let j; try { j = JSON.parse(buf.toString('utf8')); } catch (e) { throw new HttpError(400, 'Niepoprawny JSON'); }
      if (typeof j.base64 !== 'string') throw new HttpError(400, 'Brak pola base64');
      buf = Buffer.from(j.base64, 'base64');
      filename = j.filename || filename; companyId = j.company_id || companyId; unit = j.unit || unit;
    }
    const out = wrap(HttpError, () => S.saveUpload(db, buf, { filename: filename ? decodeURIComponent(String(filename)) : 'plik', company_id: companyId || null, unit, actor }));
    return send(res, out.duplicate ? 200 : 201, out);
  }
  if (m === 'GET' && p === '/api/ingest/candidates') {
    requireWriter(db, req);
    return send(res, 200, { candidates: S.listCandidates(db, url.searchParams.get('status') || 'pending') });
  }
  let mm;
  if (m === 'POST' && (mm = p.match(/^\/api\/ingest\/candidates\/(\d+)\/(approve|reject)$/))) {
    const actor = requireWriter(db, req);
    let b = {}; const raw = await readRaw(req, 1024 * 1024, HttpError);
    if (raw.length) { try { b = JSON.parse(raw.toString('utf8')); } catch (e) { throw new HttpError(400, 'Niepoprawny JSON'); } }
    const out = wrap(HttpError, () => (mm[2] === 'approve' ? S.approve(db, Number(mm[1]), b, actor) : S.reject(db, Number(mm[1]), b, actor)));
    return send(res, 200, out);
  }
  throw new HttpError(404, 'Nie ma takiego zasobu');
}
module.exports = { handle };
