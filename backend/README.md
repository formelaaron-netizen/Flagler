# Flagler backend (pierwszy pionowy kawałek: weterynaria)

Node 22, zero zależności npm, baza SQLite (`node:sqlite`). Model danych: `db/schema.sql`
(zgodny koncepcyjnie z Postgresem opisanym w `docs/research/R3`, sekcja 3).

```bash
npm test                 # testy
node src/seed.js --reset # szkielet + dane DEMO z makiety (oznaczone "DEMO:")
node src/importers/run.js # prawdziwe dane: BDL GUS, Eurostat, NBP
npm start                # API na http://localhost:8787
```

Zasady (z makiety, wymuszone w bazie):
- obserwacje tylko się dopisują; poprzednia wiodąca dostaje `is_primary=0`;
- status `ok` wymaga źródła i lokalizacji w dokumencie (CHECK w tabeli);
- brak wartości to `NULL` zapisane celowo, nie zgadywanie;
- ID węzła jest nasze, kod PKD to osobne powiązanie z wersją klasyfikacji.

Założenie robocze do potwierdzenia: `market_value` = przychody ze sprzedaży działu wg GUS, ceny bieżące.
Dane DEMO nie są faktami. Zapis do API: nagłówek `X-Admin-Key` (env `FLAGLER_ADMIN_KEY`) albo localhost.
