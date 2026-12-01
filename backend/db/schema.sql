-- Flagler: model danych (SQLite, zgodny koncepcyjnie z Postgresem; patrz docs/research/R3 sekcja 3)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS classification (
  id TEXT PRIMARY KEY,               -- 'PKD2007' | 'PKD2025' | 'NACE2' | 'NACE21'
  name TEXT NOT NULL,
  valid_from TEXT, valid_to TEXT
);

-- Węzeł hierarchii. ID jest NASZE i stałe, nie jest kodem PKD.
CREATE TABLE IF NOT EXISTS segment (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES segment(id),
  name TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 0,
  group_key TEXT,                    -- usługi / przemysł / ...
  aliases TEXT,                      -- JSON array
  is_profiled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Kod w klasyfikacji przypięty do węzła (z wersją i ważnością)
CREATE TABLE IF NOT EXISTS segment_code_binding (
  segment_id TEXT NOT NULL REFERENCES segment(id),
  classification_id TEXT NOT NULL REFERENCES classification(id),
  code TEXT NOT NULL,
  relation TEXT NOT NULL DEFAULT '1:1',   -- 1:1 | n:1 | 1:n | m:n
  PRIMARY KEY (segment_id, classification_id, code)
);

CREATE TABLE IF NOT EXISTS metric (
  id TEXT PRIMARY KEY,               -- market_value, market_value_prev, ebitda_margin, forecast_cagr, firms_count, employment, ...
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  definition TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_document (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  publisher TEXT,
  url TEXT,                          -- poprawny link http(s) albo NULL
  published_on TEXT,                 -- YYYY-MM-DD lub YYYY-MM lub YYYY
  classification_id TEXT REFERENCES classification(id),
  license TEXT,
  fetched_at TEXT,
  content_hash TEXT,
  raw_path TEXT                      -- opcjonalnie: zapisany surowy plik
);

-- Tylko dopisywanie. Status: ai | est | ok (+ calc/fc ustala warstwa prezentacji)
CREATE TABLE IF NOT EXISTS observation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  segment_id TEXT REFERENCES segment(id),
  company_id TEXT REFERENCES company(id),
  metric_id TEXT NOT NULL REFERENCES metric(id),
  value REAL,                        -- NULL = n/d (zapisane celowo)
  period TEXT NOT NULL,              -- '2024', '2024-Q3'
  status TEXT NOT NULL CHECK (status IN ('ai','est','ok')),
  source_id INTEGER REFERENCES source_document(id),
  source_locator TEXT,               -- np. 'Tabela 12, wiersz 75'
  src_code TEXT, src_system TEXT,    -- kod jak raportowano i w jakiej klasyfikacji
  definition_note TEXT,
  is_primary INTEGER NOT NULL DEFAULT 1,   -- wiodąca wartość dla (podmiot, metryka, okres)
  superseded_by INTEGER REFERENCES observation(id),
  entered_by TEXT, entered_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((segment_id IS NOT NULL) <> (company_id IS NOT NULL)),
  -- "ok" wymaga źródła z linkiem i lokalizacji
  CHECK (status <> 'ok' OR (source_id IS NOT NULL AND source_locator IS NOT NULL AND source_locator <> ''))
);
CREATE INDEX IF NOT EXISTS obs_seg ON observation(segment_id, metric_id, period);
CREATE INDEX IF NOT EXISTS obs_co ON observation(company_id, metric_id, period);

CREATE TABLE IF NOT EXISTS company (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  segment_id TEXT REFERENCES segment(id),
  nip TEXT, krs TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Ręczne oceny (np. bariery wejścia) bez źródła, jawnie oznaczone
CREATE TABLE IF NOT EXISTS manual_input (
  segment_id TEXT NOT NULL REFERENCES segment(id),
  key TEXT NOT NULL,                 -- 'barriers', 'chain', 'hyp'
  value_json TEXT NOT NULL,
  entered_by TEXT, entered_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (segment_id, key)
);

CREATE TABLE IF NOT EXISTS edit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  actor TEXT, action TEXT NOT NULL, entity TEXT, entity_id TEXT, detail_json TEXT
);

CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  consent_text TEXT NOT NULL,
  consent_at TEXT NOT NULL DEFAULT (datetime('now')),
  confirm_token TEXT, confirmed_at TEXT,
  role TEXT, price_answer TEXT
);
