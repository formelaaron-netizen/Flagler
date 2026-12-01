'use strict';
// Migracje addytywne ponad db/schema.sql (idempotentne).
function cols(db, table) { return db.prepare('PRAGMA table_info(' + table + ')').all().map((c) => c.name); }
function migrate(db) {
  // Przychód firmy dotyczy rynku (segmentu), więc obserwacja firmy zapisuje market_id.
  if (!cols(db, 'observation').includes('market_id')) {
    db.exec('ALTER TABLE observation ADD COLUMN market_id TEXT REFERENCES segment(id)');
  }
  db.exec('CREATE INDEX IF NOT EXISTS obs_market ON observation(market_id)');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('client','analyst','admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_addr TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at TEXT, error TEXT
    );
  `);
  if (!cols(db, 'waitlist').includes('unsub_token')) db.exec('ALTER TABLE waitlist ADD COLUMN unsub_token TEXT');
  return db;
}
module.exports = { migrate };
