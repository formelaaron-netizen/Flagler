# R4. Audyt wewnętrzny makiety Flagler (2026-12-01)

Zakres: Main, Mapa, Porównanie, Okazje, Firma, Źródła, Wprowadzanie, Nauka, Lekcja, Treemap, LandingApp 1–3, flagler-db.js.
Metoda: lektura kodu i szablonów, uruchomienie logiki w Node na scenariuszach, kontrola spójności bazy (audit_db.js), pomiar wysokości (measure.js), skan kontrastu i linków. Nie renderowano w przeglądarce.
Waga: K = krytyczne, W = ważne, D = drobne. Koszt: S (do ok. godziny), M (kilka godzin), L (dzień i więcej).

---

## 1. Dziesięć najważniejszych problemów wartości dla klienta

1. **Brak „momentu wartości” w pierwszych 5 minutach.** Klient ląduje w Mapie: 21 sekcji PKD, z czego 18 ma wymyślone wartości o statusie „AI · niezweryfikowane”, a wzrost (CAGR) jest „n/d” we wszystkich 21. Pokazuje to największą słabość danych, a nie największą wartość produktu. Brak ekranu startowego, który prowadzi do 3 zbadanych rynków i mówi, co zrobić dalej. (K, M)
2. **Przycisk „Otwórz profil” zawsze otwiera ten sam rynek.** Mapa, Okazje i Porównanie linkują do `Main.dc.html`, który otwiera się na weterynarii. Klik na „Kluby fitness” pokazuje weterynarię. Nie ma wspólnego stanu „wybrany rynek”. (K, S)
3. **Profil rynku daje liczby, ale nie daje wniosku decyzyjnego.** Brakuje 2–3 zdań „co to znaczy dla Ciebie” u góry (rynek rozdrobniony, rośnie 7,2%, atrakcyjność 77/100, ale pewność danych 40/100, więc sprawdź 3 liczby) oraz paska „następne kroki” (porównaj, zobacz liderów, sprawdź źródła). (K, S)
4. **Obietnica zaufania do danych nie ma odzwierciedlenia w ekranie Źródła.** Ekran jest w całości statyczny (cztery wiersze z wymyślonymi nazwami), nie czyta bazy, a linki „Raport branżowy X (demo)” prowadzą do niego samego. Landing sprzedaje transparentność źródeł jako wyróżnik. W bazie 125 z 128 wartości ma status „AI”, 1 ma „Zweryfikowane”. (K, M)
5. **Obietnica „historia nie jest nadpisywana” jest nieprawdziwa w modelu.** Landing (część 2, „Dane, którym można ufać”) pisze „Nowa wartość nie kasuje starej”. Baza trzyma pojedyncze pola `v20`/`v25` na węźle, a tabela edycji nadpisuje wartość (jest tylko cofnięcie w sesji). (K dla spójności komunikacji, L dla modelu; krótkoterminowo zmienić tekst lub oznaczyć „Częściowo”)
6. **Żargon bez objaśnień.** CAGR, CR5, CR10, EBITDA, TAM, „status dowodu”, „pewność danych” występują na każdym ekranie bez podpowiedzi. Docelowy klient (właściciel MŚP) tego nie czyta. (W, S)
7. **Ranking porównania jest względny i bywa mylący.** Normalizacja min–max wśród wybranych pozycji: przy dwóch pozycjach zawsze wychodzi 0 i 100 (lub 50/50), niezależnie od realnej różnicy. Dodatkowo Mapa wstępnie zaznacza 3 pozycje do porównania, których klient nie wybrał. (W, S)
8. **Brak ścieżki od okazji do działania i brak eksportu.** Okazje to 3 stałe tezy ręczne, a nie wynik skanu bazy. Nie ma eksportu/udostępnienia profilu (PDF, link, CSV), listy „obserwowanych” ani zapisanych widoków. Bez tego klient nie ma jak „zabrać” wniosku do decyzji lub zarządu. (W, M–L)
9. **Hierarchia PKD jest obca dla klienta.** Weterynaria leży w „Działalność profesjonalna, naukowa i techniczna”. Wyszukiwanie „zdrowie” nie znajdzie jej. Grupy gospodarki pomagają, ale brakuje synonimów/tagów i warstwy tematycznej („Digital Health”, „karmy”). (W, M)
10. **Makieta i landing używają wewnętrznego żargonu i różnych nazw.** Landing: „W makiecie” przy funkcjach (wewnętrzne pojęcie), kurs jako „Market Mastery”; Nauka: „kurs Market Intelligence”. Landing przed treścią o wartości pokazuje wideo, którego nie ma. Cena „1 990 zł” występuje jako roczna Professional i jako start Enterprise. (W, S)

---

## 2. Audyt per ekran

### 2.1 Mapa rynków (Mapa.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| M1 | Domyślny widok to 21 wierszy z danymi „n/d” i bez profilu. Dodać u góry blok „Zbadane rynki” (karty 3 rynków z KPI i CTA „Otwórz profil”) i dopiero pod nim drzewo. | K | M |
| M2 | Link „Otwórz” zawsze prowadzi do Main na weterynarii (brak stanu wybranego rynku). | K | S |
| M3 | Wstępnie zaznaczony koszyk porównania (M75, R9313, s4) bez działania użytkownika. Start pusty; ewentualnie podpis „domyślny zestaw”. | W | S |
| M4 | Łańcuchy pojedynczego dziecka (M75 → M7500, identyczna nazwa i wartość 8,4) wymagają zbędnego kliknięcia. Zwijać automatycznie lub pokazywać jako jedną pozycję. | W | S |
| M5 | KPI „Wartość sekcji PKD (suma) 6 985 mld zł” opiera się na wymyślonych wartościach i pomija O/T/U. Zastąpić KPI zaufania: „Zbadane rynki 3”, „Firmy w bazie 16”, „Wartości zweryfikowane 1 z 46”. | W | S |
| M6 | Kolumna CAGR jest „n/d” we wszystkich sekcjach. Dodać objaśnienie przy nagłówku („tylko tam, gdzie mamy 2020 i 2025”). | D | S |
| M7 | Wyszukiwarka nie zna synonimów (zdrowie, zwierzęta, siłownia, IT). Dodać pole `aliases` w bazie i dopasowanie do aliasów. | W | S |
| M8 | Brak widocznego focusu na przyciskach `all:unset` (5 miejsc), nagłówki sortowania bez informacji o stanie dla czytników. Dodać `:focus-visible`, `aria-sort`. | W | S |
| M9 | Treemap koduje kolorem „ma profil”, ale różnica tylko kolorem. Dodać znacznik tekstowy „profil” na kafelku. | D | S |
| M10 | Tryb „Wszystkie poziomy naraz” pokazuje tylko 40 pozycji bez stronicowania. Dodać „Pokaż więcej”. | D | S |

### 2.2 Profil rynku (Main.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| P1 | Brak karty „Wniosek decyzyjny” (2–3 zdania wyliczone z danych) i „Następne kroki” z linkami z kontekstem (Porównaj z…, Liderzy, Źródła). | K | S |
| P2 | Stan „wybrany rynek” nie jest odczytywany z zewnątrz (zawsze M75). Wczytać `FlaglerDB.getSelected()`. | K | S |
| P3 | Interpolowane słupki 2021–24 mają etykiety liczbowe jak dane (6,4; 6,8…). Dopisać „~” i podpis „interpolacja”. | W | S |
| P4 | Ocena atrakcyjności zawiera czynnik „Bariery wejścia (ręcznie)” bez statusu i źródła (20% wagi), a „pewność danych” go ignoruje. Dodać status/źródło dla barier albo wyłączyć z oceny. | W | M |
| P5 | Pewność danych 40/100 jest nieprzejrzysta (średnia z punktów statusów). Dodać rozwijany rozkład „z czego wynika”. | W | S |
| P6 | KPI „Koncentracja (CR5)” bez wyjaśnienia i bez benchmarku. Dodać tooltip i słowny opis. | W | S |
| P7 | Zakładka „Łańcuch wartości” istnieje tylko dla M75, dla pozostałych „Brak mapy”. Dodać wezwanie do działania („Dodaj w tabeli”) lub ukryć zakładkę. | D | S |
| P8 | Lider inny niż VetGroup nie jest klikalny (brak profilu firmy). | W | M |
| P9 | Brak eksportu/udostępnienia („Pobierz PDF/CSV”, „Kopiuj link”). | W | M |

### 2.3 Liderzy (zakładka w Main)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| L1 | Tylko VetGroup ma link do profilu firmy. Dodać profil dla każdej firmy (parametr z bazy). | W | M |
| L2 | Lista pokrywa 21% rynku (CR10) bez komunikatu „nie widzimy 79% rynku”. Dodać wskaźnik pokrycia listy i ostrzeżenie przy interpretacji CR. | W | S |
| L3 | Sortowanie według wzrostu nie zmienia kolumny „#”, co myli (numer wg przychodów). Podpisać „# wg przychodów”. | D | S |
| L4 | Segment „Diagnostyka” ma 1 firmę, więc struktura „Brak danych”. Dobrze, ale dodać CTA „Dodaj firmy”. | D | S |

### 2.4 Porównanie (Porownanie.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| C1 | Wysokość artboardu w indeksie 1700 px, treść ok. 2890 px, więc dół (kryteria, ranking) jest ucięty. | K | S |
| C2 | Ranking min–max dla 2 pozycji daje 0/100. Pokazywać też wynik absolutny (atrakcyjność) i etykietę „względny”. Przy 2 pozycjach ukryć słupki 0–100. | W | S |
| C3 | Wiele danych „n/d” bez ścieżki naprawy. Dodać przy każdym „n/d” link „Uzupełnij” do właściwego wiersza tabeli (z parametrem). | W | M |
| C4 | Brak zapisu zestawu porównania i udostępnienia (link/eksport). | W | M |
| C5 | Wagi domyślne (30/50/40/40/30/30) nie sumują się do czegoś czytelnego; pokazać udział procentowy wag. | D | S |
| C6 | Przy prostym przypadku (2 rynki) ekran jest przeładowany (tabela 11 metryk, ostrzeżenia, kryteria, ranking). Zacząć od wersji „podstawowej”, a kryteria schować w rozwijanej sekcji. | W | M |

### 2.5 Okazje (Okazje.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| O1 | Trzy stałe tezy ręczne; ekran nie „znajduje” okazji. Dodać „Radar rynków”: ranking wszystkich węzłów z kompletem danych oraz lista „rynki do ocenienia po uzupełnieniu danych” (n z brakami). | W | M |
| O2 | Index h = 1060 px, treść 1228 px (ucięcie). | W | S |
| O3 | Brak przycisku „Porównaj z…”, „Otwórz profil” tylko dla M75/R9313/s4 z domyślnym rynkiem w Main. | W | S |
| O4 | Teza HR: „Wynik niepoliczony” jest poprawny, ale brak następnego kroku („Dodaj 5 firm i marżę EBITDA”). Wyliczyć listę brakujących pól z linkiem do tabeli. | W | S |

### 2.6 Profil firmy (Firma.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| F1 | Ekran jest na sztywno VetGroup/M75; historia przychodów 2021–24 wpisana w kod (210/260/330/410), tabela modelu biznesowego statyczna. | W | M |
| F2 | Index h = 1300, treść 1535 px (ucięcie). | W | S |
| F3 | Przychód na klinikę: 500 mln zł / 48 klinik = 10,4 mln zł, a w lekcji średnia rynku to 2,0 mln zł (5,2 razy). Spójność danych demo. | W | S |
| F4 | Brak przejścia z firmy do rynku w drugą stronę (rywale są nieklikalni). | D | S |

### 2.7 Źródła (Zrodla.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| Z1 | Ekran w całości statyczny, nie czyta bazy; linki w tabeli prowadzą do samego siebie. | K | M |
| Z2 | Brak rejestru wszystkich obserwacji (filtr po statusie, rynku, braku linku) i kolejki „do weryfikacji” z licznikami (125 z 128 wartości to „AI”). | K | M |
| Z3 | Rozbieżność 8,4 vs 9,6 mld zł jest tylko tutaj. Profil rynku nie sygnalizuje, że istnieje druga wartość (brak „wartości wiodącej”). | W | M |
| Z4 | Brak informacji o dacie pobrania i wersji danych. | D | S |

### 2.8 Wprowadzanie danych (Wprowadzanie.dc.html)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| W1 | Ekran administracyjny w nawigacji obok ekranów klienta („Dane”). Klient Professional nie powinien go widzieć jako głównej funkcji. Przenieść do grupy „Administracja”/oznaczyć „Tylko dla zespołu”. | W | S |
| W2 | Hardkodowane lata 2020/2025 w kolumnach; brak serii czasowych, więc CAGR zawsze 5-letni. (model, patrz sekcja 3) | W | L |
| W3 | `hyp`, `chain`, `bar` istnieją w bazie, ale nie ma ich w tabeli (nie da się edytować łańcucha wartości ani hipotez). | W | M |
| W4 | Brak trwałej historii zmian (tylko cofnij). | W | L |
| W5 | Pole „Profil gotowy” jest ręcznym przełącznikiem, nie wynika z kompletności danych. Pokazać „kompletność profilu” (np. 5/8 pól). | D | S |

### 2.9 Nauka i Lekcja
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| N1 | Nazwa kursu „Market Intelligence” (Nauka) vs „Market Mastery” (landingi). Ujednolicić. | W | S |
| N2 | 7 z 8 modułów „W przygotowaniu”, więc ekran wygląda na pusty. Pokazać mapę ścieżki („Kolejność nauki”) i stan „odblokowane/zablokowane”. | D | S |
| N3 | Lekcja ma statyczne liczby (8,4 mld, 4 200 × 2,0 mln). Powinna czytać wartość z bazy i linkować do rynku ze stanem wybranym. | W | S |
| N4 | Dla klienta bez kursu Nauka pojawia się w głównej nawigacji. Pokazać jako sekcję z blokadą (zachęta zakupowa) albo ukryć. | D | S |

### 2.10 Landingi (LandingApp 1–3)
| # | Usterka / ulepszenie | Waga | Koszt |
|---|---|---|---|
| LA1 | Znaczniki „W makiecie” to język wewnętrzny. Dla odwiedzającego: „Prototyp” / „Planowane”. | W | S |
| LA2 | Hero nie ma drugiego CTA „Wypróbuj demo” (prototyp jest klikalny: link do Mapy w trybie Play). Największy brakujący dowód wartości. | K | S |
| LA3 | Blok wideo (nieistniejące) stoi przed sekcją wartości. Przenieść pod „Co możesz zrobić” albo ukryć do czasu nagrania. | W | S |
| LA4 | H1 jest ogólny (trzy czasowniki). Wyróżnik to dowód przy liczbie; prowadzić nim („Dane o rynkach, które pokazują, skąd się wzięły”). | W | S |
| LA5 | Cennik: „1 990 zł” jest jednocześnie roczną ceną Professional i startem Enterprise. Uporządkować kotwiczenie (np. pokazać roczną jako „ekwiwalent 166 zł/mies.” i Enterprise jako „Skontaktuj się”). | W | S |
| LA6 | „Nowa wartość nie kasuje starej” (część 2) niezgodne z modelem. Zmienić na „Częściowo” lub zmienić model. | W | S |
| LA7 | Nawigacja między częściami to pliki, a nie kotwice, więc w widoku tablicy menu „Cennik/FAQ” przełącza artboardy. Dodać na początku każdej części linijkę „Część 2 z 3”. | D | S |
| LA8 | Etykiety „Explorer 0 zł na stałe, bez karty” przy wszystkich funkcjach „W przygotowaniu” to obietnica bez pokrycia; zostawić, ale dodać „planowane” w nagłówku planu. | W | S |

---

## 3. Dane i logika: usterki systemowe

**Model danych (flagler-db.js, schema v3):**
- Wartości to pola na węźle (`v20`, `v25`, `eb`, `fcg`, `bar`), a nie obserwacje. Konsekwencje: sztywne lata 2020/2025, brak wielu źródeł dla jednej metryki, brak historii, brak okresu i definicji przy liczbie. Docelowo tabela `observations` (węzeł, metryka, wartość, jednostka, okres, geografia, definicja, źródło, status, data publikacji, data wpisu) i widok „wartość wiodąca”.
- Firmy: `rev` to mapa węzeł → tekst; `g`, `status`, `link` są na poziomie firmy, więc wspólne dla wszystkich rynków firmy. Brak roku przychodu, grup kapitałowych, identyfikatorów (KRS/NIP).
- Brak relacji wiele-do-wielu i warstwy tematycznej; grupa gospodarki liczona z litery sekcji.
- Duplikat M75/M7500 (dział i klasa o tej samej nazwie i wartości 8,4).
- Pokrycie dzieci: M7500 → segmenty 100%, ale vd → nisze 24%, J6201 → segmenty 8%. Interfejs nie pokazuje pokrycia, więc suma w górę wygląda jak komplet.
- Statusy: 125 węzłów „AI”, 2 „Szacunek”, 1 „Zweryfikowane”. Produkt „zaufania do danych” w makiecie pokazuje głównie brak zaufania. Potrzebna widoczna ścieżka „jak z AI zrobić Zweryfikowane” (kolejka weryfikacji).
- Brak waluty i obszaru geograficznego jako pól (na sztywno PL i mld zł).

**Obliczenia:**
- Ocena atrakcyjności: czynniki to przeliczenia o progach arbitralnych (CAGR × 12, CR5 do 60%, EBITDA do 25%), jeden czynnik ręczny (bariery). Wzór jest jawny (dobrze), ale progi nie są edytowalne i nie mają uzasadnienia. W2: pozycje bez któregokolwiek czynnika nie dostają wyniku (poprawnie), więc na dziś tylko 2 z 128 węzłów mają ocenę.
- Pewność danych: średnia z punktów statusu (ai 30, est 60, ok 100), bez uwzględnienia czynników ręcznych i bez wagi ważności metryki.
- CAGR zawsze 5-letni (2020→2025), prognoza to jedna liczba `fcg` (bez scenariuszy).
- Interpolacja geometryczna 2021–24 przedstawiana jako słupki z etykietami; powinna być wizualnie słabsza i oznaczona „~”.
- Udział w rodzicu liczony wobec sekcji PKD (M75 w M = 2,5%), mało użyteczny dla klienta; lepszy udział w „rynku nadrzędnym wybranym przez analityka”.

**Przechowywanie:** localStorage (klucz `flagler.db.v3`); wspólne dla artboardów tylko jeśli przeglądarka na to pozwala. Dane nie są kopią zapasową ani współdzielone.

---

## 4. Propozycja docelowego przepływu klienta i nawigacji

**Ścieżka „pierwsze 5 minut” (jedna historia):**
1. **Pulpit (nowy):** „Zacznij od pytania”: 3 kafle ścieżek: „Wybieram rynek do wejścia” (Mapa z filtrami), „Sprawdzam konkurencję” (Liderzy), „Porównuję dwa rynki” (Porównanie). Pod nimi „Zbadane rynki” (3 karty z KPI i wnioskiem), „Luki danych” („Do oceny 126 rynków brakuje danych”) i „Ostatnio oglądane”.
2. **Mapa → Profil rynku** z zachowanym wyborem (wspólny stan).
3. **Profil rynku:** na górze „Wniosek decyzyjny” + „Następne kroki” (Porównaj z…, Liderzy, Źródła, Eksport).
4. **Porównanie:** start od 2 pozycji z podpowiedzią „Porównaj z najbliższym rynkiem”.
5. **Źródła:** rejestr z kolejką do weryfikacji.
6. **Okazje (Radar):** ranking rynków z kompletem danych + „co uzupełnić, żeby ocenić kolejne”.

**Nawigacja:**
- Grupa „Odkrywaj”: Pulpit, Mapa rynków, Okazje.
- Grupa „Analizuj”: Profil rynku, Liderzy/Profil firmy, Porównanie.
- Grupa „Zaufanie”: Źródła i dowody.
- Grupa „Administracja”: Wprowadzanie danych (oznaczone jako narzędzie zespołu).
- Grupa „Edukacja”: Nauka.
- W górnym pasku każdego ekranu: globalna wyszukiwarka (⌘K) i licznik porównania („Porównanie 2”).

---

## 5. Kolejność wdrożenia: 30 zmian

**P0: największa wartość przy małym koszcie i ryzyku, bez backendu**
1. Wspólny stan „wybrany rynek” (`FlaglerDB.setSelected/getSelected`); Mapa, Okazje, Porównanie, Liderzy linkują z kontekstem; Main go czyta. (S)
2. Main: karta „Wniosek decyzyjny” + „Następne kroki” z linkami kontekstowymi. (S)
3. Nowy ekran Pulpit (start) i wpis w nawigacji wszystkich ekranów. (M)
4. Poprawa wysokości w indeksie: Porównanie ok. 3000, Firma ok. 1650, Okazje ok. 1300. (S)
5. Słowniczek i objaśnienia (CAGR, CR5, EBITDA, TAM, statusy) jako `abbr`/podpowiedzi i krótka legenda. (S)
6. Globalne `:focus-visible`, `aria-sort`, badge ≥ 12 px we wszystkich ekranach. (S)
7. Mapa: blok „Zbadane rynki” na górze, KPI zaufania zamiast sumy sekcji, brak wstępnego koszyka porównania. (M)
8. Mapa: zwijanie łańcuchów jednego dziecka o tej samej nazwie. (S)
9. Landing: „Wypróbuj demo” w hero, wymiana „W makiecie” na „Prototyp”/„Planowane”, zmiana kolejności (demo wideo po możliwościach). (S)
10. Landing: poprawka obietnicy historii danych oraz kotwiczenia ceny 1 990 zł. (S)

**P1: wysoka wartość, średni koszt**
11. Źródła: ekran oparty na bazie (rejestr obserwacji, filtry, kolejka do weryfikacji, liczniki statusów). (M)
12. Porównanie: tryb „podstawowy” (2–3 pozycje) i wynik absolutny obok względnego; linki „Uzupełnij” przy „n/d”. (M)
13. Okazje: „Radar rynków” (ranking węzłów z kompletem danych, lista braków). (M)
14. Firma: parametryzacja po firmie z listy liderów, dane z bazy (historia przychodów jako pole). (M)
15. Eksport/udostępnianie profilu (przycisk „Pobierz CSV” i „Kopiuj link” w makiecie, z komunikatem że to prototyp). (M)
16. Aliasy/tagi węzłów i wyszukiwanie po synonimach (zdrowie, zwierzęta, siłownia, IT). (S)
17. Liderzy: wskaźnik pokrycia listy i ostrzeżenie przy CR5. (S)
18. Pewność danych: rozwijany rozkład „z czego wynika” oraz status dla czynnika „bariery”. (M)
19. Rozbieżności: „wartość wiodąca” i sygnał w profilu rynku, że istnieje druga wartość. (M)
20. Wprowadzanie: oznaczenie „Tylko dla zespołu”, kompletność profilu, pola `chain`/`hyp`/`bar`. (M)
21. Lekcja/Nauka: liczby z bazy, ujednolicona nazwa kursu, mapa ścieżki. (S)
22. Interpolacja: oznaczenie „~” i słabsza wizualizacja. (S)

**P2: strategiczne, większy koszt lub zależne od backendu**
23. Model `observations` (serie czasowe, wiele źródeł, definicja, okres, wersje). (L)
24. Warstwa tematyczna branż i kategorii produktowych (relacja wiele-do-wielu). (L)
25. Obserwowane rynki, zapisane widoki i porównania, alerty (Monitor). (L)
26. Edytowalne wagi i progi oceny atrakcyjności (ustawienia), scenariusze prognozy. (M)
27. Identyfikatory firm (KRS/NIP), grupy kapitałowe, rok przychodu przy każdej wartości. (L)
28. Import danych GUS/KRS z weryfikacją i znacznikiem daty pobrania. (L)
29. Role i widoki (klient / zespół / administrator) oraz gating Nauki. (L)
30. Globalna wyszukiwarka ⌘K z historią i skrótami. (M)

---

## 6. Czego NIE ruszać

- Wspólny moduł danych (`flagler-db.js`) i jego API (`load/save/derive/score/getCompare/setCompare/groupOf`); zmiany tylko addytywne.
- Taksonomia i kolory statusów dowodu (Zweryfikowane, Szacunek, AI · niezweryfikowane, Prognoza, Obliczone) oraz zasada „pochodne dziedziczą najsłabszy status”.
- Jawny wzór oceny atrakcyjności i oddzielny wskaźnik pewności danych; zasada „bez kompletu danych nie ma wyniku”.
- Struktura rynku liczona z danych o firmach (CR5), a nie wpisywana ręcznie.
- Tabela w stylu arkusza (pasek formuły, widoki, wklejanie, konflikty) jako rdzeń pracy nad danymi.
- Ciemny pasek boczny i paleta; układ trzech części landingu (limit 8000 px na artboard) oraz uczciwe znaczniki „W przygotowaniu” przy niezbudowanych funkcjach.
- Zasada „nie przedstawiaj planowanych funkcji jako dostępnych” oraz brak porównania do Bloomberg Terminal.
- Struktura cennika (Explorer, Professional na start; Business i Enterprise jako docelowa architektura).

---

## Załącznik: wyniki pomiarów

- Wysokości (zmierzone vs index): Main 1590 vs 1900 (ok), Mapa 2847 vs 3600 (ok), Porównanie 2891 vs 1700 (UCIĘTE), Firma 1535 vs 1300 (UCIĘTE), Okazje 1228 vs 1060 (UCIĘTE), Wprowadzanie 1393 vs 1900 (ok), Zrodla 900 vs 1000, Nauka 1073 vs 1180, Lekcja 1322 vs 1500.
- Ekrany czytające bazę: Main, Mapa, Porównanie, Wprowadzanie, Okazje, Firma. Niepodpięte: Źródła, Nauka, Lekcja.
- Reguły `:focus` w CSS: tylko Wprowadzanie (2). Pozostałe 8 ekranów brak. W Mapie 5 przycisków `all:unset`.
- Czcionki 11 px (odznaki): Main 8, Mapa 6, Porównanie 7, Wprowadzanie 5, Okazje 4, Firma 15, Źródła 12.
- Kontrast kolorów tekstu na jasnych tłach: brak wartości poniżej 4,5:1 poza kolorem `#9aa3b0` użytym w kilku miejscach jako ozdoba (wcześniej wykryty).
- Dane: 128 węzłów (46 z wartością), 16 firm, 125 węzłów o statusie „AI”; oceny atrakcyjności liczą się tylko dla 2 z 3 węzłów z profilem (HR „n/d”).
- Pokrycie dzieci: M75/M7500 100%, vd 24%, J6201 8%, s4 67%, R9313 100%, fs 45%.
