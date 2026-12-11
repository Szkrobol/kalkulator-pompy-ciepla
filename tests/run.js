#!/usr/bin/env node
/* Testy logiki kalkulatora. Bez zależności: node tests/run.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const KPC = require(path.join(ROOT, 'assets', 'calc.js'));
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'wskazniki.json'), 'utf8'));

let przeszlo = 0;
const bledy = [];

function test(nazwa, fn) {
  try {
    fn();
    przeszlo++;
    console.log('  ok   ' + nazwa);
  } catch (e) {
    bledy.push({ nazwa, blad: e });
    console.log('  BŁĄD ' + nazwa + '\n       ' + e.message);
  }
}

function rowna(actual, expected, opis, tolerancja) {
  const tol = tolerancja === undefined ? 0.01 : tolerancja;
  if (typeof expected === 'number') {
    if (typeof actual !== 'number' || !isFinite(actual)) {
      throw new Error((opis || '') + ': oczekiwano liczby ' + expected + ', jest ' + actual);
    }
    if (Math.abs(actual - expected) > tol) {
      throw new Error((opis || '') + ': oczekiwano ' + expected + ' ±' + tol + ', jest ' + actual);
    }
  } else if (actual !== expected) {
    throw new Error((opis || '') + ': oczekiwano ' + JSON.stringify(expected) + ', jest ' + JSON.stringify(actual));
  }
}

function prawda(warunek, opis) {
  if (!warunek) throw new Error(opis || 'warunek nie jest spełniony');
}

/* ---------- przypadek A: dom 120 m² z 1985, strefa III, grzejniki, powietrze ---------- */
const A = {
  powierzchnia: 120, rokBudowy: 1985, epokaId: '1983-1992',
  strefaId: 'III', osoby: 4,
  instalacjaId: 'grzejniki', zrodloDolne: 'powietrze', temperaturaZasilania: 55,
  taryfa: 'G11', cenaEnergii: 1.0,
  obecneZrodloId: 'gaz', kosztInwestycji: 45000, dotacja: 0
};

/* ---------- przypadek B: dom 150 m² z 2015, strefa II, podłogówka, grunt ---------- */
const B = {
  powierzchnia: 150, rokBudowy: 2015, epokaId: '2014-2020',
  strefaId: 'II', osoby: 4,
  instalacjaId: 'podlogowka', zrodloDolne: 'grunt', temperaturaZasilania: 35,
  taryfa: 'G11', cenaEnergii: 1.0,
  obecneZrodloId: 'gaz', kosztInwestycji: 70000, dotacja: 15000
};

/* ---------- przypadek C: mieszkanie 60 m² z 2010, strefa III, grzejniki elektryczne ---------- */
const C = {
  powierzchnia: 60, rokBudowy: 2010, epokaId: '2009-2013',
  strefaId: 'III', osoby: 2,
  instalacjaId: 'grzejniki', zrodloDolne: 'powietrze', temperaturaZasilania: 55,
  taryfa: 'G11', cenaEnergii: 1.0,
  obecneZrodloId: 'prad', kosztInwestycji: 25000, dotacja: 0
};

console.log('\nDane wskaźników');

test('dane mają 5 stref i 8 epok', () => {
  rowna(DATA.strefy.length, 5, 'strefy');
  rowna(DATA.epoki.length, 8, 'epoki');
});

test('suma stopniodni zgadza się z profilem miesięcznym', () => {
  const dni = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  DATA.strefy.forEach((s) => {
    let hdd = 0;
    for (let i = 0; i < 12; i++) hdd += Math.max(0, 20 - s.profil_miesieczny[i]) * dni[i];
    rowna(s.hdd20, Math.round(hdd), 'strefa ' + s.id);
  });
});

test('epoka wybierana z roku budowy', () => {
  rowna(KPC.epokaDlaRoku(1960, DATA).id, 'do1966', '1960');
  rowna(KPC.epokaDlaRoku(1985, DATA).id, '1983-1992', '1985');
  rowna(KPC.epokaDlaRoku(2015, DATA).id, '2014-2020', '2015');
  rowna(KPC.epokaDlaRoku(2024, DATA).id, 'od2021', '2024');
  rowna(KPC.epokaDlaRoku(1967, DATA).id, '1967-1982', 'granica 1967');
  rowna(KPC.epokaDlaRoku(1966, DATA).id, 'do1966', 'granica 1966');
});

test('SCOP interpolowany między 35 i 55 °C', () => {
  rowna(KPC.scopDla('powietrze', 35, DATA), 4.2, 'powietrze 35');
  rowna(KPC.scopDla('powietrze', 55, DATA), 2.9, 'powietrze 55');
  rowna(KPC.scopDla('powietrze', 45, DATA), 3.55, 'powietrze 45');
  rowna(KPC.scopDla('grunt', 35, DATA), 4.8, 'grunt 35');
  rowna(KPC.scopDla('grunt', 45, DATA), 4.25, 'grunt 45');
  rowna(KPC.scopDla('grunt', 80, DATA), 3.15, 'grunt poza zakresem, obcięte do 65 °C');
});

test('cena energii: G11 i G12', () => {
  rowna(KPC.cenaEnergii({ taryfa: 'G11', cenaEnergii: 1.0 }, DATA), 1.0, 'G11');
  rowna(KPC.cenaEnergii({ taryfa: 'G12', cenaEnergii: 1.0, cenaTaniej: 0.55, udzialTaniej: 60 }, DATA), 0.73, 'G12 60/40');
  rowna(KPC.cenaEnergii({ taryfa: 'G12', cenaEnergii: 1.0 }, DATA), 0.73, 'G12 z domyślnymi', 0.001);
  rowna(KPC.cenaEnergii({ taryfa: 'G11', cenaEnergii: '1,25' }, DATA), 1.25, 'przecinek dziesiętny');
});

test('dobór mocy z listy typowych wielkości', () => {
  rowna(KPC.doborMocy(4.18, DATA), 5, '4,18 kW');
  rowna(KPC.doborMocy(7.75, DATA), 9, '7,75 kW');
  rowna(KPC.doborMocy(14.3, DATA), 16, '14,3 kW');
  rowna(KPC.doborMocy(5.0, DATA), 5, 'dokładnie 5 kW');
  rowna(KPC.doborMocy(45, DATA), 80, 'powyżej listy');
});

console.log('\nPrzypadek A: dom 120 m² z 1985, grzejniki, pompa powietrzna');

const wA = KPC.oblicz(A, DATA);

test('A: zapotrzebowanie na moc 12 kW', () => {
  rowna(wA.zapotrzebowanie.moc_co_kw, 12.0, 'moc na ogrzewanie');
  rowna(wA.zapotrzebowanie.wspolczynnik_w_k, 300.0, 'współczynnik W/K');
});

test('A: roczne zapotrzebowanie 29 534 kWh + 2 400 kWh CWU', () => {
  rowna(wA.zapotrzebowanie.co_kwh, 29534.4, 'ogrzewanie', 0.1);
  rowna(wA.zapotrzebowanie.cwu_kwh, 2400, 'CWU');
  rowna(wA.zapotrzebowanie.total_kwh, 31934.4, 'razem', 0.1);
});

test('A: moc wymagana 14,3 kW, dobrana 16 kW, bez ostrzeżenia', () => {
  rowna(wA.pompa.moc_wymagana_kw, 14.3, 'moc wymagana', 0.001);
  rowna(wA.pompa.moc_dobrana_kw, 16, 'moc dobrana');
  prawda(wA.pompa.przewymiarowanie === false, 'nie powinno być ostrzeżenia o przewymiarowaniu');
});

test('A: SCOP 2,9 i 11 011,86 kWh prądu', () => {
  rowna(wA.pompa.scop, 2.9, 'SCOP');
  rowna(wA.pompa.energia_kwh, 11011.862, 'prąd', 0.01);
});

test('A: koszt pompy 11 011,86 zł vs gaz 11 107,62 zł', () => {
  rowna(wA.pompa.koszt_roczny, 11011.86, 'pompa', 0.01);
  rowna(wA.oszczednosci.koszt_obecne, 11107.62, 'gaz', 0.01);
  rowna(wA.oszczednosci.oszczednosc_roczna, 95.76, 'oszczędność', 0.01);
});

test('A: zwrot 470 lat przy inwestycji 45 000 zł', () => {
  rowna(wA.oszczednosci.zwrot_lat, 469.95, 'zwrot', 0.05);
});

test('A: 10 lat koszt 155 118,62 zł', () => {
  rowna(wA.oszczednosci.koszt10_pompa, 155118.62, 'koszt 10 lat', 0.05);
});

console.log('\nPrzypadek B: dom 150 m² z 2015, podłogówka, pompa gruntowa');

const wB = KPC.oblicz(B, DATA);

test('B: zapotrzebowanie na moc 6,75 kW', () => {
  rowna(wB.zapotrzebowanie.moc_co_kw, 6.75, 'moc na ogrzewanie');
  rowna(wB.zapotrzebowanie.wspolczynnik_w_k, 177.6316, 'współczynnik W/K', 0.001);
});

test('B: roczne zapotrzebowanie 17 035,58 kWh + 2 400 kWh CWU', () => {
  rowna(wB.zapotrzebowanie.co_kwh, 17035.58, 'ogrzewanie', 0.05);
  rowna(wB.zapotrzebowanie.total_kwh, 19435.58, 'razem', 0.05);
});

test('B: moc wymagana 7,75 kW, dobrana 9 kW', () => {
  rowna(wB.pompa.moc_wymagana_kw, 7.75, 'moc wymagana', 0.001);
  rowna(wB.pompa.moc_dobrana_kw, 9, 'moc dobrana');
  prawda(wB.pompa.przewymiarowanie === false, 'brak ostrzeżenia');
});

test('B: SCOP 4,8 i 4 049,08 kWh prądu', () => {
  rowna(wB.pompa.scop, 4.8, 'SCOP');
  rowna(wB.pompa.energia_kwh, 4049.079, 'prąd', 0.01);
});

test('B: koszt 4 049,08 zł, gaz 6 760,20 zł, oszczędność 2 711,12 zł', () => {
  rowna(wB.pompa.koszt_roczny, 4049.08, 'pompa', 0.01);
  rowna(wB.oszczednosci.koszt_obecne, 6760.2, 'gaz', 0.01);
  rowna(wB.oszczednosci.oszczednosc_roczna, 2711.12, 'oszczędność', 0.01);
});

test('B: zwrot 20,29 lat przy inwestycji netto 55 000 zł', () => {
  rowna(wB.oszczednosci.inwestycja_netto, 55000, 'inwestycja netto');
  rowna(wB.oszczednosci.zwrot_lat, 20.29, 'zwrot', 0.05);
});

test('B: 10 lat pompa 95 490,79 zł, gaz 67 602,02 zł', () => {
  rowna(wB.oszczednosci.koszt10_pompa, 95490.79, 'pompa 10 lat', 0.05);
  rowna(wB.oszczednosci.koszt10_obecne, 67602.02, 'gaz 10 lat', 0.05);
});

test('B: CO2 spada o 1 433 kg rocznie', () => {
  rowna(wB.co2.pompa_kg, 2834.36, 'pompa CO2', 0.05);
  rowna(wB.co2.redukcja_kg, 1433.02, 'redukcja', 0.05);
});

console.log('\nPrzypadek C: mieszkanie 60 m² z 2010, grzejniki elektryczne');

const wC = KPC.oblicz(C, DATA);

test('C: zapotrzebowanie 3,3 kW i 8 121,96 kWh', () => {
  rowna(wC.zapotrzebowanie.moc_co_kw, 3.3, 'moc');
  rowna(wC.zapotrzebowanie.co_kwh, 8121.96, 'ogrzewanie', 0.05);
  rowna(wC.zapotrzebowanie.total_kwh, 9321.96, 'razem', 0.05);
});

test('C: moc dobrana 5 kW', () => {
  rowna(wC.pompa.moc_wymagana_kw, 4.18, 'wymagana', 0.001);
  rowna(wC.pompa.moc_dobrana_kw, 5, 'dobrana');
});

test('C: koszt 3 214,47 zł vs prąd 9 321,96 zł', () => {
  rowna(wC.pompa.koszt_roczny, 3214.47, 'pompa', 0.01);
  rowna(wC.oszczednosci.koszt_obecne, 9321.96, 'grzejniki elektryczne', 0.01);
  rowna(wC.oszczednosci.oszczednosc_roczna, 6107.49, 'oszczędność', 0.01);
});

test('C: zwrot 4,09 lat', () => {
  rowna(wC.oszczednosci.zwrot_lat, 4.09, 'zwrot', 0.01);
});

test('C: ostrzeżenie o mieszkaniu w budynku wielorodzinnym', () => {
  prawda(wC.ostrzezenia.some((o) => o.typ === 'mieszkanie'), 'brak ostrzeżenia o mieszkaniu');
});

console.log('\nZachowanie brzegowe');

test('przewymiarowanie zgłaszane powyżej progu 1,5', () => {
  const w = KPC.oblicz({ ...C, powierzchnia: 70, rokBudowy: 2022, osoby: 1, epokaId: 'od2021', strefaId: 'I' }, DATA);
  prawda(w.pompa.przewymiarowanie === true, 'powinno zgłosić przewymiarowanie');
  prawda(w.ostrzezenia.some((o) => o.typ === 'przewymiarowanie'), 'brak wpisu ostrzeżenia');
});

test('ręczne OZC zastępuje zapotrzebowanie roczne', () => {
  const w = KPC.oblicz({ ...A, ozcReczne: 15000 }, DATA);
  rowna(w.zapotrzebowanie.co_kwh, 29534.4, 'wyliczone zostaje w raporcie', 0.1);
  rowna(w.zapotrzebowanie.total_kwh, 17400, 'użyte w obliczeniach', 0.01);
  rowna(w.zapotrzebowanie.ozc_reczne, 15000, 'flaga ręcznego OZC');
});

test('brak inwestycji: zwrot nie jest liczony, jest ostrzeżenie', () => {
  const w = KPC.oblicz({ ...A, kosztInwestycji: 0 }, DATA);
  rowna(w.oszczednosci.zwrot_lat, null, 'zwrot null');
  prawda(w.ostrzezenia.some((o) => o.typ === 'brak-inwestycji'), 'brak ostrzeżenia');
});

test('brak oszczędności jest komunikowany wprost', () => {
  const w = KPC.oblicz({ ...A, cenaEnergii: 1.6 }, DATA);
  prawda(w.oszczednosci.oszczednosc_roczna < 0, 'oszczędność powinna być ujemna');
  prawda(w.ostrzezenia.some((o) => o.typ === 'brak-oszczednosci'), 'brak ostrzeżenia');
});

test('taryfa G12 obniża koszt pompy', () => {
  const g11 = KPC.oblicz(A, DATA);
  const g12 = KPC.oblicz({ ...A, taryfa: 'G12', cenaTaniej: 0.55, udzialTaniej: 60 }, DATA);
  prawda(g12.pompa.koszt_roczny < g11.pompa.koszt_roczny, 'G12 powinna być tańsza');
  rowna(g12.pompa.cena_kwh, 0.73, 'cena efektywna', 0.001);
});

test('pusty rok budowy bierze epokę domyślną', () => {
  const w = KPC.oblicz({ ...A, rokBudowy: '', epokaId: '1993-1997' }, DATA);
  rowna(w.budynek.epoka.id, '1993-1997', 'epoka z formularza');
});

test('brak powierzchni to czytelny błąd', () => {
  let komunikat = '';
  try { KPC.oblicz({ ...A, powierzchnia: '' }, DATA); } catch (e) { komunikat = e.message; }
  prawda(komunikat.indexOf('Powierzchnia') === 0, 'oczekiwano komunikatu o powierzchni, jest: ' + komunikat);
});

test('formatowanie liczb po polsku', () => {
  rowna(KPC.format.liczba(1234567), '1 234 567', 'tysiące');
  rowna(KPC.format.zl(4049.079, 2), '4 049,08 zł', 'złote');
  rowna(KPC.format.kwh(29534.4), '29 534 kWh', 'kWh');
  rowna(KPC.format.liczba(null), '—', 'brak wartości');
});

test('wynik jest serializowalny do JSON', () => {
  const s = JSON.stringify(wA);
  prawda(s.length > 500, 'za krótki JSON');
  prawda(JSON.parse(s).pompa.moc_dobrana_kw === 16, 'nie odtwarza się');
});

console.log('\n' + przeszlo + ' testów OK, ' + bledy.length + ' błędów');
if (bledy.length) process.exit(1);
