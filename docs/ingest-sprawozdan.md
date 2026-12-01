# Wczytywanie sprawozdań finansowych (ingest)

Moduł dla analityka lub klienta, który ręcznie pobrał sprawozdanie z RDF/KRS (pojedynczo, legalnie) i chce je wczytać do Flaglera.
Nie pobiera niczego z rejestrów, nie omija zabezpieczeń.

## Przepływ
1. `POST /api/ingest/upload` (rola analyst/admin albo `X-Admin-Key`): surowy plik w body (nagłówki `X-Filename`, opcjonalnie `X-Company-Id`, `X-Unit: tys|zl`) albo JSON `{filename, base64, company_id, unit}`. Limit 15 MB. Plik trafia do `backend/data/uploads/<hash16>-<bezpieczna-nazwa>`, dedupe po SHA-256 (drugi raz zwraca `duplicate: true`).
2. XML e-sprawozdania jest parsowany, a każda rozpoznana pozycja zapisana jako **kandydat** (`ingest_candidate`, status `pending`). To jeszcze nie jest obserwacja w bazie. PDF i skany: zapisywany jest plik i pusty kandydat do uzupełnienia ręcznie lub przez asystenta AI.
3. `GET /api/ingest/candidates?status=pending|approved|rejected`.
4. `POST /api/ingest/candidates/:id/approve` z body `{url?, source_locator?, company_id?, market_id?, metric_id?, value?, period?, note?}`:
   - tworzy `source_document` (publisher "Sprawozdanie finansowe (wgrane)", `url` albo NULL dla pliku lokalnego, hash pliku),
   - tworzy obserwację firmy: status `ok` TYLKO gdy podano poprawny publiczny `url` i jest `source_locator`; w przeciwnym razie `est` z notą o braku publicznego linku,
   - firma jest dobierana po `company_id`, potem po KRS lub NIP z pliku; brak = tworzona po KRS/NIP; bez żadnego identyfikatora trzeba podać `company_id`.
5. `POST /api/ingest/candidates/:id/reject` (opcjonalnie `{note}`).

## Co wyciąga parser (XML)
Nazwa podmiotu, NIP, KRS, okres (OkresOd/OkresDo), przychody netto ze sprzedaży (RZiS poz. A), zysk z działalności operacyjnej, zysk netto, amortyzacja (wariant porównawczy), suma bilansowa, średnie zatrudnienie (jeśli jest w pliku). Kwoty w tysiącach zł są przeliczane na zł (jednostka wykrywana po przestrzeni nazw lub z nagłówka `X-Unit`); zapisywana jest też wartość i jednostka źródłowa. Metryki: `company_revenue`, `company_net_profit`, `company_ebit`, `company_assets`, `company_employment`, `company_amortization`.
Wszystkie wyniki mają `confidence` (medium/low) i wymagają zatwierdzenia przez człowieka.

## Czego nie robi / ograniczenia
- **Parser NIE był testowany na prawdziwych plikach MF.** Strona MF ze strukturami XSD nie była dostępna z tej sesji (przekierowanie na stronę główną gov.pl). Mapowanie pozycji opiera się na załączniku 1 do ustawy o rachunkowości (RZiS: A, F, L dla wariantu porównawczego; A, I, O dla kalkulacyjnego) i na zapamiętanych nazwach elementów (`Naglowek`, `KwotaA`, `Bilans/Aktywa`). Pierwsze prawdziwe pliki trzeba przepuścić i porównać z dokumentem; fixtures w `backend/test/fixtures/ingest/` są SYNTETYCZNE.
- Brak OCR. PDF wymaga ręcznego uzupełnienia.
- Dane osobowe członków organów (imiona, nazwiska, PESEL) nie są odczytywane ani zapisywane; tylko dane podmiotu.
- XML z DOCTYPE/ENTITY jest odrzucany (ochrona przed XXE).
- Plik zapisany lokalnie nie jest publicznym dowodem: bez linku do RDF/KRS obserwacja ma status `est`.
