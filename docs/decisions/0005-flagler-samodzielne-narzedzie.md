# ADR 0005: Flagler jako samodzielne narzędzie analityczne

Data: 2026-12-01 · Status: przyjęta (decyzja właściciela) · Zastępuje w części: ADR 0001 („Flagler jest bonusem do kursu”)

## Decyzja
- Flagler jest **samodzielnym narzędziem analitycznym** dla profesjonalistów. Kurs „Market Mastery by Flagler” to jeden z kanałów wejścia i pakiet sprzedażowy, nie powód istnienia narzędzia.
- Jedna aplikacja, dwa wejścia: rdzeń analityczny dla wszystkich + **tryb nauki** jako nakładka (lekcje, postęp, kohorta) włączana tylko dla kursantów. Profesjonalista nie widzi elementów „szkolnych”.
- Przewagą nie jest liczba z AI (każdy odtworzy ją w godzinę), tylko **dane zweryfikowane, ustrukturyzowane, porównywalne i odświeżane, z jawnym śladem pochodzenia**.

## Konsekwencje dla danych (obowiązują od tej zmiany)
1. **Wartość wiodąca rynku = dane oficjalne**, jeśli istnieją: obrót przedsiębiorstw z działu PKD (Eurostat SBS / GUS) w PLN. Liczba AI lub DEMO przegrywa z daną oficjalną niezależnie od deklarowanego statusu i trafia do „innych źródeł” (`alts`, flaga `demo`).
2. **DEMO to osobny status** w interfejsie (czerwona plakietka, 0 pkt pewności). Dane demonstracyjne nigdy nie wyglądają na „Zweryfikowane”.
3. **Marża i prognoza mają własny status** z własnej obserwacji (wcześniej dziedziczyły status wartości rynku).
4. **Prognoza DEMO nie jest doklejana** do szeregu oficjalnego.
5. **Kolejka weryfikacji** zawiera tylko liczby do sprawdzenia u źródła. Wskaźniki wyliczone z danych oficjalnych (lokalizator „obliczone z obserwacji”) i pomocnicze kwoty w EUR/kursy są poza kolejką (spadek z 1972 do 47 pozycji, wszystkie 47 to DEMO).
6. **Jeden licznik statusów** (`statusCounts` w `web/js/model.js`) dla Pulpitu i Źródeł.
7. **Ocena atrakcyjności jako przedział** przy niskiej pewności: ±(100 − pewność)/4 pkt; przy wejściach DEMO oznaczona jako ilustracyjna.

Definicja robocza „wartości rynku” z `backend/README.md` (przychody działu wg GUS, ceny bieżące) zostaje utrzymana i jest teraz faktycznie stosowana.

## Znane ograniczenia (do kolejnych etapów)
- Dane Eurostatu mają status „Szacunek”, bo są przeliczane z EUR po średnim kursie NBP. Do statusu „Zweryfikowane” potrzebny jest import obrotu bezpośrednio w PLN z GUS (BDL / „Działalność przedsiębiorstw niefinansowych”).
- Obrót działu PKD to cały przychód firm sklasyfikowanych w dziale, a nie rynek w sensie popytu. Nisze (poziom 3+) nadal nie mają danych oficjalnych.
- Liderzy rynku w profilach są demonstracyjni; CR5 ma charakter ilustracji do czasu importu finansów spółek z eKRS.
- Spółki giełdowe: lista łączy raporty z różnych lat (dodany filtr roku i oznaczenie „stary raport”); kody PKD 70.10 / 64.20 opisują spółkę dominującą, nie branżę grupy.

## Plan etapów
| Etap | Cel | Zakres |
|---|---|---|
| 1. Fundament wiarygodności (ta zmiana) | Liczby, którym można ufać | dane oficjalne jako wiodące, status DEMO, czysta kolejka, jeden licznik, przedział oceny, porządki w Mapie, Porównaniu i Spółkach |
| 2. Dane profesjonalne | Powód, by zapłacić | obrót GUS w PLN (status „Zweryfikowane”), finanse spółek z eKRS przypisane do rynków (prawdziwe CR5), przekroje regionalne, szeregi 10+ lat |
| 3. Rdzeń pracy | Narzędzie do codziennej pracy | projekty „Mój rynek”, framework 6 pytań, eksport briefu (PDF/PPT/XLSX) z przypisami, wyszukiwarka ⌘K, konta i zespoły |
| 4. Design system | Spójność z landingiem | typografia i kolory landingu, tryb ciemny, treemap Mapy rynków, statusy dowodów jako kodowanie na wykresach |
| 5. Tryb nauki | Pakiet z kursem | lekcje przy krokach frameworka, postęp, weryfikacja danych przez kohortę z podwójnym zatwierdzeniem (koło zamachowe danych) |
| 6. Wyróżniki | Przewaga trudna do skopiowania | AI proponuje, człowiek weryfikuje; łańcuch wartości z marżami; alerty o nowych danych dla obserwowanych rynków |

## Otwarte pytania do właściciela
- Pierwsza grupa docelowa narzędzia samodzielnego (konsultant, MŚP, PE/VC, analityk kredytowy).
- Zasady pakietu z kursem (czas dostępu Pro, cena przedłużenia).
- Licencje: GUS/Eurostat/KRS do weryfikacji prawnej przed komercyjnym startem (patrz ADR 0003).

## Postęp etapu 2 (2026-12-02)
- **Zrobione:** wyniki finansowe GUS dla 16 sekcji PKD (2016–2025, status „Zweryfikowane”): rentowność netto i brutto, odsetek firm z zyskiem, płynność, przychody firm 50+. W profilu rynku jako „Rentowność i kondycja finansowa branży”, dla działów z jawnym oznaczeniem, że dotyczy całej sekcji. Szczegóły: `docs/data-findings-gus-wyniki-finansowe.md`.
- **Zrobione:** w profilu rynku prawdziwe spółki giełdowe z działu PKD (raporty ESEF), bez liczenia z nich udziału w rynku (przychody skonsolidowane).
- **Zrobione:** wersjonowanie modułów JS (import map z hashem zawartości, `deploy/sync-web.mjs`), żeby wdrożenie nie mieszało starych i nowych plików.
- **Zablokowane:** finanse spółek prywatnych z eKRS. Brak legalnego dostępu hurtowego (RDF odrzuca automaty, zasada: nie omijamy zabezpieczeń). Drogi: wniosek do MS o ponowne wykorzystanie (szkic: `docs/pismo-do-ministerstwa-sprawozdania.md`), płatny pośrednik z licencją, wgrywanie pojedynczych sprawozdań (`src/ingest`) dla top 10 firm w wybranych rynkach.
- **Częściowo:** obrót działów PKD w PLN dla wszystkich firm. BDL go nie publikuje; do zrobienia import XLSX z publikacji GUS „Działalność przedsiębiorstw niefinansowych”, który podniesie wartości rynku do statusu „Zweryfikowane”.
