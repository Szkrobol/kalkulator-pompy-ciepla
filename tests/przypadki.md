# Trzy przypadki policzone ręcznie

Każdy wynik w aplikacji musi się zgadzać z tymi rachunkami. Te same liczby są
zapisane jako asercje w `tests/run.js`, więc `node tests/run.js` sprawdza je
automatycznie. W aplikacji wystarczy kliknąć przycisk z przykładem na stronie
startowej.

Wzory (opisane też w `data/wskazniki.json` w polu `metoda`):

- moc na ogrzewanie: `P = powierzchnia × q / 1000` [kW]
- współczynnik strat: `H = P × 1000 / (20 °C − temperatura projektowa)` [W/K]
- roczne zapotrzebowanie: `Q = 0,024 × H × HDD20` [kWh]
- ciepła woda: `600 kWh × liczba osób`
- moc wymagana: `(P + 0,25 kW × osoby) × margines`
- prąd pompy: `Q / SCOP`
- koszt: `energia końcowa × cena jednostki`
- zwrot: `(inwestycja − dotacja) / oszczędność roczna`

---

## A. Dom 120 m² z 1985 roku

Dane: 120 m², rok 1985 (epoka 1983-1992, 100 W/m²), strefa III (−20 °C, 4 102 stopniodni),
4 osoby, grzejniki (zasilanie 55 °C), pompa powietrzna, taryfa G11, prąd 1,00 zł/kWh,
obecnie kocioł gazowy (sprawność 0,92, gaz 0,32 zł/kWh), inwestycja 45 000 zł, dotacja 0.

| Krok | Rachunek | Wynik |
|---|---|---|
| Moc na ogrzewanie | 120 × 100 / 1000 | 12,00 kW |
| Różnica temperatur | 20 − (−20) | 40 K |
| Współczynnik strat | 12 000 / 40 | 300 W/K |
| Ciepło na ogrzewanie | 0,024 × 300 × 4 102 | 29 534,4 kWh |
| Ciepło na wodę | 4 × 600 | 2 400 kWh |
| Razem ciepło | 29 534,4 + 2 400 | 31 934,4 kWh |
| Moc na wodę | 4 × 0,25 | 1,00 kW |
| Moc wymagana | (12,00 + 1,00) × 1,10 | 14,30 kW |
| Dobór z listy 5, 7, 9, 12, 14, 16… | najmniejsza ≥ 14,30 | **16 kW** |
| Sprawność SCOP (powietrze, 55 °C) | tabela | 2,90 |
| Prąd w roku | 31 934,4 / 2,9 | 11 011,86 kWh |
| Koszt pompy | 11 011,86 × 1,00 | **11 011,86 zł** |
| Gaz w roku | 31 934,4 / 0,92 × 0,32 | **11 107,62 zł** |
| Oszczędność | 11 107,62 − 11 011,86 | **95,76 zł** |
| Okres zwrotu | 45 000 / 95,76 | **469,9 lat** |
| 10 lat z pompą | 45 000 + 10 × 11 011,86 | 155 118,62 zł |
| 10 lat z gazem | 10 × 11 107,62 | 111 076,17 zł |
| CO2 pompa | 11 011,86 × 0,70 | 7 708,30 kg |
| CO2 gaz | 34 711,30 × 0,202 | 7 011,68 kg |

Wniosek: przy grzejnikach 55 °C pompa powietrzna ledwo wyrównuje koszt gazu.
To nie błąd aplikacji, tylko realna konsekwencja niskiej sprawności przy wysokiej
temperaturze zasilania. Aplikacja pokazuje to wprost.

## B. Dom 150 m² z 2015 roku

Dane: 150 m², rok 2015 (epoka 2014-2020, 45 W/m²), strefa II (−18 °C, 3 996 stopniodni),
4 osoby, podłogówka (zasilanie 35 °C), pompa gruntowa, taryfa G11, prąd 1,00 zł/kWh,
obecnie kocioł gazowy, inwestycja 70 000 zł, dotacja 15 000 zł.

| Krok | Rachunek | Wynik |
|---|---|---|
| Moc na ogrzewanie | 150 × 45 / 1000 | 6,75 kW |
| Różnica temperatur | 20 − (−18) | 38 K |
| Współczynnik strat | 6 750 / 38 | 177,63 W/K |
| Ciepło na ogrzewanie | 0,024 × 177,63 × 3 996 | 17 035,58 kWh |
| Ciepło na wodę | 4 × 600 | 2 400 kWh |
| Razem ciepło | 17 035,58 + 2 400 | 19 435,58 kWh |
| Moc wymagana | (6,75 + 1,00) × 1,00 | 7,75 kW |
| Dobór | najmniejsza ≥ 7,75 | **9 kW** |
| SCOP (grunt, 35 °C) | tabela | 4,80 |
| Prąd w roku | 19 435,58 / 4,8 | 4 049,08 kWh |
| Koszt pompy | 4 049,08 × 1,00 | **4 049,08 zł** |
| Gaz w roku | 19 435,58 / 0,92 × 0,32 | **6 760,20 zł** |
| Oszczędność | 6 760,20 − 4 049,08 | **2 711,12 zł** |
| Inwestycja netto | 70 000 − 15 000 | 55 000 zł |
| Okres zwrotu | 55 000 / 2 711,12 | **20,29 lat** |
| 10 lat z pompą | 55 000 + 10 × 4 049,08 | 95 490,79 zł |
| 10 lat z gazem | 10 × 6 760,20 | 67 602,02 zł |
| CO2 pompa | 4 049,08 × 0,70 | 2 834,36 kg |
| CO2 gaz | 21 125,63 × 0,202 | 4 267,38 kg |
| Redukcja CO2 | 4 267,38 − 2 834,36 | 1 433,02 kg (−33,6%) |

## C. Mieszkanie 60 m² z 2010 roku

Dane: 60 m², rok 2010 (epoka 2009-2013, 55 W/m²), strefa III (−20 °C, 4 102 stopniodni),
2 osoby, grzejniki (zasilanie 55 °C), pompa powietrzna, taryfa G11, prąd 1,00 zł/kWh,
obecnie grzejniki elektryczne, inwestycja 25 000 zł, dotacja 0.

| Krok | Rachunek | Wynik |
|---|---|---|
| Moc na ogrzewanie | 60 × 55 / 1000 | 3,30 kW |
| Współczynnik strat | 3 300 / 40 | 82,5 W/K |
| Ciepło na ogrzewanie | 0,024 × 82,5 × 4 102 | 8 121,96 kWh |
| Ciepło na wodę | 2 × 600 | 1 200 kWh |
| Razem ciepło | 8 121,96 + 1 200 | 9 321,96 kWh |
| Moc wymagana | (3,30 + 0,50) × 1,10 | 4,18 kW |
| Dobór | najmniejsza ≥ 4,18 | **5 kW** |
| SCOP (powietrze, 55 °C) | tabela | 2,90 |
| Prąd w roku | 9 321,96 / 2,9 | 3 214,47 kWh |
| Koszt pompy | 3 214,47 × 1,00 | **3 214,47 zł** |
| Grzejniki elektryczne | 9 321,96 × 1,00 | **9 321,96 zł** |
| Oszczędność | 9 321,96 − 3 214,47 | **6 107,49 zł** |
| Okres zwrotu | 25 000 / 6 107,49 | **4,09 lat** |
| CO2 pompa | 3 214,47 × 0,70 | 2 250,13 kg |
| CO2 prąd | 9 321,96 × 0,70 | 6 525,37 kg |
| Redukcja CO2 | 6 525,37 − 2 250,13 | 4 275,24 kg (−65,5%) |

Aplikacja pokaże dodatkowo ostrzeżenie, że metoda wskaźnikowa przeszacowuje
mieszkania w budynkach wielorodzinnych.

---

## Uwagi o zaokrągleniach

Rachunki prowadzone są na pełnych liczbach, a aplikacja zaokrągla dopiero na
ekranie: kWh do jedności, złote do jedności, SCOP do dwóch miejsc, lata do
jednego miejsca. Dlatego 11 011,86 zł widać jako „11 012 zł”, a 469,9 lat jako
„469,9 lat”. Tolerancja w testach to 0,01-0,05, żeby wychwycić realny błąd, a nie
różnicę zaokrągleń.

## Co zmienia wynik najmocniej

1. **Temperatura zasilania.** 55 °C → 35 °C przy pompie powietrznej podnosi SCOP
   z 2,90 do 4,20, czyli koszt spada o około 31%.
2. **Cena prądu i taryfa.** G12 z 60% zużycia w taniej strefie obniża koszt o 27%.
3. **Koszt inwestycji.** Okres zwrotu jest wprost proporcjonalny, więc omyłka
   w ofercie o 10 000 zł przesuwa wynik o lata.
4. **Epoka budowy.** Różnica między 150 W/m² (przed 1966) a 35 W/m² (po 2021)
   to ponad czterokrotność zapotrzebowania.
