'use strict';
// Ogólny parser JSON-stat 2.0 (Eurostat): zwraca listę rekordów {<wymiar>: kod, ..., value, flag}.
// 'keep' to lista wymiarów, które zostają w rekordzie (pozostałe mają jedną wartość i są pomijane).
function parseJsonStat(j, keep) {
  const ids = j.id, size = j.size;
  const keys = {};
  ids.forEach((d) => {
    const c = j.dimension[d].category;
    keys[d] = Object.keys(c.index).sort((a, b) => c.index[a] - c.index[b]);
  });
  const total = size.reduce((a, b) => a * b, 1);
  const out = [];
  for (let flat = 0; flat < total; flat++) {
    let rest = flat; const pos = {};
    for (let d = ids.length - 1; d >= 0; d--) { pos[ids[d]] = rest % size[d]; rest = Math.floor(rest / size[d]); }
    const v = j.value ? (Array.isArray(j.value) ? j.value[flat] : j.value[String(flat)]) : undefined;
    const f = j.status ? (Array.isArray(j.status) ? j.status[flat] : j.status[String(flat)]) : undefined;
    const rec = {};
    (keep || ids).forEach((d) => { if (keys[d]) rec[d] = keys[d][pos[d]]; });
    rec.value = v === undefined || v === null ? null : Number(v);
    rec.flag = f || null;
    out.push(rec);
  }
  return out;
}
module.exports = { parseJsonStat };
