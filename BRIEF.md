# Kalkulator pompy ciepła

**Status:** gotowe (11.12.2026) · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/kalkulator-pompy-ciepla · **Demo:** https://szkrobol.github.io/kalkulator-pompy-ciepla/
**Brief z:** 11.12.2026 · **Orchestrator:** sesja Superagent, Issue #1

Kalkulator pompy ciepła: dobór mocy, SCOP, koszty, oszczędności, ROI, raport PDF dla klienta. Statyczna aplikacja.

---

## Cel

Policzyć dla konkretnego budynku: jaką pompę dobrać, ile będzie kosztować ogrzewanie w porównaniu z obecnym źródłem, po ilu latach się zwróci. Wynik jako PDF, który można wręczyć klientowi.

## Dla kogo

1. Instalatorzy pomp ciepła i firm z branży OZE: narzędzie do rozmowy z klientem i do wyceny.
2. Tymoteusz: wejście do branży, którą już analizował jako segment sprzedaży.

## Zakres MVP

- Dane budynku: powierzchnia, rok budowy, izolacja (epoka), strefa klimatyczna, temperatura projektowa, liczba osób (CWU), rodzaj instalacji (grzejniki / podłogówka).
- Zapotrzebowanie: metoda wskaźnikowa W/m² z tabelą epok, opcjonalne ręczne wpisanie OZC.
- Dobór mocy: zapotrzebowanie + CWU + margines, ostrzeżenie przy przewymiarowaniu.
- Sprawność: SCOP zależny od źródła dolnego (powietrze / grunt) i temperatury zasilania, z tabelą i zastrzeżeniem.
- Koszty: taryfa G11/G12, cena kWh edytowalna, porównanie z gazem, węglem, olejem, grzejnikami elektrycznymi.
- Wynik: koszt roczny, oszczędność roczna, prosty okres zwrotu, 10-letni koszt całkowity, emisja CO2.
- Parametr dotacji: edytowalne pole (nie wpisywać kwot z programów bez źródła i daty).
- Raport PDF (2 strony) i eksport JSON do archiwum.

## Ekrany

1. Kreator budynku (4 kroki).
2. Wyniki: porównanie źródeł na wykresie słupkowym i tabeli.
3. Raport PDF z podglądem.
4. Biblioteka zapisanych budynków w localStorage.

## Stos i ograniczenia


- **Frontend:** HTML + CSS + JavaScript (vanilla, bez frameworka i bez build-stepu). Jeśli okaże się, że framework daje realną korzyść, decyzja musi być uzasadniona w README.
- **Zależności:** tylko biblioteki ładowane lokalnie z `vendor/` (żadnych CDN w produkcji), wersje przypięte.
- **Dane:** pliki JSON w repo albo localStorage. Żadnych encji Base44, żadnych backend functions, żadnych workflowów Base44.
- **Hosting:** GitHub Pages z gałęzi `main`, katalog główny.
- **Sekrety:** `.env` lokalnie, GitHub Secrets w CI. Zero kluczy w repo i w historii commitów.
- **Wygląd:** wspólny motyw `assets/theme.css` (ciemny, responsywny, dostępny), własne SVG zamiast obrazków, bez zewnętrznych fontów.

- Wszystkie wskaźniki w `data/wskazniki.json` z opisem metody i źródłem (PN-EN 12831, typowe wskaźniki). Bez wartości „z pamięci".

## Kryteria akceptacji

- [x] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
      Sprawdzone: HTTP 200 i poprawny `<title>` na https://szkrobol.github.io/kalkulator-pompy-ciepla/
- [x] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
      Sprawdzone w `tests/przeglad.js`: `document.scrollWidth <= clientWidth` dla widoku startowego, wyników, raportu i biblioteki przy 360 px i 1280 px.
- [x] Zero requestów do Base44 i zero zależności od płatnych usług.
      Sprawdzone: `tests/przeglad.js` przechwytuje `Network.requestWillBeSent` i wymaga, żeby każdy request był z własnej domeny. Zero błędów w konsoli.
- [x] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [x] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [x] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js`), wszystkie przechodzą.
      35 testów, 0 błędów. Dodatkowo `node tests/przeglad.js` (30 sprawdzeń w Chrome).
- [x] Lighthouse (mobile) min. 90 w każdej kategorii poza PWA, jeśli PWA nie dotyczy.
      Pomiar 11.12.2026, Lighthouse 12.8.2, profil mobilny, wersja online:
      wydajność 100, dostępność 100, dobre praktyki 100, SEO 100
      (FCP 1,0 s, LCP 1,0 s, TBT 20 ms, CLS 0). Profil desktopowy: 100/96/100/100
      przed poprawką podkreślenia linków, po niej 100 w każdej kategorii.
- [x] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [x] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.
- [x] Trzy przykłady (dom 120 m² z lat 80., dom 150 m² z 2015, mieszkanie 60 m²) policzone ręcznie i zgodne z aplikacją, opisane w `tests/przypadki.md`.
      Te same liczby są asercjami w `tests/run.js` i sprawdzeniem w przeglądarce.
- [x] Wyraźne zastrzeżenie: „kalkulacja szacunkowa, nie zastępuje audytu OZC".
      W stopce kreatora, w widoku wyników, na obu stronach raportu i w danych.
- [x] PDF czytelny dla klienta, bez żargonu, 2 strony A4.
      Sprawdzone programowo: `Page.printToPDF` daje 2 strony, MediaBox 595 × 842 pt (A4), fonty osadzone.

## Poza zakresem

Pełne OZC, dobór konkretnych modeli urządzeń, oferty producentów, kalkulacja dotacji wg programów.

## Ryzyka

Odpowiedzialność za błędną wycenę. Rozwiązanie: zastrzeżenia w aplikacji i PDF, parametry edytowalne, żadnych obietnic dotacji.

---

## Decyzje podjęte w trakcie

1. **PDF przez okno druku przeglądarki, bez biblioteki PDF.**
   Alternatywą było osadzenie jsPDF z `vendor/`, ale to około 350 kB plus
   osadzony font TrueType dla polskich znaków. Okno druku daje natywne fonty,
   polskie znaki, dostępność i zero zależności. Dwie strony A4 są wymuszone
   arkuszem `@media print` (`@page size: A4`, `break-after: page`), a nie
   „jakoś wyjdzie”. Sprawdzane automatycznie w `tests/przeglad.js`.
   Koszt: użytkownik musi kliknąć „Zapisz jako PDF” w oknie druku.

2. **Katalog `vendor/` nie powstaje.** Aplikacja nie potrzebuje żadnej
   biblioteki zewnętrznej. Wykres to CSS, ikona to SVG, raport to HTML i CSS.
   Zasada „biblioteki tylko z vendor, wersje przypięte” zostaje spełniona
   w sposób najprostszy: zero bibliotek.

3. **Stopniodni (HDD20) wyliczone z profili miesięcznych, nie wpisane z sufitu.**
   W `data/wskazniki.json` każda strefa ma profil dwunastu średnich temperatur
   miesięcznych, a `hdd20` to suma `max(0; 20 − T) × dni miesiąca`. Test
   `suma stopniodni zgadza się z profilem miesięcznym` przelicza to przy każdym
   uruchomieniu. Jeśli pojawi się lepsze źródło (IMGW dla konkretnej stacji),
   wystarczy podmienić profil albo samą liczbę.

4. **Jedno źródło danych dla aplikacji i testów.** `calc.js` nie zawiera żadnej
   wartości na sztywno, dostaje obiekt danych argumentem. Przeglądarka wczytuje
   `data/wskazniki.json` przez `fetch`, testy w Node przez `fs.readFileSync`.
   Dzięki temu zmiana ceny gazu w jednym pliku zmienia i aplikację, i testy.

5. **`calc.js` w konwencji UMD.** Ten sam plik działa jako `<script>` w
   przeglądarce i jako `require()` w Node, więc testy nie potrzebują ani
   build-stepu, ani `package.json`, ani frameworka testowego.

6. **SCOP interpolowany liniowo** między 35 °C i 55 °C, z obcięciem do zakresu
   25-65 °C. Tabela dwupunktowa jest zgodna z tym, co podają etykiety pomp,
   a interpolacja pozwala sensownie liczyć instalacje 45 °C (grzejniki
   niskotemperaturowe), których tabela wprost nie obejmuje.

7. **Dodane poza pierwotnym MVP, bo bez tego wynik wprowadza w błąd:**
   pellet w porównaniu źródeł, ostrzeżenie o przewymiarowaniu, ostrzeżenie
   o przeszacowaniu mieszkań w budynkach wielorodzinnych, ostrzeżenie „pompa
   nie wychodzi taniej przy tych cenach”, podpowiedź o taryfie G12.

8. **Raport bez żargonu.** Zamiast „SCOP 2,9” jest „sprawność roczna 2,90,
   czyli 1 kWh prądu daje 2,90 kWh ciepła”. Słowo SCOP zostaje tylko
   w przypisie pod tabelą, dla instalatora.

9. **Motyw jasny wymagał korekty kontrastu.** Wspólny `theme.css` ma
   `--accent-2: #7ee787`, co na białym tle daje kontrast 1,5:1. W `app.css`
   nadpisane kolory akcentów dla `prefers-color-scheme: light`
   (`--accent-2: #1c7a41` itd.). `theme.css` nietknięty, bo korzystają z niego
   inne projekty.

10. **Biblioteka budynków w `localStorage`, limit 50 wpisów.** Eksport i import
    JSON obejmuje dane wejściowe i policzony wynik, żeby archiwum było czytelne
    bez aplikacji.

---

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.
