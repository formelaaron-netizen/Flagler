'use strict';
// Użycie: node src/importers/run.js [--only bdl|eurostat|nbp|csv] [--db plik.sqlite]
// Kolejność: eurostat -> nbp (potrzebuje obrotu Eurostat) -> bdl -> csv. Idempotentne.
const D = require('../db');
const ORDER = ['eurostat', 'nbp', 'macro', 'bdl', 'gus_fin', 'oecd_vc', 'hicp', 'csv', 'esef', 'ict'];  // esef tylko z --only esef (ok. 880 raportów, wolne)
const MOD = { hicp: './hicp', oecd_vc: './oecd_vc', gus_fin: './gus_fin', eurostat: './eurostat', nbp: './nbp', macro: './macro', bdl: './bdl', csv: './csv_manual', esef: './esef', ict: './ict' };

async function main() {
  const a = process.argv.slice(2);
  const only = a.includes('--only') ? a[a.indexOf('--only') + 1] : null;
  const file = a.includes('--db') ? a[a.indexOf('--db') + 1] : undefined;
  const db = D.open(file);
  for (const name of ORDER) {
    if (only && only !== name) continue;
    if (!only && name === 'esef') continue;
    process.stdout.write(name.padEnd(9));
    try {
      const s = await require(MOD[name]).run(db, { log: process.env.IMPORT_LOG ? (m) => console.error(m) : null });
      console.log('zapisano', s.saved, '| pominięto (już były)', s.skipped, '| n/d (null)', s.nulls, s.cpiNote ? '| UWAGA: ' + s.cpiNote : '');
      if (s.summary) console.log(JSON.stringify(s.summary));
    } catch (e) { console.log('BŁĄD:', e.message); process.exitCode = 1; }
  }
}
if (require.main === module) main();
module.exports = { main };
