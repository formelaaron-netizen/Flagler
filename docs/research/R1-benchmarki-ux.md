# R1. Benchmark UX/IA produktów market intelligence — wnioski dla Flaglera

Data researchu: 2026-12-01. Metoda: WebSearch + WebFetch, ok. 45 zapytań/stron, z czego ~15 stron zwróciło 403/404 (CB Insights, PitchBook, Statista, Crunchbase Support, Rejestr.io, Aleo, Dealroom KB). Dla nich opieram się na snippetach wyszukiwarki, materiałach bibliotek uczelnianych i opisach vendorów.

Konwencja: **[F]** = fakt ze źródła (parafraza, z URL), **[W]** = nasz wniosek/rekomendacja. Nie weryfikowałem żywych, zalogowanych interfejsów. Ceny z serwisów trzecich bywają sprzeczne, więc oznaczam je jako niepewne.

---

## 0. Najważniejsze ustalenia (TL;DR)

1. **Zwycięski wzorzec profilu = "szybka odpowiedź na górze, głębia pod zakładkami"** (Crunchbase, IBISWorld "At a Glance", Similarweb). Pierwszy ekran odpowiada na "co to jest, jak rośnie, kto jest liderem", a reszta to drill-down.
2. **Najlepsi nie ukrywają niepewności, tylko ją etykietują**: Dealroom oznacza wartości modelowane jako estymaty i publikuje mnożniki, PitchBook dodaje do wyceny score pewności z rozbiciem źródeł, Similarweb pisze "estimates" i zaprasza do weryfikacji własnymi danymi, AlphaSense linkuje każdy punkt AI do cytatu źródłowego. To dokładnie nasza oś "status dowodu".
3. **Scoring bez wyjaśnienia jest słaby** (Tracxn Score krytykowany, CB Insights Mosaic bronią własnym whitepaperem). Najlepszy wzorzec uzasadniania to **Forrester Wave**: jawne kryteria, wagi i arkusz, w którym klient zmienia wagi. To prawie 1:1 nasze "ranking według własnych wag".
4. **Freemium działa jako "pokaż top 3–5 + rozmyj resztę"** (Similarweb, Owler, Dealroom). Gatingiem są głębia (pełne listy), akcje (eksport, PDF), monitoring (alerty), a nie sam wgląd w profil.
5. **Retencja = lista/zapisane wyszukiwanie + alert** (Crunchbase, PitchBook, AlphaSense). Rozróżnienie "lista statyczna vs zapisane wyszukiwanie dynamiczne" jest standardem branży.
6. **Lokalna luka**: Aleo/Rejestr.io dają rejestry i własność, ale **nie dają profilu rynku z CAGR/CR5/oceną atrakcyjności**. Flagler ma tu otwarte pole.

---

## 1. Tabela produktów

| Produkt | Co robi najlepiej | Słabości / ryzyka | Kluczowe źródła |
|---|---|---|---|
| **CB Insights** | Mosaic Score 0–1000 oparty o 4 czynniki (Momentum, Money, Market, Management) z walidacją w whitepaperze; Market Map Maker (własna taksonomia na mapie); briefingi analityków | Metodologia i dowody predykcyjne pochodzą od vendora (brak niezależnej weryfikacji); dokładne wagi nieujawnione; cena enterprise | [Mosaic whitepaper](https://www.cbinsights.com/mosaic-whitepaper), [Mosaic score](https://cbinsights.com/mosaic-score), [market map](https://www.cbinsights.com/blog/industry-market-map-landscape) |
| **PitchBook** | Wycena VC z regresji i **score pewności z rozbiciem wpływu źródeł**; wyraźne rozróżnienie zapisane wyszukiwanie vs lista; alerty e-mail do wyszukiwań, list, map; pulpity odświeżane co godzinę; wyszukiwanie w języku naturalnym na starcie | Wysoka bariera wejścia, gęste UI; publiczne "free previews" profili są zamknięte (403 przy pobraniu), więc nie zweryfikowałem układu | [valuation estimates](https://pitchbook.com/blog/bring-clarity-to-venture-backed-companies-with-pitchbooks-valuation-estimates), [lists](https://pitchbook.com/help/create-save-use-lists), [alerts](https://pitchbook.com/help/how-to-create-pitchbook-alerts) |
| **Dealroom** | Najlepsza **jawność źródeł i estymat** (5 klas źródeł, wartości modelowane oznaczone, publikowane mnożniki); dwuwarstwowa taksonomia (18 sektorów + branże/podbranże/tagi); dużo za darmo (profile, mapy rynków, strony sektorów) | Niespójne liczby w dokumentacji taksonomii (28/31/32 branże); cena od ok. 12,5 tys. EUR/rok za 3 miejsca wg źródła trzeciego (niepewne) | [FAQ](https://dealroom.co/faq/), [taxonomy](https://dealroom.co/our-data/taxonomy) |
| **Crunchbase** | Przeprojektowany profil "najpierw to, co ważne": About → Highlights → zakładki; przycisk **Save** zamiast Follow (lista + alerty); jasny podział Pro/Business | Ceny sprzeczne w źródłach; predykcje tylko w Business; skargi na niedziałające alerty e-mail | [nowy profil](https://about.crunchbase.com/blog/new-crunchbase-profile-design), [Pro vs Business](https://about.crunchbase.com/pro-vs-business), [alerty](https://support.crunchbase.com/hc/en-us/articles/25315764808467-Set-Up-Alerts) |
| **IBISWorld** | **Wzorcowa architektura raportu branżowego**: About → At a Glance → Performance → Products → Geography → Competitive Forces → Companies → External → Benchmarks → Key Statistics; cykl życia branży (4 fazy) z wykresem; Performance Snapshot (przychód, zatrudnienie, firmy, zysk, historia + prognoza) | Poziomy (bariery, regulacje, koncentracja) opisowe, nie liczbowe; model raportowy PDF-owy w duchu | [help: industry reports](https://help.ibisworld.com/en/articles/8149882-industry-reports), [nowa struktura](https://content.ibisworld.com/media/vbccmlg5/ibisworld-new-report-structure.pdf) |
| **Statista** | Kultura źródła: osobno źródło/wydawca/wykonawca, okres badania, region, data publikacji; przycisk cytowania; 6-krokowa metodologia Market Insights | Pełna metodologia za bramką; definicje rynków nieprzejrzyste publicznie; strony zwracają 403 dla botów | [Working with Statista](https://statista.com/getting-started/working-with-statista-information-about-the-sources-of-statistics), [methodology](https://statista.com/outlook/methodology) |
| **Similarweb** | Profil strony z jasnymi zakładkami (Overview, Ranking, Audience, Competitors...); **wzorzec "top 5 + rozmyte reszta"**; porównywarka i selektor dat na górze; ranking kategorii (250+ kategorii) i custom categories | Brak znacznika "ostatnia aktualizacja" (okres tylko "October 2026" i "last 3 months"); maskowane wartości i puste nagłówki mogą wyglądać jak błąd | [profil](https://www.similarweb.com/website/amazon.com/), [pricing](https://www.similarweb.com/pricing/), [kategorie](https://support.similarweb.com/hc/en-us/articles/360000810469) |
| **Exploding Topics** | Prosty "stage label" (Regular/Exploding/Peaked/Seasonal) + wolumen + % wzrostu na liście; prognoza wzrostu; limity planów liczone w "śledzonych trendach" (100/500/2000) | Brak publicznie opisanej formuły wzrostu; brak wbudowanych alertów (przez API/Slack); brak stałego darmowego planu (7 dni trial) | [how to use](https://explodingtopics.com/blog/how-to-use-et), [pricing](https://explodingtopics.com/pricing), [stage labels](https://explodingtopics.com/blog/trend-research-group) |
| **AlphaSense** | **Cytowanie każdego punktu AI do dokładnego fragmentu źródła**; dashboardy, watchlisty, alerty real-time; szablony (Generative Grid) | Podsumowania nie działają dla watchlist (wielu firm); pokrycie ok. 3000 spółek; część źródeł wymaga dodatkowego dostępu; onboarding niejawny | [Smart Summaries](https://help.alpha-sense.com/en/articles/7238834-get-instant-insights-and-save-time-with-smart-summaries), [platforma](https://www.alpha-sense.com/solutions/market-intelligence-platform/) |
| **Gartner (układ)** | Magic Quadrant: dwie osie (Ability to Execute, Completeness of Vision), 15 ważonych kryteriów, per vendor "Strengths/Cautions", "Notable Vendors" poza wykresem; Peer Insights: ocena + rozkład + podkategorie + disclaimer "opinie, nie fakty" | Pełna metodologia tylko dla klientów; jedna oś ocen = ryzyko uproszczenia | [MQ FAQ](https://www.gartner.com/en/about/magic-quadrant-faq), [Peer Insights](https://www.gartner.com/peer-insights/about-us) |
| **Forrester (układ)** | **Jawna metodologia Wave: kryteria, wagi, arkusz Excel, w którym klient zmienia wagi**; brak "zwycięzcy" | Ocena ekspercka (nie dane), dostęp za paywallem | [methodology](https://go.forrester.com/policies/forrester-wave-methodology) |
| **Tracxn** | Leaderboard sortowany Tracxn Score (20+ sygnałów w 5 kategoriach); alerty tematyczne; porównywanie konkurentów po score | Brak cennika; recenzenci krytykują płytkość raportów sektorowych i cenę | [TrustRadius](https://www.trustradius.com/products/tracxn), [Capterra](https://capterra.com/p/204090/Tracxn/pricing) |
| **Owler** | Prosty model "follow" + daily snapshot; wyraźny free plan (ok. 5 firm) → Pro → Max | Limity free szczególnie ostre (wg źródła: 1 profil/mc, ok. 5 follow); ceny niepotwierdzone (35–50 USD) | [pricing (źródła trzecie)](https://www.uplead.com/?p=21905), [blog](https://www.owler.com/blog/welcome-to-the-new-owler) |
| **Orbis (Moody's/BvD)** (EU) | Domyślna **grupa peerów oparta o kody sektorowe**, wykresy pozycji w grupie; własne wskaźniki; do 500 firm w raporcie peer | Brak oficjalnej dokumentacji UX w wynikach (źródła: biblioteki uczelniane); drogie | [Moody's Orbis](https://www.moodys.com/web/en/us/capabilities/company-reference-data/orbis.html), [EUI guide](https://www.eui.eu/Research/Library/ResearchGuides/Economics/Statistics/DataPortal/OrbisEurope) |
| **ALEO / Rejestr.io** (PL) | ALEO: darmowa baza, wyszukiwanie po NIP/KRS/REGON/nazwie, archiwum sprawozdań, listy firm po branżach (liczby firm w kategorii). Rejestr.io: powiązania własnościowe z KRS, plan darmowy + płatny (eksport w planie Biznes), API/MCP, limity miesięczne | Brak warstwy rynkowej (CAGR, struktura, prognoza, atrakcyjność); ceny planów niepotwierdzone | [ALEO](https://aleo.com/pl/funkcje/baza-firm), [Rejestr.io cennik](https://rejestr.io/cennik?feature=5537646912) |

---

## 2. Odpowiedzi na 8 pytań (synteza)

**(1) Architektura profilu i "above the fold".** [F] IBISWorld otwiera raport rozdziałem "At a Glance" (kluczowe wnioski, produkty, najwięksi gracze, czynniki zewnętrzne, struktura branży, SWOT, 3-akapitowe podsumowanie), a surowe dane "Key Statistics" są ostatnim rozdziałem ([help](https://help.ibisworld.com/en/articles/8149882-industry-reports)). Crunchbase: About → Highlights → zakładki → Recent News ([blog](https://about.crunchbase.com/blog/new-crunchbase-profile-design)); score'y (Growth, Heat) u góry. Similarweb: pasek kontroli (porównanie, data, filtr ruchu) → zakładki → metryki nagłówkowe + profil firmy obok. [W] Konwencja: **kontekst + 4–6 liczb + 1 wniosek na górze, tabela źródłowa na dole**.

**(2) Źródła, aktualność, pewność.** [F] Dealroom: wartości z rejestrów vs modelowane są oznaczone, wycena modelowana jest "labelled as such" ([FAQ](https://dealroom.co/faq/)). PitchBook: score pewności i rozbicie wpływu źródeł ([blog](https://pitchbook.com/blog/bring-clarity-to-venture-backed-companies-with-pitchbooks-valuation-estimates)). Statista: źródło/wydawca/wykonawca, region, okres, data publikacji. AlphaSense: każdy punkt = cytat. Similarweb: "estimates" bez dokładnego timestampu aktualizacji (słabość). [W] Najlepsze = **etykieta typu danych + data + klik do źródła/metody**; nikt nie stosuje 4-poziomowej skali jak nasza, więc to potencjalny wyróżnik.

**(3) Mapy rynków, taksonomie, drill-down.** [F] Dealroom: 18 sektorów rozłącznych + branże/podbranże (z kontekstem rodzica) + tagi; hover pokazuje reguły include/exclude ([taxonomy](https://dealroom.co/our-data/taxonomy)). Similarweb: kategoria i podkategoria, leaderboard + indeks top-100 ([help](https://support.similarweb.com/hc/en-us/articles/360000810469)), custom categories do 100 stron w planie Ultimate. CB Insights: własna taksonomia na mapie. Orbis: domyślna grupa peerów z kodów sektorowych. ALEO: kategorie z licznikiem firm. [W] PKD jako szkielet + własne segmenty/nisze jako "druga warstwa" to to samo, co robi Dealroom (rozłączna warstwa + tagi cross-cutting).

**(4) Porównania, liderzy, scoring.** [F] Forrester: arkusz z edytowalnymi wagami. Gartner: 2 osie, 15 ważonych kryteriów, Strengths/Cautions. Tracxn: leaderboard po score + porównanie. CB Insights: Mosaic z rozbiciem na 4 czynniki. IBISWorld: poziomy opisowe, bez liczby. [W] Wzorzec docelowy: **score = suma czynników z widoczną wagą i wkładem każdego**, plus zdanie "dlaczego" i "ryzyka" (jak Strengths/Cautions).

**(5) Monitoring/alerty/retencja.** [F] Crunchbase: Save → lista → alerty; zapisane wyszukiwania dynamiczne vs listy statyczne; digest dzienny ([alerty](https://support.crunchbase.com/hc/en-us/articles/25315764808467-Set-Up-Alerts)). PitchBook: alerty e-mail do wyszukiwań/list/map; pulpit odświeżany co godzinę. Owler: follow + Daily Snapshot. AlphaSense: watchlisty + alerty real-time. Exploding Topics: limit "śledzonych trendów" jako oś cennika. [W] Alert jest naturalnym haczykiem do planu płatnego.

**(6) Onboarding i time-to-first-value.** [F] Exploding Topics: wybór kategorii → "Recommended Trends"; trendy na pulpicie dopiero po utworzeniu projektu ([blog](https://explodingtopics.com/blog/how-to-use-et)). PitchBook: strona startowa z wyszukiwaniem w języku naturalnym i skrótami do ostatnich/zapisanych. Crunchbase: Save w profilu. Similarweb: wartość bez rejestracji (profil publiczny). [W] Najlepszy TTFV = **publiczna strona z wartością przed rejestracją + jeden klik "Zapisz"**.

**(7) Cennik i gating.** [F] Exploding Topics: 39/99/249 USD/mc, limity 100/500/2000 trendów, CSV od 99 USD ([pricing](https://explodingtopics.com/pricing)). Crunchbase: eksport 2K (Pro) vs 5K (Business), CRM/predykcje/SSO tylko Business ([Pro vs Business](https://about.crunchbase.com/pro-vs-business)). Similarweb: darmowy "high-level sample", głębia za planem, trial; cennik bez kwot. Dealroom: profile/mapy/sektory darmowe, wyszukiwanie/alerty/eksport/API płatne ([FAQ](https://dealroom.co/faq/)). Owler: free ok. 5 firm (źródła trzecie). [W] Granice planów najczęściej leżą na: **liczbie śledzonych obiektów, eksporcie, alertach, integracjach, współpracy zespołowej**.

**(8) Gęstość vs czytelność, puste stany.** [F] Similarweb: ok. 5 wierszy w tabelach, "See all", rozmyte podglądy; niektóre nagłówki bez wartości w wersji dla niezalogowanych (wygląda jak błąd). AlphaSense: brak podsumowania przy zbyt małej liczbie wyników. Gartner: "Notable Vendors" poza wykresem gdy nie spełniają kryteriów. [W] Puste stany należy **nazywać** ("brak danych: powód + co zrobić"), nie zostawiać pustego nagłówka.

---

## 3. 20 wzorców UX/UI/IA do przeniesienia do Flaglera

Koszt: S (do ~3 dni), M (1–3 tygodnie), L (>3 tygodnie). Priorytet: P0 (MVP/uruchomienie), P1 (następny kwartał), P2 (później).

### 1. Rozdział "W skrócie" (At a Glance) nad zakładkami
- **Opis:** Pierwszy ekran profilu rynku: 1 zdanie definicji, 4–6 KPI (wartość, CAGR, CR5, marża, ocena atrakcyjności), 3 kluczowe wnioski, top 3–5 liderów, link "zobacz pełną sekcję" przy każdym bloku.
- **Przykład:** IBISWorld At a Glance ([help](https://help.ibisworld.com/en/articles/8149882-industry-reports)).
- **Wartość:** Użytkownik odpowiada na "czy ten rynek jest dla mnie" w 20 sekund.
- **Koszt:** M. **Priorytet:** P0.

### 2. Stała kolejność sekcji profilu rynku (od ogółu do szczegółu)
- **Opis:** Definicja i zakres PKD → W skrócie → Wielkość i prognoza → Struktura (CR5, liderzy) → Marże i koszty → Łańcuch wartości → Ocena atrakcyjności → Źródła i metoda → Dane (tabela). Dane surowe na końcu.
- **Przykład:** IBISWorld (Key Statistics na końcu), układ w [nowej strukturze raportu](https://content.ibisworld.com/media/vbccmlg5/ibisworld-new-report-structure.pdf).
- **Wartość:** Przewidywalność = szybsze skanowanie między rynkami; łatwiej o porównanie.
- **Koszt:** S. **Priorytet:** P0.

### 3. Badge typu dowodu przy każdej liczbie + klik do źródła i metody
- **Opis:** Przy KPI mała etykieta (Zweryfikowane / Szacunek / AI niezweryfikowane / Prognoza), data, popover z metodą i linkiem do źródła; dla prognoz ramka "prognoza od roku X" na wykresie (przerywana linia, inny kolor).
- **Przykład:** Dealroom oznacza wartości modelowane ([FAQ](https://dealroom.co/faq/)); Statista pokazuje źródło/okres/region przy każdej statystyce ([help](https://statista.com/getting-started/working-with-statista-information-about-the-sources-of-statistics)).
- **Wartość:** Zaufanie i obrona wartości w rozmowie z inwestorem; odróżnienie od generycznych raportów AI.
- **Koszt:** M. **Priorytet:** P0.

### 4. Score pewności z rozbiciem wkładu źródeł
- **Opis:** Dla wartości szacunkowych i prognoz pokaż poziom pewności (np. wysoka/średnia/niska) i rozbicie: które źródła i ile "waży" każde (np. GUS, sprawozdania z KRS, estymacja własna).
- **Przykład:** PitchBook valuation estimates z confidence score ([blog](https://pitchbook.com/blog/bring-clarity-to-venture-backed-companies-with-pitchbooks-valuation-estimates)).
- **Wartość:** Użytkownik wie, ile można ufać liczbie, zamiast zgadywać z samej etykiety.
- **Koszt:** M. **Priorytet:** P1.

### 5. Cytowanie na poziomie zdania dla treści AI
- **Opis:** Każde twierdzenie z modułu AI ma przypis klikany do fragmentu źródła; brak źródła = twierdzenie automatycznie dostaje status "AI niezweryfikowane" i jest wizualnie wyciszone.
- **Przykład:** AlphaSense Smart Summaries ([help](https://help.alpha-sense.com/en/articles/7238834-get-instant-insights-and-save-time-with-smart-summaries)).
- **Wartość:** Redukuje ryzyko halucynacji, ułatwia redakcji weryfikację (panel admina).
- **Koszt:** L. **Priorytet:** P1.

### 6. Jawny "Jak liczymy" przy ocenie atrakcyjności (czynniki, wagi, wkład)
- **Opis:** Ocena 0–100 rozwijana w listę czynników: wartość, wzrost, koncentracja, marża, bariery itd., każdy z wagą i punktami; zdania "Mocne strony" i "Zastrzeżenia".
- **Przykład:** Mosaic (4 czynniki; [whitepaper](https://www.cbinsights.com/mosaic-whitepaper)) i Gartner "Strengths/Cautions" ([FAQ](https://www.gartner.com/en/about/magic-quadrant-faq)).
- **Wartość:** Score staje się argumentem, a nie czarną skrzynką (Tracxn jest krytykowany za brak głębi).
- **Koszt:** M. **Priorytet:** P0.

### 7. Porównanie z edytowalnymi wagami (ranking własny)
- **Opis:** Tabela porównawcza dowolnych pozycji (rynki, firmy, nisze); suwaki wag nad tabelą; ranking przelicza się na żywo; zapis zestawu wag jako "Mój profil oceny".
- **Przykład:** Forrester Wave z arkuszem do zmiany wag ([methodology](https://go.forrester.com/policies/forrester-wave-methodology)).
- **Wartość:** Różni inwestorzy mają różne priorytety (wzrost vs marża vs ryzyko); to najsilniejszy wyróżnik Flaglera.
- **Koszt:** M. **Priorytet:** P0.

### 8. Rozłączna warstwa główna + tagi cross-cutting w taksonomii
- **Opis:** PKD (sekcja/dział/klasa) jako drzewo główne, każda firma ma jedną ścieżkę; niszowe segmenty i tematy jako tagi poprzeczne; hover nad węzłem pokazuje reguły "zawiera/nie zawiera".
- **Przykład:** Dealroom, 18 sektorów + branże + tagi ([taxonomy](https://dealroom.co/our-data/taxonomy)).
- **Wartość:** Eliminuje podwójne liczenie w CR5 i jednocześnie pozwala na "nisze".
- **Koszt:** M. **Priorytet:** P0.

### 9. Drzewo rynków z licznikami i miniaturą wzrostu na każdym węźle
- **Opis:** Drzewo/okruszki z liczbą firm, wartością rynku i sparkline CAGR; kliknięcie schodzi poziom niżej, "w górę" w okruszkach; wyszukiwarka z autouzupełnianiem po nazwach PKD i niszach.
- **Przykład:** ALEO kategorie z licznikiem firm ([ALEO](https://aleo.com/pl/funkcje/baza-firm)); Similarweb kategorie i podkategorie ([help](https://support.similarweb.com/hc/en-us/articles/360000810469)).
- **Wartość:** Przeglądanie rynku zamiast zgadywania nazwy; licznik informuje, czy warto wchodzić głębiej.
- **Koszt:** M. **Priorytet:** P0.

### 10. Cykl życia rynku (4 fazy) z wykresem pozycji
- **Opis:** Etykieta fazy (wzrost ilościowy, jakościowy, dojrzałość, schyłek) z wykresem zmian liczby firm vs zmian wkładu w gospodarkę i 2 zdania wyjaśnienia.
- **Przykład:** IBISWorld life cycle ([help](https://help.ibisworld.com/en/articles/8149882-industry-reports)).
- **Wartość:** Jedno słowo, które porządkuje decyzję "wejść/wyjść"; łatwo policzyć z naszych danych o firmach.
- **Koszt:** M. **Priorytet:** P1.

### 11. Etykieta etapu trendu na listach (Wschodzący / Rosnący / Dojrzały / Spadkowy)
- **Opis:** Na listach rynków badge etapu + % wzrostu + wolumen, sortowalne i filtrowalne.
- **Przykład:** Exploding Topics stage labels ([blog](https://explodingtopics.com/blog/trend-research-group)).
- **Wartość:** Szybkie skanowanie setek węzłów drzewa PKD.
- **Koszt:** S. **Priorytet:** P1.

### 12. Struktura rynku: CR5 jako wizualny pasek + "poziom" słowny
- **Opis:** Poziomy słupek udziałów top 5 z resztą ("pozostali"), etykieta "rozproszony/umiarkowany/skoncentrowany" i porównanie ze średnią sekcji PKD; w tooltipie: liczba firm uwzględnionych i pokrycie sprawozdań.
- **Przykład:** IBISWorld opisuje koncentrację słownie względem średniej sektora ([help](https://help.ibisworld.com/en/articles/8149882-industry-reports)).
- **Wartość:** Interpretacja bez znajomości progów HHI; pokrycie danych informuje, czy CR5 jest wiarygodny.
- **Koszt:** S. **Priorytet:** P0.

### 13. Peer group domyślnie z PKD + pozycja na wykresie
- **Opis:** Profil firmy pokazuje jej pozycję (percentyl) wobec grupy z tego samego działu/klasy PKD dla przychodu, marży, wzrostu.
- **Przykład:** Orbis, domyślna grupa peerów wg kodów sektorowych i wykresy pozycji ([EUI](https://www.eui.eu/Research/Library/ResearchGuides/Economics/Statistics/DataPortal/OrbisEurope)).
- **Wartość:** Daje kontekst: "276 mln zł przychodu to dużo czy mało w tej klasie".
- **Koszt:** M. **Priorytet:** P1.

### 14. Zapisz = lista + alert jednym przyciskiem (Obserwuj)
- **Opis:** Przycisk "Zapisz" na rynku/firmie/porównaniu; wybór listy; domyślnie włączony cotygodniowy digest zmian.
- **Przykład:** Crunchbase Save zamiast Follow ([blog](https://about.crunchbase.com/blog/new-crunchbase-profile-design)).
- **Wartość:** Tworzy powód powrotu i treść do e-maila.
- **Koszt:** M. **Priorytet:** P0.

### 15. Rozróżnienie: lista statyczna vs zapisany widok (filtr)
- **Opis:** "Lista" = ręcznie wybrane pozycje; "Zapisany widok" = filtr, który sam się aktualizuje (np. "rynki z CAGR > 8% i CR5 < 40% w sekcji C"). Alert przy zmianie wyniku.
- **Przykład:** PitchBook i Crunchbase ([PitchBook lists](https://pitchbook.com/help/create-save-use-lists), [Crunchbase](https://support.crunchbase.com/hc/en-us/articles/115010629108-Difference-between-searches-and-lists-using-Crunchbase-Pro)).
- **Wartość:** Pozwala inwestorowi zrobić "skaner okazji" i otrzymywać powiadomienia.
- **Koszt:** M. **Priorytet:** P1.

### 16. Gating "top N + rozmycie reszty" zamiast pustej ściany
- **Opis:** Explorer widzi profil, KPI i top 3–5 liderów; pełna lista, eksport i porównanie powyżej 2 pozycji są oznaczone kłódką z krótkim opisem co odblokuje plan. Rozmyty podgląd realnych danych, nie atrapa.
- **Przykład:** Similarweb ([profil](https://www.similarweb.com/website/amazon.com/)); Dealroom ([FAQ](https://dealroom.co/faq/)).
- **Wartość:** Użytkownik rozumie wartość przed zakupem; konwersja z darmowego planu.
- **Koszt:** S. **Priorytet:** P0.

### 17. Limity planów liczone w "obiektach", które użytkownik czuje (obserwowane, porównania, eksporty)
- **Opis:** Cennik oparty o: liczbę obserwowanych rynków/firm, liczbę zapisanych widoków, eksporty/mies., liczbę miejsc; pasek zużycia w ustawieniach.
- **Przykład:** Exploding Topics (100/500/2000 śledzonych trendów) ([pricing](https://explodingtopics.com/pricing)); Crunchbase eksport 2K/5K ([Pro vs Business](https://about.crunchbase.com/pro-vs-business)).
- **Wartość:** Przewidywalność kosztów; naturalna ścieżka upgrade'u (199 zł → Business).
- **Koszt:** M. **Priorytet:** P1.

### 18. Strona startowa z wyszukiwarką zapytań w języku naturalnym i "ostatnie/zapisane"
- **Opis:** Jedno pole: nazwa PKD, branża, firma lub pytanie ("rynki z CAGR > 10%"); pod spodem ostatnie, zapisane i polecane.
- **Przykład:** PitchBook, strona startowa z wyszukiwaniem naturalnym ([help](https://pitchbook.com/help/search-results-page)).
- **Wartość:** Skraca drogę do pierwszej wartości; dla początkujących zero potrzeby znajomości PKD.
- **Koszt:** M (L jeśli NL). **Priorytet:** P1.

### 19. Nazwane puste stany i stany "brak danych" (z powodem i działaniem)
- **Opis:** Zamiast pustego pola: "Brak danych o marży: za mało sprawozdań (12 z 50 firm). Pokaż szacunek? / Zgłoś źródło". Różne ikony: brak danych, niewystarczające pokrycie, dane w weryfikacji, zablokowane planem.
- **Przykład:** [W] Anty-przykład: Similarweb zostawia nagłówki bez wartości ([profil](https://www.similarweb.com/website/amazon.com/)); Gartner pokazuje "Notable Vendors" jako jawny stan poza oceną ([FAQ](https://www.gartner.com/en/about/magic-quadrant-faq)).
- **Wartość:** Chroni wiarygodność i zbiera zgłoszenia użytkowników.
- **Koszt:** S. **Priorytet:** P0.

### 20. Panel danych w stylu arkusza z historią zmian i statusem dowodu w kolumnie
- **Opis:** Tabela admina: kolumny wartość / jednostka / rok / status dowodu / źródło / autor / data; filtry po statusie, masowa zmiana statusu, komentarze. Publiczny profil czyta tylko wiersze o statusach dopuszczonych.
- **Przykład:** Dealroom (dane zbierane automatycznie, weryfikowane przez analityków, korekty od użytkowników po przeglądzie, [FAQ](https://dealroom.co/faq/)); Forrester (arkusz scorecard).
- **Wartość:** Ścieżka od "AI niezweryfikowane" do "Zweryfikowane" jest operacyjna, nie tylko wizualna.
- **Koszt:** L. **Priorytet:** P0 (minimum: S dla kolumny statusu).

> Poza top-20, warto odnotować: kontrola okresu i porównania w pasku nad profilem (Similarweb), przycisk "Cytuj" (Statista, [handout](https://www.ihu.gr/wp-content/uploads/2023/05/Statista_Trendanalysis_Handout_EN.pdf)), wskaźnik "weryfikuj własnymi danymi" (Similarweb), "claim your profile" (Dealroom, tu: zgłoś korektę firmy).

---

## 4. Czego unikać (antywzorce)

1. **Score bez wyjaśnienia** (jedna liczba bez czynników). [F] Krytyka płytkich ocen/raportów Tracxn ([TrustRadius](https://www.trustradius.com/products/tracxn)).
2. **Wiarygodność oparta wyłącznie na własnej walidacji vendora** (Mosaic: wszystkie liczby predykcyjne z materiałów CB Insights, brak niezależnej weryfikacji). [W] U nas: nie obiecywać "przewidywania", pokazywać metodę.
3. **Puste nagłówki i maskowane znaki zamiast stanów** (Similarweb: sekcje bez wartości, placeholdery). Użytkownik odczytuje to jako błąd.
4. **Brak daty/okresu aktualizacji** (Similarweb: "last month" bez znacznika). Każda liczba musi mieć rok i status.
5. **Niespójna dokumentacja taksonomii** (Dealroom: 28/31/32 branże na różnych stronach). Jedno źródło prawdy dla definicji PKD i nisz, wersjonowane.
6. **Cennik "skontaktuj się" bez żadnych kwot dla małych klientów** (Similarweb, Tracxn, Dealroom; Owler/Crunchbase w źródłach trzecich sprzeczne ceny). Dla naszego segmentu (przedsiębiorcy) jawny cennik jest przewagą.
7. **Sztywny gating, który blokuje samą wartość** (np. całkowity brak widoku profilu). Gating = głębia/eksport/alerty.
8. **Alerty, które nie działają** (skargi użytkowników Crunchbase na brak maili z zapisanych wyszukiwań, [community](https://support.crunchbase.com/hc/en-us/community/posts/28951785920019-Email-alerts-not-working)). Alert musi mieć widoczną historię wysyłek.
9. **Funkcje AI, które nie działają dla list** (AlphaSense: podsumowania nie obsługują watchlist). Planować AI od razu dla zbiorów.
10. **Zbyt wąski zakres jednej metryki "sukcesu"**: oś Gartnera w jednej figurze. [W] Wolimy macierz z wagami niż jedną grafikę.
11. **Wzrost % bez definicji okna czasowego** (Exploding Topics: brak formuły w dostępnych źródłach). Zawsze "CAGR 2021–2025, definicja rynku X".
12. **Mieszanie danych z różnych okresów w jednym KPI bez ostrzeżenia.** [W] Pokazywać rok przy każdej liczbie.
13. **Kurs jako element nawigacji głównej** [W]: rozprasza od zadania badawczego; trzymać jako dodatek (zgodnie z założeniem).

---

## 5. 10 pomysłów na "moment wartości" w pierwszych 5 minutach

1. **Publiczny profil rynku bez logowania** (np. po wejściu z wyszukiwarki): KPI + top 3 liderów + etykieta cyklu życia; przycisk "Zapisz" wywołuje rejestrację. (wzorzec: Similarweb/Dealroom)
2. **"Znajdź swoją branżę" w 30 sekund**: pole z autouzupełnianiem PKD/nisz; wynik to profil rynku z pytaniem "tu działasz?" i ustawia kontekst konta.
3. **"Gdzie jestem na tle rynku"**: użytkownik wpisuje NIP/nazwę swojej firmy i widzi jej pozycję (percentyl) w peer group PKD (wzorzec: Orbis, Rejestr.io/ALEO jako wejście po NIP).
4. **Gotowy ranking "5 najciekawszych rynków w Twoim województwie/sekcji"** z regulowanymi wagami (suwaki wzrost/marża/rozproszenie) i natychmiastowym przeliczeniem.
5. **Porównanie jednym kliknięciem**: po wejściu w profil przycisk "Porównaj z podobnym" podpowiada 2 sąsiednie rynki z drzewa PKD i pokazuje tabelę różnic.
6. **Wyjaśnienie oceny atrakcyjności w 3 zdaniach**: "Dlaczego 72/100? Wzrost +, rozproszenie +, marże −" (wzorzec Strengths/Cautions).
7. **Odznaka "Co tu jest zweryfikowane"**: pasek podsumowujący, ile z wartości w profilu ma status Zweryfikowane/Szacunek/Prognoza; klik pokazuje źródła. Buduje zaufanie od pierwszego ekranu.
8. **Zapis pierwszego widoku i obietnica alertu**: po 2 kliknięciach propozycja "Dostaniesz powiadomienie, gdy zmieni się CR5 lub CAGR w tym rynku" (domyślnie włączony digest tygodniowy).
9. **Eksport "karty rynku" (PDF/obraz) z cytowaniem źródeł** w planie darmowym z ograniczoną liczbą pozycji, aby użytkownik od razu miał coś do pokazania wspólnikowi/bankowi (wzorzec: Statista "Cite", Similarweb "PDF").
10. **Poranny przegląd "Co się zmieniło"**: po 2. wizycie ekran startowy pokazuje zmiany w zapisanych rynkach (nowe sprawozdania, zmiana lidera, zmiana prognozy), nawet jeśli to tylko 1–2 zdarzenia, plus puste stany zachęcające do dodania kolejnych obserwacji.

---

## 6. Ograniczenia i weryfikacje do zrobienia

- Nie obejrzałem zalogowanych interfejsów; opisy układu IBISWorld, Crunchbase, Similarweb pochodzą z dokumentacji i publicznych stron, pozostałe częściowo z wyników wyszukiwania.
- 403 dla: Statista (pricing, outlook, working-with), CB Insights (mosaic-score), PitchBook (profiles, help alerts), Crunchbase Support (profile), Rejestr.io (cennik), ALEO (strona główna), Dealroom KB. Warto ręcznie sprawdzić.
- Ceny Crunchbase, Owler, Dealroom, Tracxn pochodzą ze źródeł trzecich i są sprzeczne; **użyć tylko jako rząd wielkości** (np. Crunchbase Pro ok. 49–99 USD/mc, Exploding Topics 39/99/249 USD/mc z oficjalnej strony). Jedyny cennik z oficjalnego źródła to Exploding Topics; Similarweb nie podaje kwot.
- Nie znalazłem w publicznych źródłach opisu onboardingu AlphaSense, formuły wzrostu Exploding Topics ani wag Mosaic.
- Dodatkowe lokalne odpowiedniki (poza ALEO i Rejestr.io) niezbadane: warto dodać Dun & Bradstreet Polska, BIK, GUS Rynek, dane Eurostatu jako benchmarki UX/danych.
