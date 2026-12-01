'use strict';
// Własne tabele wzbogacania tożsamości i branż spółek (bez zmian w schema.sql / migrate.js).
function ensure(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_identity (
      company_id TEXT PRIMARY KEY, lei TEXT, krs TEXT, nip TEXT, regon TEXT, legal_name TEXT,
      last_entry_date TEXT, source TEXT, fetched_at TEXT
    );
    CREATE TABLE IF NOT EXISTS company_pkd (
      company_id TEXT NOT NULL, classification_id TEXT NOT NULL, code TEXT NOT NULL, description TEXT,
      is_primary INTEGER NOT NULL DEFAULT 0, source TEXT, source_url TEXT, fetched_at TEXT,
      PRIMARY KEY (company_id, classification_id, code)
    );
    CREATE INDEX IF NOT EXISTS company_pkd_code ON company_pkd(code);
  `);
}
module.exports = { ensure };
