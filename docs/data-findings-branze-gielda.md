# Branże spółek publicznych (ESEF): co faktycznie pobrano

Stan na 2026-12-01. Wszystkie liczby pochodzą z uruchomienia `node src/enrich/run.js` (backend). Surowe odpowiedzi są w `backend/data/raw/{gleif,krs,enrich}/`. Nic z pamięci.

## Łańcuch i wynik
1. **Lista emitentów:** filings.xbrl.org (publiczny rejestr sprawozdań ESEF), filtr kraj = PL: **326 podmiotów z LEI**.
2. **LEI -> KRS:** GLEIF API (CC0). Polski KRS rozpoznany po `registeredAt = RA000484`: **314 z 326**. 12 spółek ma inny rejestr w GLEIF (RA000432, RA000463, RA000602, RA000654, RA000161...), czyli to zwykle podmioty zagraniczne z polskim sprawozdaniem. Nie przypisano im KRS.
3. **KRS -> PKD:** KRS Open API (Ministerstwo Sprawiedliwości), bez klucza, 1 zapytanie na sekundę, zapis surowej odpowiedzi. Dostępne z tej sesji, odpowiedź HTTP 200. **305 z 314** ma przedmiot działalności. 9 zwraca HTTP 204 (brak aktualnego odpisu w rejestrze przedsiębiorców), np. KRS 0000106150 i 0000057567. Dane osób (organy, wspólnicy) są pomijane.
4. **Segment:** przypisano **0** firm. Powód poniżej.

Uwaga o warunkach użycia: nie znalazłem oficjalnych warunków KRS Open API (robots.txt zwraca pusty wynik, dokumentacji nie czytałem). Zachowano limit 1 zapytania na sekundę i cache. Użycie komercyjne wymaga potwierdzenia [prawnik].

## Dlaczego brak przypisania do segmentów
Segmenty w szkielecie mają kody **PKD 2007**. KRS nie podaje wersji klasyfikacji. Wersję da się ustalić tylko pewnie dla wpisów niezmienianych od przed 2025-01-01, a **żaden z 300 wpisów** (z kodem głównym) nie spełnia tego warunku (wszystkie zmieniane w 2026). Wersja jest więc oznaczona `PKD?` i segmentu nie przypisujemy zgodnie z regułą.
Obserwacja: w danych są kody, których — według mojej wiedzy — nie ma w PKD 2007, np. 62.10.A, 62.10.B, 62.20.A, 62.20.B (PKD 2007 ma 62.01.Z, 62.02.Z, 62.03.Z, 62.09.Z). To sugeruje, że część wpisów już jest w PKD 2025. Nie zweryfikowałem tego z oficjalną tabelą.

## Rozkład wg działu (pierwsze dwie cyfry głównego kodu PKD, wersja niepewna)
Liczba spółek (300 z kodem głównym, 53 działy). Nazwa działu wg szkieletu PKD 2007, więc pole orientacyjne.

| Dział | Spółek | Nazwa w szkielecie |
|---|---|---|
| 64 | 41 | Finansowa działalność usługowa |
| 70 | 31 | Firmy centralne i doradztwo w zarządzaniu |
| 62 | 25 | Oprogramowanie i doradztwo informatyczne |
| 46 | 23 | Handel hurtowy |
| 41 | 14 | Roboty budowlane: wznoszenie budynków |
| 47 | 12 | Handel detaliczny |
| 58 | 10 | Działalność wydawnicza |
| 68 | 10 | Obsługa rynku nieruchomości |
| 20 | 9 | Produkcja chemikaliów i wyrobów chemicznych |
| 42 | 9 | Roboty inżynierii lądowej i wodnej |
| 25 | 8 | Produkcja metalowych wyrobów gotowych |
| 28 | 7 | Produkcja maszyn i urządzeń |
| 72 | 7 | Badania naukowe i prace rozwojowe |
| 10 | 6 | Produkcja artykułów spożywczych |
| 27 | 6 | Produkcja urządzeń elektrycznych |

Dział 70 (holdingi) i 64 (finanse) obejmują wiele spółek, które są podmiotami holdingowymi lub finansowymi, a nie liderami rynku w sensie klienta. Wpisany kod główny nie zawsze odpowiada faktycznej działalności.

## Rynki, które nas interesują
- **Weterynaria (dział 75):** **0 spółek** publicznych z głównym kodem 75. Dla żadnej spółki z ESEF kod 75 nie jest też kodem dodatkowym. Wniosek: liderów weterynarii nie da się zbudować z danych giełdowych.
- **Fitness (93.13.Z):** 1 spółka z tym kodem jako **dodatkowym** (BENEFIT SYSTEMS, główny 93.11.Z, wpis z 2026-11-24). Jedna spółka nie daje CR5.
- **Oprogramowanie (dział 62):** **25 spółek** z głównym kodem 62 (m.in. Asseco Poland, CD Projekt, Text, Vercom, Brand24, Sygnity, LSI Software, Wasko, Comp, Atende, Datawalk, Passus). To jedyny z trzech rynków, gdzie giełda daje sensowną próbkę liderów.

## Ograniczenia
- 326 to emitenci z raportami ESEF w filings.xbrl.org. Nie jest to pełna lista GPW ani NewConnect, więc nie obejmuje spółek bez wgranych tam raportów.
- Kod główny z KRS to deklaracja formalna, nie opis faktycznej działalności.
- Brak przychodów: ten krok ustala tylko branże. Przychody i wyniki z plików ESEF (xBRL-JSON w filings.xbrl.org) wczytuje osobny krok.
- Rozkład działów liczony ze wszystkich 300 firm bez rozróżnienia wersji PKD. Różnice między wersjami dotyczą głównie sekcji J, więc liczby dla działu 62 mogą się przesunąć po ustaleniu wersji.
