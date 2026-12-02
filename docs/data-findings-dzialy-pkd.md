# Wskaźniki rynkowe dla wszystkich działów PKD (Polska, PLN)

Stan na 2026-12-01. Importer: `backend/src/importers/macro.js` (`cd backend && node src/importers/run.js --only macro`). Wszystkie liczby poniżej wyciągnięte z bazy po prawdziwym imporcie, nic z pamięci. Kwoty w PLN (mln zł); Eurostat podaje EUR, więc każda kwota jest **przeliczona po średnim rocznym kursie NBP i oznaczona jako obliczona (status `est`)**, oryginał w EUR i kurs są w `definition_note`.

## 1. Źródła i klasyfikacja
- **Eurostat SBS** (`sbs_ovw_act`, geo=PL, wszystkie kody NACE Rev. 2, lata 2021–2024, aktualizacja 2026-09-30): obrót netto, wartość dodana, koszty świadczeń pracowniczych, nadwyżka operacyjna brutto, inwestycje w rzeczowe aktywa trwałe, liczba przedsiębiorstw, pracujących, pracowników, gross operating rate. Jeden plik 2,3 MB, surowa odpowiedź w `backend/data/raw/` z hashem.
- **Eurostat SBS wg klas wielkości** (`sbs_sc_ovw`): liczba przedsiębiorstw i obrót wg klas 0-9, 10-19, 20-49, 50-249, 250+ → udziały klas.
- **Kursy EUR/PLN:** obserwacje `fx_eur_pln` (NBP tabela A, średnia roczna), importer dociąga brakujące lata.
- **Klasyfikacja:** węzły aplikacji mają kody PKD 2007; Eurostat podaje NACE Rev. 2. Na poziomie działu (2 cyfry) są identyczne, więc mapowanie 1:1 po `letter+kod` (np. `M75`). Sekcje (A–U) mapowane po literze. **Nie sprawdzałem** zmian PKD 2025 (22 sekcje, 87 działów); dane Eurostatu za 2021–2024 są w NACE Rev. 2.

## 2. Pokrycie (baza po imporcie)
| Metryka | Działów/sekcji z danymi | Lata | Uwagi |
|---|---|---|---|
| turnover_pln, value_added_pln, personnel_cost_pln, gos_pln, investment_pln | 96 (z nich 18 wartości celowo n/d) | 2021–2024 | kwoty przeliczone na PLN |
| enterprises_sbs | 96 | 2021–2024 | liczba przedsiębiorstw (SBS), nie REGON |
| employment_sbs, employees_sbs | 96 | 2021–2024 | 18 n/d (poufne) |
| gor_pct, margin_proxy_pct | 96 / 94 | 2021–2024 | nadwyżka operacyjna brutto / obrót; **nie jest EBITDA** |
| avg_revenue_per_firm_pln, revenue_per_employee_pln, labour_cost_share_pct, firm_density | 94 | 2021–2024 | obliczone, status `est`, lineage w `source_locator` |
| turnover_cagr_pct | 91 | okres w polu `period` (np. 2021-2024) | nominalny, w PLN |
| size_micro/small/medium/large_pct | 96 | 2021–2024 | udział w liczbie firm |
| size_large_turnover_pct | 96 (48 n/d) | 2021–2024 | udział firm 250+ w obrocie, przybliżenie koncentracji, nie jest CR5 |

Z 88 działów 78 ma obrót w którymkolwiek roku; **bez obrotu (10):** A01, A02, A03 (rolnictwo i leśnictwo poza zakresem SBS), B06, B07 (dane poufne), O84 (administracja publiczna), S94, T97, T98, U99 (poza zakresem). Wartości poufne (flaga `c`, np. B06, B07, R93/2024, C15, C19 od 2022) zapisane jako `NULL` z notą, nie zero.

## 3. Dziesięć największych działów wg obrotu 2024
| Dział | Nazwa | Obrót 2024 (mld zł) | Przedsiębiorstwa 2024 | Marża op. (GOR, %) | Nominalny CAGR obrotu 2021–24 (%) |
|---|---|---|---|---|---|
| G46 | Handel hurtowy | 1459,5 | 137 264 | 5,43 | 4,89 |
| G47 | Handel detaliczny | 967,9 | 269 521 | 7,63 | 9,88 |
| D35 | Energia elektryczna, gaz, para wodna | 481,8 | 5 328 | 24,32 | 16,54 |
| C10 | Produkcja artykułów spożywczych | 439,8 | 18 591 | 10,28 | 11,75 |
| G45 | Handel pojazdami samochodowymi | 358,9 | 112 376 | 4,84 | 14,20 |
| H49 | Transport lądowy i rurociągowy | 299,2 | 139 593 | 10,92 | 9,09 |
| C29 | Produkcja pojazdów samochodowych | 271,9 | 1 735 | 7,42 | 9,95 |
| F41 | Roboty budowlane: budynki | 256,7 | 96 138 | 14,28 | 5,88 |
| F43 | Roboty budowlane specjalistyczne | 211,9 | 310 660 | 15,31 | 10,48 |
| C25 | Metalowe wyroby gotowe | 206,9 | 52 384 | 11,96 | 4,89 |

## 4. Przykłady (2021 → 2024)
| | Obrót (mld zł) | Firmy | Pracujący | Obrót na firmę (mln zł) | GOR % | Koszty pracy / obrót % | Mikrofirmy % | Udział firm 250+ w obrocie % | CAGR nominalny % |
|---|---|---|---|---|---|---|---|---|---|
| **M75 weterynaria** | 4,62 → 7,43 | 8 384 → 9 223 | 17 208 → 19 099 | 0,55 → 0,81 | 17,7 → 18,8 | 11,8 → 13,7 | 98,3 → 98,1 | 0 w 2021, n/d w 2024 | 17,1 |
| **J62 IT** | 104,4 → 175,1 | 126 703 → 191 577 | 300 254 → 391 183 | 0,82 → 0,91 | 12,9 → 11,5 | 28,5 → 26,5 | 98,6 → 99,0 | 26,6 → 28,5 | 18,8 |
| **I56 gastronomia** | 45,5 → 81,1 | 57 592 → 59 657 | 239 501 → 245 206 | 0,79 → 1,36 | 9,8 → 12,6 | 17,7 → 17,3 | 94,3 → 93,9 | 17,8 → 16,4 | 21,3 |
| R93 sport i rekreacja | 7,89 → n/d | 14 250 → 15 102 | 30 260 → n/d | 0,55 → n/d | 4,0 → n/d | 16,9 → n/d | 98,0 → 98,0 | n/d | 36,9 (2021–2023) |
| Q86 opieka zdrowotna | 81,0 → 144,1 | 213 337 → 235 881 | 391 725 → 429 423 | 0,38 → 0,61 | 21,9 → 21,2 | 20,1 → 21,0 | 98,5 → 98,6 | n/d → 19,2 | 21,2 |

## 5. Ograniczenia i ostrzeżenia dla produktu
1. **To obrót przedsiębiorstw wg SBS, nie "wartość rynku" wg GUS** i nie przychody działu w sensie GUS. Definicja w `metric.definition`. Wartość rynku w makiecie jest oparta na tym samym rzędzie wielkości (M75: 8,4 w demo vs 7,4 mld zł z Eurostatu), ale demo trzeba wymienić na te liczby z linkiem.
2. **CAGR jest nominalny i w PLN**, bez deflacji (CPI niepobrane) i **z wpływem kursu EUR/PLN** (kurs zmienia się co roku w przeliczeniu). Okres startowy 2021 to odbicie po pandemii (stąd R93 +36,9%). Nie nazywać tego wzrostem realnym.
3. **Marża to GOR (nadwyżka operacyjna brutto / obrót)**, nie EBITDA ani marża zysku. UI musi to mówić wprost.
4. **Przedsiębiorstwa SBS ≠ podmioty REGON** (inne populacje; w J62 ok. 190 tys. przedsiębiorstw obejmuje jednoosobowe działalności). Nie mieszać w jednym wskaźniku.
5. **Udział dużych firm w obrocie to przybliżenie koncentracji**, nie CR5. W działach z nieliczną grupą dużych firm Eurostat ukrywa wartość lub pokazuje 0 (M75 2021: 0).
6. Dane za 2025 nie istnieją w Eurostat (opóźnienie ok. 18 miesięcy); wskaźniki są z lat 2021–2024. Rok 2020 nie jest w tym zbiorze (inna seria).
7. Wartości poufne zapisane jako n/d. Pochodne liczone tylko z kompletu wejść; przy braku wejścia pochodnej nie ma.

## 6. BDL (liczba podmiotów REGON wg działów): NIE zaimportowane
- API BDL zwróciło **429**: limit 1000 zapytań na 12 godzin dla naszego adresu IP został wyczerpany wcześniejszą pracą (importery weterynarii i eksploracja). Nagłówek `Retry-After: 16768 s` o 19:04 UTC, czyli odblokowanie ok. **23:45 UTC 2026-12-01**. Limitów nie omijam.
- Kod jest gotowy i **nie był testowany na żywej odpowiedzi**: wylistuje zmienne tematu P2809 (podmioty wg sekcji i działów PKD 2007), dopasuje po tytule "Sekcja X dział NN" i pobierze `entities_count` dla każdego działu (ok. 90 zapytań). Wznawialny: działy, które mają już dane, pomija; po 429 zatrzymuje się z komunikatem. Test na SYNTETYCZNYCH fixtures kształtu odpowiedzi; heurystyka dopasowania tytułów wymaga sprawdzenia na prawdziwej odpowiedzi.
- Uruchomienie po odblokowaniu: `cd backend && node src/importers/run.js --only macro`. Brak innych zmiennych BDL (zatrudnienie, płace dla wszystkich działów): w tym przebiegu zbędne, bo Eurostat daje pracujących i koszty pracy dla wszystkich działów; płace BDL (`wages_total`) wymagałyby kolejnych ~90 zapytań na zmienną.

## 7. Technologie stosowane w działach: NIE ma w tym imporcie
Dane o technologiach (np. wykorzystanie chmury, AI, e-commerce, ERP w przedsiębiorstwach wg działów) pochodzą z osobnego badania Eurostatu o ICT w przedsiębiorstwach (`isoc_e*`) i nie są częścią tej pracy (importer `ict.js` robi inny fork). Nie zapisuję tu niczego o technologiach.

## 8. Pytania otwarte
- Czy wartość rynku w produkcie ma być obrotem SBS (Eurostat) czy przychodami GUS? To zmienia, które metryki UI pokazuje jako główne.
- Czy deflować CAGR (CPI) i przeliczać w stałym kursie, czy zostać przy nominalnym z jawnym opisem?
- Jak pokazywać działy bez danych (10 z 88)?

## Płace wg działów PKD (GUS BDL) i koszt pracy na pracującego (2026-12-02)

**Źródło:** BDL, temat `P2869` (strukturalna statystyka przedsiębiorstw wg PKD 2007, jednostki lokalne): 288 zmiennych = 96 sekcji i działów × 3 wskaźniki
("jednostki lokalne", "płace i wynagrodzenia" w tys. zł, "liczba osób pracujących" w osobach). Dane roczne, lata 2008–2024, Polska.
Importer: `cd backend && node src/importers/run.js --only wages` (wznawialny, cache w `backend/data/raw/bdl-wages-*`).

**Nie znalazłem w BDL zmiennej "przeciętne wynagrodzenie" wg działów PKD.** Istnieje tylko wg klas wielkości firm (P2303, P2895, P2898). Dlatego
`avg_wage_pln` jest OBLICZONE: płace i wynagrodzenia ogółem × 1000 / liczba osób pracujących / 12 (zł miesięcznie, status `est`).
Ograniczenie: dzielnik obejmuje wszystkich pracujących (także właścicieli), więc wynik jest niższy niż przeciętne wynagrodzenie brutto wg GUS
(przykład 2024: weterynaria 3 932 zł, oprogramowanie J62 8 815 zł, gastronomia I56 4 060 zł). Nie porównywać wprost z oficjalnymi statystykami płac.

**Pokrycie:** płace i pracujący dla wszystkich 96 sekcji i działów; `avg_wage_pln` dla 96 segmentów (lata zależnie od dostępności).
Flagi BDL: `attrId 91` (x, tajemnica statystyczna) zapisane jako NULL (86 komórek); `attrId 11` (M, zmiany metodologiczne) zapisane z wartością i notą o przerwie
w serii (150 komórek; nota trafia też do obliczonej płacy). Nie liczyć wzrostu płac przez rok z flagą M bez ostrzeżenia.

**Limity API:** listing zmiennych 3 zapytania + 192 zapytania o dane + 14 ponowień po przejściowych błędach HTTP 500 (BDL zwracał 500 dla 14 zmiennych,
przy ponownej próbie odpowiedziały). Łącznie ok. 215 zapytań w tej sesji; nie napotkano 429. Anonimowy limit: 100/15 min, 1000/12 h (nagłówek `X-Rate-Limit` pokazywał limit 7-dniowy z zapasem).

**Koszt pracy na pracującego (Eurostat, bez nowych zapytań):** `labour_cost_per_employee_pln` = koszty świadczeń pracowniczych (PLN) × 1000 / pracujący SBS,
tys. zł rocznie, status `est`, lineage w `source_locator`. 94 segmenty, lata 2021–2024. To koszt pracodawcy na pracującego, a nie wynagrodzenie brutto.
Uwaga: `GET /api/market-stats/:id` nie pokazuje jeszcze tej metryki w kafelkach (pokazuje `avg_wage_pln`).
