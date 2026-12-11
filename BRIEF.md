# Kalkulator pompy ciepła

**Status:** w budowie · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/kalkulator-pompy-ciepla · **Demo:** https://szkrobol.github.io/kalkulator-pompy-ciepla/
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


- [ ] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
- [ ] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
- [ ] Zero requestów do Base44 i zero zależności od płatnych usług.
- [ ] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [ ] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [ ] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js` albo `python tests/run.py`), wszystkie przechodzą.
- [ ] Lighthouse (mobile) min. 90 w każdej kategorii poza PWA, jeśli PWA nie dotyczy.
- [ ] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [ ] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.

- [ ] Trzy przykłady (dom 120 m² z lat 80., dom 150 m² z 2015, mieszkanie 60 m²) policzone ręcznie i zgodne z aplikacją, opisane w `tests/przypadki.md`.
- [ ] Wyraźne zastrzeżenie: „kalkulacja szacunkowa, nie zastępuje audytu OZC".
- [ ] PDF czytelny dla klienta, bez żargonu, 2 strony A4.

## Poza zakresem

Pełne OZC, dobór konkretnych modeli urządzeń, oferty producentów, kalkulacja dotacji wg programów.

## Ryzyka

Odpowiedzialność za błędną wycenę. Rozwiązanie: zastrzeżenia w aplikacji i PDF, parametry edytowalne, żadnych obietnic dotacji.

---

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.
