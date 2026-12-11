# Kalkulator pompy ciepła

Dobór mocy pompy ciepła, koszt ogrzewania, porównanie z gazem, węglem, olejem,
pelletem i prądem, okres zwrotu oraz dwustronicowy raport PDF dla klienta.
Statyczna aplikacja w HTML, CSS i JavaScript, bez frameworka i bez build-stepu.

**Demo:** https://szkrobol.github.io/kalkulator-pompy-ciepla/
**Licencja:** MIT · **Autor:** Tymoteusz Szkrobol

## Co to robi

Wpisujesz dane budynku w czterokrokowym kreatorze i dostajesz:

- zapotrzebowanie na ciepło w kWh/rok (metoda wskaźnikowa albo własne OZC z audytu),
- wymaganą i dobraną moc pompy, z ostrzeżeniem przy przewymiarowaniu,
- sprawność roczną (SCOP) zależną od źródła dolnego i temperatury zasilania,
- koszt roczny ogrzewania i porównanie z pięcioma innymi źródłami,
- oszczędność roczną, prosty okres zwrotu, koszt w 10 lat,
- emisję CO2 pompy i obecnego źródła,
- raport PDF na dwie strony A4, po polsku, bez żargonu,
- eksport i import JSON, bibliotekę budynków w przeglądarce.

Zasada: **wszystko działa w przeglądarce, bez serwera, konta i bez Base44.**
Nie ma żadnego requestu do zewnętrznej domeny, żadnej encji, backendu ani
workflowu. Po wygaśnięciu jakiejkolwiek subskrypcji aplikacja działa dalej.

## Uruchomienie lokalne

```bash
git clone https://github.com/Szkrobol/kalkulator-pompy-ciepla.git
cd kalkulator-pompy-ciepla
python -m http.server 8000
# otwórz http://localhost:8000
```

Wystarczy dowolny serwer plików. Nie otwieraj `index.html` bezpośrednio z dysku:
przeglądarka blokuje wtedy `fetch` pliku `data/wskazniki.json` i zobaczysz
komunikat z instrukcją.

## Testy

```bash
node tests/run.js        # 35 testów logiki, zero zależności
node tests/przeglad.js   # 30 sprawdzeń w Chrome: układ, wyniki, PDF
```

`tests/run.js` sprawdza matematykę i trzy przypadki policzone ręcznie w
[`tests/przypadki.md`](tests/przypadki.md).

`tests/przeglad.js` uruchamia Chrome przez DevTools Protocol (bez npm) i sprawdza:
brak błędów w konsoli, zero requestów poza własną domeną, brak poziomego
przewijania przy 360 px i 1280 px, zgodność wyników z przypadkami, przejście
przez kreator, zapis do biblioteki oraz to, że PDF ma dokładnie 2 strony A4.
Wymaga `google-chrome` i `python3`. Wynikowy PDF ląduje w `tests/wyniki/`.

## Wdrożenie

GitHub Pages z gałęzi `main`, katalog główny. Push do `main` publikuje zmiany
w ciągu około minuty.

Alternatywy bez zmian w kodzie: Netlify, Cloudflare Pages albo Vercel, katalog
publikacji `/`, bez komendy budowania.

## Struktura

```
.
├── index.html            # cała aplikacja: kreator, wyniki, raport, biblioteka
├── assets/
│   ├── theme.css         # wspólny motyw (ciemny i jasny)
│   ├── app.css           # układ aplikacji, formularze, raport A4, druk
│   ├── calc.js           # logika obliczeń, bez DOM (działa też w Node)
│   ├── app.js            # interfejs: kreator, wyniki, biblioteka, localStorage
│   ├── report.js         # raport dwustronicowy i druk do PDF
│   └── favicon.svg
├── data/
│   └── wskazniki.json    # wszystkie wskaźniki, ceny i opis metody
├── tests/
│   ├── run.js            # testy logiki
│   ├── przeglad.js       # przegląd w przeglądarce + PDF
│   └── przypadki.md      # trzy przypadki policzone ręcznie
├── BRIEF.md
├── LICENSE
└── README.md
```

## Jak to liczy

Pełny opis metody jest w `data/wskazniki.json` (pole `metoda`) i w
[`tests/przypadki.md`](tests/przypadki.md). Skrót:

1. Moc na ogrzewanie: `powierzchnia × wskaźnik W/m² dla epoki / 1000`.
2. Współczynnik strat: `moc / (20 °C − temperatura projektowa)`.
3. Roczne ciepło: `0,024 × współczynnik × stopniodni` (HDD20 ze strefy).
4. Ciepła woda: 600 kWh na osobę rocznie, 0,25 kW mocy szczytowej.
5. Moc pompy: `(ogrzewanie + woda) × margines`, potem najbliższa typowa
   wielkość z listy 5, 7, 9, 12, 14, 16, 20, 25, 30, 40 kW.
6. SCOP: tabela dla 35 °C i 55 °C, interpolacja liniowa dla innych temperatur.
7. Koszty: `ciepło / sprawność źródła × cena jednostki`, ceny edytowalne.
8. Zwrot: `(inwestycja − dotacja) / oszczędność roczna`, bez dyskontowania.

## Zmiana cen i wskaźników

Wszystkie liczby są w `data/wskazniki.json`: epoki budowy, strefy klimatyczne
z stopniodniami, SCOP, ceny paliw, wskaźniki CO2 i moce standardowe. Zmiana
pliku zmienia aplikację i testy jednocześnie, bo `calc.js` nie ma w sobie
żadnej wartości na sztywno. Jeśli zmienisz dane, uruchom `node tests/run.js`,
żeby zobaczyć, które przypadki wymagają przeliczenia.

## Ograniczenia

- **Metoda wskaźnikowa, nie audyt OZC.** Wynik jest szacunkiem. Dla mieszkania
  w budynku wielorodzinnym zawyża zapotrzebowanie, bo pomija zyski i mniejszą
  powierzchnię przegród. Można wpisać własne OZC z audytu.
- **PDF powstaje przez okno druku przeglądarki** („Zapisz jako PDF”). To
  świadoma decyzja: zero bibliotek PDF, polskie znaki z fontów systemowych i
  dwa arkusze A4 wymuszone arkuszem `@media print`. Nie ma przycisku
  generującego plik bez okna druku.
- **Zwrot prosty.** Bez inflacji, bez kosztów serwisu, przeglądów i wymiany
  urządzenia po 15 latach.
- **Ceny domyślne są przykładowe.** Gaz 0,32 zł/kWh, prąd 1,00 zł/kWh, węgiel
  0,16 zł/kWh, olej 0,60 zł/kWh, pellet 0,33 zł/kWh. Do rozmowy z klientem
  wpisz jego stawki z faktury.
- **Wskaźnik CO2 dla prądu** zmienia się co roku (KOBiZE). W pliku danych jest
  wartość zaokrąglona 0,70 kg/kWh.
- **Nie dobiera modeli urządzeń** ani nie liczy dotacji z programów. Dotacja to
  pole do wpisania kwoty, której aplikacja nie wymyśla.
- **Zakres mocy 5-40 kW**, budynki do 5 000 m². To nie jest narzędzie dla
  osiedla ani dla przemysłu.

## Prywatność

Dane budynków zostają w `localStorage` Twojej przeglądarki. Nic nie jest
wysyłane na serwer, nie ma analityki, ciasteczek ani zewnętrznych fontów.
Eksport JSON to zwykłe pobranie pliku.

## Decyzje projektowe

Opisane w [`BRIEF.md`](BRIEF.md) w sekcji „Decyzje podjęte w trakcie”, razem
z uzasadnieniem: PDF przez druk, brak katalogu `vendor/`, UMD w `calc.js`,
sposób wyliczenia stopniodni.

## Licencja

MIT, szczegóły w [LICENSE](LICENSE).
