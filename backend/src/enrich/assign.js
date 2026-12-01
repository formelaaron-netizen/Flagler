'use strict';
// Przypisanie firmy do segmentu wg kodu PKD2007 (tylko gdy wersja ustalona). Klasa (np. 93.13.Z) ma pierwszeństwo przed działem.
function findSegment(db, version, pkdCode) {
  if (version !== 'PKD2007') return null;
  const q = db.prepare("SELECT segment_id FROM segment_code_binding WHERE classification_id='PKD2007' AND code=?");
  const exact = q.get(pkdCode); if (exact) return exact.segment_id;
  const div = q.get(pkdCode.slice(0, 2)); return div ? div.segment_id : null;
}
function assignCompany(db, companyId, version, primaryCode) {
  const seg = primaryCode ? findSegment(db, version, primaryCode) : null;
  if (!seg) return null;
  const r = db.prepare('UPDATE company SET segment_id=? WHERE id=? AND segment_id IS NULL').run(seg, companyId);
  return r.changes ? seg : null;
}
module.exports = { findSegment, assignCompany };
