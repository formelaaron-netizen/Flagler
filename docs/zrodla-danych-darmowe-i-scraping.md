# Darmowe źródła danych i scraping (przegląd 2026-12-01)

Oznaczenia: [W] potwierdzone w tej sesji wyszukiwaniem lub pobraniem, [R3] z raportu `docs/research/R3`, [?] niepotwierdzone, trzeba sprawdzić. To nie jest porada prawna.

## A. Darmowe i legalne do pobrania
| Źródło | Co daje | Status |
|---|---|---|
| GUS BDL API | podmioty, pracujący, płace wg PKD, CPI; CC BY 4.0 | [W] działa, pobrane dla działu 75 |
| Eurostat SBS (API) | obrót, wartość dodana, firmy, zatrudnienie wg NACE, PL i UE27 | [W] działa, pobrane dla M75 |
| NBP API | kursy walut | [W] działa |
| GUS "Działalność przedsiębiorstw niefinansowych" i "Wyniki finansowe" | przychody i wyniki wg sekcji PKD i klas wielkości; publikacje 2024 istnieją | [W] strony istnieją; XLSX z działami do sprawdzenia ręcznie |
| GUS "Produkcja wyrobów przemysłowych" | ilość i wartość produkcji wybranych wyrobów (firmy 10+) | [W] strona istnieje; dla usług (weterynaria) bez znaczenia |
| KRS Open API | rekord spółki po numerze KRS: forma, adres, PKD, zarząd, kapitał | [W wtórnie] bez klucza; tylko po numerze KRS; oficjalnych warunków i limitów nie potwierdzono; sprawdzić prs.ms.gov.pl/krs/openApi |
| REGON BIR1 (GUS) | wyszukiwanie po REGON/NIP/KRS, PKD | [R3] klucz na wniosek mailowy |
| CEIDG (dane.biznes.gov.pl) | jednoosobowe działalności | [W wtórnie] wymaga zgłoszenia/tokena; RODO |
| eKRS: Przeglądarka dokumentów finansowych | sprawozdania pojedynczych spółek za darmo | [W] tylko ręcznie, pojedynczo, nie hurtowo |
| dane.gov.pl | zbiory otwarte (sprawdzać licencję przy każdym) | [W] portal istnieje; zbioru sprawozdań KRS nie znaleziono |
| Sprawozdania spółek giełdowych (ESEF/raporty roczne) | przychody liderów branży | [R3] publiczne; link + strona w obserwacji |
| Ewidencje izb lekarsko-weterynaryjnych | liczba i adresy zakładów leczniczych dla zwierząt | [W] ewidencję prowadzą okręgowe izby, brak zbiorczego otwartego rejestru |
| UOKiK decyzje i wyroki | koncentracje, sygnały konsolidacji | [W] baza decyzji istnieje; osobnego rejestru zgłoszeń koncentracji nie znaleziono |

Nie sprawdzono (osobne wyszukiwanie): MSiG, BZP/e-Zamówienia (dane o zamówieniach publicznych), GPW/NewConnect API.

## B. Hurt sprawozdań finansowych firm (największa luka)
- Brak potwierdzonego bezpłatnego API hurtowego do RDF/KRS [W]. Są płatni pośrednicy i scrapery, których zgodność z regulaminem jest niepewna [W].
- Droga formalna: wniosek o ponowne wykorzystanie na podstawie ustawy o otwartych danych (Dz.U. 2021 poz. 1641) [W]; opłaty i tryb hurtowy nie potwierdzone [?]. Pismo do Ministerstwa Sprawiedliwości.
- Droga praktyczna na MVP: ręczne wpisy z linkiem dla top-N firm per rynek + szacunek reszty (zatrudnienie × przychód/pracownika).

## C. Scraping: zasady
- Brak przepisu zakazującego scrapingu wprost, ale ryzyka: ochrona sui generis baz danych (15 lat; ryzyko przy pobraniu istotnej części), regulamin serwisu (spór cywilny), RODO dla danych osób, wyjątek TDM wyłączalny przez opt-out (robots.txt) [W].
- Reguła robocza: nie scrapować serwisów, które zabraniają tego w robots.txt lub regulaminie, ani zabezpieczonych przed botami (RDF/KRS). Nie omijać zabezpieczeń.
- Najbezpieczniejszy zakres scrapingu: strony publiczne firm (cenniki, oferta, liczba oddziałów), ogłoszenia o pracę (jako sygnał wielkości), własne dane z raportów, z zapisem URL i daty pobrania, w tempie ludzkim. Nadal do akceptacji prawnika.
- AI jako ekstraktor: wynik zawsze jako status "AI niezweryfikowane" do przeglądu przez człowieka.
