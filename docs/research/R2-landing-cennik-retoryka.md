# R2. Retoryka, struktura i konwersja landing page'a oraz strony cenowej Flaglera (przed startem)

Data researchu: 2026-12-01. Zakres: B2B SaaS w fazie waitlist/makieta, produkty danych, rynek polski.
Zasady: w zapytaniach nie użyto danych osobowych ani nazwy projektu. Źródła parafrazowane. Oznaczenia: **[F]** = fakt ze źródła, **[W]** = mój wniosek lub hipoteza, **[?]** = niezweryfikowane lub słabe źródło. To nie jest porada prawna; sekcja prawna wskazuje tylko tematy do sprawdzenia z prawnikiem.

Ograniczenia researchu (uczciwie): większość liczb o konwersji pochodzi z blogów dostawców narzędzi (Unbounce, ChartMogul, Userpilot, LaunchList itd.), a nie z kontrolowanych badań. Strony Statista i Crunchbase (cenniki) zwróciły 403, więc nie porównywałem cen z nimi. Pełnych tekstów ustaw nie czytałem, tylko komentarze, poradniki i decyzje UOKiK.

---

## 1. Wnioski z researchu (z URL-ami)

### 1.1 Struktura hero i dowód bez klientów

- **[F]** Typowy układ hero w SaaS to: nagłówek (wynik dla konkretnej osoby), podtytuł (mechanizm: jak to działa), jedno główne CTA, wizualizacja produktu. Źródła zgodnie radzą mówić o efekcie, nie o funkcjach, i trzymać jedno główne działanie. Zasięg: blogi praktyków. https://userpilot.com/blog/saas-landing-pages/ , https://leadfeeder.com/blog/conversion-optimization/saas-landing-pages-that-convert , https://unbounce.com/conversion-rate-optimization/the-state-of-saas-landing-pages/
- **[?]** Liczby w stylu "250-725 słów" albo "język na poziomie 5-7 klasy daje 12,9% vs 2,1%" nie mają zweryfikowanego pierwowzoru. Nie opieram na nich decyzji.
- **[F]** Bez klientów i opinii praktycy (Indie Hackers, Product Hunt) wskazują zamienniki dowodu: prawdziwy interfejs zamiast ilustracji, imię i twarz założyciela, klikalny kontakt, changelog z ostatnimi zmianami, jasne "dla kogo jest, a dla kogo nie", demo jako sygnał zaufania do czasu pierwszych płacących klientów. Przesadne obietnice na etapie MVP wywołują efekt odwrotny; strona, która przyznaje "jeszcze walidujemy", budzi większe zaufanie. https://www.indiehackers.com/post/2c96b9c1c5 , https://www.producthunt.com/p/general/what-makes-you-trust-a-new-saas-product , https://www.indiehackers.com/post/your-saas-doesn-t-have-a-traffic-problem-it-has-a-trust-problem-1f6b72e05f , https://dev.to/muhammadfaizan/why-users-dont-trust-new-saas-products-and-how-to-fix-it-22ef
- **[F]** Produkty danych dużych graczy budują zaufanie metodologią: PitchBook opisuje proces (crawlery i źródła wtórne, potem zespoły weryfikujące), Statista podkreśla ocenę wiarygodności źródeł, Crunchbase News ma jawną stronę metodologii z datą "migawki" danych; multiples.vc pokazuje datę ostatniej weryfikacji przy stronach. Wspólny mianownik: nazwane typy źródeł, krok weryfikacji, data aktualności, opisana metodologia. https://pitchbook.com/research-process , https://www.statista.com/business/our-data , https://news.crunchbase.com/methodology/ , https://multiples.vc/compare/methodology
- **[W]** Flagler ma już naturalny, rzadki w Polsce wyróżnik: statusy dowodu (Zweryfikowane / Szacunek / AI niezweryfikowane / Prognoza), dziedziczenie najsłabszego statusu, brak oceny przy braku danych. To jest "dowód przez metodologię" i powinien być w hero, a nie w sekcji nr 8.

### 1.2 Roadmapa i "co jest, a czego nie ma"

- **[F]** Zgodna rada: format Now / Next / Later bez dat, status przy każdej pozycji (Planowane / W toku / Dostępne), jawna informacja, że kolejność jest bieżącym przekonaniem, a nie obietnicą; deklarowana częstotliwość aktualizacji (np. miesięczna); publikować tylko to, w co jest się pewnym; zdjęcie publicznej roadmapy szkodzi bardziej niż jej brak. Słowa tworzą domyślny poziom pewności ("Next" brzmi pewniej niż "Później"). https://www.prodpad.com/blog/the-public-roadmap/ , https://www.pendo.io/pendo-blog/a-new-way-to-structure-your-roadmap , https://www.launchnotes.com/blog/public-product-roadmap , https://www.productlift.dev/blog/complete-guide-public-roadmaps/ , https://announcekit.app/blog/public-roadmap/ , https://feedback.mintlify.com/blog/public-product-roadmap
- **[W]** Flagler ma dwa różne słowniki statusu na jednej stronie: dostępność funkcji (W makiecie / Częściowo / W przygotowaniu) oraz jakość danych (Zweryfikowane / Szacunek / AI niezweryfikowane). Oba są wartościowe, ale wizualnie podobne (kolorowe plakietki) i łatwo je pomylić. Wymaga rozdzielenia.
- **[W]** Uczciwość jest już mocną stroną (odznaki, "Dane demonstracyjne", FAQ "Co jest dostępne teraz?"). Problem jest odwrotny: jest jej za dużo naraz w jednym miejscu (każda pozycja ma plakietkę), co przesuwa wrażenie z "to działa" na "to prawie nic nie działa". Rozwiązanie: grupować (Teraz w makiecie / Następne / Później), a nie oznaczać każdą linię.

### 1.3 Cennik: freemium vs trial vs waitlist, przełącznik, kotwiczenie

- **[F]** Benchmarki ChartMogul/ProductLed (styczeń 2026, w streszczeniu Userpilot): freemium 3-5% "dobrze" i 8-12% "świetnie"; trial bez karty 4-6% i 10-15%; reverse trial 4-6% i 8-12% (różnica niemal nieistotna statystycznie, mała próba); trial z kartą 25-35% i 50-60%. Surowy % konwersji wprowadza w błąd, bo freemium daje więcej zapisów; w przeliczeniu na 1000 odwiedzających freemium może dać więcej płacących. W B2B freemium wymaga skali. https://chartmogul.com/reports/saas-conversion-report/ , https://userpilot.com/blog/free-trial-vs-freemium/ , https://amplitude.com/en-us/blog/reverse-trial
- **[F]** CXL: najdroższy plan na początku kotwiczy percepcję środkowego; trzy plany pobiły cztery w jednym teście; wyróżniony plan testuj; przełącznik rocznego z widocznym rabatem, domyślnie roczny (dla przepływów gotówkowych); pod planami FAQ z obiekcjami; CTA nie musi mówić "Kup teraz". https://cxl.com/blog/pricing-page/ . Inne źródła: standardowy rabat roczny 15-20%, nazwy planów lepiej opisują klienta niż strukturę wewnętrzną (Starter/Pro nic nie mówią). **[?]** Tu liczby (np. +68%) to case'y dostawców. https://www.saasframe.io/md/blog/10-ui-patterns-that-drive-pricing-pages-conversions-in-2026 , https://dodopayments.com/blogs/pricing-page-conversion-optimization
- **[F]** Polskie narzędzia SaaS: Brand24 podaje ceny **netto** (399 zł Individual / 299 zł rocznie, 699/599 Team, 1049/899 Pro "najpopularniejszy", 1499/1299 Business, Enterprise od 2999 zł tylko rocznie), przełącznik Miesięcznie/Rocznie ("2 miesiące gratis", realnie ok. 25% niżej), 14 dni trialu bez karty, limity jako liczba fraz/wzmianek/użytkowników/częstotliwość odświeżania. Landingi: netto bez kwoty brutto, rozliczenie roczne "2 miesiące gratis" (ok. 16,7%), plany Build / Optimize (rekomendowany) / Scale / Enterprise, 14 dni testów. https://www.brand24.pl/cennik/ , https://landingi.com/pl/cennik/
- **[W]** Wzorzec polski: **cena netto jako główna, bez brutto** (brutto pojawia się w koszyku), dwa miesiące gratis przy rocznym, trial 14 dni zamiast freemium, plany opisywane limitami zrozumiałymi dla kupującego. Flagler idzie w drugą stronę: wyraźnie podaje netto i brutto, co jest bezpieczniejsze komunikacyjnie, ale wizualnie zagęszcza kartę.
- **[F]** Psychologia ceny: efekt lewej cyfry (199 jest kodowane jako "1xx", a nie "200"); dowody dotyczą głównie detalu konsumenckiego, część badań jest krytykowana za małe próby (Ohio State, kawa). Nie znalazłem badań 199 vs 200 w B2B SaaS. https://retailwire.com/discussion/ending-prices-that-end-in-99-cents/ , https://umbrex.com/resources/frameworks/pricing-frameworks/charm-pricing/ . **[W]** W B2B (kupujący firmowy, faktura, koszt) efekt jest słabszy. 199 zł netto ma sens głównie jako **próg "kartą firmową bez zgody"** (hipoteza, brak źródła) oraz jako cena poniżej Brand24 Individual (399 zł) i powyżej typowych narzędzi "dla jednoosobowych" (Landingi Build 79 zł). Zalecam test, nie dogmat.

### 1.4 Pre-sprzedaż, rabat założycielski

- **[F]** Praktycy: pre-sprzedaż jest silniejszym testem niż ankieta czy sam e-mail; ludzie, którzy odmawiają zapłaty, częściej mówią dlaczego; "natychmiastowe tak" sygnalizuje cenę za niską; głębokie rabaty nie zmieniają decyzji tych, którzy i tak nie zapłacą; ogranicz liczbę miejsc (20-50 to częste widełki; przy lifetime 50-100) i nazywaj to "founding member", nie "lifetime"; fake door (strona cenowa z klikalnymi planami bez płatności) to test bez płatności. https://www.failory.com/blog/how-to-pre-sell-your-saas , https://membership.io/blog/founding-member-pricing , https://www.getmonetizely.com/articles/how-to-set-pre-revenue-saas-pricing-when-you-havent-found-product-market-fit-yet , https://kinde.com/learn/billing/pricing/early-customer-pricing-finding-the-balance-between-learning-and-revenue/ . **[?]** Brak rzetelnych danych o wpływie rabatów założycielskich na churn i LTV.
- **[W]** Cena 99 zł jako wejściowa ma sens wyłącznie jako **ograniczona czasowo i liczbowo** oferta założycielska (np. 12 miesięcy dla pierwszych N osób), nie jako stała cena planu. Inaczej 99 zł zakotwiczy wartość Professional poniżej kosztu obsługi danych.

### 1.5 Wideo demo

- **[F]** Zalecenie "60-90 s" to konwencja blogów, nie wynik badania długości. Raport Unbounce: strony z wideo mają przeciętnie nie lepszą lub gorszą konwersję (zwłaszcza przy stronach z klikaniem, nie z formularzem); sensowny jest test z/bez. Szczegółowe demo bywa lepsze niżej, po rozgrzaniu odbiorcy. Wartości "+80-86%" są wątpliwe. https://unbounce.com/landing-page-optimization/video-on-landing-pages , https://wistia.com/learn/marketing/how-to-use-video-on-landing-pages , https://improvado.io/blog/landing-page-videos , https://cxl.com/blog/optimize-videos/
- **[W]** Dla produktu przed startem wideo to **dowód istnienia** (zastępuje trial), więc ma wartość inną niż w typowych testach. Mimo to: nie autoplay, nie jako jedyna droga zrozumienia oferty, napisy zawsze, a placeholder "wideo w przygotowaniu" jest gorszy niż brak wideo.

### 1.6 Formularz listy oczekujących

- **[F]** Benchmarki zapisów na waitlistę są rozrzucone (2-5% średnia, 10-15% top; ciepły ruch 25-45%, zimny 10-20%, płatny 3-10%); SeedProd: 5-10% to najbardziej obronny zakres dla ruchu mieszanego, a "25-85%" zwykle mierzy co innego. Jedno pole (e-mail) daje najwyższą konwersję; dodatkowe pola kosztują ok. 15% (dwa) i 30-40% (trzy i więcej) według jednego przewodnika. Kierunek dobrze poparty, liczby nie. https://www.seedprod.com/coming-soon-page-conversion-rate/ , https://blog.getlaunchlist.com/blog/why-is-my-waitlist-not-converting , https://medium.com/@soyzamudio/maximizing-waitlist-conversion-rates-data-driven-strategies-6856cb91f83b
- **[F]** Po zapisie: natychmiastowe proste potwierdzenie, a potem osobna, późniejsza wiadomość dla beta; mail ma dotrzymać obietnicy ze strony zapisu; krótką ankietę segmentacyjną dawaj na stronie "dziękujemy" lub jako jedno kliknięcie w mailu, z ścieżką zapasową dla pominiętych. https://posthog.com/handbook/marketing/onboarding-and-lifecycle-emails , https://rightmessage.com/resources/email-list-onboarding , https://baremetrics.com/blog/onboarding-welcome-email
- **[W]** Flagler ma e-mail + "Kim jesteś?" (opcjonalnie) + zgodę. To już blisko optimum. Zmiana: w hero tylko e-mail, "Kim jesteś" przenieść na stronę po zapisie.

### 1.7 SEO i akwizycja dla produktu danych

- **[F]** Programmatic SEO działa, gdy strony opierają się na unikalnych danych i spełniają intencję; w innym razie to "thin content". Mueller (cytowany przez Ahrefs) nazwał to "często fantazyjnym szyldem na spam". Narzędzia interaktywne (kalkulatory) są trudniejsze do zastąpienia przez streszczenie AI. Zalecane: progi jakości przed publikacją i indeksacją, przycinanie stron bez ruchu. https://ahrefs.com/blog/programmatic-seo/ , https://www.texta.ai/blog/thin-content-programmatic-pages , https://hashmeta.com/blog/how-to-avoid-thin-pages-in-programmatic-deployments-a-complete-guide
- **[F]** Google definiuje nadużycie masowej treści (scaled content abuse) jako masowe tworzenie stron o małej wartości dla użytkownika, niezależnie od metody (w tym AI i przeróbki cudzych treści). https://developers.google.com/search/docs/essentials/spam-policies
- **[F]** Polski SEO: zapytania głównie po polsku; trudność to odmiana i znaki diakrytyczne; unikać dosłownych tłumaczeń; UTF-8 w URL i treści; w programmatic SEO uwaga na thin content przy skalowaniu. https://delante.co/seo-in-poland/ , https://blckalpaca.at/pl/baza-wiedzy/seo-geo/miedzynarodowe-seo-programmatic-seo.md , https://www.ranktracker.com/blog/a-complete-guide-for-doing-seo-in-poland . **[?]** Brak danych o wolumenach zapytań typu "wielkość rynku X w Polsce" i "PKD ..." (trzeba sprawdzić w Search Console / Senuto / Ahrefs).
- **[F]** LinkedIn/newsletter dla założyciela B2B: konto osobiste zamiast firmowego; 3-5 powtarzalnych tematów; posty z samodzielną wartością i naturalnym linkiem; format "ostra obserwacja rynku + własne dane"; wolniejszy wzrost bez istniejącej publiczności. Źródła to blogi agencji i narzędzi. https://www.orbitmedia.com/blog/linkedin-newsletter-best-practices/ , https://www.animalz.co/blog/linkedin-playbook-b2b-startups , https://www.promiseclick.com/blog/linkedin-newsletter-strategy-b2b
- **[W]** Dla Flaglera najmocniejsza pętla: publiczny, **sprawdzalny** profil rynku (z CR5, CAGR, źródłami) -> post "liczba tygodnia ze źródłem" na LinkedInie -> zapis do newslettera/listy. Ostrzeżenie: strony demo (VetGroup (demo) itd.) nie mogą być indeksowane.

### 1.8 Typowe błędy landingów produktów danych

- **[F]** Brak jednej obietnicy, żargon i zbyt wiele wyborów obniżają skuteczność; niejasne CTA; copy niezgodne z obietnicą, która przyprowadziła użytkownika. Brak źródeł szczegółowo o "przeładowaniu zrzutami ekranu". https://moosend.com/blog/landing-page-mistakes , https://usertesting.com/blog/7-landing-page-mistakes-to-avoid , https://klientboost.com/cro/landing-page-mistakes/ , https://www.productmarketingalliance.com/win-hearts-not-eye-rolls-the-pmms-guide-to-customer-centric-messaging/
- **[W]** Wzorce błędu specyficzne dla danych: (1) pokazywanie 6 rodzajów liczb naraz; (2) skróty (CR5, CAGR, EBITDA, PKD) bez glosy; (3) obietnica "wszystko o rynku" zamiast jednej decyzji (np. "czy wejść na ten rynek"); (4) dane demonstracyjne wyglądające jak prawdziwe; (5) cały produkt w hero zamiast jednego wyniku.

### 1.9 Prawo i zgodność (tematy do sprawdzenia z prawnikiem, nie porada)

- **[F]** Konsumenci: ceny brutto; "netto plus VAT" w umowach i reklamach dla konsumentów jest według UOKiK praktyką naruszającą zbiorowe interesy konsumentów (kary). Przedsiębiorcy (B2B): netto dopuszczalne, ale musi być wyraźnie oznaczone, bo art. 3 ust. 3 ustawy o informowaniu o cenach (9 maja 2014) tworzy domniemanie, że podana cena zawiera VAT; kara do 20 000 zł (art. 6 ust. 1), 40 000 zł przy recydywie. https://poradnikprzedsiebiorcy.pl/-jak-podawac-ceny-towarow-i-uslug-zeby-uniknac-problemow-i-kar , https://europa.eu/youreurope/citizens/consumers/unfair-treatment/unfair-pricing/index_pl.htm
- **[W]** Ryzyko Flaglera: strona sprzedająca kurs Market Mastery (2 490 zł) może trafić do konsumentów (osoby fizyczne bez działalności). Wtedy cena brutto, prawo odstąpienia i informacje przedkontraktowe. Ceny planu Professional kierowane tylko do przedsiębiorców wymagają jasnego "dla firm, netto + 23% VAT" i najlepiej NIP przy zakupie. Do prawnika: kto jest kupującym kursu.
- **[F]** Omnibus: przy obniżce ceny wobec konsumentów podaje się najniższą cenę z 30 dni przed obniżką (art. 4 ust. 2-5 ustawy o informowaniu o cenach); UOKiK karze nieprecyzyjne oznaczenia. **[?]** Nie potwierdziłem, czy dotyczy B2B. https://www.parp.gov.pl/component/content/article/86157:oznaczenie-obnizek-cen-w-jaki-sposob-zrobic-to-prawidlowo . **[W]** "Cena założycielska 99 zł" przy planowanej cenie 199 zł jest ofertą, nie obniżką, ale rama ("było/jest") może wejść w ten reżim przy konsumentach. Do prawnika.
- **[F]** Marketing e-mail: RODO nie wymaga zgody dla każdego marketingu bezpośredniego (może być uzasadniony interes), ale dla komunikacji elektronicznej obowiązuje odrębna zgoda z przepisów o łączności (poprzednio art. 172 Prawa telekomunikacyjnego, obecnie Prawo komunikacji elektronicznej, art. 398, które nie rozróżnia B2B od B2C), oraz ustawa o świadczeniu usług drogą elektroniczną (art. 10). Double opt-in nie jest wprost obowiązkiem, ale jest najprostszym dowodem zgody. Obowiązek informacyjny art. 13 RODO (administrator, cele, podstawa, skarga do PUODO, skutki niepodania). https://www.parp.gov.pl/component/content/article/71129:marketing-e-mailowy-jak-prowadzic-go-w-firmie-legalnie-aby-ciagle-byl-skuteczny (może zwracać 403 w narzędziach), https://www.wolterskluwer.com/pl-pl/expert-insights/jak-prowadzic-dzialania-marketingowe-zgodnie-z-rodo , https://bezprawnik.pl/newsletter-zgodnie-z-prawem/ , https://www.parp.gov.pl/component/content/article/83704:zgoda-czy-prawnie-uzasadniony-interes-w-marketingu-bezposrednim-ktora-przeslanke-stosowac . **[?]** Brak oficjalnego stanowiska UODO w wynikach; numeracja przepisów po zmianach wymaga weryfikacji w ISAP.
- **[F]** Reklama porównawcza (art. 16 uznk, tekst jedn. Dz.U. 2026 poz. 85 wg lexlege): dopuszczalna, gdy nie wprowadza w błąd, porównuje istotne, sprawdzalne i typowe cechy, nie dyskredytuje. https://lexlege.pl/ustawa-o-zwalczaniu-nieuczciwej-konkurencji/art-16/ , https://www.ifirma.pl/blog/reklama-porownawcza-definicja-i-przyklady-jakie-zasady-prawne-obowiazuja/ . **[W]** Tabela "Rozproszony research vs Flagler" z ChatGPT/Excelem/Notion w tle to porównanie z produktami nazwanymi w sąsiednim tekście; sprawdzić z prawnikiem i unikać wskazywania marek.
- **Lista tematów dla prawnika:** (a) netto/brutto i grupa docelowa (B2B-only vs konsumenci), (b) regulamin sprzedaży, prawo odstąpienia i treści cyfrowe dla kursu, (c) pre-sprzedaż i zaliczki (zwrot, termin dostarczenia, ryzyko niedostarczenia), (d) podstawy prawne i treść zgody/klauzuli dla listy, retencja danych z listy, (e) oznaczenia "dane demonstracyjne", "prognoza", "AI" jako informacja o charakterze danych a ryzyko wprowadzenia w błąd (UOKiK, uznk), (f) wskazywanie nazw firm z "(demo)" (nawet fikcyjne nazwy mogą przypadkowo pasować do istniejących podmiotów), (g) licencje i prawa do danych GUS/PKD oraz do cytowanych raportów, (h) oznaczanie treści sponsorowanych/afiliacyjnych na LinkedIn i w newsletterze, (i) regulamin newslettera, (j) cookies i analityka (zgody na narzędzia pomiarowe).

---

## 2. Krytyka naszych trzech części landingu

Pliki: LandingApp.dc.html (część 1: hero, filary, możliwości), LandingApp2.dc.html (część 2: ekrany, dlaczego, dane, dla kogo), LandingApp3.dc.html (część 3: cennik, wczesny dostęp, autor, FAQ, formularz).

### 2.1 Co jest mocne

1. **Jedyny w swoim rodzaju dowód: model statusów dowodu** (Zweryfikowane / Szacunek / AI niezweryfikowane / Prognoza) plus dziedziczenie najsłabszego statusu, "brak oceny przy braku danych" (HR: n/d), "obie wartości z definicjami" (8,4 vs 9,6 mld zł). To jest właśnie "dowód przez metodologię" (sekcja 1.1). Trzeba go wyciągnąć na górę.
2. **Dyscyplina uczciwości**: banner "Makieta strony", plakietki "Dane demonstracyjne", "(demo)" przy firmach, FAQ "Co jest dostępne teraz?", "Ceny i limity mogą się zmienić do startu". Spełnia zakaz przedstawiania planowanych funkcji jako dostępnych w większości miejsc.
3. **"Dla kogo / nie dla kogo"** (część 2, dół): wzorzec, który praktycy uznają za sygnał szczerości. Ale jest na końcu.
4. **Pytanie "Skąd jest ta liczba?"** jako oś narracji (porównanie "rozproszony research vs Flagler" i scenariusz 4). To jest realna obietnica dająca się streścić jednym zdaniem.
5. **Mapa rynków z "3 z 18 profili"** i status przy każdym wierszu: pokazuje stan faktyczny zamiast ogólnika.
6. **Przełącznik "Rocznie (10 miesięcy zamiast 12)"**: jasny, zgodny z polskim wzorcem "2 miesiące gratis" (Brand24, Landingi).
7. **Formularz**: e-mail + opcjonalne "Kim jesteś?" + checkbox zgody, komunikat o błędzie, brak wymuszonego imienia. Dobry szkielet.
8. **Autor** (Aron Formela): konkretna biografia, informacja "Flagler zaczął jako własne narzędzie do analizy rynków" (autentyczna historia produktu).

### 2.2 Co osłabia konwersję (z cytatami i poprawkami)

**A. Hero (część 1)**

| Problem | Cytat z kopii | Dlaczego szkodzi | Poprawka |
|---|---|---|---|
| H1 po angielsku, ogólnikowy | "Your market. Your advantage." | Polski kupiec MŚP nie dowiaduje się, co to jest ani co zyska; tagline marki to nie obietnica. **[W]** | Tagline zostaje jako znak marki (nad nagłówkiem lub w stopce). H1 po polsku, konkretny (sekcja 4). |
| Podtytuł przeładowany czasownikami i obietnicą niedostępnej funkcji | "...pomaga przedsiębiorcom analizować rynki, rozumieć ich ekonomikę, monitorować konkurencję i identyfikować możliwości biznesowe. Łączy ustrukturyzowane dane gospodarcze, wyspecjalizowany research AI i narzędzia wspierające decyzje strategiczne." | Cztery obietnice zamiast jednej; "monitorować konkurencję" jest w całości "W przygotowaniu", a stoi w czasie teraźniejszym (konflikt z zasadą: planowane ≠ dostępne). "wyspecjalizowany research AI" też jest w przygotowaniu. | Jedno zdanie o jednym wyniku + jedno zdanie o dowodzie (sekcja 3, hero). Usunąć "monitorować" z lede lub dopisać "(w planach)". |
| CTA główne zbyt długie, pasywne | "Dołącz do listy oczekujących na wczesny dostęp" | Mówi o czekaniu, nie o zyskach; 7 słów. | Krótsze, z korzyścią lub niskim ryzykiem (sekcja 4). |
| CTA wtórne przyznaje "nie ma" w hero | "Zobacz, co jest, a co w przygotowaniu" | Dobra intencja, ale otwiera ścieżkę do listy braków, zanim widz zobaczy wartość. | Zamienić na "Zobacz demo na danych przykładowych" (prowadzi do filmu/ekranów); status funkcji pokazywać niżej. |
| Brak pola e-mail w hero | tylko przyciski | Główne CTA przewija użytkownika na dół trzeciej części; waitlisty z jednym polem w pierwszym ekranie zwykle wygrywają **[F/W]**. | Jednopolowy formularz e-mail w hero (e-mail + przycisk). "Kim jesteś?" po zapisie. |
| Brak dowodu i założyciela w hero | (brak) | Zero sygnału zaufania w pierwszym ekranie. | Linia pod CTA: "Budujemy to jawnie: [imię], założyciel. Dane na tej stronie są demonstracyjne." + link do "Jak liczymy". |
| W podglądzie profilu w hero dwie z czterech liczb mają plakietkę "AI · niezweryfikowane" | Marża EBITDA 18%, CR5 14,9% | Pierwsza prezentacja produktu kojarzy go z niepewnymi liczbami. To celowa uczciwość, ale bez objaśnienia czytana jako słabość. | Dodać podpis: "Tak pokazujemy poziom pewności przy każdej liczbie." i wyeksponować jedną liczbę "Zweryfikowane" jako przykład. |
| Żargon bez glosy | CR5, CAGR, EBITDA, PKD, łańcuch wartości | Właściciel MŚP nie zna CR5. **[W]** | Przy pierwszym użyciu glosa w dymku lub nawiasie ("CR5: udział 5 największych firm"). |

**B. Filary i scenariusze (część 1)**

- **"Discover. Analyze. Monitor." po angielsku jako główna struktura**, a trzeci filar jest w całości "W przygotowaniu" (cały Monitor, plus "Rosnące kategorie", "Wyspecjalizowane narzędzia AI"). Strona w pierwszych sekcjach mówi o trzech filarach, z których jeden nie istnieje. **Poprawka:** filary zostają jako architektura marki, ale w UI: Discover i Analyze jako "Dziś w makiecie", Monitor jako "Następny etap" z jedną linią zamiast czterech pozycji.
- **Pięć scenariuszy z wbudowanymi miniekranami** (tabela PKD, top 5, ranking z wagami, karta źródła, arkusz z formułą) w jednej części, plus osiem ekranów w części 2. To ten sam materiał pokazany dwa razy. **[W]** Ryzyko przeładowania (błąd z sekcji 1.8). **Poprawka:** na landingu trzy scenariusze (wybór rynku, struktura i konkurencja, skąd jest liczba); porównanie, arkusz i okazje przenieść na stronę "Ekrany".
- **Plakietki przy każdej pozycji** (sekcja 1.2): zastąpić grupowaniem "Teraz w makiecie / Następne / Później" + jedno zdanie o statusie roadmapy bez dat.

**C. Wideo (część 1)**

- Modal "Flagler w 90 sekund 1:30" z komunikatem "Demo wideo jest w przygotowaniu" i scenariuszem scen. **[W]** Placeholder wideo na stronie to sygnał "wciąż nic nie ma". Uczciwsze i skuteczniejsze: albo prawdziwy film (sekcja 6), albo samodzielna lista scen jako "Co zobaczysz w demo" bez fałszywego odtwarzacza. Jeżeli ma zostać, to jako jedno-linijkowy wpis "Film demo: [data]" i opcja "Powiadom mnie".
- Czas 90 s vs docelowe 75 s (patrz sekcja 6).

**D. Część 2: ekrany, dlaczego, dane**

- **Tabela "Rozproszony research vs We Flaglerze"**: kolumna "We Flaglerze" jest w czasie teraźniejszym ("Źródło, link, data, definicja i status dowodu przy liczbie") i bez odznak "W makiecie". Do tego nazwy ChatGPT, Excel, Notion w tekście wprowadzenia. Ryzyko: wprowadzenie w błąd co do dostępności + reklama porównawcza (sekcja 1.9). **Poprawka:** dopisać kolumnie nagłówek "W makiecie dziś" lub plakietkę, usunąć nazwy marek ("notatki, arkusze i narzędzia AI ogólnego przeznaczenia").
- **"Research jest funkcją. Przewagą jest informacja. Wartość daje zgromadzona i uporządkowana wiedza o rynkach..."**: to obietnica, której produkt jeszcze nie spełnia (baza = dane demonstracyjne; "import danych GUS jest planowany"). To najważniejsza luka retoryczna: **główna przewaga to dane, a danych jeszcze nie ma**. **Poprawka:** napisać wprost: "Dziś pokazujemy mechanizm na danych przykładowych. Pierwsze prawdziwe profile: [N] rynków z [źródło], planowane [okno]." Jeśli nie ma daty, podać kryterium ("startujemy, gdy [N] profili ma status Zweryfikowane lub Szacunek").
- **Absolutne obietnice AI**: "AI nie wymyśla danych", "AI wspiera research, ale nie przedstawia niepotwierdzonych informacji jako faktów". Jako zasada projektowa jest dobra, ale jako twierdzenie o produkcie bez AI jest nieweryfikowalna i bywa złamana pierwszym błędem. **Poprawka:** "Projektujemy tak, żeby liczba z AI zawsze miała widoczny status 'AI · niezweryfikowane', dopóki nie sprawdzimy źródła."
- **Dwie rodziny plakietek w jednym rejestrze wizualnym** (pill'e): feature-status (W makiecie, Częściowo, W przygotowaniu) i evidence-status (Zweryfikowane, Szacunek, AI, Prognoza). Użytkownik może uznać "Szacunek" za status funkcji. **Poprawka:** evidence-status jako ikony/kolor w tabeli danych (np. kropka + etykieta), feature-status jako wąska etykieta tekstowa przy nagłówku sekcji.
- **Ekrany Mapa rynków**: pięć pierwszych wierszy (Przetwarzanie przemysłowe, Handel, Budownictwo, ...) mają "AI · niezweryfikowane" i "CAGR n/d". Pierwsze wrażenie z mapy: dane wyglądają na niewiarygodne. Tłumaczenie wyżej (podpis objaśniający).
- **8 zakładek z szablonami {{t.label}}**: dużo treści; sprawdzić czy zakładki na telefonie nie wymagają przewijania w poziomie i czy po kliknięciu użytkownik wie, że może przejść dalej (kontynuacja do "Przykładowy przepływ").
- **"Dla kogo jest Flagler / To nie jest dla Ciebie"**: świetne, ale schowane na końcu części 2. Powinno być w pierwszym ekranie po hero (pasek "Dla: właściciele MŚP, founderzy, doradcy; nie dla: gotowych raportów AI").

**E. Część 3: cennik**

- **Cztery karty planów, z których dwa nie istnieją i prawie wszystkie funkcje mają plakietkę "W przygotowaniu"**; Explorer (0 zł "na stałe, bez karty") ma wszystkie cztery pozycje w przygotowaniu; Professional: 2 z 7 pozycji w makiecie. Czytelnik ocenia 199 zł za roadmapę. **[W]** Sygnał: "płacisz za plany". Poprawka w sekcji 5.
- **Business i Enterprise z cenami i oznaczeniem "Docelowa architektura"**: żargon wewnętrzny ("architektura"). W oczach kupującego to jest "nie dostępne". Zostawić wiersz-zajawkę bez kart.
- **"Na stałe, bez karty" przy Explorerze**: obietnica "na zawsze" dla planu, który jeszcze nie istnieje i może zmienić zakres. **Poprawka:** "Plan bezpłatny: planujemy, bez karty".
- **Wielokrotne [DO POTWIERDZENIA] / [LINK ...]** (cena startowa, VAT, termin bety, termin sprzedaży, zakres wiadomości, LinkedIn, newsletter): jeśli którakolwiek trafi na publiczną stronę, kasuje zaufanie. **P0 do usunięcia lub zastąpienia konkretnym zdaniem.**
- **Kurs Market Mastery na stronie cennika Flaglera**: łączy dwa produkty o różnych kupujących i reżimach prawnych (konsument vs firma), niejasne netto/brutto ("cena netto czy brutto" wprost w kopii). **Poprawka:** przenieść do osobnej strony/paska; w cenniku jedna linia "Kurs Market Mastery zawiera 3 miesiące Professional (zob. strona kursu)".
- **Autor po cenniku**: kolejność powinna być odwrotna (autor/zaufanie przed prośbą o wejście).
- **Generyczny nagłówek cennika**: "Abonament, który rośnie razem z Twoimi potrzebami" (komunał). **Poprawka:** "Jedna cena na start: [Professional], dla zespołów później" lub opis hipotezy wprost.
- **Ścieżka "Jak wygląda droga do Flaglera"**: trzeci krok ("Wczesny dostęp i zakup. Termin ... [DO POTWIERDZENIA]") jest pusty. Podać okno lub kryterium startu.
- **Formularz**: zakres wiadomości [DO POTWIERDZENIA]; "Zgadzam się na kontakt w sprawie wczesnego dostępu..." jest zgodą ogólną i niedoprecyzowaną; brak klauzuli art. 13, brak informacji o double opt-in i częstotliwości. Opcja "Inwestuję" w "Kim jesteś?" mówi o innym celu (inwestorzy) niż reszta, bo wymaga innej odpowiedzi niż kupujący; zostawić, ale rozdzielić (np. "Inwestor lub partner").
- **Powtarzalne "Dołącz do listy oczekujących"** (5+ razy) jest spójne, ale nie testuje wariantów i brzmi bierne.

### 2.3 Poprawki nagłówków i mikrocopy (propozycje do wklejenia)

| Gdzie | Dziś | Proponuję |
|---|---|---|
| H1 hero | "Your market. Your advantage." | "Sprawdź rynek, zanim w niego wejdziesz. Z każdą liczbą wiesz, skąd jest." (lub wariant z sekcji 4) |
| Podtytuł | 3 zdania o platformie | "Flagler to platforma do analizy rynków w Polsce: wielkość, wzrost, konkurencja, okazje. Przy każdej liczbie widzisz źródło i poziom pewności. Dziś: makieta na danych przykładowych, zamknięta beta wkrótce." |
| CTA główne | "Dołącz do listy oczekujących na wczesny dostęp" | "Zapisz się na wczesny dostęp" (przycisk obok pola e-mail) |
| CTA wtórne | "Zobacz, co jest, a co w przygotowaniu" | "Zobacz demo na danych przykładowych" |
| Mikrocopy pod polem | brak | "Bez karty. Jedna wiadomość potwierdzająca, potem raz w miesiącu aktualizacja. Wypiszesz się jednym kliknięciem." |
| Sekcja filarów | "Discover. Analyze. Monitor." | "Trzy etapy pracy z rynkiem. Dziś w makiecie: Odkrywaj i Analizuj. Następny etap: Monitoruj." |
| Wideo | "Zobacz Flaglera w działaniu... w około 90 sekund. Wideo jest w przygotowaniu." | usunąć odtwarzacz; "Film demo (75 s): [data]. Zostaw e-mail, wyślemy link." |
| Dane | "Dane, którym można ufać" | "Dane, które możesz sprawdzić" (zaufanie ma być weryfikowalne, nie deklarowane) |
| Cennik H2 | "Abonament, który rośnie razem z Twoimi potrzebami" | "Cennik (wersja robocza, zmieni się do startu)" |
| Plan Explorer | "0 zł na stałe, bez karty" | "0 zł. Planujemy bezpłatny plan z publiczną mapą rynków. Bez karty." |
| Plan Professional | "{{pMain}} ... [DO POTWIERDZENIA...]" | "199 zł netto + 23% VAT / mies. (planowana cena). Cena założycielska: 99 zł netto + VAT przez 12 mies. dla pierwszych [N] osób z listy" (po decyzji, sekcja 5) |
| FAQ VAT | "Ceny podajemy netto i brutto przy 23% [DO POTWIERDZENIA]" | "Sprzedajemy firmom. Ceny podajemy netto, VAT 23% doliczamy na fakturze. Kwotę brutto widzisz przy każdej cenie." |
| Zgoda | "Zgadzam się na kontakt w sprawie wczesnego dostępu..." | "Zgadzam się na wiadomości e-mail od [administrator] o wczesnym dostępie do Flaglera i jego rozwoju. Mogę ją wycofać w każdej chwili. [Polityka prywatności]" (do uzgodnienia z prawnikiem) |
| Podziękowanie | "To makieta..." | "Sprawdź skrzynkę i kliknij link potwierdzający. Napiszemy: (1) gdy ruszy zamknięta beta, (2) czym różni się plan Professional. Nie obiecujemy daty." |

### 2.4 Kolejność sekcji: co zmienić

Dziś: hero -> demo wideo (placeholder) -> filary (z plakietkami) -> 5 scenariuszy -> [część 2] 8 ekranów -> przepływ -> porównanie z "rozproszonym researchem" -> dlaczego Flagler (7 kart) -> dane -> jedna tabela -> dla kogo -> [część 3] droga -> cennik (4 plany) -> porównanie planów -> kurs -> autor -> FAQ -> formularz.
Problemy: zaufanie (autor, metodologia, dla kogo) jest na końcu; formularz jest na samym dole; cena pojawia się po 15 sekcjach; trzy sekcje o danych rozrzucone w różnych częściach.
Proponowana kolejność w sekcji 3.

---

## 3. Propozycja nowej struktury strony (jedna strona + podstrony)

Zasada: jedna obietnica ("każda liczba ze źródłem i poziomem pewności"), jedno główne działanie (zapis e-mail), reszta jako pogłębienie. Typowa długość strony głównej: 9-10 sekcji.

| # | Sekcja | Cel | Treść (skrót) |
|---|---|---|---|
| 1 | **Hero** | Zrozumieć w 5 s: co, dla kogo, co robić | H1 (jedna obietnica), podtytuł, pole e-mail + CTA, pod spodem linia o stanie ("makieta na danych przykładowych"), zrzut profilu rynku z plakietkami statusów. |
| 2 | **Pasek stanu i dla kogo** | Ustawić oczekiwania i odfiltrować | "Dziś: makieta. Wkrótce: zamknięta beta." + "Dla: właściciele MŚP, founderzy, doradcy. Nie dla: gotowych raportów AI, nie podejmie decyzji za Ciebie." |
| 3 | **Problem i przesunięcie** | Pokazać ból: liczby bez źródła | 3 pytania ("Skąd jest ta liczba?", "Co gdy źródła się różnią?", "Czy ten rynek jest rozdrobniony?") i odpowiedź Flaglera. Bez nazw cudzych produktów. |
| 4 | **Demo (film 75 s lub 3 ekrany)** | Zastąpić trial dowodem istnienia | Film z napisami; pod nim 3 kroki (mapa -> profil -> źródło). |
| 5 | **Trzy scenariusze** | Pokazać decyzje, nie funkcje | Wybierz rynek; Oceń konkurencję i strukturę; Sprawdź skąd liczba. Każdy: jedno zdanie + jeden ekran + plakietka stanu. |
| 6 | **Jak liczymy (metodologia)** | Główny dowód zaufania | 4 statusy dowodu, reguły (dziedziczenie, brak oceny bez danych, historia nie jest nadpisywana). Link do pełnej strony "Jak liczymy". |
| 7 | **Co jest, a co będzie (roadmapa)** | Uczciwie zaplanować | Teraz w makiecie / Następne / Później, bez dat, deklarowana częstotliwość aktualizacji, zdanie "to bieżący plan, nie obietnica". |
| 8 | **Autor** | Twarz i historia | Zdjęcie, 3 zdania, weryfikowalne linki, "Flagler zaczął jako moje narzędzie". Kontakt e-mail. |
| 9 | **Cennik robocza hipoteza** | Pokazać, co kosztuje i kogo dotyczy | Dwa plany (Explorer, Professional), oferta założycielska, wiersz o planach dla zespołów, przełącznik m/r, netto + VAT. |
| 10 | **FAQ** | Zdjąć obiekcje | Co jest dostępne teraz; kiedy start; skąd dane; ile kosztuje; co dostanę po zapisie; VAT i faktura; dane osobowe. |
| 11 | **Końcowy formularz** | Domknąć | To samo pole e-mail co w hero, powtórzona obietnica i mikrocopy. |

Podstrony: **/ekrany** (osiem ekranów, porównanie z "rozproszonym researchem" po poprawkach), **/jak-liczymy** (metodologia), **/cennik** (pełny, po decyzjach w sekcji 5), **/roadmapa**, **/autor** lub O nas, **/kurs** (osobno), **/dziekujemy** (po zapisie: ankieta "Kim jesteś?" + jedno pytanie o cenę).

---

## 4. Pięć wariantów H1 i pięć wariantów CTA

Wszystkie warianty są zgodne z zakazem: nie obiecują monitoringu ani AI-researchu jako dostępnych.

### H1

1. **"Każda liczba o rynku ze źródłem i poziomem pewności."**
   Uzasadnienie: najbardziej unikalna i weryfikowalna obietnica produktu; wprost odpowiada na brak klientów (dowód przez metodologię). Ryzyko: dla osoby nieznającej problemu może brzmieć jak cecha, nie korzyść. **Rekomendowany jako H1 (z wariantem 3 jako podtytułem).**
2. **"Sprawdź rynek, zanim w niego wejdziesz."**
   Uzasadnienie: język decyzji i skutku; szeroki (przemawia do MŚP). Ryzyko: ogólny, każdy to mówi; wymaga mocnego podtytułu.
3. **"Wybieraj rynki na podstawie danych, a nie przeczucia."**
   Uzasadnienie: kontrast, łatwy do zapamiętania; dobrze pasuje do scenariuszy (ranking z wagami). Ryzyko: nieco powszechne; "dane" są jeszcze demonstracyjne, więc wymaga linii o stanie.
4. **"Mapa polskich rynków, na której widać, skąd pochodzi każda liczba."**
   Uzasadnienie: konkret produktu (mapa PKD, polskie rynki), dobre pod SEO i zrozumienie w 3 s. Ryzyko: "mapa" kojarzy się z geografią; trzeba dopisać "branż" ("Mapa polskich branż...").
5. **"Zrozum ekonomikę rynku: wielkość, wzrost, konkurencja. Ze źródłami."**
   Uzasadnienie: trzy konkretne rzeczy, których szukają kupujący; odpowiada na pytania z wyszukiwarki. Ryzyko: lista zamiast obietnicy; mniej emocji.

Test: warianty 1 vs 3 jako pierwsza para A/B, gdy ruch na stronie będzie wystarczający (tysiące odsłon; wcześniej opierać się na wywiadach 5-10 osób).

### CTA (przycisk obok pola e-mail)

1. **"Zapisz się na wczesny dostęp"** (zalecany na start): krótko, nazywa nagrodę (wczesny dostęp), nie obiecuje terminu.
2. **"Zarezerwuj miejsce w becie"**: tworzy poczucie ograniczonej liczby miejsc; użyć tylko jeśli beta faktycznie ma limit.
3. **"Chcę wczesny dostęp (bez karty)"**: pierwsza osoba i redukcja ryzyka; zgodne z polskim "bez karty" z trialów.
4. **"Zobacz demo na danych przykładowych"**: CTA drugorzędne (nie zapis); obniża próg dla niezdecydowanych, prowadzi do filmu/ekranów.
5. **"Wyślij mi link do bety"**: opisuje konkretne zdarzenie po kliknięciu; bardzo uczciwe wobec braku terminu; ryzyko: słabsze w emocji.

Zasada **[F/W]**: źródła mówią, że brzmienie CTA ma małe znaczenie, jeśli oferta jest jasna (CXL nie widział, by "Kup teraz" wygrywało z "Dołącz"); liczy się jedno główne działanie i powtórzenie go przy końcu.

---

## 5. Rekomendacja cennika i komunikacji ceny przed startem

### 5.1 Model wejścia: waitlist teraz, trial po starcie

- **Teraz (makieta, brak produktu):** lista oczekujących, bez płatności. Cena jako **hipoteza**, pokazana i testowana (fake door), bez przyjmowania pieniędzy. Pre-sprzedaż rozważyć dopiero, gdy będzie możliwy do obsłużenia zakres i regulamin (patrz ryzyka).
- **Po starcie:** publiczny plan Explorer (mapa i wybrane dane: silnik SEO i akwizycji, do którego prowadzą profile publiczne) + **14-dniowy trial Professional bez karty lub "reverse trial"** (na starcie pełny Professional, potem Explorer). Uzasadnienie: **[F]** trial bez karty daje 4-6% dobrze, 10-15% świetnie (ChartMogul); **[F]** freemium w B2B wymaga skali; **[W]** Explorer jako publiczna mapa pełni rolę SEO i dowodu, nie "plan freemium do konwersji". Polskie wzorce pokazują 14 dni (Brand24, Landingi).

### 5.2 Cena 199 zł netto/mies. (hipoteza)

- **[W]** Pozycjonowanie: powyżej "narzędzi dla jednoosobowych" (Landingi Build 79 zł netto/mies., rocznie), poniżej narzędzi monitoringu medialnego klasy Brand24 (Individual 299-399 zł netto), ale **bez własnych danych w momencie wyceny**. Cena 199 zł jest przekonująca tylko wtedy, gdy zakres Professional jest realny. Dziś realne są 2 z 7 funkcji (w makiecie).
- **Psychologia 199 vs 200:** efekt lewej cyfry istnieje w konsumenckim detalu; w B2B słabszy **[W]**; nie ma badań porównujących te dwie wartości **[?]**. Zalecenie: zostać przy 199 zł jako zapisie "199 zł netto", ale nie ufać temu efektowi; mierzyć kliknięcia planów (fake door).
- **Roczna:** 1 990 zł netto = "2 miesiące gratis" (rabat ok. 16,7%), zgodne z polskim wzorcem; pokazywać też "= 165,83 zł netto / mies.". **Domyślnie rocznie** (CXL); przy tak wczesnym etapie rozważyć domyślnie miesięczne dla niskiej bariery. Test A/B po starcie.
- **Kotwiczenie:** wyższe plany (Business 499, Enterprise od 1 990) kotwiczą 199, ale gdy mają wszystkie funkcje "W przygotowaniu", kotwica jest słaba i wygląda na zawyżanie zakresu. Kompromis: jeden wiersz "Dla zespołów i firm (później): Business od 499 zł netto, Enterprise od 1 990 zł netto. Napisz, jeśli chcesz być na liście." Nie karty, nie tabela 4 kolumn.
- **Nazwy planów:** Explorer / Professional są zrozumiałe, ale opisywać odbiorcę: "Explorer: poznajesz rynki", "Professional: analizujesz rynki na co dzień". Źródła: opis odbiorcy w nazwie lub podtytule pomaga wyborowi **[F]**.
- **Limity:** polskie narzędzia opisują limity konkretnie (Brand24: liczba fraz, wzmianek, użytkowników, częstotliwość odświeżania). Dla Flaglera naturalne osie to: liczba profili rynków, liczba firm w porównaniu (do 5 w makiecie), liczba zapytań AI na miesiąc, liczba użytkowników. **Nie podawać liczb, których nie da się dotrzymać**; napisać "limity ogłosimy przed startem".
- **Netto i brutto dla klienta polskiego B2B:** netto jako główna cena, wyraźnie "+ 23% VAT" przy każdej cenie (również w FAQ, meta, OG, mailach), a brutto drobnym drukiem lub po najechaniu. Powód: domniemanie, że cena zawiera VAT (art. 3 ust. 3 ustawy o cenach) **[F]**. Jeśli strona obejmuje też konsumentów (kurs), na tej części ceny brutto. Rozdzielić ścieżki.

### 5.3 Oferta założycielska (99 zł jako cena wejściowa)

**Propozycja do przetestowania (hipoteza, nie decyzja):**
- "Cena założycielska: **99 zł netto + VAT / mies. przez pierwsze 12 miesięcy** dla pierwszych [N] osób z listy, potem cena planu (obecnie planowana: 199 zł netto)."
- N: 50-100 osób (zakres z praktyki lifetime/founding **[F]**; dopasować do zdolności obsługi).
- Nazwa: "cena założycielska" lub "program wczesnego dostępu", nie "lifetime" **[F]**.
- Co daje w zamian: rozmowy 15 min, prawo głosu w roadmapie, nazwisko w kredytach (zgoda), feedback. Pre-sprzedaż jest testem kupowalności **[F]**.
- Test bez płatności: na stronie "dziękujemy" jedno pytanie: "Który plan wybrałbyś(-abyś)? Explorer / Professional 99 zł założycielski / Professional 199 zł / Dla zespołu". Dodatkowo cztery pytania cenowe typu Van Westendorp (metoda znana z literatury, nie sprawdzana w tym researchu **[?]**).
- Sygnał interpretacyjny: **[F]** "natychmiastowe tak" przy cenie = cena za niska; odmowy wyjaśniają powody.

**Ryzyka:**
1. **Zakotwiczenie na 99 zł**: późniejszy wzrost do 199 zł może wywołać oddalenie klientów; ograniczyć czasowo i liczebnie, zapisać w regulaminie.
2. **Brak produktu = ryzyko zaufania i prawne** przy pobieraniu pieniędzy (zwrot, termin, zakres, regulamin). Na etapie makiety nie pobierać opłat; jeśli pre-sprzedaż, to zwrotna zaliczka z jasnym terminem (do prawnika).
3. **Omnibus i "było/jest"**: nie prezentować 199 zł jako przekreślonej ceny wobec konsumentów; dla B2B niepotwierdzone **[?]**; do prawnika.
4. **Cannibalizacja kursu**: kurs Market Mastery (2 490 zł) zawiera 3 miesiące Professional (równowartość 597 zł netto przy 199 zł); jeśli Professional ma cenę założycielską 99 zł, "wartość w cenie kursu" spada. Rozstrzygnąć przed publikacją obu ofert.
5. **Zbyt wiele ofert**: Explorer, Professional, założycielska, kurs, wiersz Business/Enterprise. Max trzy decyzje na stronie.
6. **Brak danych w produkcie**: cena zależy od realnych danych; bez nich nawet 99 zł może być "za drogie za makietę".
7. **Brak dowodu popytu**: 5-10% konwersji waitlisty to szacunek zakresu **[?]**; rzeczywisty współczynnik zależy od ruchu.

### 5.4 Co pokazać na stronie cennika dziś (kolejność)

1. Nagłówek: "Cennik (robocza hipoteza, zmieni się do startu)" i jedno zdanie o statusie.
2. Dwie karty: Explorer (plan bezpłatny planowany) i Professional (199 zł netto + VAT, rocznie 1 990 zł; oferta założycielska).
3. Pod kartami lista "Co mamy dziś w makiecie / Co jest w planach" w trzech grupach.
4. Wiersz dla zespołów: Business od 499 zł, Enterprise od 1 990 zł (napisz).
5. FAQ cenowe (VAT, faktura, kiedy zapłacę, limity, zwrot, czy dane są prawdziwe).
6. Formularz (ten sam e-mail co w hero).

---

## 6. Skrypt wideo demo 75 s

Założenia: 16:9 i wersja pionowa do LinkedIn; napisy zawsze wypalone w obrazie (film ma działać bez dźwięku); dane na ekranach to **dane demonstracyjne**, widoczna plakietka "Dane demonstracyjne" przez cały film; brak twierdzeń o funkcjach "W przygotowaniu"; lektor (spokojny, bez entuzjazmu); ok. 165 słów (~130 słów/min plus pauzy); rozmiar: mp4, miniatura z tytułem; umieszczenie: pod hero lub w sekcji 4, **bez autoplay**, z napisami i transkrypcją pod filmem. **[F]** Konwencja 60-90 s i brak dowodu na "optymalną" długość; **[F]** wideo nie zawsze podnosi konwersję (Unbounce), więc testować z/bez.

| Czas | Scena | Ekran | Lektor | Napis na ekranie |
|---|---|---|---|---|
| 0:00-0:07 | Hook | Czarny ekran, potem arkusz z liczbą bez źródła i znakiem zapytania | "Wchodzisz na nowy rynek. Ktoś podaje liczbę. Skąd ona jest?" | "Skąd jest ta liczba?" |
| 0:07-0:17 | Mapa rynków | Mapa PKD, filtr "wartość od 1 mld zł" i "CAGR od 4%" | "Flagler zaczyna od mapy rynków opartej na PKD. Filtrujesz po wartości i wzroście i otwierasz profil." | "Mapa rynków (dane demonstracyjne)" |
| 0:17-0:30 | Profil rynku | Profil: wartość 8,4 mld zł, wzrost +7,2%, plakietki statusu przy liczbach | "W profilu widzisz wielkość, wzrost i strukturę. Przy każdej liczbie jest jej status: zweryfikowana, szacunek albo AI niezweryfikowane." | "Status dowodu przy każdej liczbie" |
| 0:30-0:42 | Źródło | Klik w liczbę: źródło, data, definicja, status | "Klikasz liczbę i widzisz źródło, datę, definicję i okres. Gdy źródła się różnią, widzisz obie wartości z definicjami." | "Dwie wartości, dwie definicje" |
| 0:42-0:54 | Konkurencja | Lista liderów, CR5 14,9%, napis "rozdrobniony" | "Struktura rynku wynika z liczb o firmach, nie z opinii. Tu pięciu największych ma 14,9 procent, więc rynek jest rozdrobniony." | "Struktura liczona z danych" |
| 0:54-1:05 | Porównanie i brak danych | Porównanie 3 rynków, jeden z napisem "n/d, brak danych" | "Porównujesz rynki według własnych wag. Gdy brakuje danych, Flagler nie zgaduje i nie wystawia oceny." | "Brak danych = brak oceny" |
| 1:05-1:15 | Uczciwy stan i CTA | Plansza: "Dziś: makieta na danych przykładowych. Wkrótce: zamknięta beta." + pole e-mail | "To jest dzisiejsza makieta na danych przykładowych. Budujemy ją jawnie. Zapisz się na wczesny dostęp, a napiszemy, gdy ruszy beta." | "Zapisz się na wczesny dostęp" |

Notatki produkcyjne: (1) nie pokazywać Monitora ani AI-researchu; (2) w kadrach nie używać prawdziwych nazw firm; (3) tytuł i opis filmu w polskim, z transkrypcją na stronie (SEO i dostępność); (4) miejsce: pod hero, miniatura z numerem czasu 1:15; (5) mierzyć odtworzenia i dociągnięcia do końca oraz konwersję zapisu dla oglądających vs nieoglądających (kontrola z Wistia: przykład 1% vs 15% to anegdota, nie dowód **[?]**).

---

## 7. Lista 25 poprawek (P0 / P1 / P2; koszt S / M / L)

Koszt: S = godziny, M = 1-3 dni, L = tydzień i więcej.

### P0 (przed jakąkolwiek publikacją i ruchem)

| # | Poprawka | Koszt |
|---|---|---|
| 1 | Usunąć lub wypełnić wszystkie placeholdery ([DO POTWIERDZENIA], [LINK ...], [DO UZUPEŁNIENIA]); zastąpić uczciwym zdaniem ("termin podamy, gdy ruszy zamknięta beta"). | S |
| 2 | Nowy H1 po polsku z jedną obietnicą (np. wariant 1 z sekcji 4); tagline "Your market. Your advantage." jako marka, nie nagłówek. | S |
| 3 | Poprawić podtytuł hero: usunąć "monitorować konkurencję" i "wyspecjalizowany research AI" z czasu teraźniejszego; dopisać zdanie o stanie ("makieta na danych przykładowych"). | S |
| 4 | Dodać pole e-mail w hero (jedno pole, CTA "Zapisz się na wczesny dostęp"); "Kim jesteś?" przenieść na stronę po zapisie. | M |
| 5 | Podłączyć prawdziwy zapis: double opt-in, klauzula art. 13 RODO, treść zgody dopasowana do wiadomości (konsultacja z prawnikiem), logowanie dowodu zgody, link wypisania. | M |
| 6 | Zablokować indeksację stron i zrzutów z danymi demonstracyjnymi (noindex, wyłączenie z sitemap), żeby fikcyjne "(demo)" nie weszły do wyszukiwarki. | S |
| 7 | Usunąć placeholder wideo ("Demo wideo jest w przygotowaniu") z hero; zastąpić linią "Film demo: [data]" lub realnym filmem. | S |
| 8 | Cena: zawsze "netto + 23% VAT" przy każdej cenie (cennik, FAQ, meta, maile); brutto pomocniczo; wyraźnie "Sprzedajemy firmom". Rozdzielić stronę kursu (konsumenci) od cennika Flaglera. | S |
| 9 | Złagodzić absolutne obietnice ("AI nie wymyśla danych", "Dane, którym można ufać") do deklaracji projektowych i weryfikowalnych sformułowań. | S |
| 10 | Zdjąć z czasu teraźniejszego kolumnę "We Flaglerze" w tabeli porównania, usunąć nazwy ChatGPT/Notion/Excel; opisać jako makieta. | S |

### P1 (przed pierwszą kampanią lub ruchem płatnym)

| # | Poprawka | Koszt |
|---|---|---|
| 11 | Przenieść "Dla kogo / nie dla kogo" i pasek stanu bezpośrednio pod hero. | S |
| 12 | Przenieść autora przed cennik; dodać zdjęcie, kontakt i weryfikowalne linki do wymienionych osiągnięć (Forbes 30 Under 30, Founders Path, AMAkids), rok/edycja, cytowanie źródeł. | S |
| 13 | Zredukować cennik do dwóch kart (Explorer, Professional) + wiersz dla zespołów (Business, Enterprise tylko jako linia); usunąć karty "Docelowa architektura". | S |
| 14 | Rozdzielić wizualnie dwa słowniki statusów (dostępność funkcji vs status dowodu); zastąpić plakietki przy każdej linii grupami Teraz / Następne / Później. | M |
| 15 | Zredukować scenariusze w części 1 z pięciu do trzech; resztę przenieść na /ekrany. | M |
| 16 | Dodać objaśnienia żargonu (CR5, CAGR, EBITDA, PKD) przy pierwszym użyciu. | S |
| 17 | Zbudować stronę "Jak liczymy" (metodologia i statusy dowodu, reguły dziedziczenia, jak postępujemy przy braku danych, data aktualizacji). | M |
| 18 | Wersja robocza oferty założycielskiej (99 zł na 12 mies., pierwsze [N] osób) + test bez płatności na stronie "dziękujemy" (wybór planu i pytania cenowe). | M |
| 19 | Mail potwierdzający i seria powitalna: natychmiast potwierdzenie, mail z obietnicą (kiedy napiszemy i co), ankieta jednym kliknięciem "Kim jesteś?"; ścieżka dla pominiętych. | M |
| 20 | Przepisać mikrocopy FAQ: "Co jest dostępne teraz", "Kiedy start" (okno lub kryterium), "Co dostanę po zapisie", "Czy dane są prawdziwe". | S |

### P2 (po pierwszych zapisach i danych)

| # | Poprawka | Koszt |
|---|---|---|
| 21 | Nagrać film demo 75 s według skryptu (napisy, wersja pionowa), test z filmem vs bez (Unbounce wskazuje brak gwarancji lift). | L |
| 22 | Publiczna mapa i profile rynków dla Explorera z progiem jakości (publikować tylko profile z min. [N] punktami danych o statusach Zweryfikowane/Szacunek), unikalny element na stronę (CR5, CAGR, źródła), kanoniczne adresy, UTF-8, noindex dla niepełnych. | L |
| 23 | Newsletter + LinkedIn założyciela: stały cykl "liczba tygodnia ze źródłem" (3-5 powtarzalnych tematów), linki do publicznych profili i do zapisu. | M |
| 24 | Strona roadmapy (Now/Next/Later bez dat, cykl aktualizacji, changelog po starcie). | M |
| 25 | Testy A/B (H1 wariant 1 vs 3, CTA 1 vs 3, domyślny przełącznik m/r) po osiągnięciu sensownej liczby odwiedzin; badania cenowe z 10-20 osobami z listy (rozmowy 15 min). | M |

---

### Rzeczy niepotwierdzone i do dalszej weryfikacji

- Brak danych o zapytaniach polskich ("wielkość rynku X w Polsce", "PKD XX.XX") i ich trudności; zweryfikować w Search Console/Senuto/Ahrefs.
- Cenniki Statista, Crunchbase nie zostały odczytane (403). Warto porównać Flagler z nimi i z polskimi narzędziami danych o rynkach.
- Czy Omnibus (najniższa cena z 30 dni) obejmuje B2B; wyłączenie z ustawy o informowaniu o cenach dla B2B w sprzedaży online; aktualne brzmienie przepisów po wejściu w życie Prawa komunikacji elektronicznej.
- Wpływ 199 vs 200 zł w B2B SaaS: brak badań; wniosek to hipoteza.
- Konwersje waitlisty (2-5%, 5-10%, 10-15%) to widełki z blogów dostawców; nie przyjmować jako cel bez własnego pomiaru.
