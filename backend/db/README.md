# Schemat bazy

- `schema.sql`: SQLite (`node:sqlite`), używany przez backend dziś. Dodatki kolumn robi `src/migrate.js`.
- `schema.pg.sql`: docelowy PostgreSQL 16. **Nie był uruchomiony na serwerze w tej sesji**, więc przed użyciem
  uruchom go na pustej bazie testowej (`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/db/schema.pg.sql`).

## Różnice SQLite i PostgreSQL
| Obszar | SQLite | PostgreSQL |
|---|---|---|
| Klucze | `INTEGER PRIMARY KEY AUTOINCREMENT` | `bigint GENERATED ALWAYS AS IDENTITY` |
| Czas | tekst `datetime('now')` | `timestamptz` |
| JSON | tekst | `jsonb` (aliasy, `value_json`, `detail_json`) |
| Wartości logiczne | `INTEGER 0/1` | `boolean` |
| Append-only | tylko konwencja w kodzie (`addObservation`) | trigger blokuje UPDATE wartości i każdy DELETE |
| Wiodąca obserwacja | kod ustawia `is_primary` | dodatkowo częściowy indeks unikalny (jedna wiodąca na podmiot, metrykę i okres) |
| Link źródła | walidacja w kodzie | `CHECK url ~* '^https?://'` |
| Konta, sesje, outbox | nie ma w schemacie SQLite | tabele `users`, `sessions`, `outbox` (docelowe) |
| E-mail | `UNIQUE` (wielkość liter ma znaczenie) | unikalny indeks na `lower(email)` |

## Przy przenoszeniu z SQLite
1. Import w kolejności: classification, segment, metric, source_document, company, observation, reszta.
2. `observation.id` zachowaj (`OVERRIDING SYSTEM VALUE`), potem `setval` dla sekwencji.
3. Obserwacje, które w SQLite mają dwie wiodące dla tej samej trójki, trzeba najpierw naprawić (częściowy indeks unikalny je odrzuci).
4. Kod aplikacji używa dziś `node:sqlite`. Postgres wymaga osobnej warstwy dostępu (sterownik `pg`) i nie jest jeszcze podpięty.
