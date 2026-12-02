# Inwestycje VC/PE: źródła i ustalenia

Stan na 2026-12-02. Ekran: „Kapitał VC” (`#/kapital`), API: `/api/capital`, tabela `capital_investment`.

## Zaimportowane
**OECD, zbiór `OECD.SDD.TPS,DSD_VC@DF_VC_INV`** (SDMX, bez klucza; `npm run import -- --only oecd_vc`).
- 37 krajów, lata 2010–2025, etapy: seed, start-up, later stage oraz suma; mln USD (kurs bieżący) i % PKB. 4206 rekordów, status `ok`.
- **Bez podziału na sektory.** Wymiary zbioru: kraj, miara, etap, jednostka, częstotliwość.
- API bywa chwilowo niedostępne (HTTP 500): importer ponawia do 4 razy.
- Zbiór jest aktualizowany w miejscu, więc nowe pobranie zastępuje rekordy z poprzedniej wersji OECD (wyjątek od zasady „tylko dopisujemy”, opisany w kodzie).

Polska 2025 wg OECD: 350,7 mln USD (0,034% PKB, 21. miejsce z 32 krajów z danymi za 2025), w tym later stage 275,5 mln USD.
Kontrola krzyżowa: udział Polski w VC regionu CEE wg OECD to 47%; prasa cytująca raport Invest Europe o CEE podaje 46%.

## Rozbieżność źródeł (ważne dla klientów)
PFR Ventures i Inovo („Polish VC market outlook 2025”) podają dla Polski ok. 3,4 mld zł (183 transakcje, 166 spółek),
czyli ok. 2,5 raza więcej niż OECD. Przyczyna najpewniej w zakresie i metodologii; do potwierdzenia w opisach metod.
Flagler pokazuje OECD jako porównywalne między krajami, a liczby krajowe osobno, z linkiem.

## Dane sektorowe: brak darmowego źródła w formie danych
| Źródło | Zakres | Dostęp |
|---|---|---|
| PFR Ventures + Inovo (kwartalnie, rocznie) | Polska, sektory, etapy, transakcje | PDF; **pfrventures.pl blokuje automaty** (strona z captchą, HTTP 403), więc pobieranie ręczne |
| Invest Europe „Investing in Europe” | Europa, sektory, PE i VC | PDF bezpłatny; panel z danymi krajowymi tylko dla członków |
| Invest Europe + Gide „CEE PE Statistics” | CEE, w tym Polska | PDF |
| OECD.AI (dane Preqin) | VC w AI wg krajów | wizualizacje, dane licencjonowane |
| Crunchbase, Dealroom, PitchBook, Preqin | rundy pojedynczych spółek, sektory, świat | płatne; Crunchbase jest dostępny jako konektor (wymaga konta i autoryzacji) |

Proces dla danych z raportów: tabela `capital_investment` z polem `sector` (taksonomia źródła) i opcjonalnym `segment_id`
(przypisanie do PKD, zawsze przybliżone). Każda liczba z numerem strony w `source_locator`. Status `ok` tylko z linkiem
do publicznego dokumentu i stroną.
