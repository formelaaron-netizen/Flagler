# ADR 0002 — Mapa rynków: szkielet PKD i układ widoku

Data: 2026-12-01 · Status: przyjęta

## Decyzje
- Górne poziomy hierarchii (sekcja → dział → klasa) opieramy na PKD, aby móc podpiąć dane GUS.
  Poniżej klas PKD jest własna warstwa Flaglera: segmenty i nisze.
- Widok główny: tabela jednego poziomu (sortowanie, filtry, breadcrumb) + wyszukiwarka globalna.
  Treemap tylko na poziomie sekcji jako przełącznik widoku.
- Odkrywanie i porównywanie rynków: osobny widok (sunburst lub widok relacji), na później.

## Konsekwencje dla modelu danych
- Rynek może mieć wielu rodziców (relacja wiele-do-wielu), aby nisze nie wymagały duplikatów.
- Każdy węzeł ma pole `kod_pkd` (opcjonalne dla segmentów i nisz) oraz `wersja_pkd`.
- Segmenty i nisze mogą się nakładać, więc nie zakładamy, że sumują się do klasy PKD.

## Do zweryfikowania
- Obowiązująca wersja PKD i tablica przejścia między wersjami (kody w makiecie są wzorowane na PKD 2007).
- Zakres i licencja danych GUS dostępnych do automatycznego importu.
