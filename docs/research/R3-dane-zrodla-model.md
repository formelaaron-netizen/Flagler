# R3 — Źródła danych, model danych i zaufanie do danych dla polskiego narzędzia market intelligence

Data badania: 2026-12-01. Zakres: research webowy (WebSearch/WebFetch) + wiedza własna.
To NIE jest porada prawna; punkty oznaczone [PRAWNIK] wymagają weryfikacji z prawnikiem.

## 0. Jak czytać ten raport (legenda pewności)

- [W] = potwierdzone na stronie/źródle pobranym w tej sesji (podany URL).
- [Z] = wiedza własna, NIE zweryfikowana w tej sesji — traktować jako hipotezę do sprawdzenia.
- [?] = nie udało się potwierdzić; wprost napisane, czego brakuje.
- FAKT = to, co mówi źródło; WNIOSEK = moja interpretacja/rekomendacja.

Najważniejsze ograniczenia researchu: WebFetch kilkakrotnie zwrócił tylko tytuł strony (prs.ms.gov.pl, dane.gov.pl), a część stron (ekrs, api-krs) odmówiła lub dała 404. Dlatego informacje o KRS Open API i dane.gov.pl API pochodzą głównie z źródeł wtórnych lub pamięci i są oznaczone.

---

## 1. TABELA ŹRÓDEŁ

Legenda kolumn: granularność PKD / częstotliwość / format-API / limity / licencja / ograniczenia / jak użyć.

### 1.1 GUS — Bank Danych Lokalnych (BDL)
- Co: największa baza statystyczna GUS (gospodarka, społeczeństwo, środowisko), dane od 1995, układ terytorialny (kraj, NUTS, województwa, powiaty, gminy). [W] https://api.stat.gov.pl/Home/BdlApi?lang=en
- Granularność PKD: tylko wybrane zmienne mają przekrój PKD (np. podmioty REGON wg sekcji/działów, zatrudnienie, wynagrodzenia — poziom zwykle sekcja/dział). Dokładnych poziomów nie potwierdzono [?]; trzeba wylistować zmienne API i sprawdzić. Dane w BDL dotyczące gospodarki mogą być jeszcze w PKD 2007 — sprawdzać metadane każdej zmiennej [?].
- Częstotliwość: głównie roczna, część półroczna/kwartalna/miesięczna [Z].
- Format/API: REST, JSON i XML (+JSONAPI dla części zasobów), `https://bdl.stat.gov.pl/api/v1/`. Swagger `/Home/BdlDocs/1`, ReDoc `/Home/BdlDocs/2`, opis metod PDF. [W]
- Limity [W]: anonimowo 5/s, 100/15 min, 1 000/12 h, 10 000/7 dni; po rejestracji (klucz w nagłówku `X-ClientId`) 10/s, 500/15 min, 5 000/12 h, 50 000/7 dni. Nagłówki `X-Rate-Limit-*` — z źródła zewnętrznego, do sprawdzenia na żywo [?].
- Licencja: strona API BDL deklaruje CC BY 4.0. [W] (https://api.stat.gov.pl/Home/BdlApi?lang=en) — atrybucja obowiązkowa, użycie komercyjne dozwolone.
- Ograniczenia: tajemnica statystyczna (puste/ukryte komórki); brak sprawozdań finansowych firm; zmiany klasyfikacji (PKD 2007→2025) przerywają szeregi.
- Jak użyć: sezon 1 — liczba podmiotów, zatrudnienie, wynagrodzenia, ceny (CPI do deflacji) per sekcja/dział. Ściągać nocnym batchem do `source_document` + `observation`, zapisując wersję PKD zmiennej.

### 1.2 GUS — Dziedzinowe Bazy Wiedzy (DBW) i API
- Co: tematyczne bazy wiedzy (wskaźniki z opisami metodologicznymi), API od lutego 2022 na api.stat.gov.pl, JSON + CSV, klucz dla wyższych limitów. [W] https://stat.gov.pl/aktualnosci/nowa-witryna-dziedzinowych-baz-wiedzy,489,1.html ; https://api.stat.gov.pl/Home/DBWApi?lang=en
- Licencja: witryna DBW mówi o eksporcie danych wykresów na otwartych licencjach, ale dokładnej licencji dla API nie potwierdzono [?] — sprawdzić stat.gov.pl/copyright i regulamin DBW.
- Granularność PKD/limity: [?] (wylistować wskaźniki).
- Jak użyć: źródło wskaźników już opisanych metodologicznie (definicje metryk do naszego słownika `metric`).
- Powiązane: Składnica Danych Publikacyjnych (SDP) API — pobieranie danych publikacji GUS za darmo [W] https://stat.gov.pl/aktualnosci/api-do-skladnicy-danych-publikacyjnych-sdp,550,1.html

### 1.3 GUS — Portal Informacyjny / publikacje o wynikach finansowych przedsiębiorstw
- Co: kwartalne/półroczne/roczne „Wyniki finansowe przedsiębiorstw niefinansowych" (przychody ogółem, koszty, wynik finansowy brutto/netto, wskaźniki rentowności, płynności). Przykłady [W]: I poł. 2025 — przychody 2 998,1 mld zł, wynik netto 125,9 mld zł, populacja 10+ zatrudnionych (https://bank.pl/?p=526396); I–III kw. 2025 — przychody 3 947,1 mld zł, wynik netto 153,2 mld zł (https://bank.pl/?p=534638); Q1 2025 — 16 838 przedsiębiorstw 50+ zatrudnionych (https://bank.pl/?p=517238) — UWAGA: zmienia się próg wielkości populacji między wydaniami, więc to NIE jest jedna spójna seria. Lista wydań: https://stat.gov.pl/obszary-tematyczne/podmioty-gospodarcze-wyniki-finansowe/
- Roczna „Działalność przedsiębiorstw niefinansowych" (przychody, koszty, inwestycje wg sekcji/działów PKD, klas wielkości) [Z] — to najważniejszy kandydat na „rynki" dla naszych 88 działów; potwierdzić w Portalu Informacyjnym, który rocznik, jaka wersja PKD i czy dział ma wartości, czy „x".
- Granularność PKD: zwykle sekcje i działy, dla części tabel grupy [Z, do weryfikacji].
- Format: PDF + XLSX (w Portalu), SDP API dla części [W/Z].
- Licencja: strona praw autorskich GUS wymaga tylko wskazania źródła, nie podaje licencji (CC), nie reguluje użycia komercyjnego ani praw do baz danych. [W] https://stat.gov.pl/copyright — luka prawna: wystąpić do GUS o pisemne potwierdzenie [PRAWNIK].
- Ograniczenia: tajemnica statystyczna (art. 10 ustawy o statystyce publicznej: dane jednostkowe identyfikowalne objęte bezwzględną ochroną) [W] https://eli.gov.pl/eli/DU/2023/773/ogl/pol/pdf — w tabelach ukryte komórki ("x"); metody maskowania/dominacji nie potwierdzono [?]. Przebudowa próby/progów (10+/50+) łamie szeregi.
- Jak użyć: top-down „wielkość rynku" (przychody działu) + marża (wynik/przychody) jako status Zweryfikowane, jeśli link do konkretnej tabeli + numer tabeli w `source_locator`.

### 1.4 Eurostat (SBS, Prodcom, API)
- Co: Structural Business Statistics (zakres: business economy NACE Rev. 2 sekcje B–N + dział 95, od roku referencyjnego 2021 tylko producenci rynkowi) — obrót, wartość dodana, zatrudnienie, liczba przedsiębiorstw w układzie NACE; zbiory m.in. `sbs_ovw_act`, `sbs_sc_ovw`, `sbs_ovw_iep`. [W] https://ec.europa.eu/eurostat/cache/metadata/en/sbs_esms.htm ; https://ec.europa.eu/eurostat/web/structural-business-statistics/information-data
- Prodcom: sprzedaż wyrobów przemysłowych (produkty, kody PRODCOM), w API pod `comext` [W] (zbiory z prefiksem `DS-`).
- Granularność: NACE Rev. 2 dział/grupa/klasa (w SBS dla Polski często do poziomu klasy/grupy, z flagami poufności) [Z].
- Częstotliwość/opóźnienie: roczne, opóźnienie ok. 18 mies. [Z]. Odświeżenie serwera 2×/dobę (11:00 i 23:00 CET); przechowywana tylko najnowsza wersja zbioru — brak historii wydań [W] https://ec.europa.eu/eurostat/en/web/user-guides/data-browser/api-data-access/api-introduction → MUSIMY sami robić snapshoty/vintage.
- API [W]: bazowo `https://ec.europa.eu/eurostat/api/dissemination` (SDMX 2.1, SDMX 3.0, Statistics API → JSON-stat 2.0, CATALOGUE, ASYNC); OpenAPI `.../swagger-ui/sdmx-rest.yaml`; brak kluczy i brak jawnych limitów; pełne zbiory zalecane przez ASYNC.
- Licencja [W]: reuse komercyjne i niekomercyjne dozwolone pod warunkiem wskazania źródła; modyfikacje muszą być jasno zaznaczone; wymagany disclaimer o nieodpowiedzialności Eurostatu. Wyjątki: dane innych właścicieli (np. część handlowych Comext) [?]. https://ec.europa.eu/eurostat/en/help/copyright-notice (treść częściowo potwierdzona wtórnie — doprecyzować [PRAWNIK]).
- NACE Rev. 2.1: Eurostat przechodzi etapami — podwójne raportowanie dla roku referencyjnego 2025 (Rozp. wykonawcze 2024/1840), w statystykach krótkoterminowych także 2026–2027 [W]. Kiedy pierwsze SBS w NACE 2.1 pojawią się w bazie — NIE potwierdzono [?]. WNIOSEK: do czasu publikacji zakładać NACE Rev. 2 dla SBS.
- Jak użyć: benchmarki dla Polski vs UE (geo=PL vs EU27), kontrola krzyżowa GUS (dwa źródła dla tej samej metryki → reguła wiodąca), uzupełnienie tam, gdzie GUS ma „x".

### 1.5 KRS — Krajowy Rejestr Sądowy (rejestr) i Open API
- Co: dane rejestrowe (nazwa, forma, kapitał, organy, wspólnicy, PKD zadeklarowane, adres, status). Open API: GET `/OdpisAktualny/{krs}?rejestr={P|S}&format=json`, `/OdpisPelny/{krs}` — wg źródeł wtórnych [?], oficjalnej dokumentacji nie udało się pobrać (prs.ms.gov.pl/krs/openApi zwróciło pustą treść).
- Braki [wtórnie, ?]: brak wyszukiwania po nazwie (trzeba znać numer KRS), brak sprawozdań finansowych, dane osób fizycznych maskowane, limit nieopublikowany (źródła wtórne zgadzają się na ostrożne ~2 req/s). Źródło: https://dev.to/openregistry/poland-krs-post-ekrs-2024-reality-api-guide-46df (komercyjny dostawca, niezweryfikowany) ; https://apify.com/bovi/poland-company-registry.md
- Licencja: jawność rejestru (ustawa o KRS) ≠ automatyczna licencja na bazę; ustawa z 2023 o rejestrach dodała udostępnianie danych rejestru przez API do ponownego wykorzystania [W: wynik wyszukiwania https://eli.gov.pl/eli/DU/2023/1524/ogl/pol/pdf, treść niepotwierdzona] [PRAWNIK].
- Jak użyć: wzbogacenie encji (grupa kapitałowa — wspólnicy/organy, PKD przeważające, status działalności). Dane osobowe (RODO) NIE do bazy rynkowej — przechowywać tylko dane podmiotów prawnych i powiązania kapitałowe między podmiotami.

### 1.6 Repozytorium Dokumentów Finansowych (RDF) / eKRS
- Co: sprawozdania finansowe (bilans, RZiS, informacja dodatkowa, zestawienie zmian w kapitale, rachunek przepływów, opinia biegłego, sprawozdanie z działalności, uchwały, wersje skonsolidowane). [W] https://www.gov.pl/web/sprawiedliwosc/bezplatne-wyszukanie-i-pobranie-dokumentu-finansowego-podmiotu-wpisanego-do-rejestru-przedsiebiorcow-krajowego-rejestru-sadowego
- Dostęp: przeglądarka dokumentów bez logowania, wyszukiwanie po numerze KRS; wyszukiwanie „zabezpieczone przed działaniem robotów pobierających dokumenty" [W]. Nowy RDF działa produkcyjnie od 22.02.2026 (zintegrowany z Portalem Rejestrów Sądowych; nowe typy: raporty ESG, dokumenty podatkowe) [W: https://www.pit.pl/aktualnosci/nowy-system-rdf-ale-zasady-skladania-dokumentow-finansowych-do-krs-bez-zmian ; https://www.podatki.biz/artykuly/dziala-juz-nowe-repozytorium-dokumentow-finansowych_16_61531.htm].
- Oficjalnego otwartego API/hurtowni RDF nie znaleziono [?]. Komercyjni pośrednicy oferują API/bazy (np. iMSiG — niezweryfikowane) [?].
- Format: pliki sprawozdań (XML wg struktur logicznych MF; skany uchwał PDF) [Z].
- WNIOSEK (kluczowy): robot-protection to jasny sygnał intencji administratora — NIE obchodzić (łamanie zabezpieczeń technicznych, ryzyko prawne). Ścieżki: (a) wniosek do MS o udostępnienie do ponownego wykorzystania na podstawie ustawy o otwartych danych (dane o przedsiębiorcach to kategoria danych wysokiej wartości, ma być przez API) [W: https://eli.gov.pl/api/acts/DU/2021/1641/text.html — sprawdzić przepis o HVD], (b) licencjonowany dostawca, (c) ręczne pobranie dla ograniczonej puli (top spółek) przez człowieka z zachowaniem linku do dokumentu — status Zweryfikowane, (d) sprawozdania własne spółek na ich stronach IR. [PRAWNIK]
- Nie mylić z e-Sprawozdania Finansowe MF (API do składania do KAS, spec. v7.0) — to nie źródło do czytania cudzych sprawozdań. [W] https://www.podatki.gov.pl/media/d0rduxgq/esprawozdania_opisapi_v70.pdf

### 1.7 REGON / BIR1 (API GUS)
- Co: rejestr podmiotów gospodarki narodowej; raporty zawierają m.in. PKD (listy kodów dla osób prawnych/fizycznych/jednostek lokalnych) wg bibliotek klienckich [W wtórnie]. Wyszukiwanie wyłącznie po REGON/NIP/KRS (nie po PKD) [W] https://api.stat.gov.pl/Home/RegonApi?lang=en → nie da się „wyciągnąć wszystkich firm z PKD X".
- Dostęp: bezpłatny; klucz produkcyjny przez e-mail do GUS (nazwa, REGON, osoba kontaktowa, adresy IP systemów, planowana miesięczna liczba zapytań) [W]. Limity formalnie niepodane [W: „brak informacji"]; planować rozsądny wolumen.
- Technologia: web service (manual BIR1 ver. 1.1 aktualny, 1.0 starszy) — w praktyce SOAP [W/Z]; biblioteki klienckie (npm `bir1`, PHP, Python `gusregon`) wspierają BIR 1.1/1.2 i PKD 2025 [W wtórnie].
- PKD 2025 w REGON: sposób raportowania kodów w okresie przejściowym [?] — sprawdzić w manualu.
- Jak użyć: enrichment encji (PKD przeważające, forma, data rozpoczęcia, status) po KRS/NIP; walidacja identyfikatorów.

### 1.8 CEIDG (dane.biznes.gov.pl)
- Co: rejestr jednoosobowych działalności (osoby fizyczne): PKD (wg ustawy na poziomie podklasy), status, daty. Hurtownia danych/API w standardzie otwartych danych [W wtórnie] https://ksiegowosc.infor.pl/obrot-gospodarczy/dzialalnosc-gospodarcza/5270066,Nowa-baza-informacji-o-przedsiebiorcach-w-CEIDG.html
- Licencja/warunki API: nie potwierdzono [?]; w toku prace nad ograniczeniem udostępniania adresów osób fizycznych przez API (dokument konsultacyjny) [W wtórnie] — ryzyko zmian.
- RODO: to dane osób fizycznych — [PRAWNIK]. W bazie rynkowej trzymać wyłącznie agregaty (liczba JDG per PKD/podklasa/województwo), nie rekordy osób.
- Jak użyć: mikrostruktura rynku (liczba JDG per PKD), dynamika rejestracji/zawieszeń (alternatywnie GUS miesięczna informacja o REGON).

### 1.9 GPW / spółki giełdowe
- Co: raporty bieżące i okresowe emitentów. ESPI (KNF) dla rynku regulowanego; dla NewConnect/Catalyst system GPW — od 20.11.2025 „GPW Data" zastąpił EBI [W wyszukiwanie: https://www.gpw.pl/pub/GPW/files/PDF/cennik/Regulamin_swiadczenia_uslug_info_2025.pdf ; stan do potwierdzenia].
- Struktura: roczne raporty skonsolidowane emitentów rynku regulowanego w formacie ESEF (XHTML + iXBRL) [Z] — to jest najlepsze źródło „zaufanych liczb" (znaczniki XBRL zamiast ekstrakcji z PDF).
- Licencja: GPW sprzedaje „Dane Rynkowe" na umowie licencyjnej; Produkt H (raporty EBI) obejmuje NewConnect i Catalyst, dla rynku regulowanego tylko raporty o ładzie korporacyjnym [W wtórnie: https://www.gpw.pl/pub/GPW/files/PDF/dane_rynkowe/Umowa_Licencyjna_Dane_Rynkowe_zalaczniki_1.10.2026.pdf] — czyli hurtowe przejęcie raportów z serwisów GPW wymaga licencji. [PRAWNIK]
- Bezpieczna ścieżka MVP: pojedyncze liczby (przychody spółki, rok) wpisywane przez analityka z linkiem do raportu na stronie IR spółki (fakt ≠ utwór; link + numer strony), bez masowego pobierania/mirrorowania dokumentów. [PRAWNIK]
- Ograniczenie: przychody grupy ≠ przychody w Polsce ≠ przychody w danym PKD — zawsze zapisywać `scope`.

### 1.10 NBP
- Co: kursy walut (tabele A, B, C od 2002), cena złota (od 2013). API REST `https://api.nbp.pl/api/`, JSON domyślnie, XML opcjonalnie; max 93 dni na zapytanie; HTTP wyłączone od 1.08.2025. [W] https://api.nbp.pl/en.html
- Licencja: strona podaje tylko „Copyright NBP, wszelkie prawa zastrzeżone" — warunków reuse nie potwierdzono [?] [PRAWNIK]; kursy są faktami, ale baza/API ma regulamin.
- Jak użyć: tabela `fx_rate` (średni kurs roczny do przeliczeń EUR→PLN dla Eurostatu).

### 1.11 UOKiK / MF / inne
- UOKiK: publiczne decyzje koncentracyjne (rynki właściwe, udziały) i postępowania — potencjalnie bezcenne dla CR5/udziałów, ale NIE zweryfikowano formatu ani warunków [?]. Użycie jako źródło cytowanych faktów z linkiem (status Zweryfikowane per decyzja).
- MF: statystyki CIT (jeśli publikowane per PKD) [?]; Biała lista VAT (weryfikacja podmiotu) — nie źródło rynkowe.
- Inne warte sprawdzenia [?]: PARP (raporty o MŚP), izby branżowe, NBP (statystyki kredytowe wg PKD), KNF, URE/UKE/UTK/ULC (regulatorzy sektorowi — często mają rzetelne dane i udziały rynkowe), CSIOZ... Zalecany krok: „spis źródeł sektorowych" per branża po MVP.

### 1.12 dane.gov.pl i ramy prawne reuse
- Portal Otwarte Dane — katalog zbiorów publicznych; API portalu [?, strona o API nie została pobrana]. Licencje zbiorów różne (CC0, CC BY, itd.) — czytać per zbiór [?].
- Ustawa z 11.08.2021 o otwartych danych i ponownym wykorzystywaniu informacji sektora publicznego (Dz.U. 2021 poz. 1641) wdraża dyrektywę 2019/1024, uchyla ustawę z 2016; wprowadza „dane wysokiej wartości" (m.in. statystyczne, dotyczące przedsiębiorstw i ich własności) — mają być dostępne przez API, w formacie maszynowym, nieodpłatnie [W] https://eli.gov.pl/api/acts/DU/2021/1641/text.html ; https://www.gov.pl/web/cyfryzacja/dane-bardziej-otwarte ; zmiana z 2023 r. (Dz.U. 2023 poz. 1524) dodaje udostępnianie danych Rejestru przez API [W wtórnie].
- WNIOSEK: ścieżka wniosku do podmiotu publicznego o ponowne wykorzystanie (np. RDF, CEIDG, GUS) jest realna i formalna; warto złożyć wnioski równolegle z MVP (długi czas).
- Szczegółowe obowiązki (atrybucja, warunki, opłaty marginalne, wyłączenia dla baz chronionych sui generis przez podmioty publiczne) [PRAWNIK].

### 1.13 Podsumowanie: co jest „naprawdę darmowe i API-owe"

| Źródło | API? | Klucz | Licencja | PKD | Verdykt MVP |
|---|---|---|---|---|---|
| GUS BDL | tak (REST) | opcjonalny | CC BY 4.0 [W] | sekcja/dział (wybrane) | TAK, P0 |
| GUS DBW/SDP | tak | opcjonalny | do potw. | zależnie | P1 |
| GUS publikacje (wyniki fin., działalność przeds.) | częściowo (SDP), głównie XLSX/PDF | nie | tylko „podaj źródło" | sekcja/dział | TAK, P0 (ręcznie + link) |
| Eurostat SBS/Prodcom | tak (SDMX/JSON-stat) | nie | reuse + źródło | NACE 2: dział/grupa/klasa | TAK, P0/P1 |
| REGON BIR1 | tak (SOAP) | e-mail do GUS | bezpł. [W] | PKD podmiotu | P1 (enrichment) |
| KRS Open API | tak [wtórnie] | nie? | do potw. | PKD podmiotu | P1 |
| RDF (sprawozdania) | brak oficjalnego | – | zabezp. przed robotami | – | P1: ręcznie top-N; wniosek do MS |
| CEIDG | tak [wtórnie] | do potw. | do potw. | podklasa | P2 (agregaty) |
| GPW/ESPI | brak otwartego | – | umowa licencyjna | – | P1: pojedyncze liczby z IR |
| NBP | tak | nie | do potw. | – | P1 (kursy) |

---

## 2. KLASYFIKACJA: PKD 2007 vs PKD 2025 vs NACE Rev. 2 / Rev. 2.1

### 2.1 Fakty (z źródeł)
- PKD 2025: Rozporządzenie Rady Ministrów z 18.12.2024, Dz.U. 2024 poz. 1936 (opublik. 27.12.2024), w mocy od 1.01.2025; zastąpiło PKD 2007 (rozp. z 24.12.2007). [W] https://eli.gov.pl/api/acts/DU/2024/1936/text.html ; https://bip.stat.gov.pl/dzialalnosc-statystyki-publicznej/rejestr-regon/pkd-2025
- Okres przejściowy [W, GUS BIP]: do 31.12.2026 PKD 2007 i PKD 2025 mogą być stosowane równolegle (statystyka, ewidencje, dokumentacja, rachunkowość); skraca się dla podmiotów zgłaszających zmianę wpisu (CEIDG/KRS/REGON); od 1.01.2027 rejestry mają automatycznie przeklasyfikować pozostałe wpisy — wymaga nowelizacji ustawy o statystyce publicznej (projekt UD12, na stronie opisany jako w toku; stan na dziś niepotwierdzony [?]). Inne serwisy podają 2027 jako obowiązkowe przejście — rozbieżność, sprawdzić tekst rozporządzenia/ustawy.
- Struktura (GUS, zestawienie 2024) [W wtórnie: https://redakcja.parp.gov.pl/storage/event_materials/3498/pdf/Ireneusz Budzyński GUS_02.12.24.pdf — przez wynik wyszukiwania]: sekcje 21→22, działy 88→87, grupy 272→287, klasy 615→651, podklasy 656→728 (inne zestawienie: 654→727 — rozbieżność, sprawdzić w załączniku do rozp.).
- NACE Rev. 2.1: Rozp. delegowane Komisji (UE) 2023/137 aktualizujące NACE Rev. 2 z rozp. 1893/2006; stosowanie od 1.01.2025 z odstępstwami (niektóre dziedziny od 2027); zmiany: rozp. 2025/471, 2025/447, 2025/472; double reporting 2025 (rozp. wyk. 2024/1840). [W] https://ec.europa.eu/eurostat/web/nace/transition ; https://eur-lex.europa.eu/eli/reg_del/2023/137 . Tabele przejścia Rev. 2 ↔ Rev. 2.1 opublikowane 1.08.2023 [W wtórnie]. Struktura Rev. 2: 21 sekcji/88 działów/272 grup/615 klas; Rev. 2.1: 22/87/287/651 [W] https://ec.europa.eu/eurostat/web/nace/overview (przez wynik wyszukiwania).
- Relacja: poziomy sekcja–klasa PKD 2025 są zgodne z NACE Rev. 2.1; podklasa (5. poziom, cyfra/litera `Z`) jest krajowa [W wtórnie]. PKD 2007 = rozszerzenie NACE Rev. 2 o poziom podklasy.
- Zmiany istotne dla hierarchii [W wtórnie]: sekcja J (Informacja i komunikacja) rozdzielona na J (wydawnicza, nadawcza i produkcja/dystrybucja treści) i K (telekomunikacja, programowanie, doradztwo IT); restrukturyzacja działu 14 (odzież); likwidacja grup 47.8 i 47.9 (handel detaliczny poza sklepami — rozróżnienie form usunięte); przeniesienie napraw pojazdów z działu 45 do 95 (wg Eurostat) i scalenie klas 95.11/95.12; nowe podklasy m.in. 55.40.Z (pośrednictwo w zakwaterowaniu), 77.51.Z, 85.61.Z.
- NIE potwierdzono: pełnej listy 22 sekcji z literami, które działy zniknęły (88→87) i jak przetasowały się litery sekcji po J [?]. WNIOSEK: litery sekcji po J najpewniej przesunięte — wymaga potwierdzenia w załączniku rozp.; nigdy nie używać litery sekcji jako stabilnego klucza.

### 2.2 Tabele przejścia
- GUS: „Klucze powiązań – przejścia z PKD 2007 na PKD 2025" (PDF) i „Od PKD 2007 do PKD 2025 — zmiany w strukturze" [W] https://bip.stat.gov.pl/dzialalnosc-statystyki-publicznej/rejestr-regon/pkd-2025 ; strona klasyfikacji: https://klasyfikacje.stat.gov.pl/static/pkd_25/pdf/KlasyfikacjaPKD2025.pdf. Relacje: 1:1, n:1 (łączenie), 1:n (podział — wymaga wyboru), m:n.
- Eurostat RAMON/NACE: tabela Rev. 2 ↔ Rev. 2.1 (+ explanatory notes) [W wtórnie].
- Format (CSV/XLS) i licencja plików klucza [?] — pobrać i sprawdzić przed importem.
- Format w naszym modelu: patrz sekcja 3 (`classification_correspondence`, relacja + udział).

### 2.3 Jak utrzymać dwie wersje w jednym modelu (rekomendacja)
1. KOD ≠ WĘZEŁ. Stabilny identyfikator to nasz `segment_id` (UUID/slug), a kod PKD to przypisanie (`segment_code_binding`) z wersją klasyfikacji i okresem ważności. Obecne `kod` w JSON-ie (np. "C", "10") staje się atrybutem powiązania, nie kluczem.
2. Każda obserwacja zapisuje KOD I WERSJĘ „jak raportowano" (`src_system`, `src_code`) + osobno mapowanie na segment (`segment_id`, `mapping_method`, `mapping_quality`). Nic nie jest po cichu przeliczane.
3. Hierarchie jako osobne drzewa: `PKD2007`, `PKD2025`, `NACE21`, `THEMATIC` (warstwa tematyczna). Dwa drzewa PKD współistnieją; widok użytkownika wybiera jedną „aktywną" (domyślnie PKD 2025), reszta w tle.
4. Dla przejścia: mapowanie 1:1 i n:1 jest bezstratne dla agregatów na poziomie łączonym (można przenieść wartości 2007→2025 jeśli kod 2025 jest zbiorem kodów 2007; flaga `bridge`). Mapowanie 1:n jest stratne: wartość z PKD 2007 NIE może być rozbita na dwa kody 2025 bez klucza podziału — wtedy: (a) pokazuj wartość na najniższym wspólnym agregacie (grupa/dział/sekcja), (b) albo zastosuj jawny klucz podziału (np. udział podmiotów REGON/przychodów z roku, gdzie dostępne w obu wersjach) i oznacz wynik „Szacunek" z metodą w `method_note`.
5. Metryka „jakość mostu" per para (kod2007→kod2025): udział 1:1 vs podział; wyświetlana jako wskaźnik ciągłości szeregu dla segmentu.
6. Serie czasowe: pola `series_break` (flaga w `observation.flags`) na granicy zmiany klasyfikacji; nigdy nie rysować CAGR przez przerwę bez ostrzeżenia lub bez mostu.
7. Dane GUS za 2025 mogą być jeszcze w PKD 2007 lub już w 2025 — NIE zakładać; wersja jest atrybutem tabeli źródłowej (`source_document.classification_system_id`).
8. Ryzyko czasu: dziś 1.12.2026 — okno przejściowe zamyka się za miesiąc; w 2027 rejestry (REGON/CEIDG/KRS) będą już w PKD 2025, a dane statystyczne w obu wersjach przez kilka lat. Budować od razu dla dwóch wersji.
9. Obecny szkielet makiety (21 sekcji, 88 działów) = PKD 2007/NACE Rev. 2. Rekomendacja: zrobić węzły-działy przypisane do OBU wersji z jawną tabelą korespondencji; nowe 22. sekcja i 87. dział wymagają zmiany struktury.

---

## 3. MODEL DANYCH (Postgres)

### 3.1 Wzorce
- Obserwacja jako rekord append-only: nigdy UPDATE/DELETE wartości; korekta = nowy wiersz z `supersedes_id`.
- Bitemporalność (trzy osie czasu — jak FRED/ALFRED, patrz pkt D):
  1) okres, którego dotyczy wartość (valid time): `period_start`, `period_end`;
  2) data publikacji przez źródło: `published_at` (i etykieta wydania/vintage `release_label`);
  3) data wpisu do naszej bazy: `ingested_at` (transaction time).
  Dzięki temu odpowiadamy: „co wiedzieliśmy 2026-03-01 o przychodach 2024?" (as-of) i „jak GUS zrewidował wartość".
- Jednostki i waluty: wartość zawsze z `unit` i `currency` i `price_basis` (bieżące/stałe, rok bazowy); przeliczenia (PLN/EUR, deflacja CPI/deflator PKB) to obserwacje pochodne z lineage, nie nadpisanie.
- Definicje metryk w słowniku `metric` z wersją definicji; zmiana definicji = nowa wersja metryki, nie ta sama metryka.
- Wiele źródeł dla tej samej metryki → wszystkie obserwacje zostają; `lead_observation` wskazuje wiodącą wg reguł (sekcja 4) i uzasadnienie; UI pokazuje alternatywy.
- Dziedziczenie statusu przez pochodne: tabela `observation_lineage`; status pochodnej = f(najsłabszych wejść) (sekcja 4).
- Hierarchie wielorodzicowe: DAG w `segment_edge` z `hierarchy_id` (PKD2007/PKD2025/NACE21/THEMATIC); segment tematyczny („OZE", „e-commerce") może mieć wiele powiązań z kodami PKD z wagą/pokryciem (`coverage`: full/partial/approx).
- Rozpoznawanie podmiotów: `entity` + `entity_identifier` (KRS, NIP, REGON, LEI, ticker) + `entity_relation` (spółka-matka, zależna, stowarzyszona; % udziału; ważne od-do; źródło) + `entity_group` (grupa kapitałowa) — przychody grupy ≠ spółek; liczyć CR5 na poziomie grup, nie spółek (flag `consolidation_basis`).
- Szacowanie przychodów prywatnych: patrz 3.4.

### 3.2 SQL (propozycja)

```sql
-- ===== Rozszerzenia =====
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ===== Licencje i źródła =====
CREATE TABLE licence (
  id               text PRIMARY KEY,              -- 'CC-BY-4.0','GUS-COPYRIGHT','EUROSTAT-REUSE','GPW-LICENCE','UNKNOWN'
  name             text NOT NULL,
  url              text,
  attribution_req  boolean NOT NULL DEFAULT true,
  commercial_use   text NOT NULL CHECK (commercial_use IN ('yes','no','unclear','contract')),
  share_alike      boolean DEFAULT false,
  legal_review     text NOT NULL DEFAULT 'pending' CHECK (legal_review IN ('pending','ok','restricted','blocked')),
  notes            text
);

CREATE TABLE source (
  id               serial PRIMARY KEY,
  code             text UNIQUE NOT NULL,          -- 'GUS_BDL','EUROSTAT_SBS','KRS_RDF','GPW_ESPI',...
  name             text NOT NULL,
  publisher        text NOT NULL,
  homepage_url     text,
  api_base_url     text,
  access_method    text CHECK (access_method IN ('api','file','html','manual','licensed')),
  update_freq      text,                          -- 'annual','quarterly','monthly','ad-hoc'
  default_licence  text REFERENCES licence(id),
  attribution_text text,                          -- gotowy tekst atrybucji do stopki
  reliability_grade char(1) CHECK (reliability_grade IN ('A','B','C','D')), -- A = urzędowa/pierwotna
  notes            text
);

CREATE TABLE source_document (                   -- konkretny plik/tabela/strona; to jest "link" z JSON-a
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id        int NOT NULL REFERENCES source(id),
  url              text NOT NULL,
  title            text,
  doc_type         text,                          -- 'table','pdf','xlsx','api_response','html','report'
  locator_hint     text,                          -- 'Tabl. 12, kol. 3'
  classification_system text,                     -- wersja klasyfikacji w dokumencie (PKD2007/PKD2025/NACE2/NACE21)
  published_at     date,                          -- data publikacji przez wydawcę
  release_label    text,                          -- 'I-III kw. 2025','vintage 2026-04-02'
  retrieved_at     timestamptz NOT NULL DEFAULT now(),
  content_sha256   bytea,                         -- hash pobranej treści
  storage_uri      text,                          -- kopia robocza (uwaga: licencja!)
  archived_url     text,                          -- Wayback/archive.today (tylko linkowanie)
  licence_id       text REFERENCES licence(id),
  last_link_check  timestamptz,
  link_status      text CHECK (link_status IN ('ok','redirect','dead','paywall','unknown')) DEFAULT 'unknown',
  UNIQUE (source_id, url, content_sha256)
);

-- ===== Klasyfikacje =====
CREATE TABLE classification_system (
  id         text PRIMARY KEY,                    -- 'PKD2007','PKD2025','NACE2','NACE21'
  name       text NOT NULL,
  valid_from date, valid_to date,                 -- obowiązywanie (PKD2025: od 2025-01-01)
  legal_basis text, source_url text
);

CREATE TABLE classification_code (
  system_id  text REFERENCES classification_system(id),
  code       text,                                -- np. '10','10.1','10.11.Z' (tekstowo!)
  level      smallint NOT NULL,                   -- 0 sekcja,1 dział,2 grupa,3 klasa,4 podklasa
  title_pl   text, title_en text,
  parent_code text,
  is_national_level boolean DEFAULT false,        -- podklasa PKD = poziom krajowy
  PRIMARY KEY (system_id, code),
  FOREIGN KEY (system_id, parent_code) REFERENCES classification_code(system_id, code)
);

CREATE TABLE classification_correspondence (
  from_system text, from_code text,
  to_system   text, to_code   text,
  relation    text NOT NULL CHECK (relation IN ('1:1','n:1','1:n','m:n')),
  partial     boolean DEFAULT false,              -- tylko część klasy źródłowej
  split_note  text,                               -- opis części (wg klucza GUS/Eurostat)
  source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (from_system, from_code, to_system, to_code),
  FOREIGN KEY (from_system, from_code) REFERENCES classification_code(system_id, code),
  FOREIGN KEY (to_system, to_code)     REFERENCES classification_code(system_id, code)
);

-- ===== Segmenty (nasze stabilne węzły) i hierarchie =====
CREATE TABLE segment (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text UNIQUE NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('industry','thematic','product_category')),
  name        text NOT NULL,
  definition  text,                               -- definicja zakresu (kluczowe przy tematycznych)
  is_profile  boolean DEFAULT false,              -- dawna "flaga profilu"
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE segment_code_binding (               -- wiele kodów w wielu wersjach na segment
  segment_id uuid REFERENCES segment(id),
  system_id  text, code text,
  coverage   text NOT NULL DEFAULT 'full' CHECK (coverage IN ('full','partial','approx')),
  coverage_share numeric,                          -- 0..1 jeśli znane
  valid_range daterange NOT NULL DEFAULT daterange(NULL,NULL),
  PRIMARY KEY (segment_id, system_id, code),
  FOREIGN KEY (system_id, code) REFERENCES classification_code(system_id, code)
);

CREATE TABLE hierarchy (
  id text PRIMARY KEY,                             -- 'PKD2007','PKD2025','NACE21','THEMATIC'
  name text NOT NULL
);

CREATE TABLE segment_edge (                       -- DAG: wielu rodziców, per hierarchia
  hierarchy_id text REFERENCES hierarchy(id),
  parent_id uuid REFERENCES segment(id),
  child_id  uuid REFERENCES segment(id),
  level     smallint,
  sort_order int,
  PRIMARY KEY (hierarchy_id, parent_id, child_id),
  CHECK (parent_id <> child_id)
);

-- ===== Słowniki: metryki, jednostki, waluty =====
CREATE TABLE unit (
  code text PRIMARY KEY,                          -- 'PLN','EUR','pct','count','PLN_per_FTE'
  dimension text NOT NULL,                        -- 'money','ratio','count','index'
  scale_factor numeric DEFAULT 1                  -- np. 1e9 dla mld
);

CREATE TABLE metric (
  id          serial PRIMARY KEY,
  key         text UNIQUE NOT NULL,               -- 'revenue','market_size','ebitda_margin','employment',...
  name_pl     text NOT NULL,
  definition  text NOT NULL,                      -- np. "Marża = wynik finansowy brutto / przychody ogółem"
  definition_version int NOT NULL DEFAULT 1,
  kind        text NOT NULL CHECK (kind IN ('flow','stock','ratio','index','count')),
  default_unit text REFERENCES unit(code),
  aggregation text CHECK (aggregation IN ('sum','weighted_avg','none')),
  is_derived  boolean DEFAULT false,
  formula     text                                -- dla pochodnych: opis/SQL
);

CREATE TABLE fx_rate (
  currency text, rate_date date, rate_pln numeric NOT NULL,
  source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (currency, rate_date)
);

CREATE TABLE price_index (                         -- deflatory (CPI, deflator PKB)
  index_key text, period_end date, value numeric, base_label text,
  source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (index_key, period_end)
);

-- ===== Podmioty =====
CREATE TABLE entity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name text NOT NULL, display_name text,
  entity_type text CHECK (entity_type IN ('company','group','sole_proprietor_agg','authority')),
  country char(2) DEFAULT 'PL',
  is_listed boolean DEFAULT false,
  status text,                                    -- aktywna/zawieszona/likwidacja
  created_at timestamptz DEFAULT now()
);
CREATE TABLE entity_identifier (
  entity_id uuid REFERENCES entity(id),
  id_type text CHECK (id_type IN ('KRS','NIP','REGON','LEI','TICKER')),
  value text, valid_range daterange,
  source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (id_type, value)
);
CREATE TABLE entity_relation (                     -- grupy kapitałowe, spółki powiązane
  parent_id uuid REFERENCES entity(id),
  child_id  uuid REFERENCES entity(id),
  relation  text CHECK (relation IN ('subsidiary','associate','jv','branch','merger_successor')),
  ownership_pct numeric,
  valid_range daterange,
  source_document_id uuid REFERENCES source_document(id),
  evidence_status text,
  PRIMARY KEY (parent_id, child_id, relation)
);
CREATE TABLE entity_activity (                     -- PKD podmiotu (wersja!)
  entity_id uuid REFERENCES entity(id),
  system_id text, code text, is_primary boolean,
  observed_at date, source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (entity_id, system_id, code, observed_at)
);

-- ===== OBSERWACJE (append-only) =====
CREATE TYPE evidence_status AS ENUM (
  'none',            -- brak danych
  'ai_unverified',   -- AI niezweryfikowane
  'estimate',        -- Szacunek (model/analityk, metoda opisana)
  'derived',         -- pochodna (status liczony z lineage)
  'verified_secondary',  -- zweryfikowane na źródle wtórnym
  'verified_primary'     -- zweryfikowane na źródle pierwotnym (urzędowe/raport spółki)
);

CREATE TABLE observation (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- podmiot obserwacji
  segment_id      uuid REFERENCES segment(id),
  entity_id       uuid REFERENCES entity(id),
  metric_id       int  NOT NULL REFERENCES metric(id),
  -- wartość
  value_num       numeric,                         -- NULL gdy suppressed/not_available
  value_low       numeric, value_high numeric,     -- przedział (szacunki)
  unit            text NOT NULL REFERENCES unit(code),
  currency        char(3),                         -- 'PLN'
  price_basis     text CHECK (price_basis IN ('current','constant')),
  price_base_year smallint,
  -- czas (bitemporal)
  period_start    date NOT NULL,
  period_end      date NOT NULL,
  period_kind     text CHECK (period_kind IN ('year','half','quarter','month','point')),
  published_at    date,                            -- publikacja źródła
  release_label   text,                            -- vintage wydania
  ingested_at     timestamptz NOT NULL DEFAULT now(),  -- transaction time
  supersedes_id   uuid REFERENCES observation(id),
  -- zakres i klasyfikacja jak raportowano
  geo             text DEFAULT 'PL',
  scope_note      text,                            -- np. 'przedsiębiorstwa 10+', 'grupa skonsolidowana', 'tylko Polska'
  size_class      text,
  src_system      text REFERENCES classification_system(id),
  src_code        text,
  mapping_method  text CHECK (mapping_method IN ('exact','n_to_1','split_key','manual','approx')),
  mapping_quality numeric,                         -- 0..1
  -- pochodzenie i dowód
  source_id       int NOT NULL REFERENCES source(id),
  source_document_id uuid REFERENCES source_document(id),
  source_locator  text,                            -- 'Tabl.12 wiersz "10", s.34' / cell ref / XBRL tag
  evidence        evidence_status NOT NULL,
  method          text CHECK (method IN ('reported','calculated','model_estimate','analyst_estimate','ai_extracted')),
  method_note     text,                            -- opis metody szacunku
  quality_score   smallint CHECK (quality_score BETWEEN 0 AND 100),
  flags           text[] DEFAULT '{}',             -- {'suppressed','provisional','revised','series_break','definition_differs'}
  extracted_by    text,                            -- 'human:<id>' | 'ai:<model>@<prompt_hash>'
  reviewed_by     text, reviewed_at timestamptz,
  expires_at      date,                            -- wygaszanie
  CHECK ((segment_id IS NOT NULL) <> (entity_id IS NOT NULL)),
  CHECK (period_end >= period_start),
  -- twarda zasada makiety: "Zweryfikowane wymaga linku"
  CHECK (evidence NOT IN ('verified_primary','verified_secondary')
         OR (source_document_id IS NOT NULL AND source_locator IS NOT NULL))
);
-- append-only: blokada UPDATE/DELETE
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'observation is append-only; insert a superseding row'; END $$ LANGUAGE plpgsql;
CREATE TRIGGER observation_no_update BEFORE UPDATE OR DELETE ON observation
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
-- uwaga: weryfikacja/review jako osobna tabela zdarzeń (poniżej), bo reviewed_* "mutowałoby" wiersz

CREATE INDEX obs_lookup ON observation (segment_id, metric_id, period_end DESC, ingested_at DESC);
CREATE INDEX obs_entity ON observation (entity_id, metric_id, period_end DESC);

CREATE TABLE observation_review (                  -- zdarzenia weryfikacji (też append-only)
  id bigserial PRIMARY KEY,
  observation_id uuid NOT NULL REFERENCES observation(id),
  action text CHECK (action IN ('verify','reject','downgrade','upgrade','link_checked','expired')),
  new_evidence evidence_status,
  actor text NOT NULL, note text, at timestamptz DEFAULT now()
);

CREATE TABLE observation_lineage (                 -- wejścia dla wartości pochodnych
  derived_id uuid REFERENCES observation(id),
  input_id   uuid REFERENCES observation(id),
  role       text,                                 -- 'numerator','denominator','start','end'
  PRIMARY KEY (derived_id, input_id, role)
);

-- ===== Wybór wartości wiodącej =====
CREATE TABLE lead_rule (
  id serial PRIMARY KEY,
  metric_id int REFERENCES metric(id),
  priority_order int,                              -- 1 = najważniejsza
  source_id int REFERENCES source(id),
  require_same_classification boolean DEFAULT true,
  max_age_months int,
  note text
);
CREATE TABLE lead_observation (                    -- materializowany wybór (wersjonowany)
  segment_id uuid, entity_id uuid, metric_id int,
  period_end date, geo text,
  observation_id uuid NOT NULL REFERENCES observation(id),
  selected_by text,                                 -- 'rule:<id>' | 'manual:<user>'
  reason text,
  conflict boolean DEFAULT false,                   -- są alternatywy różniące się >próg
  spread_pct numeric,                               -- rozrzut alternatyw
  selected_at timestamptz DEFAULT now(),
  PRIMARY KEY (segment_id, entity_id, metric_id, period_end, geo, selected_at)
);

-- ===== Udział firmy w segmencie =====
CREATE TABLE entity_segment_share (
  entity_id uuid REFERENCES entity(id), segment_id uuid REFERENCES segment(id),
  period_end date, share_of_revenue numeric,         -- 0..1
  method text, source_document_id uuid REFERENCES source_document(id),
  PRIMARY KEY (entity_id, segment_id, period_end)
);

-- ===== Prognozy/założenia (nie mieszać z obserwacjami) =====
CREATE TABLE projection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  segment_id uuid REFERENCES segment(id), metric_id int REFERENCES metric(id),
  scenario text NOT NULL,                            -- 'base','low','high'
  horizon_start date, horizon_end date,
  cagr numeric, value_end numeric,
  assumptions text NOT NULL,                         -- jawne założenia
  based_on_observation uuid[] ,                      -- lineage do obserwacji
  author text, created_at timestamptz DEFAULT now(),
  evidence evidence_status NOT NULL DEFAULT 'estimate'
);

-- ===== Kontrole jakości / kolejka HITL =====
CREATE TABLE review_task (
  id bigserial PRIMARY KEY,
  observation_id uuid REFERENCES observation(id),
  reason text,                                       -- 'ai_extracted','conflict','link_dead','expired','definition_mismatch'
  assigned_to text, status text DEFAULT 'open', created_at timestamptz DEFAULT now(), closed_at timestamptz
);
```

Uwagi do schematu:
- Widok `v_current_observation` = najnowszy wiersz w łańcuchu `supersedes_id` dla danego (segment/entity, metric, period, geo, scope).
- Widok as-of: `WHERE ingested_at <= :t` + brak późniejszego następcy ≤ :t.
- Status efektywny = ostatni wpis w `observation_review` (jeśli jest) nadpisuje `observation.evidence` w widoku.
- `expires_at` ustawiane regułą z sekcji 4 (wygaszanie).
- Hierarchia wielorodzicowa: do zapytań o poddrzewo użyć rekurencyjnego CTE per `hierarchy_id`; materializować `segment_closure` (ancestor, descendant, depth) po zmianach.

### 3.3 Ewolucja obecnego JSON-a

| Dziś (JSON/localStorage) | Docelowo |
|---|---|
| `nodes[].id` | `segment.id/slug` |
| `kod`, `poziom 0–4` | `segment_code_binding` (system PKD2007/PKD2025) + `segment_edge.level`; poziom 0–4 = sekcja, dział, grupa, klasa, podklasa |
| `nazwa`, `rodzic` | `segment.name`, `segment_edge` (per hierarchia; tematyczny = dodatkowi rodzice) |
| `wartość 2020`, `wartość 2025` (mld zł) | 2 wiersze `observation` (metric='market_size', unit='PLN', scale mld, period_kind='year', price_basis zapisany — dziś nieznany! trzeba dopytać, czy wartości są bieżące czy stałe) |
| `marża` + definicja | `observation` (metric='margin') + definicja w `metric.definition` (wersja) |
| `prognoza CAGR` | `projection` (scenario, założenia) — CAGR historyczny to pochodna, prognoza to założenie; nie mieszać |
| `link` | `source_document.url` + `source_locator` |
| `status` (Zweryfikowane/Szacunek/AI niezweryfikowane) | `observation.evidence` (+ `observation_review`) |
| flaga profilu | `segment.is_profile` |
| `companies[]` (przychody mln zł per węzeł, wzrost, status, link) | `entity` + `observation` (entity_id, metric='revenue', segment_id w `entity_segment_share`) + wzrost jako pochodna |
| wartości pochodne (CAGR, udział, CR5, struktura, ocena 0–100, pewność) | widoki/materializacje liczone z `observation` + `observation_lineage`; status dziedziczony; „pewność danych" = agregat z `quality_score` |

Kroki migracji (kolejność):
1. Załadować `classification_*` (PKD 2007, PKD 2025 z plików GUS) + `correspondence`.
2. Zmigrować 128 węzłów do `segment` + `segment_code_binding` (PKD2007) i dodać binding PKD2025 z klucza przejścia (kandydaty; zatwierdzenie ręczne dla 1:n).
3. Zmigrować wartości demo do `observation` z `evidence` jak w JSON; rekordy „Zweryfikowane" bez linku → obniżyć do `estimate` (CHECK i tak je odrzuci).
4. Zachować eksport JSON jako widok API dla makiety (kontrakt wsteczny).
5. Dopiero potem importy z sekcji 4/pakiet MVP.
- Do wyjaśnienia z Zespołem [?]: czy wartości 2020/2025 są nominalne czy w stałych cenach; co oznacza „wartość rynku" (przychody działu GUS? szacunek wartości dodanej?). To fundamentalne dla metryk: `market_size` ≠ `revenue_total_sector` ≠ `value_added`. Rekomendacja: zdefiniować `market_size` jako przychody ze sprzedaży przedsiębiorstw działu (GUS) i oddzielnie `value_added` (Eurostat/GUS).

### 3.4 Szacowanie przychodów firm prywatnych (metoda)
Fakty: spółki z o.o./S.A. składają sprawozdania do KRS (publiczne w RDF), JDG nie publikują finansów; małe jednostki mają uproszczone sprawozdania [Z].
Hierarchia metod (od najwyższej jakości):
1. Sprawozdanie z RDF (pierwotne) → `verified_primary` (przychody netto ze sprzedaży z RZiS; zapisać wariant kalkulacyjny/porównawczy).
2. Raport spółki/IR/komunikat prasowy firmy → `verified_primary` lub `_secondary` zależnie od źródła.
3. Szacunek ekonomiczny: przychód ≈ zatrudnienie (z KRS/REGON klasa wielkości, raporty ESG, oferty pracy) × przychód na pracownika w dziale PKD i klasie wielkości (GUS) → `estimate` z przedziałem [low, high] i `method_note`. Nigdy nie zapisywać jako punkt bez przedziału.
4. Top-down dopełnienie: reszta rynku = rynek − suma znanych firm („Pozostali") — kontrola spójności: suma firm ≤ rynek (z tolerancją), inaczej flaga `definition_differs`/konflikt zakresu.
5. Grupy kapitałowe: przypisać przychody do grupy (`entity_relation`), uniknąć podwójnego liczenia (przychody spółek zależnych vs skonsolidowane grupy); zapisać `consolidation_basis`.
Źródła zewnętrzne (płatne raporty, rankingi prasowe) tylko jako link/cytat z ograniczeniem licencyjnym (sekcja 6).

---

## 4. REGUŁY JAKOŚCI I STATUSÓW DOWODU

### 4.1 Skala statusów (propozycja; zachowuje 3 obecne etykiety, dodaje 3)
| Kod | Etykieta UI | Znaczenie | Warunek wejścia |
|---|---|---|---|
| E5 | Zweryfikowane (źródło pierwotne) | liczba odczytana z dokumentu wydawcy (GUS/Eurostat/sprawozdanie/raport spółki) przez człowieka lub deterministyczny parser | `source_document` + `source_locator` + review |
| E4 | Zweryfikowane (wtórne) | potwierdzone w opracowaniu cytującym źródło pierwotne (prasa, raport branżowy) | link + cytat; lepiej niż nic, niżej niż E5 |
| E3 | Wyliczone | pochodna z wejść; status = min(wejść), patrz niżej | `lineage` kompletne |
| E2 | Szacunek | model/analityk z udokumentowaną metodą i przedziałem | `method_note` + przedział |
| E1 | AI niezweryfikowane | wyciągnięte przez AI, bez przeglądu człowieka | tylko w trybie roboczym |
| E0 | Brak danych | wartość nieznana/ukryta (np. tajemnica statystyczna) | powód w `flags` |

### 4.2 Oś niezależna: wiarygodność źródła i dopasowanie
- Wiarygodność źródła A–D (analogia do Admiralty Code): A = urząd/rejestr/dokument spółki; B = międzynarodowa agregacja (Eurostat) lub renomowany raport z metodą; C = media/branża z podanym źródłem; D = brak metodologii.
- Dopasowanie (rubryka 0–2 pkt każde, razem 0–10 → quality_score = ×10): (1) definicja metryki zgodna, (2) okres zgodny (rok, nie przybliżony), (3) zakres/populacja zgodne (np. 10+ vs 50+, kraj vs grupa), (4) klasyfikacja zgodna (wersja PKD, poziom), (5) świeżość względem cyklu publikacji źródła.
- Etykieta UI = status (E-level) + kropki jakości (0–10); „ocena 0–100 i pewność danych" w aplikacji ma korzystać z tych liczb, nie z samych etykiet.

### 4.3 Dziedziczenie statusu przez wartości pochodne
Zasada najsłabszego ogniwa (weakest-link) z doprecyzowaniami:
- Porządek: E0 < E1 < E2 < E4 < E5. Status pochodnej = min po wejściach, ale NIE wyższy niż E3→ pochodna zawsze jest „Wyliczone" z podstatusem = min wejść (np. „Wyliczone ← Szacunek").
- CAGR (start, koniec): wymaga tej samej definicji, zakresu i klasyfikacji na obu końcach; jeśli nie → flaga `series_break`/`definition_differs` i status ≤ Szacunek; jeśli wejście E1 → pochodna E1.
- Udział firmy = przychód firmy / wielkość rynku: wymaga zgodności zakresu (PL vs grupa globalna) i okresu; inaczej Szacunek.
- CR5 / struktura: min po top-5 i po mianowniku; jeśli znane tylko x% rynku (pokrycie) — wynik niepełny, pokazywać dolną granicę „≥".
- Agregacja z dzieci (suma przychodów działów = sekcja): wartość + `coverage_pct`; poniżej progu (np. <80% pokrycia) NIE pokazywać sumy jako wartość sekcji.
- Ocena 0–100 (scoring): pewność oceny = f(udział wejść ≥E4, świeżość); ocena z wejść E1 jest oznaczona i wyłączona z rankingów.

### 4.4 Wygaszanie po czasie (decay)
- Świeżość liczona względem cyklu źródła, nie dat kalendarzowych: `expires_at = period_end + typowe opóźnienie publikacji + następny cykl + grace`.
- Propozycja TTL domyślnych [do kalibracji]: E5 flow roczny — ważny do publikacji następnego rocznika + 3 mies., potem „Zweryfikowane — nieaktualne"; E4 — 12 mies.; E2 szacunek — 12 mies. lub zmiana danych wejściowych; E1 — 30 dni w kolejce, potem ukrycie z UI (pozostaje w bazie); stocki/liczby podmiotów — 12 mies.
- Link-rot: cotygodniowa kontrola `source_document.link_status`; po 2 nieudanych kontrolach → `review_task` „wymaga ponownej weryfikacji", status wizualnie obniżony, ale wartość zostaje (mamy `content_sha256` i ewentualnie archiwum).
- Rewizje: nowa publikacja źródła → nowy wiersz (supersedes); stary zostaje jako vintage; porównać i oznaczyć `revised` gdy zmiana > próg.
- Zmiana klasyfikacji (PKD) → automatyczne zdarzenie przeglądu dla powiązań segmentów.

### 4.5 Reguły wyboru wartości wiodącej (wiele źródeł dla jednej metryki)
Kolejność decyzji (determinizm, zapisana w `lead_observation.reason`):
1. Zgodność definicji i zakresu z metryką (twardy filtr).
2. Zgodność wersji klasyfikacji (preferuj tę samą co hierarchia aktywna; inaczej most z flagą).
3. Status dowodu (E5 > E4 > E2 > E1).
4. Wiarygodność źródła (A > B > C).
5. Okres bliższy docelowemu; najnowsze wydanie (vintage).
6. Remis → wartość urzędowa krajowa (GUS) > Eurostat > inne, bo definicje GUS są punktem odniesienia dla Polski [WNIOSEK].
Konflikt: jeżeli ≥2 obserwacje spełniające filtr 1–2 różnią się o > progu (np. 5% dla urzędowych, 15% dla szacunków) → `conflict = true`, pokazujemy wiodącą + alternatywy; nie uśredniamy po cichu. Ręczne nadpisanie wymaga powodu.

### 4.6 Kiedy NIE pokazywać liczby (reguły blokujące)
- Brak E≥E2 po filtrze definicji.
- Wartość z E1 w widoku klienta (tylko w trybie analityka).
- Komórka objęta tajemnicą statystyczną — pokazać „ukryte (tajemnica statystyczna)", nie 0 i nie interpolację; nie odtwarzać ukrytych komórek przez odejmowanie (ryzyko ujawnienia wtórnego i naruszenia zasad GUS — [PRAWNIK]).
- Przerwa w szeregu (zmiana PKD/definicji) bez mostu — nie pokazywać CAGR.
- Pokrycie agregatu < progu.
- Rozrzut źródeł > progu i brak rozstrzygnięcia — pokazać zakres, nie punkt.
- Link martwy + brak archiwum — obniżyć status; nie ukrywać historii.
- Wartość niewiarygodna merytorycznie (np. marża > 100%, udział > 100%) — test sanity → blokada + zadanie review.

---

## 5. WZORCE UX DLA DANYCH NIEPEWNYCH (10 konkretnych)

Uwaga: wzorce „kto co robi" (OWID, FRED, Gapminder, Statista, Bloomberg, repozytoria) opieram częściowo na wiedzy własnej [Z]; w tej sesji zweryfikowano tylko: FRED/ALFRED udostępnia dane „as of" dawnej daty (vintage) [W https://alfred.stlouisfed.org/], oraz że OWID oznacza dane przetworzone przez siebie (np. „with major processing by Our World in Data") i publikuje na CC BY [W https://ourworldindata.org/about/how-to-use-our-world-in-data]. Resztę traktować jako inspirację do zweryfikowania.

1. Odznaka statusu przy KAŻDEJ liczbie (kolor + ikona + tekst, nie tylko kolor — dostępność): ●Zweryfikowane (pierwotne) / ◐ wtórne / ◇ Szacunek / ✦ Wyliczone / ? AI niezweryfikowane. Wzorzec: Bloomberg oznacza estymaty vs raportowane [Z].
2. Karta „Skąd ta liczba" (popover/side panel): wydawca, tabela/strona (`source_locator`), okres, data publikacji, data naszego pobrania, wersja PKD, definicja, licencja/atrybucja, link; wzorzec FRED „series notes/source/release/last updated" [Z] i OWID „Sources & processing" [Z].
3. Liczba jako zakres, gdy to szacunek: „120–150 mld zł" lub punkt z wąsem/przedziałem w wykresie; przy punktowym szacunku — prefiks „≈". Wzorzec: konsensus Bloomberg high/low [Z].
4. Linia pochodzenia dla pochodnych: „CAGR 8,2% ← wartość 2020 (E5) + wartość 2025 (E2)" z klikalnymi wejściami; status pochodnej = najsłabszy, widoczny.
5. Rozbieżność źródeł jako „drabinka": wiodąca wartość + kompaktowa lista alternatyw (GUS 142 / Eurostat 151 / raport X 130) z powodami różnic (definicja, zakres, rok, PKD); przycisk „porównaj"; nie uśredniać.
6. Wizualne rozróżnienie historii/szacunku/prognozy na wykresie: linia ciągła = zweryfikowane, przerywana = szacunek, pas niepewności = prognoza/zakres; osobny kolor/tło dla prognozy (Gapminder/OWID stosują linie/oznaczenia dla projekcji [Z]).
7. Znacznik przerwy w szeregu: pionowa linia „zmiana klasyfikacji PKD 2007→2025 (1.01.2025)" lub „zmiana definicji", z tooltipem i blokadą CAGR przez przerwę.
8. Stany „brak liczby" z powodem: „—" nie jest równe 0. Warianty: „Brak danych publicznych", „Ukryte (tajemnica statystyczna)", „Czeka na weryfikację", „Za mało danych do obliczenia (pokrycie 42%)". Powód + co zrobić (np. „zgłoś źródło").
9. Świeżość i wygasanie: „Dane za 2024, opublikowane 04.2026, sprawdzone 11.2026" + etykieta „nieaktualne" po TTL; tryb „stan na dzień" (as-of z `ingested_at`) dla powtarzalności raportów (ALFRED-style) [W].
10. Cytowanie i eksport z atrybucją: przy kopiowaniu/eksporcie/PDF automatycznie dołączana atrybucja per źródło (np. „Źródło: GUS, BDL (CC BY 4.0); Eurostat; obliczenia własne"), numer wersji bazy i stała data/URL (jak DOI/wersje w repozytoriach naukowych [Z]); oznaczenie modyfikacji (wymóg Eurostatu: modyfikacje jasno wskazane [W]).

Dodatkowe zasady komunikacji:
- Dwa osobne wskaźniki: „status dowodu" (skąd) i „pewność/dopasowanie" (jak dobrze pasuje) — nie zlewać w jedną „pewność".
- Domyślnie ukrywać AI-unverified klientowi; w trybie analityka pokazywać z ostrzeżeniem.
- Jasny język (PL): „Szacunek" i „Wyliczone" bez żargonu; tooltipy z definicją metryki.
- Tablica „Co wiemy / czego nie wiemy" na stronie branży (pokrycie danych: x/y wartości zweryfikowanych) zamiast pustych sekcji — ważne, bo 128 węzłów (21 sekcji, 88 działów) jest dziś bez danych.

---

## 6. RYZYKA PRAWNE I TECHNICZNE (+ AI w researchu)

### 6.1 Prawne (wszystko [PRAWNIK])
1. Licencje a rzeczywistość: GUS — tylko „podaj źródło", bez licencji CC i bez stwierdzenia o użyciu komercyjnym [W] → poprosić GUS o pisemne potwierdzenie; BDL deklaruje CC BY 4.0 [W] (bezpieczniejsze). Eurostat — reuse komercyjne z atrybucją i oznaczeniem modyfikacji [W] (pominąć dane innych właścicieli). NBP, CEIDG, KRS API — brak potwierdzonej licencji [?].
2. Tajemnica statystyczna (art. 10 ustawy o statystyce publicznej) — dotyczy danych jednostkowych identyfikowalnych w GUS [W]; w praktyce: nie łączyć publicznych tabel tak, by odtwarzać ukryte komórki; nie próbować de-anonimizacji.
3. RODO: KRS (organy, wspólnicy — osoby fizyczne), CEIDG (osoby fizyczne, adresy). Podstawa przetwarzania, minimalizacja; w MVP przechowywać dane podmiotów, nie osób; ograniczanie udostępniania adresów JDG przez API jest w toku [W wtórnie].
4. Prawo sui generis do baz danych (dyrektywa 96/9) [Z] i regulaminy: masowe pobieranie z eKRS/RDF, GPW, serwisów komercyjnych może naruszać prawa lub umowy/regulaminy; zabezpieczenie anty-robotowe RDF = nie obchodzić [W]. Dla publicznych źródeł sprawdzić wyłączenie ochrony sui generis dla baz podmiotów publicznych / reżim ustawy o otwartych danych.
5. Scraping płatnych raportów (Statista, raporty branżowe PMR/Euromonitor/IBISWorld itd.): ryzyko — naruszenie regulaminu/umowy licencyjnej (odpowiedzialność kontraktowa), obejście zabezpieczeń technicznych, naruszenie praw autorskich do utworu (układ/opisy; fakty same w sobie nie są chronione, ale wybór i układ mogą być), prawa sui generis do bazy, nieuczciwa konkurencja. Wyjątek TDM: Polska wdrożyła dyrektywę DSM (zmiana prawa autorskiego weszła w życie wrzesień 2024; dwa wyjątki TDM: ogólny jak art. 4 i naukowy jak art. 3) [W wtórnie: https://cm.twobirds.com/en/insights/2024/poland/the-dsm-directive-finally-implemented] — wyjątek dla komercyjnego TDM podlega zastrzeżeniu praw (opt-out) i dotyczy dostępu zgodnego z prawem (legal access); nie legalizuje obchodzenia paywalla i nie zwalnia z umowy. Brzmienie finalne co do modeli generatywnych niepotwierdzone [?].
   Rekomendacja: NIE scrapować płatnych raportów. Dopuszczalne ścieżki: licencja/umowa z wydawcą; własne zakupione raporty używane przez analityka jako źródło wtórne z krótkim cytatem + link/numer strony (prawo cytatu, [PRAWNIK] — granice); publicznie dostępne streszczenia/komunikaty prasowe; własne badania.
6. Deep-linking i „kopie robocze": przechowywanie pobranych dokumentów (storage_uri) — sprawdzić zgodność z licencją; domyślnie trzymać hash + metadane, kopię tylko gdy licencja pozwala.
7. Odpowiedzialność za treść: disclaimer, że szacunki ≠ porada inwestycyjna; zwłaszcza dla liczb E1/E2.
8. Atrybucja: system musi automatycznie generować stopki (tabela `source.attribution_text`).
9. Wzorzec zaangażowania urzędów: zwrócić się do GUS/MS/MR o interpretację i o udostępnianie hurtowe na podstawie ustawy o otwartych danych (dane o przedsiębiorcach i statystyczne = HVD [W]).

### 6.2 Techniczne
- Zmiany klasyfikacji (PKD 2025) — największe ryzyko modelowe; mitigacja: sekcja 2.3.
- Niespójność populacji GUS (10+ vs 50+, próg, próba) → zawsze zapisywać `scope_note`/`size_class`.
- Nieudokumentowane limity (KRS, BIR1) → throttling, kolejka, cache, retry z backoff; zapisywać surowe odpowiedzi (hash).
- Zmienność API/URL (GPW EBI → GPW Data 20.11.2025 [W wtórnie], RDF nowy 22.02.2026 [W]) → monitoring zmian, testy kontraktowe.
- Eurostat przechowuje tylko ostatnią wersję zbioru [W] → własne snapshoty (vintage).
- SOAP (BIR1) — klient i testy; środowisko testowe niepotwierdzone [?].
- Jakość OCR/PDF z GUS i raportów → preferować XLSX/API/ESEF; PDF tylko z ręcznym przeglądem.
- Lock-in na „jedną liczbę": model musi wspierać alternatywy (lead_observation).
- Bezpieczeństwo: nie logować kluczy (BDL X-ClientId, BIR1), sekrety w vault.
- Dane demo w localStorage → po migracji brak historii; zrobić jednorazowy import i pole `origin='demo'`.

### 6.3 AI w researchu — wzorce przeciw halucynacjom
Założenie: AI jest ekstraktorem i asystentem, nigdy „źródłem". Każda liczba AI trafia jako E1 do kolejki.
1. Cytowanie ze źródła: wymagać od AI dokładnego cytatu i lokalizacji (strona/komórka). Funkcja Citations w API Anthropic zwraca `cited_text` z `char_location`/`page_location`/`content_block_location` i gwarantuje „valid pointers" do przekazanych dokumentów; jednak API nie gwarantuje, że każde pole ma wartość i cytat — walidować samemu [W https://platform.claude.com/docs/en/build-with-claude/citations]. Cytat sprawdzany deterministycznie względem pliku.
2. Weryfikacja linków: HTTP-check, porównanie hash, sprawdzenie, że cytowany tekst/liczba występują w pobranym dokumencie (string/regex/numeric match); odrzucenie URL-i nieistniejących (typowa halucynacja).
3. Ekstrakcja strukturalna z dokumentów: schemat JSON (metric, period, unit, scope, value, locator, cytat); jednostki i skala jawnie („mln zł" vs „tys."); walidacja typów i zakresów (marża 0–100%, suma części ≈ całość, zgodność z sumami kontrolnymi tabeli).
4. Preferować parsery deterministyczne gdzie się da (API BDL/Eurostat, iXBRL/ESEF), AI tylko do PDF/tekstu.
5. Dwukrotna niezależna ekstrakcja + zgodność (self-consistency) i/lub drugi model jako weryfikator; rozbieżność → review.
6. Human-in-the-loop: kolejka `review_task`; promocja E1→E5 wyłącznie po zobaczeniu liczby w dokumencie przez człowieka (lub przejściu deterministycznych reguł dla źródeł API); pełny audyt (`extracted_by` model+wersja+hash promptu).
7. Zakaz „wiedzy z pamięci" dla liczb: AI nie wpisuje liczb nie wynikających z dostarczonego dokumentu; brak dokumentu = „brak danych".
8. Ocena jakości: zestaw kontrolny (golden set) ręcznie zweryfikowanych liczb; metryki precision/recall ekstrakcji; monitorowanie dryfu.
9. Rejestr źródeł AI: zapisywać, które fragmenty/dokumenty były podane modelowi (traceability).
10. Ograniczenia prawne dla AI: patrz 6.1 (pkt 5) — brak scrapingu płatnych raportów, brak wysyłania do zewnętrznych API treści objętych umowami o poufności; polityka przechowywania danych u dostawcy AI.

---

## 7. REKOMENDOWANY PIERWSZY „PAKIET DANYCH" DO MVP I KOLEJNOŚĆ IMPORTU

Cel: największa wartość dla klienta przy najmniejszym koszcie i ryzyku prawnym; wszystkie dane urzędowe, deklarowane licencje/atrybucja, brak scrapingu.

Kolejność:
1. Klasyfikacje (fundament): PKD 2007, PKD 2025 (załącznik do rozp. + klucz GUS), NACE Rev. 2 i 2.1 (Eurostat/RAMON) + korespondencje. Bez tego nic nie jest spójne. Koszt M.
2. GUS „Działalność przedsiębiorstw niefinansowych" (roczna) + „Wyniki finansowe przedsiębiorstw" (kwartalne/półroczne/roczne): przychody, wynik, rentowność wg sekcji/działów — to jest rdzeń „wielkość rynku" i „marża" dla 88 działów. Import ręczno-półautomatyczny (XLSX/SDP) z linkiem do tabeli → status Zweryfikowane. Największy zwrot na wartość klienta. Koszt M. [Potwierdzić dostępność w przekroju działów i wersję PKD przed startem.]
3. BDL: liczba podmiotów REGON wg sekcji/działów, zatrudnienie, wynagrodzenia; CPI do deflacji. Automatyczny import przez API, CC BY 4.0. Koszt S–M.
4. Eurostat SBS (obrót, wartość dodana, zatrudnienie, liczba firm; geo=PL i UE27) + benchmark UE; snapshoty vintage. Koszt M.
5. NBP kursy (EUR→PLN) dla przeliczeń Eurostatu. Koszt S.
6. Firmy: dla top-N rynków (np. 10–15 najważniejszych dla klienta) ręczne wprowadzenie przychodów TOP firm z raportów rocznych spółek/ESEF (link + strona) — Zweryfikowane; dla reszty — Szacunek z metodą (zatrudnienie × przychód/pracownika). Koszt M (praca analityka).
7. REGON BIR1 + KRS Open API: enrichment identyfikatorów i PKD (po wystąpieniu o klucz — zrobić na starcie, bo trwa). Koszt M.
8. Równolegle (proces, nie kod): wnioski do GUS (licencja/użycie komercyjne), MS (RDF, hurt, ponowne wykorzystanie), GPW (licencja raportów); decyzje prawnika o CEIDG/RODO.
Później: CEIDG agregaty, UOKiK koncentracje, regulatorzy sektorowi, ESEF-parser, płatni dostawcy danych firmowych.

Wynik MVP: dla każdego z 88 działów (w PKD 2025): wielkość rynku (przychody), dynamika, rentowność, liczba podmiotów, zatrudnienie, benchmark UE, + top firmy w priorytetowych branżach; wszystko z linkiem i statusem.

---

## 8. 20 REKOMENDACJI (P0/P1/P2, koszt S/M/L)

P0 (przed pierwszym klientem)
1. [P0, M] Przejść z `kod` jako klucza na `segment_id` + `segment_code_binding` z wersją PKD; zasilić PKD 2007/2025 z oficjalnych plików GUS i kluczem przejść.
2. [P0, S] Zapisywać `src_system`/`src_code` na każdej obserwacji; zakaz cichej konwersji między wersjami PKD.
3. [P0, M] Tabela `observation` append-only z trzema osiami czasu (okres, publikacja, wpis) i `supersedes_id`; trigger blokujący UPDATE/DELETE.
4. [P0, S] Wymuszenie w DB: „Zweryfikowane" wymaga `source_document` + `source_locator` (CHECK), nie tylko linku.
5. [P0, M] Import GUS: wyniki finansowe i działalność przedsiębiorstw wg działów PKD (ręcznie + link) — rdzeń wartości rynku/marży.
6. [P0, S] Słownik metryk z definicjami i jednostką; doprecyzować, czy „wartość rynku" w makiecie = przychody GUS; ustalić bieżące/stałe ceny.
7. [P0, M] Reguła dziedziczenia statusu (weakest-link) i lineage dla CAGR/udziału/CR5/oceny; UI pokazuje status pochodnej.
8. [P0, S] Zasady „kiedy nie pokazywać liczby" (E1 ukryte klientowi, tajemnica statystyczna jako „ukryte", brak CAGR przez przerwę PKD, test sanity).
9. [P0, S] Wystąpić o klucz BIR1 oraz zapytania do GUS/MS o licencje i hurtowy dostęp (czas oczekiwania); konsultacja prawnika w sprawie GUS/NBP/GPW/KRS i RODO.

P1 (MVP+1)
10. [P1, M] Automatyczny import BDL (API, klucz `X-ClientId`) + Eurostat SBS (SDMX/JSON-stat) z własnymi snapshotami vintage.
11. [P1, M] Reguły wyboru wartości wiodącej (`lead_rule`/`lead_observation`) + UI rozbieżności źródeł.
12. [P1, M] Odznaki statusu + karta „Skąd ta liczba" + zakresy dla szacunków (UX 1–3).
13. [P1, L] Model podmiotów: `entity`, identyfikatory, `entity_relation` (grupy kapitałowe), CR5 liczony na poziomie grup.
14. [P1, M] Metoda szacowania przychodów firm prywatnych (zatrudnienie × przychód/pracownika wg działu i wielkości) z przedziałami i kontrolą spójności z rynkiem.
15. [P1, M] Pipeline AI-ekstrakcji z cytatami (Citations), walidacją deterministyczną, kolejką `review_task`, golden set.
16. [P1, S] Wygaszanie (TTL) i kontrola link-rot (cron tygodniowy) + `observation_review`.
17. [P1, M] Warstwa tematyczna (hierarchia THEMATIC) z `coverage` kodów PKD i definicją zakresu.

P2 (później)
18. [P2, L] Parser ESEF/iXBRL dla spółek giełdowych (po licencji GPW/źródłach IR); wnioski o hurtowy dostęp do RDF lub licencjonowany dostawca.
19. [P2, M] CEIDG (agregaty JDG per PKD) po opinii prawnej o RODO; UOKiK koncentracje; regulatorzy sektorowi.
20. [P2, M] Wersje/„as-of" w UI (eksport z numerem wersji bazy, jak ALFRED), automatyczne stopki atrybucji, publiczna strona „Metodologia i źródła".

---

## 9. LISTA OTWARTYCH PYTAŃ DO WERYFIKACJI (nie zgadywać)

1. Które tabele GUS (wyniki finansowe, działalność przedsiębiorstw) mają przekrój działów PKD i w której wersji PKD są za 2025/2026? [?]
2. Dokładna lista sekcji PKD 2025 (litery po J), które działy PKD 2007 zniknęły (88→87) — z załącznika do rozp. Dz.U. 2024 poz. 1936. [?]
3. Rozbieżność liczby podklas (728 vs 727; 656 vs 654) — sprawdzić w załączniku. [?]
4. Status projektu UD12 (automatyczna reklasyfikacja od 1.01.2027) oraz czy termin 31.12.2026 jest ostateczny. [?]
5. Oficjalna dokumentacja KRS Open API (limity, zakres, anonimizacja) — strona prs.ms.gov.pl/krs/openApi nie dała treści. [?]
6. Czy MS planuje otwarty dostęp/API do RDF (po 22.02.2026) i na jakich zasadach. [?]
7. Licencje: dane.gov.pl API, CEIDG, NBP, GUS DBW. [?]
8. Termin pierwszych danych Eurostat SBS w NACE Rev. 2.1 (rok referencyjny 2025 — publikacja). [?]
9. Warunki ponownego wykorzystania raportów w systemie „GPW Data" po 20.11.2025 oraz ESPI KNF. [?]
10. Wiarygodne metody ukrywania komórek w tabelach GUS (progi dominacji) — dokument metodologiczny GUS. [?]

---

## 10. ŹRÓDŁA (URL)

- PKD 2025 (GUS BIP): https://bip.stat.gov.pl/dzialalnosc-statystyki-publicznej/rejestr-regon/pkd-2025
- Rozporządzenie PKD 2025 (Dz.U. 2024 poz. 1936): https://eli.gov.pl/api/acts/DU/2024/1936/text.html
- Klasyfikacja PKD 2025 (PDF): https://klasyfikacje.stat.gov.pl/static/pkd_25/pdf/KlasyfikacjaPKD2025.pdf
- Prezentacja GUS (struktura PKD 2025): https://redakcja.parp.gov.pl/storage/event_materials/3498/pdf/Ireneusz Budzyński GUS_02.12.24.pdf
- Eurostat NACE transition: https://ec.europa.eu/eurostat/web/nace/transition ; overview: https://ec.europa.eu/eurostat/web/nace/overview
- Rozp. delegowane (UE) 2023/137: https://eur-lex.europa.eu/eli/reg_del/2023/137 ; wyk. 2024/1840: https://eur-lex.europa.eu/eli/reg_impl/2024/1840/oj
- BDL API: https://api.stat.gov.pl/Home/BdlApi?lang=en ; opis metod: https://api.stat.gov.pl/Content/files/bdl/Opis_metod_API_BDL_v1.pdf
- DBW API: https://api.stat.gov.pl/Home/DBWApi?lang=en ; SDP API: https://stat.gov.pl/aktualnosci/api-do-skladnicy-danych-publikacyjnych-sdp,550,1.html
- REGON API (BIR1): https://api.stat.gov.pl/Home/RegonApi?lang=en
- GUS prawa autorskie: https://stat.gov.pl/copyright
- GUS wyniki finansowe: https://stat.gov.pl/obszary-tematyczne/podmioty-gospodarcze-wyniki-finansowe/
- Eurostat API: https://ec.europa.eu/eurostat/en/web/user-guides/data-browser/api-data-access/api-introduction ; copyright: https://ec.europa.eu/eurostat/en/help/copyright-notice
- Eurostat SBS metadata: https://ec.europa.eu/eurostat/cache/metadata/en/sbs_esms.htm
- RDF/eKRS (MS): https://www.gov.pl/web/sprawiedliwosc/bezplatne-wyszukanie-i-pobranie-dokumentu-finansowego-podmiotu-wpisanego-do-rejestru-przedsiebiorcow-krajowego-rejestru-sadowego ; nowy RDF: https://www.pit.pl/aktualnosci/nowy-system-rdf-ale-zasady-skladania-dokumentow-finansowych-do-krs-bez-zmian
- KRS Open API (wtórnie): https://apify.com/bovi/poland-company-registry.md ; https://dev.to/openregistry/poland-krs-post-ekrs-2024-reality-api-guide-46df
- Ustawa o otwartych danych: https://eli.gov.pl/api/acts/DU/2021/1641/text.html ; https://www.gov.pl/web/cyfryzacja/dane-bardziej-otwarte
- Ustawa o statystyce publicznej: https://eli.gov.pl/eli/DU/2023/773/ogl/pol/pdf
- NBP API: https://api.nbp.pl/en.html
- GPW umowa licencyjna dane rynkowe: https://www.gpw.pl/pub/GPW/files/PDF/dane_rynkowe/Umowa_Licencyjna_Dane_Rynkowe_zalaczniki_1.10.2026.pdf ; regulamin usług informacyjnych 2025: https://www.gpw.pl/pub/GPW/files/PDF/cennik/Regulamin_swiadczenia_uslug_info_2025.pdf
- Wdrożenie DSM/TDM w Polsce: https://cm.twobirds.com/en/insights/2024/poland/the-dsm-directive-finally-implemented
- Anthropic Citations: https://platform.claude.com/docs/en/build-with-claude/citations
- ALFRED (vintage): https://alfred.stlouisfed.org/ ; OWID how-to-use: https://ourworldindata.org/about/how-to-use-our-world-in-data
