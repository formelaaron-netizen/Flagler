# Technologie stosowane w branżach: co da się pobrać za darmo (Eurostat ICT, Polska)

Stan na 2026-12-01. Importer: `backend/src/importers/ict.js` (`npm run import -- --only ict` w `backend/`). Wszystkie liczby poniżej pobrał
importer z API Eurostatu (surowe odpowiedzi w `backend/data/raw/ict-*.json`, z hashem w `source_document`). Nic z pamięci.

## 1. Co to jest i czym NIE jest
- To **odsetek firm (10+ pracujących) w danej branży, które stosują daną technologię** (np. 38% firm z sekcji J używa AI).
- To **nie są** konkretne narzędzia ani produkty (nie wiemy, czy firma używa Salesforce czy własnego CRM), ani wydatki, ani liczba pracowników.
- Przekrój: NACE Rev. 2 (sekcje i część działów), klasa wielkości GE10 (wszystkie firmy 10+), jednostka PC_ENT (% przedsiębiorstw), geo=PL.
- Firmy poniżej 10 pracujących nie są objęte, a to większość polskich firm. Wyniki opisują średnie i duże firmy w branży.

## 2. Zbiory, które działają przez API (sprawdzone odpowiedzią 200)
| Zbiór (Eurostat) | Wskaźnik w naszej bazie | Najnowszy rok PL | Uwagi |
|---|---|---|---|
| `isoc_cicce_usen2` | `ict_cloud_pct` (E_CC1_PANY: płatna usługa chmurowa) | 2025 | |
| `isoc_eb_ain2` | `ict_ai_pct` (E_AI_TANY), `ict_genai_text_pct` (E_AI_TNLG), `ict_ai_ml_pct` (E_AI_TML), `ict_autonomous_pct` (E_AI_TAR) | 2025 | AI_TAR to autonomiczne maszyny, NIE ogólna robotyzacja |
| `isoc_eb_iipn2` | `ict_erp_pct` (E_ERP1), `ict_crm_pct` (E_CRM1), `ict_bi_pct` (E_ITBI) | 2025 | definicja CRM zmieniona od 2023 |
| `isoc_ec_eseln2` | `ict_ecommerce_sales_pct` (E_AESELL) | 2025 | |
| `isoc_ciwebn2` | `ict_website_pct` (E_WEB), `ict_chatbot_pct` (E_CHTB), `ict_mobile_app_pct` (E_MOBAPP) | 2025 (chatbot i app: nie w każdym roku) | |
| `isoc_cismtn2` | `ict_social_media_pct` (E_SM1_ANY) | 2025 | |
| `isoc_eb_iotn2` | `ict_iot_pct` (E_IOT1) | 2021 | ostatnia edycja badania IoT w tym zbiorze |
| `isoc_eb_bdn2` | `ict_big_data_pct` (E_BDA) | 2020 | ostatnia edycja badania big data |
| `isoc_e_diin2` | `ict_digital_basic_pct` (E_DI4_GELO), `ict_digital_high_pct` (E_DI4_HI) | 2025 | indeks intensywności cyfrowej, wersja 4 |

Zbiory "po wielkości firmy" (np. `isoc_cicce_use`, `isoc_eb_ai`) mają inny przekrój i nie trafiły do bazy.
Nie istnieją pod tymi nazwami (404): `isoc_ec_ebuy`, `isoc_ebd_cc`, `isoc_eb_ict`, `isoc_eb_cc`. Osobnego wskaźnika robotyzacji nie znalazłem.

## 3. Co jest w bazie
- 1 366 obserwacji (169 z nich to celowe n/d: dane poufne lub brak dla danej branży), 17 metryk, 9 źródeł, lata 2019–2025 (zależnie od wskaźnika).
- Pokryte segmenty: sekcje C, D, E, F, G, H, I, J, L, M, N oraz działy D35, G45, G46, G47, I55, J61, L68, M72, N79, C19, C20, C21, C26, C27, C28.
- `J62` (programowanie) dostaje wartość z agregatu Eurostatu J62_J63 (działy 62 i 63) jako **przybliżenie**: status `est`, nota w obserwacji.
- Rok, w którym wskaźnika w ogóle nie badano, nie jest zapisywany jako n/d branży (usunięto 702 takie wiersze z własnego importu).
- Import jest idempotentny (drugi przebieg: zapisano 0).

## 4. Przykładowe wartości (PL, firmy 10+, % firm, rok 2025 chyba że podano inaczej)
| Branża | AI | Chmura | ERP | CRM | E-commerce (sprzedaż) | Media społ. |
|---|---|---|---|---|---|---|
| J Informacja i komunikacja | 38,09 | 77,86 | 64,00 | 57,23 | 19,85 | 75,76 |
| J62 Oprogramowanie (agregat 62+63, przybliżenie) | 41,98 | 79,38 | 64,69 | 61,62 | 13,18 | 74,31 |
| M Prof., naukowa i techniczna | 22,16 | 64,74 | 44,82 | 28,93 | 6,21 | 53,75 |
| I Zakwaterowanie i gastronomia | 5,57 | 54,14 | 23,17 | 17,60 | 48,17 | 75,47 |
| G47 Handel detaliczny | 7,05 | 41,57 | 34,19 | 20,00 | 29,10 | 46,85 |
| C Przetwórstwo przemysłowe | 7,70 | 57,44 | 41,26 | 24,37 | 17,90 | 47,35 |
| H Transport i magazynowanie | 2,97 | 40,89 | 27,03 | 16,55 | 10,40 | 33,99 |
| F Budownictwo | 2,35 | 42,88 | 27,96 | 13,08 | 3,69 | 31,77 |
Inne: IoT (2021) w D35 43,29% i w H 35,73%; chatbot w J (2020) 4,35%; big data w J (2020) 21,39%.

## 5. Weterynaria (dział 75) i inne luki
- Dział 75 **nie ma własnej wartości**: Eurostat podaje go tylko w agregacie `M73-M75` (reklama i badania rynku, pozostała działalność profesjonalna, weterynaria).
  Dla porównania: AI 24,81%, chmura 62,48%, ERP 42,30%, CRM 32,87%, strona WWW 76,84%, e-commerce 12,08%, media społ. 59,22%.
  **Nie przypisuję tego do M75**, bo agregat jest dominowany przez inne działy. W bazie M75 nie ma obserwacji ICT; można pokazać sekcję M jako najbliższy punkt odniesienia z jasnym opisem.
- Nieprzypisane do segmentów (agregaty wielodziałowe, np. `C10-C12`, `C22_C23`, `M69-M74`, `N77-N82_X_N79`, `L_M`): dostępne w surowych plikach, ale bez dokładnego odpowiednika w naszej hierarchii.
- Wiele komórek dla małych branż jest poufnych lub niedostępnych (np. C21 ma tylko AI, generatywną AI i autonomiczne maszyny).

## 6. Porównanie z UE27 (tylko do wiadomości, nie do UI)
Wszystkie branże razem (10+): AI PL 8,36% vs UE27 19,95%; chmura PL 54,01% vs UE27 52,38% (rok 2025). Zgodnie z decyzją 0004 benchmark UE nie trafia do widoków klienta.

## 7. Czego Eurostat NIE daje
- Nazw produktów i dostawców (SAP, Salesforce, Microsoft itd.).
- Danych dla firm poniżej 10 pracujących.
- Roczności dla wszystkich wskaźników (IoT: do 2021, big data: do 2020).
- Przekroju wg PKD 2025: dane są w NACE Rev. 2 (zgodnie z uwagami o klasyfikacjach w R3).

## 8. Dalsze źródła (pomysły, niczego nie sprawdzałem tu poza Eurostatem)
- **GUS "Społeczeństwo informacyjne w Polsce"** (publikacje roczne): ten sam kwestionariusz co Eurostat, czasem szersze tabele po polsku. Do sprawdzenia ręcznie i do potwierdzenia licencji.
- **Oferty pracy jako sygnał stosu technologicznego** (np. wzmianki o narzędziach w ogłoszeniach): tylko jako idea i pod warunkiem zgodności z regulaminami serwisów; to dane pośrednie, nie fakt o firmie.
- **Strony i raporty rocznych spółek giełdowych** (opisy systemów): ręcznie, jako notatki analityków z linkiem, dla największych graczy.
