# Dane dla weterynarii (PKD 75 / NACE M75): co naprawdę da się pobrać

Stan na 2026-12-01. Wszystkie liczby poniżej pobrały importery z `backend/src/importers/` (surowe odpowiedzi w `backend/data/raw/`, z hashem w `source_document`). Nic z pamięci. Uruchomienie: `cd backend && npm run import` (opcje `-- --only bdl|eurostat|nbp|csv`). Importery są idempotentne.

## 1. Wniosek
**Profil weterynarii da się wypełnić prawdziwymi danymi bez żadnej płatnej bazy**, ale z trzema zastrzeżeniami:
1. **Wartość rynku w sensie GUS (przychody działu 75) nie jest dostępna automatycznie.** Najlepszy zamiennik to **obrót netto z Eurostatu** (SBS, NACE M75, Polska): 1 725 mln EUR w 2024 (ok. 7,4 mld zł po średnim kursie NBP). To obrót przedsiębiorstw, nie "wartość rynku", i inny zakres niż ewentualna tabela GUS. Trzeba to nazwać wprost w UI.
2. **Marży EBITDA nie ma.** Jest "gross operating rate" (nadwyżka operacyjna / obrót): 18,8% w 2024. To przybliżenie marży przed amortyzacją, ale nie EBITDA. Oznaczyć inaczej.
3. **Firm i udziałów liderów nie ma w żadnym z tych źródeł.** Dane zagregowane nie pozwalają policzyć CR5. To nadal praca ręczna (sprawozdania spółek) i jest to największa luka profilu.

## 2. Pobrane dane (dział 75, Polska)

| Metryka | Lata | Wartości | Źródło (link) | Wersja klasyfikacji | Status |
|---|---|---|---|---|---|
| Obrót netto (mln EUR) | 2021–2024 | 1 012,05 / 1 169,74 / 1 442,23 / 1 725,06 | Eurostat `sbs_ovw_act`, indic `NETTUR_MEUR` (https://ec.europa.eu/eurostat/databrowser/view/sbs_ovw_act/default/table) | NACE Rev. 2, M75 | ok |
| Obrót w PLN (mln zł) | 2021–2024 | 4 622 / 5 483 / 6 553 / 7 429 | obliczone: obrót × średni roczny kurs NBP | n/a | est (obliczone) |
| Kurs EUR/PLN, średnia roczna | 2021–2024 | 4,5670 / 4,6876 / 4,5437 / 4,3065 | NBP, tabela A (https://api.nbp.pl/api/exchangerates/rates/a/eur/) | n/a | ok |
| Wartość dodana (mln EUR) | 2021–2024 | 298,44 / 327,15 / 460,22 / 560,21 | Eurostat `AV_MEUR` | NACE Rev. 2 | ok |
| Przedsiębiorstwa | 2021–2024 | 8 384 / 8 523 / 8 886 / 9 223 | Eurostat `ENT_NR` | NACE Rev. 2 | ok |
| Pracujący (Eurostat) | 2021–2024 | 17 208 / 18 044 / 18 772 / 19 099 | Eurostat `EMP_NR` | NACE Rev. 2 | ok |
| Gross operating rate (%) | 2021–2024 | 17,72 / 16,47 / 18,90 / 18,82 | Eurostat `GOR_PC` | NACE Rev. 2 | ok (nie EBITDA) |
| Podmioty REGON, dział 75 | 2009–2025 | 8 661 (2009) … 11 047 (2020) … 12 409 (2024), 12 818 (2025) | GUS BDL zmienna 152105 (https://bdl.stat.gov.pl/api/v1/data/by-variable/152105) | PKD 2007 | ok |
| Jednostki lokalne | 2008–2024 | 5 737 … 9 255 (2024) | BDL 155387 | PKD 2007 | ok |
| Pracujący (SBS GUS) | 2008–2024 | 10 694 … 19 611 (2024); **2020 = x** | BDL 155390 | PKD 2007 | ok; 2020 null |
| Płace i wynagrodzenia (tys. zł) | 2008–2024 | 54 255 … 925 345 (2024); **2020 = x** | BDL 155388 | PKD 2007 | ok; 2020 null |
| Benchmark UE27, obrót (mln EUR) | 2021–2024 | 20 441 / 21 900 (e) / **poufne** / 29 093 | Eurostat `sbs_ovw_act`, geo=EU27_2020 | NACE Rev. 2 | ok / est / n/d |

Kontrole spójności: Eurostat i GUS (BDL) dają zbliżoną liczbę pracujących (2024: 19 099 vs 19 611) i podobny trend, ale **nie są identyczne** (inne populacje i metody). Pokazywać jako dwa źródła, nie mieszać.

## 3. Co jest jawne, a co poufne
- **Dział 75 ma wartości jawne** dla podmiotów, jednostek, pracujących i płac w BDL oraz dla pełnego zestawu wskaźników SBS w Eurostat dla Polski. Wyjątek: **rok 2020 w BDL SBS to "x"** (atrybut 91: tajemnica statystyczna lub brak informacji). Zapisane jako n/d, nie zero.
- **UE27 za 2023 jest poufne** dla obrotu i części wskaźników (flaga C). Benchmark UE ma lukę w jednym roku.
- Seria BDL SBS ma **przerwę metodologiczną w 2018** (flaga M: skok jednostek 6 607 → 7 742 i płac 140 932 → 249 274). Nie liczyć CAGR przez 2018 bez ostrzeżenia. Eurostat (`sbs_na_1a_se_r2`, do 2020) też oznacza 2018 jako przerwę (flaga b).

## 4. Czego brakuje
| Brak | Dlaczego | Co zrobić |
|---|---|---|
| Przychody działu 75 wg GUS ("Działalność przedsiębiorstw niefinansowych", "Wyniki finansowe") | BDL nie ma takiej zmiennej dla działu 75 (zmienne przychodów w `P2896` są tylko dla sekcji zbiorczych, np. "działalność profesjonalna, naukowa i techniczna"). Publikacje GUS są plikami PDF/XLSX na stat.gov.pl, bez stabilnego API. Nie scrapowałem stron. | Ręcznie pobrać tabelę z publikacji, wypełnić `backend/data/manual/gus_przychody_dzial75.csv` (opis w `README.md` obok) i uruchomić `npm run import -- --only csv`. |
| CPI (deflator) | Zmienna znajduje się w temacie `P2955` (COICOP 1999, dane do 2025). Importer ma wyszukiwanie zmiennej, ale limit BDL (100 zapytań / 15 min) został wyczerpany przez eksplorację w tej sesji. | Uruchomić `npm run import -- --only bdl` po kwadransie; patrz sekcja 6. |
| Marża EBITDA | Brak w danych zagregowanych | Użyć gross operating rate jako przybliżenia z jawnym opisem; EBITDA tylko ze sprawozdań konkretnych firm |
| Firmy, przychody firm, CR5 | Brak w BDL i Eurostat; sprawozdania RDF/KRS bez publicznego API | Ręcznie, z linkiem do sprawozdania (R3 sekcja 1.6) |
| Wartości w PKD 2025 | Wszystkie pobrane źródła podają PKD 2007 / NACE Rev. 2. **Nie sprawdziłem**, czy dział 75 został w PKD 2025 rozbity lub przeniesiony. | Sprawdzić klucz przejścia GUS PKD 2007 → 2025 dla 75.00.Z przed budową powiązań `segment_code_binding` |
| Prognoza wzrostu | Brak w danych urzędowych | Hipoteza ręczna, status AI/Szacunek |

## 5. Obserwacje, które zmieniają obraz w makiecie
- Nominalny wzrost obrotu 2021→2024 to **ok. 19,5% rocznie w EUR (ok. 17,1% w PLN)**. Demo w makiecie pokazuje CAGR 7,2%. To nominalnie (ceny bieżące, w tym inflacja i wzrost cen usług weterynaryjnych), więc nie jest to wzrost realny. Trzeba pokazać jako "wzrost nominalny" i, gdy będzie CPI, policzyć realny.
- Liczba podmiotów rośnie wolniej (REGON 2020→2024: +12,3%; przedsiębiorstwa Eurostat 2021→2024: +10,0%) niż obrót. Średni obrót na przedsiębiorstwo: 120,7 tys. EUR (2021) → 187,0 tys. EUR (2024). Struktura: bardzo rozdrobniona (średnio 2 pracujących na przedsiębiorstwo), co zgadza się z tezą makiety "rozdrobniony rynek", ale wymaga potwierdzenia liczbami firm.
- Demo "wartość rynku 8,4 mld zł (2025)" jest tego samego rzędu co obrót Eurostat 2024 w PLN (7,4 mld zł). To dobry znak, ale demo trzeba wymienić na dane z linkiem, bo "8,4" nie ma źródła.

## 6. Limity i uwagi techniczne
- BDL: 100 zapytań / 15 min bez klucza. Importer wykonuje ok. 5 zapytań. Przy kolejnych uruchomieniach i błędzie 429 CPI jest pomijane z komunikatem, reszta danych zostaje.
- Eurostat: bez klucza; API przechowuje tylko najnowszą wersję zbioru, więc surowa odpowiedź jest zapisywana lokalnie (hash). Zbiór `sbs_ovw_act` pochodzi z aktualizacji 2026-09-30.
- Licencje: BDL deklaruje CC BY 4.0; Eurostat wymaga atrybucji i oznaczenia modyfikacji (przeliczenie PLN jest oznaczone jako obliczone). NBP i GUS (publikacje): warunki użycia komercyjnego do potwierdzenia na piśmie.

## 7. Pytania do GUS
1. Czy pliki "Działalność przedsiębiorstw niefinansowych" można używać komercyjnie i w jakiej atrybucji?
2. Czy dla działu 75 (i jego odpowiednika w PKD 2025) publikujecie przychody w przekroju działów, czy jest on objęty tajemnicą statystyczną?
3. Czy istnieje API lub maszynowa wersja (CSV) tabel z przychodami wg działów PKD?
4. Jak policzyć ciągłość szeregu przez przerwę metodologiczną 2018 w SBS (jednostki lokalne)?
5. Dlaczego rok 2020 jest "x" dla działu 75 w SBS, skoro sąsiednie lata są jawne?
