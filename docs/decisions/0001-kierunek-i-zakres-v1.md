# ADR 0001 — Kierunek i zakres v1

Data: 2026-12-01 · Status: przyjęta

## Decyzje
- Specjalizacja: Market Intelligence. Jedna marka ekspercka (Aron Formela), produkt Flagler.
- Kurs jest częściowo oparty na Flaglerze. Flagler jest bonusem (ok. 6 mies.), potem płatny abonament.
- Liczba modułów kursu i focus zostają zawężone (lista modułów v1 do ustalenia).
- Dane: publiczne źródła, zbierane z pomocą LLM, agregowane w aplikacji. Każdy rekord ma źródło i status dowodu.
- Metodykę upraszczamy (bez rozbudowanego standardu na starcie).
- Równolegle: landing (lista oczekujących) i obserwacje rynkowe na LinkedIn.
- Exit i wydzielenie marki: odłożone.

## Minimalny standard danych (v1)
Obowiązkowe pole `status dowodu`: zweryfikowane | zgłoszone przez AI | szacunek | prognoza | demo.
Obowiązkowe: źródło + link + data. Reszta pól opcjonalna.
Dane z licencjonowanych raportów płatnych nie są kopiowane do aplikacji.

## Otwarte ryzyka
1. Wiarygodność liczb z LLM (halucynacje) — weryfikacja źródła przed statusem „zweryfikowane”.
2. Bonus Flaglera = obietnica wobec klientów (konta, wsparcie, koszty LLM) — opisać jako beta.
3. Persona na landing v1 — do wyboru jedna (rekomendacja: szukający kierunku/okazji).
4. Próg decyzji o produkcji kursu (np. liczba zapisów/przedsprzedaży) — do ustalenia.
5. Rytm pracy (post tygodniowo, milestone miesięcznie), żeby budowa nie zjadła reszty.
6. Weryfikacja nazwy „Flagler” (znaki towarowe).
