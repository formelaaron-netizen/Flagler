# 0004. Wszystkie kwoty w PLN, fokus na rynek polski (2026-12-01)

Decyzja właściciela.

- Interfejs pokazuje kwoty wyłącznie w PLN (mld zł / mln zł).
- Dane źródłowe w EUR (Eurostat SBS) są zapisywane w oryginale, a do UI trafia tylko przeliczenie na PLN
  po średnim rocznym kursie NBP, jako wartość obliczona ze statusem najsłabszego wejścia (szacunek).
  Kurs jest osobną obserwacją z linkiem (api.nbp.pl).
- Benchmark UE27 nie jest częścią produktu. Zostaje w bazie jako kontekst techniczny, nie w widokach klienta.
- Zakres geograficzny: Polska. Żadnych innych krajów, walut ani rynków w MVP.
- Wzrost nominalny jest podpisany jako "nominalny w PLN"; deflacja CPI to osobna, późniejsza decyzja.
