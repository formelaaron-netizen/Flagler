# Wdrożenie (Vercel + Supabase + GitHub)

- `deploy/vercel/`: paczka demo tylko do odczytu: statyczna aplikacja (`public/`) + funkcja `api/index.js`
  z kopią bazy SQLite (`data/flagler.sqlite`, dane publiczne z importów; użytkownicy/zapisy/outbox wyczyszczone).
  Zapisy zwracają 503. Chronione przez Vercel Authentication, dopóki licencje źródeł (ESEF, KRS) nie są potwierdzone.
- Produkcja wymaga: Postgres (Supabase), przeportowania warstwy danych (`backend/src/db.js`) z `node:sqlite` na `pg`,
  schematu `backend/db/schema.pg.sql`, zmiennych środowiskowych z `.env.example` oraz repozytorium na GitHubie.
- Sekretów (klucze Supabase, tokeny) nie wpisujemy do repozytorium ani do rozmowy.
