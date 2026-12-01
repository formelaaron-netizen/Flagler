# Dane giełdowe: raporty ESEF (spółki publiczne w Polsce)

Stan wygenerowany z bazy: 2026-12-01. Źródło: https://filings.xbrl.org (otwarty indeks raportów ESEF, xBRL-JSON). Import: `cd backend && IMPORT_LOG=1 node src/importers/run.js --only esef`, raport: `node src/importers/esef_report.js`. Import jest wznawialny i idempotentny (zapisane fakty w `backend/data/raw/esef/`).

## Liczby

| Pozycja | Wartość |
|---|---|
| Raporty PL w indeksie (zliczone z pobranych list) | 876 |
| Emitenci (LEI) | 326 |
| Raporty bez pliku JSON | 97 |
| Raporty wybrane do importu (najnowszy na emitenta) | 326 |
| Najnowszy okres w indeksie | 2024-03-31 |
| Raporty wg roku zakończenia okresu | 2020: 134, 2021: 271, 2022: 304, 2023: 161, 2024: 6 |
| Spółki zaimportowane do bazy (dotąd) | 11 |
| Z przychodem | 10 |
| Obserwacje spółek ESEF | 120 (est: 34, ok: 86) |
| Źródła (raporty) w bazie | 11 |
| Lata z przychodem (liczba spółek) | 2021: 7, 2022: 10, 2023: 3 |

## Największe spółki po przychodach (ostatni rok w bazie, mld zł)

| # | Spółka | Rok | Przychód (mld zł) | Status |
|---|---|---|---|---|
| 1 | ENEA SPÓŁKA AKCYJNA | 2022 | 30,08 | ok |
| 2 | ORANGE POLSKA S.A. | 2022 | 12,49 | ok |
| 3 | GRUPA AZOTY ZAKŁADY CHEMICZNE POLICE S.A. | 2023 | 2,97 | ok |
| 4 | BENEFIT SYSTEMS SPÓŁKA AKCYJNA | 2022 | 1,91 | ok |
| 5 | GRENEVIA SPÓŁKA AKCYJNA | 2023 | 1,64 | ok |
| 6 | RAWLPLUG S.A. | 2022 | 1,22 | ok |
| 7 | PCC EXOL SPÓŁKA AKCYJNA | 2022 | 1,18 | ok |
| 8 | PJP MAKRUM S.A. | 2022 | 0,53 | ok |
| 9 | Lubawa Spółka Akcyjna | 2023 | 0,38 | ok |
| 10 | TESGAS Spółka Akcyjna | 2022 | 0,13 | ok |

Rok = rok zakończenia okresu rocznego (350-380 dni). Lista obejmuje tylko spółki zaimportowane do tej pory.

## Jak liczymy i co zapisujemy

- Dla każdego emitenta bierzemy najnowszy raport z plikiem JSON. Z jednego pliku wychodzą dwa lata (bieżący i porównawczy).
- Tylko fakty bez wymiarów dodatkowych (pomijamy fakty z osią np. jednostkowe/skonsolidowane). Okresy roczne: 350-380 dni; inne (np. 15-miesięczne po zmianie roku obrotowego, kwartały) są pomijane.
- Metryki: `company_revenue`, `company_ebit`, `company_net_profit`, `company_assets`, `company_employment` (źródłowe, status `ok`, z linkiem do raportu i lokalizacją `ifrs-full:...`), `company_ebitda` i `company_ebitda_margin` (obliczone z zysku operacyjnego i amortyzacji, status `est`).
- Waluty inne niż PLN: przeliczenie po średnim rocznym kursie NBP (tabela A) roku zakończenia okresu, status `est`, oryginał i kurs w `definition_note`. Brak kursu = brak wartości, nie zgadujemy.
- Kwoty w mln zł; w interfejsie klienta wyłącznie PLN (ADR 0004).

## Co nie zadziałało / ograniczenia

- **Tempo:** serwer odpowiada HTTP 429 przy szybszych zapytaniach. Importer czeka 2 s między zapytaniami i ponawia z odczekaniem po 429. Pliki mają kilka MB, więc pełny import ok. 300 emitentów trwa wiele godzin. Dlatego jest wznawialny: ponowne uruchomienie pomija już zapisane raporty.
- **Aktualność:** indeks kończy się na raportach za okresy do 2024-03-31; nie ma w nim raportów za 2024 i 2025 dla większości spółek. Nie traktować jako pełnego obrazu rynku GPW.
- **Pokrycie:** to nie jest lista wszystkich spółek giełdowych, tylko tych, których raporty trafiły do indeksu. Raporty banków i ubezpieczycieli często nie mają `Revenue` (inna taksonomia przychodów): będą bez przychodu.
- **Skonsolidowane vs jednostkowe:** bierzemy fakty bez osi wymiarów, czyli główny zestaw raportu. Jeśli raport zawiera tylko dane jednostkowe, wartości są jednostkowe. Nie rozróżniamy tego w bazie (do poprawy: odczyt osi `ConsolidatedAndSeparateFinancialStatementsAxis`).
- **Pliki >30 MB** są pomijane z notą w logu.
- **Brak mapowania PKD:** `company.segment_id` jest puste. Przypisanie spółek do rynków (PKD) to osobny krok (KRS Open API lub ręcznie).
- **Rok:** rok zakończenia okresu; spółki z rokiem obrotowym kończącym się w marcu mają rok następny po większości miesięcy okresu.

## Licencja

Strona filings.xbrl.org nie podaje jawnej licencji danych (robots.txt i strony warunków zwracają 404; stopka: © XBRL International). Raporty są publicznymi dokumentami regulowanymi emitentów. Przed użyciem komercyjnym: **licencja do potwierdzenia** (do prawnika; ewentualnie pobierać bezpośrednio z oficjalnych źródeł emitenta/KNF). W bazie każde źródło ma pole `license` z tą informacją.
