# Supabase (Postgres): schemat i synchronizacja

Projekt: `oowzwcvaimrinortjrag` (region eu-west-1). Identyfikator projektu nie jest sekretem; klucze i tokeny nie trafiają do repo.

## Migracje
Pliki `NNN_nazwa.sql`, idempotentne, uruchamiane w kolejności:
- `001_core.sql`: tabele danych publicznych i operacyjnych, RLS na wszystkich, odczyt publiczny tylko dla danych publicznych.
- `002_hardening.sql`: role `anon` i `authenticated` mają wyłącznie SELECT na 11 tabelach danych publicznych; brak domyślnych uprawnień dla nowych tabel.

Konta użytkowników: Supabase Auth (`auth.users`), nie tabele `users`/`sessions` z SQLite.

## Synchronizacja danych SQLite -> Supabase
```bash
cd backend
NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=oowzwcvaimrinortjrag node src/pg/supabase_sync.js            # migracje + dane
NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=oowzwcvaimrinortjrag node src/pg/supabase_sync.js --schema-only
```
- Przez Supabase Management API. Token: w środowisku chmurowym dokleja go proxy (`NODE_USE_ENV_PROXY=1`, bo wbudowany fetch Node nie czyta HTTPS_PROXY); lokalnie zmienna `SUPABASE_ACCESS_TOKEN`.
- Upsert po kluczu głównym, więc można uruchamiać wielokrotnie. Na końcu porównuje liczbę rekordów.
- Nie kopiuje danych osobowych (`waitlist`, `outbox`, `users`, `sessions`).

Stan 2026-12-02: przeniesione 1:1 (m.in. 13 628 obserwacji, 331 firm, 4206 rekordów VC, 471 źródeł); suma wartości obserwacji zgodna.
Audytor bezpieczeństwa Supabase: brak ostrzeżeń, tylko informacje o tabelach operacyjnych celowo bez polityk.

## Do zrobienia
- Przełączenie API aplikacji z SQLite na Postgres (warstwa `backend/src/db.js` i zapytania w modułach).
- Magazyn surowych kopii źródeł (Supabase Storage, prywatny bucket).
- Tabele „Moja firma” z RLS na właściciela (`auth.uid()`).

## Stan 2026-12-02 (po wdrożeniu „Moja firma”)
- `003_moja_firma.sql`: `user_company`, `user_company_industry`, `user_company_category`, `user_company_kpi`, `user_watch`; RLS na właściciela (`auth.uid()`), bez funkcji SECURITY DEFINER. Izolację sprawdzono dwoma kontami testowymi (odczyt, zapis, zmiana, usunięcie cudzych danych: odrzucone; anon: brak dostępu).
- Aplikacja (Vercel, region dub1): dane publiczne ładowane z Supabase do pamięci (`src/pg/hydrate.js`), start z kopii zapasowej i podmiana w tle, odświeżanie co 15 min; stan: `GET /api/data-status`, nagłówek `X-Flagler-Data`.
- Przeglądarka loguje się przez Supabase Auth i zapisuje dane firmy bezpośrednio w Supabase (`web/js/sb.js`).
- Do zrobienia przed udostępnieniem klientom: własny serwer pocztowy SMTP w Supabase Auth (wbudowany pozwala na ok. 2 e-maile/h), minimalna długość hasła 8 w ustawieniach Auth (aplikacja już wymaga 8).

## Import danych publicznych: Supabase jako jedyne źródło prawdy (od 2026-12-02)
```bash
cd backend
NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=oowzwcvaimrinortjrag node src/pg/import_supabase.js --only hicp,gus_fin --dry-run   # podgląd różnicy
NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=oowzwcvaimrinortjrag node src/pg/import_supabase.js --only hicp,gus_fin             # zapis różnicy
NODE_USE_ENV_PROXY=1 SUPABASE_PROJECT_REF=oowzwcvaimrinortjrag node src/pg/import_supabase.js --snapshot ../deploy/vercel/data/flagler.sqlite
```
- Importer działa na kopii danych pobranej z Supabase; do bazy trafia tylko różnica. Nowe wiersze w tabelach z numerami
  (źródła, obserwacje, kapitał, dziennik) dostają numery nadane przez Supabase, więc nie kolidują z innymi procesami
  (np. sesjami badawczymi zapisującymi dane bezpośrednio).
- Kopia zapasowa dla Vercel (`deploy/vercel/data/flagler.sqlite`) jest generowana z Supabase, bez danych osobowych.
- `supabase_sync.js` służy już tylko do migracji schematu (`--schema-only`). Kopiowanie danych z lokalnego pliku jest
  zablokowane (flaga `--legacy-copy`), bo nadpisywało rekordy po numerze. Incydent 2026-12-02: opis źródła 472
  (dane GUS o nowo powstałych firmach) został nadpisany i odtworzony z obserwacji; tytuł i link do uzupełnienia.
- Lokalnie do pracy nad aplikacją: `cp deploy/vercel/data/flagler.sqlite backend/data/` (aktualna kopia danych z Supabase).
