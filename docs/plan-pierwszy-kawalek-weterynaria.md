# Plan pierwszego pionowego kawałka: weterynaria (PKD 75)

Status: propozycja do akceptacji. Powstała 2026-12-01 na podstawie `docs/research/R3-dane-zrodla-model.md`. Wszystko oznaczone [?] jest niepotwierdzone i trzeba to sprawdzić przed startem.

## 1. Cel i kryterium "gotowe"
Jeden rynek (weterynaria, dział 75 w PKD 2007) działa od źródła do profilu, na prawdziwych danych, w prawdziwej bazie, z prawdziwym zapisem zmian.

Gotowe, gdy:
- Profil rynku nie zawiera liczb demonstracyjnych. Każda liczba ma źródło, link, okres, definicję i status dowodu.
- Brakującej wartości aplikacja nie zgaduje (n/d + co uzupełnić).
- Analityk może dodać obserwację i firmę w tabeli wprowadzania, a profil się przelicza.
- Ocena atrakcyjności i struktura rynku (CR5) liczą się z bazy, a nie z danych w kodzie.
- Jeden człowiek poza Tobą przeszedł ścieżkę "wybierz rynek, sprawdź konkurencję, sprawdź źródło" i rozumie wynik.

Poza zakresem: pozostałe 87 działów, monitoring, alerty, eksport, płatności, konta zespołowe.

## 2. Model danych (tydzień 1, najpierw)
Źródło szczegółów: R3 sekcje 3 i 4. Minimum do zbudowania:

| Tabela | Po co | Uwaga |
|---|---|---|
| `segment` | węzeł hierarchii z własnym stałym ID | **ID nie jest kodem PKD** |
| `classification`, `segment_code_binding` | kody PKD 2007 i 2025 przypięte do węzła z wersją i okresem ważności | mapowanie 1:n nie jest rozbijane po cichu |
| `metric` | słownik metryk z definicją (wartość rynku, marża EBITDA, liczba podmiotów...) | definicję wartości rynku ustala właściciel |
| `source_document` | dokument, link, data publikacji, wersja klasyfikacji | |
| `observation` | tylko dopisywanie: wartość, okres, data publikacji, data wpisu, status, lokalizacja w dokumencie | wiele źródeł dla jednej metryki zostaje |
| `observation_lineage` | z czego policzono wartość pochodną | status = najsłabszy wejściowy |
| `company`, `company_observation` | firmy i ich przychody | |
| `user_edit_log` | kto, co, kiedy zmienił | |

Reguły z makiety, które przechodzą do bazy bez zmian:
- Statusy: AI niezweryfikowane, Szacunek, Zweryfikowane (+ Obliczone, Prognoza w UI).
- "Zweryfikowane" wymaga poprawnego linku i miejsca w dokumencie (twardy warunek w bazie, nie tylko w UI).
- Pochodne dziedziczą najsłabszy status; brak oceny, gdy brakuje czynnika.

Decyzje potrzebne przed kodem (właściciel):
1. Definicja "wartości rynku": przychody działu z GUS (propozycja R3), czy przychody wąsko liczonej usługi? Ceny bieżące czy stałe?
2. Aktywna klasyfikacja w widoku: PKD 2025 (propozycja) z PKD 2007 w tle.
3. Zakres stosu: patrz sekcja 6.

## 3. Dane dla weterynarii (tydzień 1–2)
Kolejność importu (zgodna z R3 sekcja 7), zawężona do jednego działu:

| # | Dane | Źródło | Tryb | Ryzyko |
|---|---|---|---|---|
| 1 | Dział 75 w PKD 2007 i odpowiednik w PKD 2025 + klucz przejścia | GUS (klasyfikacje, klucz powiązań) | ręcznie raz | 1:n? sprawdzić, czy 75.00.Z zostało rozbite [?] |
| 2 | Przychody i wynik (rentowność) działu 75, lata 2020–2024 | GUS "Działalność przedsiębiorstw niefinansowych", "Wyniki finansowe" | XLSX/SDP, ręcznie z linkiem do tabeli | czy dział 75 ma wartości, czy "x" (tajemnica statystyczna) [?]; próg 10+ lub 50+ zatrudnionych zmienia szereg |
| 3 | Liczba podmiotów, zatrudnienie, wynagrodzenia | BDL API (CC BY 4.0) | automatycznie | wersja PKD zmiennej [?] |
| 4 | CPI do deflacji | BDL | automatycznie | |
| 5 | Benchmark UE: obrót, wartość dodana, zatrudnienie | Eurostat SBS (geo=PL, EU27) | API bez klucza, snapshot po każdym pobraniu | NACE 2, a nie 2.1 [?]; wymaga atrybucji |
| 6 | Top firmy: przychody i liderzy | sprawozdania roczne spółek (ręcznie, link + strona) | analityk | lista firm do ustalenia; nie scrapować RDF/KRS |
| 7 | Reszta firm | szacunek: zatrudnienie × przychód na pracownika, z przedziałem | półautomatycznie | oznaczone jako Szacunek |

Co dziś w makiecie jest demonstracyjne i wypadnie: wszystkie wartości M75, firmy (m.in. "VetGroup"), "Raport branżowy X (demo)", drugie źródło 9,6 mld zł.

Pytania do rozstrzygnięcia na danych (nie zgadywać): ile z 4 czynników oceny atrakcyjności da się wypełnić z GUS/Eurostat, a ile zostanie "n/d" (bariery wejścia są dziś oceną ręczną bez źródła).

## 4. Równolegle, bez kodu (zacząć od razu)
- Pismo do GUS o potwierdzenie użycia komercyjnego (strona praw autorskich GUS wymaga tylko wskazania źródła i nie podaje licencji).
- Klucz BIR1 (REGON): wniosek mailowy, trwa.
- Wniosek o ponowne wykorzystanie sprawozdań (MS/RDF), jeśli będzie potrzebny hurtowy dostęp. Do tego czasu tylko ręczne wpisy z linkiem.
- Prawnik: RODO listy zapisów, VAT i forma sprzedaży (firmy vs konsumenci), reklama porównawcza na landingu (R2 sekcja 1.9).
- Zapis na listę oczekujących z prawdziwym e-mailem (dziś atrapa) i jedno pytanie cenowe po zapisie. Test popytu niezależny od backendu.

## 5. Kolejność pracy
1. Tydzień 1: schemat bazy + decyzje z sekcji 2 + import klasyfikacji (kroki 1 i 4 z sekcji 3) + zapis na listę.
2. Tydzień 1–2: import GUS (krok 2) i BDL (krok 3), ręczne top firmy (krok 6).
3. Tydzień 2–3: minimalne API (odczyt rynku, zapis obserwacji, kolejka weryfikacji) i podpięcie istniejących ekranów (Profil rynku, Źródła, Wprowadzanie) do API zamiast `localStorage`.
4. Tydzień 3: test z jedną osobą z zewnątrz, lista braków, decyzja: rozszerzać na kolejne działy czy poprawiać jakość danych.

Szacunki czasu są orientacyjne i zależą od tego, czy dział 75 ma jawne wartości w GUS. To najważniejsza niewiadoma: jeśli wartości są ukryte, profil weterynarii oprze się na szacunkach i trzeba to uczciwie pokazać.

## 6. Stos (decyzja minimalna)
Postgres jako baza. Framework dowolny, wybór nie jest teraz krytyczny. Ważne wymagania: logowanie zmian, dopisywanie zamiast nadpisywania obserwacji, import skryptami z zapisem wersji pobranego dokumentu.

## 7. Ryzyka (skrót)
- GUS ukrywa wartości (tajemnica statystyczna) lub podaje inną wersję PKD niż zakładamy.
- Licencja GUS na użycie komercyjne niepotwierdzona na piśmie.
- Koszt ciągły pracy analityka na każdy kolejny rynek: policzyć godziny na rynek przed obietnicą "mapy wszystkich branż".
- Zapis zbyt wcześnie szerokiego modelu "na zapas": wystarczy to, co wymienia sekcja 2.
- Brak potwierdzonego popytu: makieta oceniona przez Ciebie to nie test rynkowy.
