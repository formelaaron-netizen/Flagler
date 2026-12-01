'use strict';
// Migracje addytywne ponad db/schema.sql (idempotentne).
function cols(db, table) { return db.prepare('PRAGMA table_info(' + table + ')').all().map((c) => c.name); }
function migrate(db) {
  // Przychód firmy dotyczy rynku (segmentu), więc obserwacja firmy zapisuje market_id.
  if (!cols(db, 'observation').includes('market_id')) {
    db.exec('ALTER TABLE observation ADD COLUMN market_id TEXT REFERENCES segment(id)');
  }
  db.exec('CREATE INDEX IF NOT EXISTS obs_market ON observation(market_id)');
  return db;
}
module.exports = { migrate };
