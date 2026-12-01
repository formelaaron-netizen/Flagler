-- Flagler: schemat PostgreSQL 16 (odpowiednik db/schema.sql + src/migrate.js + tabele kont i poczty).
-- Nie był uruchamiany na prawdziwym serwerze Postgres w tej sesji (brak serwera); przejrzany ręcznie.
-- Uruchomienie: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/db/schema.pg.sql

BEGIN;

CREATE TABLE IF NOT EXISTS classification (
  id          text PRIMARY KEY,                -- 'PKD2007' | 'PKD2025' | 'NACE2' | 'NACE21'
  name        text NOT NULL,
  valid_from  date,
  valid_to    date
);

-- Węzeł hierarchii. ID jest NASZE i stałe, nie jest kodem PKD.
CREATE TABLE IF NOT EXISTS segment (
  id           text PRIMARY KEY,
  parent_id    text REFERENCES segment(id),
  name         text NOT NULL,
  level        integer NOT NULL DEFAULT 0,
  group_key    text,
  aliases      jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_profiled  boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS segment_parent ON segment(parent_id);

CREATE TABLE IF NOT EXISTS segment_code_binding (
  segment_id         text NOT NULL REFERENCES segment(id),
  classification_id  text NOT NULL REFERENCES classification(id),
  code               text NOT NULL,
  relation           text NOT NULL DEFAULT '1:1' CHECK (relation IN ('1:1','n:1','1:n','m:n')),
  PRIMARY KEY (segment_id, classification_id, code)
);

CREATE TABLE IF NOT EXISTS metric (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  unit        text NOT NULL,
  definition  text NOT NULL
);

CREATE TABLE IF NOT EXISTS source_document (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name               text NOT NULL,
  publisher          text,
  url                text CHECK (url IS NULL OR url ~* '^https?://'),
  published_on       text,                      -- YYYY, YYYY-MM albo YYYY-MM-DD (jak podało źródło)
  classification_id  text REFERENCES classification(id),
  license            text,
  fetched_at         timestamptz,
  content_hash       text,
  raw_path           text
);

CREATE TABLE IF NOT EXISTS company (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  segment_id  text REFERENCES segment(id),
  nip         text,
  krs         text,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Tylko dopisywanie. Status: ai | est | ok (calc/fc ustala warstwa prezentacji).
CREATE TABLE IF NOT EXISTS observation (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  segment_id       text REFERENCES segment(id),
  company_id       text REFERENCES company(id),
  market_id        text REFERENCES segment(id),   -- dla obserwacji firm: rynek (migrate.js)
  metric_id        text NOT NULL REFERENCES metric(id),
  value            double precision,              -- NULL = n/d zapisane celowo
  period           text NOT NULL,                 -- '2024', '2024-Q3'
  status           text NOT NULL CHECK (status IN ('ai','est','ok')),
  source_id        bigint REFERENCES source_document(id),
  source_locator   text,
  src_code         text,
  src_system       text,
  definition_note  text,
  is_primary       boolean NOT NULL DEFAULT true,
  superseded_by    bigint REFERENCES observation(id),
  entered_by       text,
  entered_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obs_one_subject CHECK ((segment_id IS NOT NULL) <> (company_id IS NOT NULL)),
  CONSTRAINT obs_ok_needs_source CHECK (
    status <> 'ok' OR (source_id IS NOT NULL AND source_locator IS NOT NULL AND btrim(source_locator) <> '')
  )
);
CREATE INDEX IF NOT EXISTS obs_seg    ON observation(segment_id, metric_id, period);
CREATE INDEX IF NOT EXISTS obs_co     ON observation(company_id, metric_id, period);
CREATE INDEX IF NOT EXISTS obs_market ON observation(market_id);
-- co najwyżej jedna wiodąca obserwacja dla (podmiot, metryka, okres)
CREATE UNIQUE INDEX IF NOT EXISTS obs_primary_seg ON observation(segment_id, metric_id, period)
  WHERE is_primary AND segment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS obs_primary_co ON observation(company_id, metric_id, period)
  WHERE is_primary AND company_id IS NOT NULL;

-- Append-only: wolno zmieniać tylko is_primary i superseded_by; kasowanie zabronione.
CREATE OR REPLACE FUNCTION observation_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'observation jest tylko do dopisywania (DELETE zabronione)';
  END IF;
  IF (NEW.id, NEW.segment_id, NEW.company_id, NEW.market_id, NEW.metric_id, NEW.value, NEW.period, NEW.status,
      NEW.source_id, NEW.source_locator, NEW.src_code, NEW.src_system, NEW.definition_note, NEW.entered_by, NEW.entered_at)
     IS DISTINCT FROM
     (OLD.id, OLD.segment_id, OLD.company_id, OLD.market_id, OLD.metric_id, OLD.value, OLD.period, OLD.status,
      OLD.source_id, OLD.source_locator, OLD.src_code, OLD.src_system, OLD.definition_note, OLD.entered_by, OLD.entered_at) THEN
    RAISE EXCEPTION 'observation jest tylko do dopisywania (zmiana wartości zabroniona; dopisz nową obserwację)';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS observation_no_update ON observation;
CREATE TRIGGER observation_no_update BEFORE UPDATE OR DELETE ON observation
  FOR EACH ROW EXECUTE FUNCTION observation_append_only();

CREATE TABLE IF NOT EXISTS manual_input (
  segment_id  text NOT NULL REFERENCES segment(id),
  key         text NOT NULL,                      -- 'barriers', 'chain', 'hyp'
  value_json  jsonb NOT NULL,
  entered_by  text,
  entered_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (segment_id, key)
);

CREATE TABLE IF NOT EXISTS edit_log (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at           timestamptz NOT NULL DEFAULT now(),
  actor        text,
  action       text NOT NULL,
  entity       text,
  entity_id    text,
  detail_json  jsonb
);

CREATE TABLE IF NOT EXISTS waitlist (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email          text NOT NULL,
  consent_text   text NOT NULL,
  consent_at     timestamptz NOT NULL DEFAULT now(),
  confirm_token  text,                            -- w produkcji przechowuj hash tokenu
  confirmed_at   timestamptz,
  role           text,
  price_answer   text
);
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_email_lower ON waitlist (lower(email));

-- Konta, sesje i kolejka wiadomości (nie ma ich jeszcze w src/migrate.js; schemat docelowy).
CREATE TABLE IF NOT EXISTS users (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email          text NOT NULL,
  password_hash  text NOT NULL,                   -- scrypt/argon2, nigdy hasło jawne
  role           text NOT NULL DEFAULT 'client' CHECK (role IN ('client','analyst','admin')),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  text PRIMARY KEY,                   -- hash tokenu sesji, nie sam token
  user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS outbox (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  to_email    text NOT NULL,
  subject     text NOT NULL,
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz
);
CREATE INDEX IF NOT EXISTS outbox_unsent ON outbox(created_at) WHERE sent_at IS NULL;

COMMIT;
