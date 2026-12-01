# 0003. Audyt wartości dla klienta i wdrożenie P0 (2026-12-01)

Status: przyjęta (autonomiczny mandat właściciela). Backup przed zmianami: `backup/makieta-v1-2026-12-01/`.

## Decyzje
- Nawigacja: Odkrywaj (Pulpit, Mapa, Okazje) / Analizuj (Profil rynku, Profil firmy, Porównanie) / Zaufanie (Źródła i dowody) / Administracja / Edukacja.
- Wspólny stan "wybrany rynek" (`FlaglerDB.setSelected`), więc "Otwórz profil" otwiera ten rynek, a nie zawsze weterynarię.
- Profil rynku zaczyna się od "Wniosku dla Ciebie" i "Następnych kroków"; ocena atrakcyjności ma rozwijane "Jak liczymy".
- Źródła to rejestr zasilany bazą (kolejka weryfikacji, rozbieżności z `alts`), nie statyczna strona.
- Landing: H1 "Każda liczba o rynku ze źródłem i poziomem pewności", brak obietnic funkcji planowanych w czasie teraźniejszym, 2 plany cenowe, ceny netto + VAT.

## Do rozstrzygnięcia przez właściciela
- Klucz węzła nie może zależeć od kodu PKD (PKD 2025 obowiązuje od 2025-01-01; szkielet makiety to PKD 2007). Patrz `docs/research/R3`.
- Definicja "wartości rynku" (przychody GUS działu?) i ceny bieżące vs stałe.
- Licencje danych (GUS, KRS/RDF), RODO listy zapisów, VAT i reklama porównawcza: do prawnika (`R2`, `R3`).
- Cena 199 zł netto i oferta założycielska to hipotezy do testu, nie decyzje.
