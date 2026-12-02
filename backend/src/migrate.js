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
  db.exec(`
    CREATE TABLE IF NOT EXISTS ingest_file (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sha256 TEXT NOT NULL UNIQUE,
      filename TEXT NOT NULL, stored_name TEXT NOT NULL, size INTEGER NOT NULL,
      kind TEXT NOT NULL,                    -- xml | pdf | other
      parse_status TEXT NOT NULL,            -- parsed | needs_manual | error
      parse_note TEXT,
      company_id TEXT REFERENCES company(id),
      uploaded_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ingest_candidate (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id INTEGER NOT NULL REFERENCES ingest_file(id),
      entity_name TEXT, entity_nip TEXT, entity_krs TEXT,
      metric_id TEXT REFERENCES metric(id),
      value REAL, value_src REAL, unit_src TEXT, period TEXT,
      source_locator TEXT, confidence TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      note TEXT, decided_by TEXT, decided_at TEXT, observation_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS ingest_cand_status ON ingest_candidate(status);
  `);
  [['company_revenue', 'Przychody netto ze sprzedaży (RZiS)', 'zł', 'Przychody netto ze sprzedaży produktów, towarów i materiałów, RZiS pozycja A; w PLN'],
   ['company_net_profit', 'Zysk (strata) netto', 'zł', 'Zysk (strata) netto z RZiS, w PLN'],
   ['company_ebit', 'Zysk (strata) z działalności operacyjnej', 'zł', 'Zysk (strata) z działalności operacyjnej z RZiS, w PLN; nie jest EBITDA'],
   ['company_assets', 'Suma bilansowa (aktywa)', 'zł', 'Suma aktywów z bilansu, w PLN'],
   ['company_employment', 'Średnie zatrudnienie', 'osób', 'Średnioroczne zatrudnienie wg informacji dodatkowej'],
   ['company_amortization', 'Amortyzacja', 'zł', 'Amortyzacja z RZiS wariantu porównawczego, w PLN']]
    .forEach((m) => db.prepare('INSERT OR IGNORE INTO metric(id,name,unit,definition) VALUES (?,?,?,?)').run(...m));
  // Inwestycje VC/PE: kraj × etap × (opcjonalnie) sektor × rok. Sektor w taksonomii źródła (np. "healthtech"),
  // z opcjonalnym przypisaniem do węzła PKD. Te same zasady co observation: status, źródło, lokalizator.
  db.exec(`
    CREATE TABLE IF NOT EXISTS capital_investment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      country TEXT NOT NULL,                 -- ISO3, 'W_OECD' dla sumy krajów OECD w zbiorze
      kind TEXT NOT NULL CHECK (kind IN ('vc','pe')),
      stage TEXT NOT NULL,                   -- total | seed | start | later | buyout | growth ...
      sector TEXT NOT NULL DEFAULT '',       -- '' = wszystkie sektory
      segment_id TEXT REFERENCES segment(id),-- przypisanie sektora do PKD (przybliżone), opcjonalne
      period TEXT NOT NULL,
      measure TEXT NOT NULL,                 -- usd_mln | eur_mln | pln_mln | pct_gdp | deals | companies
      value REAL,
      status TEXT NOT NULL CHECK (status IN ('ai','est','ok')),
      source_id INTEGER REFERENCES source_document(id),
      source_locator TEXT,
      note TEXT,
      entered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (source_id, country, kind, stage, sector, period, measure),
      CHECK (status <> 'ok' OR (source_id IS NOT NULL AND source_locator IS NOT NULL AND source_locator <> ''))
    );
    CREATE INDEX IF NOT EXISTS cap_country ON capital_investment(country, kind, period);
  `);
  return db;
}
module.exports = { migrate };
