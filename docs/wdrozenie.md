# Wdrożenie: lista kontrolna

Stan na 2026-12-01. Backend działa na SQLite (Node 22, bez zależności). Frontend produkcyjny (`web/`) jeszcze nie istnieje, a Postgres jest przygotowany tylko jako schemat (`backend/db/schema.pg.sql`), bez podpiętego kodu. Poniższe kroki dotyczą tego, co jest, i tego, co trzeba dodać.

## Lista kontrolna przed uruchomieniem
- [ ] Dostęp zapisu do repozytorium na GitHubie (dziś push zwraca 403), potem uruchomienie CI (`.github/workflows/ci.yml`).
- [ ] Hosting i konto u wybranego dostawcy (krok ręczny).
- [ ] Domena i wpisy DNS (krok ręczny); certyfikat TLS (większość dostawców wystawia automatycznie).
- [ ] Zmienne środowiskowe z `.env.example` ustawione u dostawcy, nie w repo. `FLAGLER_ADMIN_KEY` długi i losowy.
- [ ] `FLAGLER_REQUIRE_LOGIN`, `FLAGLER_OPEN_REGISTRATION`, `FLAGLER_ALLOWED_ORIGINS` ustawione świadomie (patrz `docs/bezpieczenstwo-i-prywatnosc.md`).
- [ ] Trwały wolumen na `backend/data/` (baza SQLite i surowe pliki importów). Bez wolumenu dane znikną przy restarcie kontenera.
- [ ] Kopie zapasowe (niżej) i test odtworzenia.
- [ ] Wysyłka maili: webhook lub dostawca poczty; bez niej wiadomości zostają w tabeli `outbox`.
- [ ] Polityka prywatności i zgoda RODO zaakceptowane przez prawnika (szkice w dokumencie o bezpieczeństwie).
- [ ] Zablokowanie indeksacji stron z danymi DEMO (noindex) do czasu zastąpienia ich prawdziwymi.
- [ ] Monitoring i alert na `/api/health`.

## Kopie zapasowe
- **SQLite:** plik `backend/data/flagler.sqlite`. Bezpieczna kopia: `sqlite3 flagler.sqlite ".backup kopia.sqlite"` (nie kopiuj pliku w trakcie zapisu zwykłym `cp`). Kopiuj też `backend/data/raw/` (surowe odpowiedzi źródeł z hashami). Trzymaj kopię poza hostem aplikacji.
- **Postgres (po przejściu):** `pg_dump` według harmonogramu albo usługa zarządzana z kopiami punktowymi.
- Raz na jakiś czas odtwórz kopię na czystej maszynie. Kopia, której nie odtworzono, nie jest sprawdzona.

## Rotacja kluczy
- `FLAGLER_ADMIN_KEY`: zmień zmienną i zrestartuj; po wycieku od razu, poza tym okresowo. Zapisz datę rotacji.
- Klucze zewnętrzne (REGON BIR1, ewentualnie BDL): trzymaj poza repo; wniosek o klucz BIR1 trwa, złóż go wcześniej.

## Odświeżanie danych
- Importery: `npm run import` (z katalogu `backend`). Źródła publikują roczne, więc wystarczy cyklicznie (np. po publikacjach GUS i Eurostatu), z ręcznym przeglądem wyniku.
- Limit BDL: 100 zapytań na 15 minut bez klucza; importer pomija pozycje po błędzie 429, więc ponów później.
- Po każdym imporcie sprawdź kolejkę weryfikacji (`/api/review-queue`) i flagi poufności (wartości `NULL`).

## Monitoring
- Healthcheck: `GET /api/health` (używany też w `HEALTHCHECK` kontenera).
- Alerty: niedostępność, rosnący rozmiar bazy, brak wolnego miejsca na wolumenie, niepowodzenie importu.
- Logi aplikacji zbieraj poza kontenerem; nie loguj haseł ani tokenów.

## Opcje hostingu (bez cen; sprawdź aktualne cenniki)
| Opcja | Zalety | Wady |
|---|---|---|
| VPS + `docker compose` | pełna kontrola, wolumen to zwykły dysk, tanio w utrzymaniu | sam odpowiadasz za aktualizacje systemu, TLS (np. reverse proxy), kopie i monitoring |
| Fly.io | kontenery, trwałe wolumeny, TLS w pakiecie | wolumen jest przypięty do jednej maszyny i regionu (brak skalowania poziomego z SQLite); konfiguracja wymaga ich CLI |
| Render | proste wdrożenie z Dockerfile, TLS w pakiecie | trwały dysk jest osobną, płatną funkcją; usługi bez dysku tracą dane po restarcie |
| Vercel dla `web/` + osobny backend | dobry dla frontendu i podglądów | backend (SQLite, długie importy) nie pasuje do funkcji bezserwerowych; potrzebny drugi hosting i CORS |

Rekomendacja robocza, do decyzji właściciela: na pierwsze wdrożenie jeden kontener na VPS lub Fly.io z wolumenem i kopiami, a Postgres dopiero gdy pojawi się więcej niż jedna instancja lub potrzeba zarządzanych kopii. Frontend dopiero po powstaniu `web/`.

## Co jest kontrolowane przez CI
Składnia JS (`node --check`), testy backendu, opcjonalny smoke test `web/test/smoke.mjs` (jeśli powstanie) i prosty grep za sekretami. CI nie wdraża aplikacji.
