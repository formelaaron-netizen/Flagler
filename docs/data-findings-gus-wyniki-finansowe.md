# Wyniki finansowe branż z GUS (BDL P2695): ustalenia

Stan na 2026-12-02. Importer: `backend/src/importers/gus_fin.js` (`npm run import -- --only gus_fin`).

## Co to jest
- Temat BDL **P2695 „Wyniki finansowe wg sekcji PKD 2007”**, dane roczne (zmienne z `n1 = "rok"`), kwoty w tys. zł (zapisujemy w mln zł).
- Zakres: przedsiębiorstwa niefinansowe w badaniu F-01/I-01, ok. 17 tys. firm, zasadniczo z 50+ pracującymi.
  Liczba firm w badaniu jest zapisana jako `gus_fin_firms`, więc zakres da się sprawdzić w danych.
- Poziom: **tylko sekcje PKD** (16 sekcji z danymi). Działy dziedziczą wartość sekcji w API z etykietą „dotyczy agregatu”.
  Brak danych dla sekcji A, K, O (poza badaniem).
- Status `ok`: liczba w PLN wprost ze źródła, link do zmiennej BDL i lokalizator (numer zmiennej, rok).

## Zaimportowane wskaźniki (2016–2025, 1280 obserwacji)
rentowność obrotu netto i brutto, odsetek firm z zyskiem netto, płynność I stopnia, przychody ogółem,
przychody netto ze sprzedaży, wynik finansowy netto, liczba firm w badaniu.

## Kontrola sensowności
- Przetwórstwo przemysłowe 2024: przychody netto firm 50+ = 1923 mld zł wobec 2259 mld zł obrotu wszystkich firm (Eurostat SBS). Proporcja ok. 85%, spójna z dominacją dużych firm w przemyśle.
- Handel 2024: 1516 mld zł wobec 2786 mld zł (ok. 54%; handel jest bardziej rozdrobniony).

## Czego te dane NIE zastępują
- Nie są wartością rynku: pomijają firmy poniżej 50 pracujących. Wartość rynku nadal pochodzi z Eurostat SBS
  (status „Szacunek” z powodu przeliczenia EUR na PLN).
- Nie ma ich dla działów i nisz.
- Obrotu działów PKD w PLN dla wszystkich firm BDL nie publikuje (sprawdzone wyszukiwaniem zmiennych 2026-12-02;
  temat P2304 to PKD 2004 do 2008). Źródłem pozostaje publikacja GUS „Działalność przedsiębiorstw niefinansowych” (XLSX, do importu ręcznego).

## Uwaga techniczna
`/data/by-unit/{id}?var-id=...` bez `page-size=100` zwraca tylko 10 pierwszych zmiennych. Importer pobiera w paczkach po 40.
Rok bieżący bywa niepełny: zapisujemy lata do roku poprzedniego (`lastYear`).
