'use strict';
// Import ręcznie wypełnionego CSV z przychodami działu 75. Status 'ok' tylko z poprawnym linkiem I tabelą, inaczej 'est'.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const L = require('./lib');
const D = require('../db');
const FILE = path.join(__dirname, '..', '..', 'data', 'manual', 'gus_przychody_dzial75.csv');

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const head = lines.shift().split(',').map((h) => h.trim());
  return lines.map((l) => {
    const cells = []; let cur = ''; let q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch; }
    cells.push(cur);
    const o = {}; head.forEach((h, i) => { o[h] = (cells[i] || '').trim(); }); return o;
  });
}

function importRows(db, rows, hash, stats) {
  for (const r of rows) {
    if (!/^\d{4}$/.test(r.rok)) { stats.skipped++; continue; }
    const raw = r.wartosc_mln_zl.replace(/\s/g, '').replace(',', '.');
    const value = raw === '' ? null : Number(raw);
    if (value !== null && !Number.isFinite(value)) throw new Error('Niepoprawna liczba w roku ' + r.rok + ': ' + r.wartosc_mln_zl);
    const link = D.validLink(r.link) ? r.link : null;
    const full = !!(link && r.tabela);
    const src = link ? L.upsertSource(db, { name: 'GUS (ręcznie): przychody działu 75, ' + r.rok, publisher: 'GUS', url: link, published_on: r.rok, classification_id: 'PKD2007', license: 'GUS: wymagane wskazanie źródła; użycie komercyjne do potwierdzenia', content_hash: hash }) : null;
    L.putObservation(db, { segment_id: 'M75', metric_id: 'market_value', value, period: r.rok, status: value === null ? 'ai' : (full ? 'ok' : 'est'),
      source_id: src, source_locator: full ? r.tabela : null, src_code: '75', src_system: 'PKD2007',
      definition_note: [r.uwagi, !full && value !== null ? 'Brak linku lub tabeli: status obniżony do Szacunek' : null, value === null ? 'n/d' : null].filter(Boolean).join('. ') || null }, stats);
  }
}

async function run(db, opts) {
  const stats = L.newStats(); L.ensureBase(db, 'M75');
  const file = (opts && opts.file) || FILE;
  const text = fs.readFileSync(file, 'utf8');
  importRows(db, parseCsv(text), crypto.createHash('sha256').update(text).digest('hex'), stats);
  return stats;
}
module.exports = { run, parseCsv, importRows };
