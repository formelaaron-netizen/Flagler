# Bezpieczeństwo i prywatność (szkic)

Dokument roboczy, **nie jest poradą prawną**. Fragmenty oznaczone [DO AKCEPTACJI PRAWNIKA] muszą zostać sprawdzone, zanim aplikacja zbierze prawdziwe dane osobowe. Nie podajemy tu żadnych danych firmy ani administratora: do uzupełnienia.

## 1. Model zagrożeń (skrót)
| Zagrożenie | Skutek | Środek |
|---|---|---|
| Nieuprawniony zapis danych (podmiana liczb) | utrata zaufania do danych | zapis tylko dla zalogowanych ról analyst/admin i/lub `X-Admin-Key`; log zmian (`edit_log`); obserwacje tylko dopisywane |
| Wyciek bazy kont i listy e-mail | naruszenie RODO | hasła jako skrót (scrypt/argon2), tokeny sesji tylko jako hash, minimalizacja danych, kopie szyfrowane |
| Zgadywanie haseł, spam na liście | przejęcie kont, obciążenie | limity zapytań, potwierdzenie e-maila (double opt-in), brak ujawniania, czy konto istnieje |
| Wstrzyknięcie (SQL, HTML) | wykonanie obcego kodu | zapytania parametryzowane, escapowanie w interfejsie, walidacja wejścia, limit rozmiaru body |
| Wyciek kluczy (`FLAGLER_ADMIN_KEY`, BIR1) | nadużycie | sekrety tylko w zmiennych środowiskowych, rotacja, grep w CI |
| Utrata danych | brak ciągłości | kopie poza hostem, test odtworzenia |
| Fałszywe dane przedstawione jako prawdziwe | szkoda reputacji i odpowiedzialność | statusy dowodu, brak „Zweryfikowane” bez linku i lokalizacji (CHECK w bazie), oznaczenie DEMO |
| Scraping w sprzeczności z regulaminem | roszczenia | zasady w `docs/zrodla-danych-darmowe-i-scraping.md` |

## 2. Dane osobowe, które powstaną
| Dane | Po co | Uwagi |
|---|---|---|
| E-mail z listy oczekujących, znacznik czasu zgody, treść zgody | informowanie o starcie | token potwierdzenia przechowuj w postaci hasha |
| Rola i odpowiedź cenowa (opcjonalne) | badanie popytu | tylko za zgodą, można pominąć |
| Konta: e-mail, hash hasła, rola | logowanie | nigdy hasło jawne |
| Logi zmian (`actor`) | rozliczalność | adres e-mail lub identyfikator konta |
| Dane o firmach (NIP, KRS) | profile rynków | dane rejestrowe; osoby fizyczne prowadzące działalność wymagają osobnej oceny RODO [DO AKCEPTACJI PRAWNIKA] |

## 3. Zgoda na listę oczekujących: szkic treści [DO AKCEPTACJI PRAWNIKA]
> Zgadzam się na otrzymywanie wiadomości e-mail od [NAZWA ADMINISTRATORA] o wczesnym dostępie do Flaglera i jego rozwoju. Zgodę mogę wycofać w każdej chwili. Informacje o przetwarzaniu danych znajdują się w [Polityce prywatności].

Wymagania do sprawdzenia: osobne, niezaznaczone domyślnie pole; zapis dowodu zgody (treść, czas); potwierdzenie adresu przez link; link wypisania w każdej wiadomości; klauzula informacyjna z art. 13 RODO; zgoda zgodna z przepisami o łączności elektronicznej.

## 4. Retencja (propozycja do decyzji)
- Lista oczekujących: do wycofania zgody lub do określonego terminu po starcie, potem usunięcie lub ponowna zgoda. [do ustalenia]
- Niepotwierdzone zapisy: usuwane po krótkim okresie. [do ustalenia]
- Sesje: wygasają (`sessions.expires_at`), wygasłe czyść cyklicznie.
- Kopie zapasowe: okres przechowywania nie dłuższy niż retencja danych, z uwzględnieniem tego, że usunięcie dotrze do kopii z opóźnieniem.
- `edit_log`: czas przechowywania do ustalenia; identyfikatory osób ograniczyć do niezbędnych.

## 5. Prawa osób, których dane dotyczą
Dostęp, sprostowanie, usunięcie, ograniczenie, sprzeciw, przenoszenie, wycofanie zgody, skarga do organu nadzorczego. Potrzebny prosty proces: adres kontaktowy, termin odpowiedzi, narzędzie do wyszukania i usunięcia wpisu po adresie e-mail (także z `outbox` i kopii). [DO AKCEPTACJI PRAWNIKA]

## 6. Podmioty przetwarzające (do uzupełnienia po wyborze dostawców)
| Rola | Dostawca | Lokalizacja danych | Umowa powierzenia |
|---|---|---|---|
| Hosting aplikacji i bazy | [do wyboru] | [do ustalenia] | [do podpisania] |
| Wysyłka e-mail | [do wyboru] | [do ustalenia] | [do podpisania] |
| Kopie zapasowe | [do wyboru] | [do ustalenia] | [do podpisania] |
| Analityka (jeśli będzie) | [do wyboru] | [do ustalenia] | [do podpisania] |

## 7. Polityka prywatności: struktura do uzupełnienia
1. Administrator danych: [nazwa, adres, kontakt] — do uzupełnienia.
2. Jakie dane zbieramy i po co (tabela z pkt 2).
3. Podstawy prawne dla każdego celu. [DO AKCEPTACJI PRAWNIKA]
4. Odbiorcy i podmioty przetwarzające (pkt 6).
5. Przekazywanie danych poza EOG (jeśli dotyczy dostawców).
6. Okres przechowywania (pkt 4).
7. Prawa osób i sposób ich realizacji (pkt 5).
8. Pliki cookie i narzędzia analityczne (jeśli będą).
9. Zmiany polityki i data obowiązywania.

## 8. Bezpieczeństwo aplikacji: lista kontrolna
- [ ] HTTPS wszędzie, przekierowanie z HTTP.
- [ ] `FLAGLER_REQUIRE_LOGIN=true` dla danych płatnych; rejestracja zamknięta lub z zaproszeniami.
- [ ] Zapis wyłącznie dla ról analyst i admin.
- [ ] Limity zapytań na logowanie, rejestrację i zapis na listę.
- [ ] Nagłówki bezpieczeństwa i restrykcyjny CORS (`FLAGLER_ALLOWED_ORIGINS`).
- [ ] Brak sekretów w repo (kontrola w CI), `.env` poza git.
- [ ] Aktualizacje Node i obrazu bazowego.
- [ ] Test odtworzenia kopii.
