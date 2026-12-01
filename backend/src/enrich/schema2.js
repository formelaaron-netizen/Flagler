'use strict';
// Tabele rejestru złożonych sprawozdań (wzmianki z KRS), statusu VAT i stanu synchronizacji.
function ensure2(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_filing (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT, krs TEXT NOT NULL,
      period_from TEXT, period_to TEXT, filed_on TEXT, doc_kind TEXT NOT NULL DEFAULT 'sprawozdanie_finansowe',
      source TEXT, fetched_at TEXT,
      UNIQUE(krs, period_from, period_to, filed_on, doc_kind)
    );
    CREATE INDEX IF NOT EXISTS company_filing_co ON company_filing(company_id);
    CREATE TABLE IF NOT EXISTS company_vat_status (
      company_id TEXT PRIMARY KEY, nip TEXT, status TEXT, registered_on TEXT, name TEXT,
      checked_at TEXT, source_url TEXT
    );
    CREATE TABLE IF NOT EXISTS sync_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
  `);
}
module.exports = { ensure2 };
