/* calc.js - czysta logika kalkulatora pompy ciepła.
   Bez DOM, bez zależności. Ładuje się jako zwykły skrypt (window.KPC)
   albo przez require() w testach Node. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KPC = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TEMP_WEWNETRZNA = 20;
  var GODZINY_W_ROKU = 24;

  function num(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return v;
    var s = String(v).trim().replace(/\s/g, '').replace(',', '.');
    if (s === '') return NaN;
    return Number(s);
  }

  function jestLiczba(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function zaokraglij(v, miejsca) {
    var p = Math.pow(10, miejsca || 0);
    return Math.round(v * p) / p;
  }

  function ogranicz(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  /* ---------- dane słownikowe ---------- */

  function epokaDlaRoku(rok, data) {
    var r = num(rok);
    if (!jestLiczba(r)) return null;
    for (var i = 0; i < data.epoki.length; i++) {
      var e = data.epoki[i];
      if (r >= e.od && r <= e.do) return e;
    }
    return r > 2100 ? data.epoki[data.epoki.length - 1] : data.epoki[0];
  }

  function znajdz(lista, id) {
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === id) return lista[i];
    }
    return null;
  }

  function strefaKlimatyczna(id, data) {
    return znajdz(data.strefy, id) || data.strefy[2];
  }

  function instalacja(id, data) {
    return znajdz(data.instalacje, id) || data.instalacje[0];
  }

  /* SCOP: interpolacja liniowa między punktami 35 °C i 55 °C. */
  function scopDla(zrodloDolne, temperaturaZasilania, data) {
    var tabela = data.pompa.scop[zrodloDolne] || data.pompa.scop.powietrze;
    var t = num(temperaturaZasilania);
    if (!jestLiczba(t)) t = 45;
    var zakres = data.pompa.zakres_zasilania;
    t = ogranicz(t, zakres.min, zakres.max);
    var scop = tabela.t35 + (tabela.t55 - tabela.t35) * (t - 35) / 20;
    return zaokraglij(scop, 2);
  }

  /* Cena energii elektrycznej brutto, zł/kWh, z uwzględnieniem taryfy. */
  function cenaEnergii(wejscie, data) {
    var cena = num(wejscie.cenaEnergii);
    if (!jestLiczba(cena) || cena <= 0) cena = data.energia.cena_domyslna;

    if (wejscie.taryfa === 'G12') {
      var tania = num(wejscie.cenaTaniej);
      if (!jestLiczba(tania) || tania <= 0) tania = data.energia.cena_taniej_strefy;
      var udzial = num(wejscie.udzialTaniej);
      if (!jestLiczba(udzial)) udzial = data.energia.udzial_taniej_strefy * 100;
      udzial = ogranicz(udzial, 0, 100) / 100;
      return zaokraglij(udzial * tania + (1 - udzial) * cena, 4);
    }
    return zaokraglij(cena, 4);
  }

  /* Dobór mocy: najmniejsza typowa wielkość nie mniejsza niż moc wymagana. */
  function doborMocy(mocWymagana, data) {
    var lista = data.pompa.moce_standardowe;
    for (var i = 0; i < lista.length; i++) {
      if (lista[i] >= mocWymagana - 1e-9) return lista[i];
    }
    var ostatnia = lista[lista.length - 1];
    return ostatnia * Math.ceil(mocWymagana / ostatnia);
  }

  /* ---------- główne obliczenie ---------- */

  function oblicz(wejscie, data) {
    if (!data) throw new Error('Brak danych wskaźników');

    var powierzchnia = num(wejscie.powierzchnia);
    var rok = num(wejscie.rokBudowy);
    var osoby = num(wejscie.osoby);
    if (!jestLiczba(osoby) || osoby < 0) osoby = 0;

    var epoka = znajdz(data.epoki, wejscie.epokaId) || epokaDlaRoku(rok, data) || data.epoki[3];
    var strefa = strefaKlimatyczna(wejscie.strefaId, data);
    var inst = instalacja(wejscie.instalacjaId, data);

    var te = num(wejscie.temperaturaProjektowa);
    if (!jestLiczba(te)) te = strefa.te;

    var zrodloDolne = wejscie.zrodloDolne === 'grunt' ? 'grunt' : 'powietrze';

    var zasilanie = num(wejscie.temperaturaZasilania);
    if (!jestLiczba(zasilanie)) zasilanie = inst.zasilanie;

    var ostrzezenia = [];

    if (!jestLiczba(powierzchnia) || powierzchnia <= 0) {
      throw new Error('Powierzchnia musi być liczbą większą od zera');
    }

    var deltaT = TEMP_WEWNETRZNA - te;
    if (deltaT <= 0) throw new Error('Temperatura projektowa musi być niższa niż 20 °C');

    /* zapotrzebowanie */
    var q = epoka.q;
    var mocCoKw = powierzchnia * q / 1000;
    var wspolczynnikWK = (mocCoKw * 1000) / deltaT;
    var coKwh = (wspolczynnikWK * GODZINY_W_ROKU / 1000) * strefa.hdd20;
    var cwuKwh = osoby * data.cwu.kwh_na_osobe;
    var mocCwuKw = osoby * data.cwu.kw_na_osobe;

    var ozcReczne = num(wejscie.ozcReczne);
    var uzytoReczne = jestLiczba(ozcReczne) && ozcReczne > 0;
    var totalKwh = (uzytoReczne ? ozcReczne : coKwh) + cwuKwh;

    /* moc i dobór */
    var margines = data.pompa.margines[zrodloDolne];
    var mocWymaganaKw = (mocCoKw + mocCwuKw) * margines;
    var mocDobranaKw = doborMocy(mocWymaganaKw, data);
    var wspolczynnikDoboru = mocDobranaKw / mocWymaganaKw;
    var przewymiarowanie = wspolczynnikDoboru >= data.pompa.prog_przewymiarowania;

    if (przewymiarowanie) {
      ostrzezenia.push({
        typ: 'przewymiarowanie',
        tekst: 'Dobrana moc ' + mocDobranaKw + ' kW jest o ' + Math.round((wspolczynnikDoboru - 1) * 100) +
          '% większa od wymaganej. Przewymiarowana pompa pracuje krótkimi cyklami i zużywa więcej prądu. Rozważ mniejszą jednostkę.'
      });
    }

    /* sprawność i koszt pompy */
    var scop = scopDla(zrodloDolne, zasilanie, data);
    var energiaKwh = totalKwh / scop;
    var cenaKwh = cenaEnergii(wejscie, data);
    var kosztPompy = energiaKwh * cenaKwh;
    var co2Pompa = energiaKwh * data.energia.co2;

    /* porównanie źródeł */
    var zrodla = [];
    var obecneId = wejscie.obecneZrodloId || 'gaz';

    zrodla.push({
      id: 'pompa',
      label: 'Pompa ciepła',
      sprawnosc: scop,
      cena: cenaKwh,
      koszt_roczny: kosztPompy,
      co2_kg: co2Pompa,
      jest_pompa: true,
      uwaga: 'Sprawność roczna SCOP dla ' + zasilanie + ' °C zasilania.'
    });

    for (var i = 0; i < data.zrodla.length; i++) {
      var z = data.zrodla[i];
      var cenaZrodla = num(wejscie['cena_' + z.id]);
      if (!jestLiczba(cenaZrodla) || cenaZrodla < 0) cenaZrodla = z.cena;

      var energiaKoncowa = totalKwh / z.sprawnosc;
      var koszt, co2;
      if (z.id === 'prad') {
        cenaZrodla = cenaKwh;
        koszt = totalKwh * cenaKwh;
        co2 = totalKwh * data.energia.co2;
      } else {
        koszt = energiaKoncowa * cenaZrodla;
        co2 = energiaKoncowa * z.co2;
      }
      zrodla.push({
        id: z.id,
        label: z.label,
        sprawnosc: z.sprawnosc,
        cena: cenaZrodla,
        koszt_roczny: koszt,
        co2_kg: co2,
        jest_pompa: false,
        uwaga: z.uwaga
      });
    }

    var obecne = null;
    for (var j = 0; j < zrodla.length; j++) {
      if (zrodla[j].id === obecneId) obecne = zrodla[j];
    }
    if (!obecne) obecne = zrodla[zrodla.length - 1];

    /* oszczędność i zwrot */
    var inwestycjaBrutto = num(wejscie.kosztInwestycji);
    if (!jestLiczba(inwestycjaBrutto) || inwestycjaBrutto < 0) inwestycjaBrutto = 0;
    var dotacja = num(wejscie.dotacja);
    if (!jestLiczba(dotacja) || dotacja < 0) dotacja = 0;
    var inwestycjaNetto = Math.max(0, inwestycjaBrutto - dotacja);

    var oszczednosc = obecne.koszt_roczny - kosztPompy;
    var zwrot = (inwestycjaNetto > 0 && oszczednosc > 0) ? inwestycjaNetto / oszczednosc : null;
    var koszt10Pompa = inwestycjaNetto + 10 * kosztPompy;
    var koszt10Obecne = 10 * obecne.koszt_roczny;

    var co2Obecne = obecne.co2_kg;
    var redukcja = co2Obecne - co2Pompa;
    var redukcjaProc = co2Obecne > 0 ? (redukcja / co2Obecne) * 100 : null;

    if (!uzytoReczne && powierzchnia > 0 && powierzchnia < 70) {
      ostrzezenia.push({
        typ: 'mieszkanie',
        tekst: 'Metoda wskaźnikowa przeszacowuje mieszkania w budynkach wielorodzinnych (mniej ścian zewnętrznych). Jeśli masz OZC z audytu, wpisz je w kroku 2.'
      });
    }
    if (oszczednosc <= 0) {
      ostrzezenia.push({
        typ: 'brak-oszczednosci',
        tekst: 'Przy tych cenach pompa ciepła nie wychodzi taniej niż obecne źródło. Sprawdź taryfę G12, temperaturę zasilania i dotację. Wynik zależy od cen, nie od samej pompy.'
      });
    }
    if (inwestycjaNetto <= 0) {
      ostrzezenia.push({
        typ: 'brak-inwestycji',
        tekst: 'Koszt inwestycji wynosi 0, więc okres zwrotu nie jest liczony. Wpisz kwotę z oferty instalatora.'
      });
    }
    if (te > -8) {
      ostrzezenia.push({
        typ: 'temperatura',
        tekst: 'Temperatura projektowa powyżej -8 °C jest nietypowa dla Polski. Sprawdź wartość.'
      });
    }
    if (osoby === 0) {
      ostrzezenia.push({
        typ: 'cwu',
        tekst: 'Liczba osób to 0, więc ciepła woda nie jest wliczona w zapotrzebowanie.'
      });
    }

    return {
      wersja_danych: data.wersja,
      budynek: {
        powierzchnia: powierzchnia,
        rok: jestLiczba(rok) ? rok : null,
        epoka: { id: epoka.id, label: epoka.label, q: epoka.q },
        strefa: { id: strefa.id, label: strefa.label, te: te, hdd20: strefa.hdd20 },
        osoby: osoby,
        instalacja: { id: inst.id, label: inst.label }
      },
      zapotrzebowanie: {
        q_w_m2: q,
        moc_co_kw: mocCoKw,
        moc_cwu_kw: mocCwuKw,
        wspolczynnik_w_k: wspolczynnikWK,
        co_kwh: coKwh,
        cwu_kwh: cwuKwh,
        total_kwh: totalKwh,
        ozc_reczne: uzytoReczne ? ozcReczne : null
      },
      pompa: {
        zrodlo_dolne: zrodloDolne,
        zasilanie: zasilanie,
        margines: margines,
        scop: scop,
        energia_kwh: energiaKwh,
        cena_kwh: cenaKwh,
        koszt_roczny: kosztPompy,
        moc_wymagana_kw: mocWymaganaKw,
        moc_dobrana_kw: mocDobranaKw,
        wspolczynnik_doboru: wspolczynnikDoboru,
        przewymiarowanie: przewymiarowanie,
        taryfa: wejscie.taryfa === 'G12' ? 'G12' : 'G11'
      },
      zrodla: zrodla,
      oszczednosci: {
        obecne_id: obecne.id,
        obecne_label: obecne.label,
        koszt_obecne: obecne.koszt_roczny,
        oszczednosc_roczna: oszczednosc,
        inwestycja_brutto: inwestycjaBrutto,
        dotacja: dotacja,
        inwestycja_netto: inwestycjaNetto,
        zwrot_lat: zwrot,
        koszt10_pompa: koszt10Pompa,
        koszt10_obecne: koszt10Obecne,
        roznica10: koszt10Obecne - koszt10Pompa
      },
      co2: {
        pompa_kg: co2Pompa,
        obecne_kg: co2Obecne,
        redukcja_kg: redukcja,
        redukcja_proc: redukcjaProc
      },
      ostrzezenia: ostrzezenia
    };
  }

  /* ---------- formatowanie ---------- */

  function liczba(v, miejsca) {
    if (!jestLiczba(v)) return '—';
    var m = miejsca === undefined ? 0 : miejsca;
    var s = Math.abs(v).toFixed(m);
    var czesci = s.split('.');
    czesci[0] = czesci[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    var out = czesci.join(',');
    return (v < 0 ? '-' : '') + out;
  }

  function zl(v, miejsca) {
    if (!jestLiczba(v)) return '—';
    return liczba(v, miejsca) + ' zł';
  }

  function kwh(v) {
    if (!jestLiczba(v)) return '—';
    return liczba(v, 0) + ' kWh';
  }

  return {
    TEMP_WEWNETRZNA: TEMP_WEWNETRZNA,
    num: num,
    jestLiczba: jestLiczba,
    zaokraglij: zaokraglij,
    epokaDlaRoku: epokaDlaRoku,
    strefaKlimatyczna: strefaKlimatyczna,
    instalacja: instalacja,
    scopDla: scopDla,
    cenaEnergii: cenaEnergii,
    doborMocy: doborMocy,
    oblicz: oblicz,
    format: { liczba: liczba, zl: zl, kwh: kwh }
  };
});
