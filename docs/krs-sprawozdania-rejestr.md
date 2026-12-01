# Rejestr złożonych sprawozdań z KRS, synchronizacja przez Biuletyn i status VAT

Stan na 2026-12-01. Wszystko z oficjalnego, otwartego KRS Open API Ministerstwa Sprawiedliwości (podstawa wg dokumentacji:
art. 4b ust. 2 ustawy o KRS w zw. z art. 24 ust. 1 ustawy o otwartych danych). Dane osobowe (organy, wspólnicy) nie są zapisywane.
Tempo: max 1 zapytanie na sekundę, cache surowych odpowiedzi w `backend/data/raw/krs*/`. Nie dotykamy `rdf-przegladarka` ani
`wyszukiwarka-krs` (odpowiadają 403).

## Czego rejestr jest, a czego nie
Odpis aktualny zawiera w dziale 3 **wzmianki o złożonych dokumentach**: rok (okres) i datę złożenia sprawozdania finansowego,
opinii biegłego, uchwały zatwierdzającej i sprawozdania z działalności. **Nie zawiera treści sprawozdań** (przychodów, wyniku,
aktywów). Rejestr mówi więc, *które* sprawozdania istnieją i kiedy, a liczby wymagają osobnej drogi
(wniosek do MS, pośrednik, ręczne pobranie wgrane przez `src/ingest`).

## Wyniki (305 spółek publicznych z odpisem w cache)
Tabela `company_filing` (24 345 wzmianek; z czego ok. 6 200 to sprawozdania finansowe), idempotentna.
Sprawozdania finansowe wg roku końca okresu: 2019: 297, 2020: 297, 2021: 298, 2022: 299, 2023: 300, 2024: 300, 2025: 293 spółek
(2025 złożone w 2026 r.). Rozkład liczby lat 2019-2025 złożonych na spółkę: 7 lat: 278, 6 lat: 15, 5: 4, 4: 4, 3: 4.
Luki (spółka ma sprawozdanie za rok późniejszy, brak za wcześniejszy) wypisuje `report()`. 256 wzmianek ma okres, którego
nie dało się sparsować (zapisane z pustym okresem).
Dla 9 z 314 spółek z KRS brak odpisu w cache (HTTP 204, brak aktualnego odpisu w rejestrze przedsiębiorców).

## Biuletyn (synchronizacja przyrostowa)
Potwierdzone na żywo: `GET https://api-krs.ms.gov.pl/api/Krs/Biuletyn/2026-11-30` (format RRRR-MM-DD, dzień późniejszy niż
2021-12-08) zwraca tablicę numerów KRS ze zmianą tego dnia (bez zer wiodących, z powtórzeniami): 3 875 numerów za 2026-11-30,
w tym 4 z naszej bazy; za 2026-12-01: 3 317, w tym 1 nasz. Biuletyn godzinowy (wg dokumentacji):
`/api/Krs/BiuletynGodzinowy/{dzień}?godzinaOd=GG&godzinaDo=GG`; zaimplementowany `listHourly`, nietestowany na żywo.
`syncRange` odświeża tylko spółki z bazy i zapisuje ostatni dzień w `sync_state` (`biuletyn_last`).

## Biała lista VAT (MF)
`wl-api.mf.gov.pl` zwróciło stronę ochronną Incapsula (HTML zamiast JSON) dla zapytania z tej sesji. Zgodnie z zasadą nie
obchodzimy zabezpieczeń: `vat.js` wykrywa taką odpowiedź, zatrzymuje się i nie zapisuje nic. Kod i testy (bez sieci) są
gotowe: zapisuje tylko status VAT, datę rejestracji i nazwę, nigdy rachunków. Do uruchomienia z innego środowiska/klucza
dostępu albo po ustaleniu zasad dostępu z MF.

## Uruchomienie (z `backend/`)
```bash
node src/enrich/filings.js            # import wzmianek z cache odpisów + raport luk
node src/enrich/filings.js --refresh  # ponowne pobranie odpisów (1/s)
node src/enrich/biuletyn.js           # przyrost od ostatniej daty (domyślnie ostatnie 3 dni)
node src/enrich/vat.js --limit 5      # status VAT (może być zablokowany przez ochronę serwera)
```

## Dalsze kroki
1. Rejestr plus Biuletyn pozwala codziennie wiedzieć, że spółka złożyła nowe sprawozdanie, i kolejkować je do pobrania/wgrania.
2. Odkrywanie firm w branży nadal wymaga źródła spoza KRS Open API (po numerze KRS, bez wyszukiwania po PKD): CEIDG, listy branżowe.
3. Treść sprawozdań: wniosek do MS o ponowne wykorzystanie, pośrednik lub wgrywanie (`src/ingest`).
