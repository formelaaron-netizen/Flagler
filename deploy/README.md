# Wdrożenie (Vercel + Supabase + GitHub)

- `deploy/vercel/`: paczka demo tylko do odczytu: statyczna aplikacja (`public/`) + funkcja `api/index.js`
  z kopią bazy SQLite (`data/flagler.sqlite`, dane publiczne z importów; użytkownicy/zapisy/outbox wyczyszczone).
  Zapisy zwracają 503. Chronione przez Vercel Authentication, dopóki licencje źródeł (ESEF, KRS) nie są potwierdzone.
- Produkcja wymaga: Postgres (Supabase), przeportowania warstwy danych (`backend/src/db.js`) z `node:sqlite` na `pg`,
  schematu `backend/db/schema.pg.sql`, zmiennych środowiskowych z `.env.example` oraz repozytorium na GitHubie.
- Sekretów (klucze Supabase, tokeny) nie wpisujemy do repozytorium ani do rozmowy.

## Aktualizacja paczki
```bash
node deploy/sync-web.mjs                       # web/ -> deploy/vercel/public z wersjonowaniem modułów (import map)
cp backend/src/{export,server,market_stats,listed}.js deploy/vercel/backend/src/
cp backend/data/flagler.sqlite deploy/vercel/data/  # po PRAGMA wal_checkpoint(TRUNCATE); bez użytkowników i zapisów
```
Nie kopiuj `web/` ręcznie: bez import map przeglądarka może połączyć nowe widoki ze starym `model.js`.
