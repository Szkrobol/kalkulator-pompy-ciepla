/* app.js - interfejs: kreator, wyniki, biblioteka. Logika liczb jest w calc.js. */
(function () {
  'use strict';

  var KPC = window.KPC;
  var fmt = KPC.format;
  var LS_KEY = 'kpc.budynki.v1';
  var DATA_URL = 'data/wskazniki.json';

  var state = { data: null, wynik: null, wejscie: null, krok: 1, widok: 'start' };

  var PRZYKLADY = {
    A: {
      nazwa: 'Dom 120 m² z 1985',
      powierzchnia: 120, rokBudowy: 1985, epokaId: '1983-1992',
      strefaId: 'III', temperaturaProjektowa: -20, osoby: 4, ozcReczne: '',
      instalacjaId: 'grzejniki', zrodloDolne: 'powietrze', temperaturaZasilania: 55,
      taryfa: 'G11', cenaEnergii: 1, cenaTaniej: 0.55, udzialTaniej: 60,
      obecneZrodloId: 'gaz', kosztInwestycji: 45000, dotacja: 0
    },
    B: {
      nazwa: 'Dom 150 m² z 2015',
      powierzchnia: 150, rokBudowy: 2015, epokaId: '2014-2020',
      strefaId: 'II', temperaturaProjektowa: -18, osoby: 4, ozcReczne: '',
      instalacjaId: 'podlogowka', zrodloDolne: 'grunt', temperaturaZasilania: 35,
      taryfa: 'G11', cenaEnergii: 1, cenaTaniej: 0.55, udzialTaniej: 60,
      obecneZrodloId: 'gaz', kosztInwestycji: 70000, dotacja: 15000
    },
    C: {
      nazwa: 'Mieszkanie 60 m² z 2010',
      powierzchnia: 60, rokBudowy: 2010, epokaId: '2009-2013',
      strefaId: 'III', temperaturaProjektowa: -20, osoby: 2, ozcReczne: '',
      instalacjaId: 'grzejniki', zrodloDolne: 'powietrze', temperaturaZasilania: 55,
      taryfa: 'G11', cenaEnergii: 1, cenaTaniej: 0.55, udzialTaniej: 60,
      obecneZrodloId: 'prad', kosztInwestycji: 25000, dotacja: 0
    }
  };

  var zasilanieReczne = false;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function radioValue(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }

  function ustawRadio(name, value) {
    var el = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (el) el.checked = true;
  }

  /* ---------- nawigacja ---------- */

  function pokaz(widok) {
    state.widok = widok;
    $$('.view').forEach(function (v) { v.hidden = true; });
    var target = $('#view-' + widok);
    if (target) target.hidden = false;
    $$('.tab').forEach(function (t) {
      var aktywny = t.getAttribute('data-nav') === widok;
      if (aktywny) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  function odswiezNawigacje() {
    $$('.tab').forEach(function (t) {
      var w = t.getAttribute('data-nav');
      var potrzebujeWyniku = (w === 'results' || w === 'report');
      t.disabled = potrzebujeWyniku && !state.wynik;
    });
    var ile = wczytajBiblioteke().length;
    var pill = $('#lib-count');
    pill.textContent = String(ile);
    pill.hidden = ile === 0;
  }

  /* ---------- formularz ---------- */

  function zbudujSlowniki() {
    var d = state.data;
    var epoka = $('#f-epoka');
    epoka.innerHTML = d.epoki.map(function (e) {
      return '<option value="' + e.id + '">' + esc(e.label) + ' — ' + e.q + ' W/m²</option>';
    }).join('');

    var strefa = $('#f-strefa');
    strefa.innerHTML = d.strefy.map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.label) + ' (' + esc(s.region) + ')</option>';
    }).join('');

    var obecne = $('#f-obecne');
    obecne.innerHTML = d.zrodla.map(function (z) {
      return '<option value="' + z.id + '">' + esc(z.label) + '</option>';
    }).join('');
    obecne.value = 'gaz';
  }

  function odswiezEpoke() {
    var rok = KPC.num($('#f-rok').value);
    var epoka = KPC.epokaDlaRoku(rok, state.data);
    if (epoka) $('#f-epoka').value = epoka.id;
    pokazEpokaHint();
  }

  function pokazEpokaHint() {
    var id = $('#f-epoka').value;
    var e = state.data.epoki.filter(function (x) { return x.id === id; })[0];
    $('#epoka-hint').textContent = e ? e.opis + ' Wskaźnik ' + e.q + ' W/m² przy temperaturze projektowej.' : '';
  }

  function pokazStrefaHint() {
    var id = $('#f-strefa').value;
    var s = state.data.strefy.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    $('#strefa-hint').textContent = 'Temperatura projektowa ' + s.te + ' °C, ' + s.hdd20 +
      ' stopniodni. Typowe miasta: ' + s.region + '.';
  }

  function pokazInstalacjaHint() {
    var id = radioValue('instalacjaId');
    var i = state.data.instalacje.filter(function (x) { return x.id === id; })[0];
    $('#instalacja-hint').textContent = i ? i.opis : '';
  }

  function odswiezTaryfe() {
    var g12 = radioValue('taryfa') === 'G12';
    $('#pole-tania').hidden = !g12;
    $('#pole-udzial').hidden = !g12;
  }

  function ustawZasilanieZInstalacji() {
    if (zasilanieReczne) return;
    var id = radioValue('instalacjaId');
    var i = state.data.instalacje.filter(function (x) { return x.id === id; })[0];
    if (i) $('#f-zasilanie').value = String(i.zasilanie);
  }

  function zbierzDane() {
    return {
      nazwa: $('#f-nazwa').value.trim() || 'Budowa bez nazwy',
      powierzchnia: $('#f-powierzchnia').value,
      rokBudowy: $('#f-rok').value,
      epokaId: $('#f-epoka').value,
      instalacjaId: radioValue('instalacjaId'),
      strefaId: $('#f-strefa').value,
      temperaturaProjektowa: $('#f-te').value,
      osoby: $('#f-osoby').value,
      ozcReczne: $('#f-ozc').value,
      zrodloDolne: radioValue('zrodloDolne'),
      temperaturaZasilania: $('#f-zasilanie').value,
      taryfa: radioValue('taryfa'),
      cenaEnergii: $('#f-cena').value,
      cenaTaniej: $('#f-cena-taniej').value,
      udzialTaniej: $('#f-udzial').value,
      obecneZrodloId: $('#f-obecne').value,
      kosztInwestycji: $('#f-inwestycja').value,
      dotacja: $('#f-dotacja').value
    };
  }

  function wypelnijFormularz(d) {
    if (!d) return;
    $('#f-nazwa').value = d.nazwa || 'Budowa 1';
    $('#f-powierzchnia').value = d.powierzchnia === undefined ? '' : d.powierzchnia;
    $('#f-rok').value = d.rokBudowy === undefined ? '' : d.rokBudowy;
    if (d.epokaId) $('#f-epoka').value = d.epokaId;
    ustawRadio('instalacjaId', d.instalacjaId || 'grzejniki');
    if (d.strefaId) $('#f-strefa').value = d.strefaId;
    $('#f-te').value = d.temperaturaProjektowa === undefined ? '' : d.temperaturaProjektowa;
    $('#f-osoby').value = d.osoby === undefined ? '' : d.osoby;
    $('#f-ozc').value = d.ozcReczne === undefined ? '' : d.ozcReczne;
    ustawRadio('zrodloDolne', d.zrodloDolne || 'powietrze');
    zasilanieReczne = true;
    $('#f-zasilanie').value = d.temperaturaZasilania === undefined ? '' : d.temperaturaZasilania;
    ustawRadio('taryfa', d.taryfa || 'G11');
    $('#f-cena').value = d.cenaEnergii === undefined ? '' : d.cenaEnergii;
    $('#f-cena-taniej').value = d.cenaTaniej === undefined ? '' : d.cenaTaniej;
    $('#f-udzial').value = d.udzialTaniej === undefined ? '' : d.udzialTaniej;
    if (d.obecneZrodloId) $('#f-obecne').value = d.obecneZrodloId;
    $('#f-inwestycja').value = d.kosztInwestycji === undefined ? '' : d.kosztInwestycji;
    $('#f-dotacja').value = d.dotacja === undefined ? '' : d.dotacja;
    odswiezTaryfe();
    pokazEpokaHint();
    pokazStrefaHint();
    pokazInstalacjaHint();
    przeliczPodglad();
  }

  function pokazKrok(krok) {
    state.krok = krok;
    $$('.step').forEach(function (el) {
      el.hidden = Number(el.getAttribute('data-step')) !== krok;
    });
    $$('#steps li').forEach(function (li) {
      var n = Number(li.getAttribute('data-step'));
      li.classList.toggle('active', n === krok);
      li.classList.toggle('done', n < krok);
    });
    $('#btn-prev').hidden = krok === 1;
    $('#btn-next').hidden = krok === 4;
    $('#btn-oblicz').hidden = krok !== 4;
    $('#form-error').hidden = true;
  }

  function bladPola(id, komunikat) {
    var el = document.getElementById(id);
    if (el) el.setAttribute('aria-invalid', 'true');
    var box = $('#form-error');
    box.textContent = komunikat;
    box.hidden = false;
    if (el) el.focus();
    return false;
  }

  function wyczyscBledy() {
    $$('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    $('#form-error').hidden = true;
  }

  function walidujKrok(krok) {
    wyczyscBledy();
    var d = zbierzDane();

    if (krok === 1) {
      var p = KPC.num(d.powierzchnia);
      if (!KPC.jestLiczba(p) || p <= 0) return bladPola('f-powierzchnia', 'Podaj powierzchnię ogrzewaną w m², na przykład 120.');
      if (p > 5000) return bladPola('f-powierzchnia', 'Powyżej 5 000 m² to nie jest budynek jednorodzinny. Sprawdź wartość.');
      var rok = KPC.num(d.rokBudowy);
      if (d.rokBudowy !== '' && (!KPC.jestLiczba(rok) || rok < 1850 || rok > 2100)) {
        return bladPola('f-rok', 'Rok budowy powinien być liczbą z zakresu 1850-2100.');
      }
    }

    if (krok === 2) {
      var te = KPC.num(d.temperaturaProjektowa);
      if (!KPC.jestLiczba(te) || te > 10 || te < -40) return bladPola('f-te', 'Temperatura projektowa powinna być w zakresie od -40 do 10 °C.');
      var osoby = KPC.num(d.osoby);
      if (!KPC.jestLiczba(osoby) || osoby < 0 || osoby > 20) return bladPola('f-osoby', 'Liczba osób powinna być w zakresie 0-20.');
      if (d.ozcReczne !== '') {
        var ozc = KPC.num(d.ozcReczne);
        if (!KPC.jestLiczba(ozc) || ozc <= 0) return bladPola('f-ozc', 'OZC musi być liczbą większą od zera albo polem pustym.');
      }
    }

    if (krok === 3) {
      var zas = KPC.num(d.temperaturaZasilania);
      if (!KPC.jestLiczba(zas) || zas < 25 || zas > 65) return bladPola('f-zasilanie', 'Temperatura zasilania powinna być w zakresie 25-65 °C.');
    }

    if (krok === 4) {
      var cena = KPC.num(d.cenaEnergii);
      if (!KPC.jestLiczba(cena) || cena <= 0) return bladPola('f-cena', 'Podaj cenę prądu z faktury, na przykład 1,00.');
      if (d.taryfa === 'G12') {
        var tania = KPC.num(d.cenaTaniej);
        if (!KPC.jestLiczba(tania) || tania < 0) return bladPola('f-cena-taniej', 'Podaj cenę w taniej strefie.');
        var udz = KPC.num(d.udzialTaniej);
        if (!KPC.jestLiczba(udz) || udz < 0 || udz > 100) return bladPola('f-udzial', 'Udział w taniej strefie podaj w procentach, 0-100.');
      }
      var inw = KPC.num(d.kosztInwestycji);
      if (d.kosztInwestycji !== '' && (!KPC.jestLiczba(inw) || inw < 0)) return bladPola('f-inwestycja', 'Koszt inwestycji podaj w złotych, na przykład 45000.');
      var dot = KPC.num(d.dotacja);
      if (d.dotacja !== '' && (!KPC.jestLiczba(dot) || dot < 0)) return bladPola('f-dotacja', 'Dotację podaj w złotych, 0 jeśli jej nie ma.');
    }

    return true;
  }

  function przeliczPodglad() {
    var d = zbierzDane();
    try {
      var w = KPC.oblicz(d, state.data);
      $('#live-kwh').textContent = fmt.kwh(w.zapotrzebowanie.total_kwh);
      $('#live-moc').textContent = fmt.liczba(w.pompa.moc_dobrana_kw) + ' kW';
      $('#live-scop').textContent = fmt.liczba(w.pompa.scop, 2);
      $('#f-scop-podglad').textContent = fmt.liczba(w.pompa.scop, 2);
    } catch (e) {
      $('#live-kwh').textContent = '—';
      $('#live-moc').textContent = '—';
      $('#live-scop').textContent = '—';
      $('#f-scop-podglad').textContent = '—';
    }
  }

  /* ---------- wyniki ---------- */

  function karta(label, value, note, klasa) {
    return '<div class="kpi-card ' + (klasa || '') + '">' +
      '<div class="k-label">' + esc(label) + '</div>' +
      '<div class="k-value">' + value + '</div>' +
      '<div class="k-note">' + note + '</div></div>';
  }

  function renderOstrzezenia(w) {
    var box = $('#res-warn');
    if (!w.ostrzezenia.length) { box.innerHTML = ''; return; }
    box.innerHTML = w.ostrzezenia.map(function (o) {
      var info = (o.typ === 'mieszkanie' || o.typ === 'brak-inwestycji' || o.typ === 'cwu');
      return '<div class="warn-item' + (info ? ' info' : '') + '"><b>' +
        (info ? 'Uwaga' : 'Uwaga') + ':</b><span>' + esc(o.tekst) + '</span></div>';
    }).join('');
  }

  function renderKpi(w) {
    var z = w.zapotrzebowanie, p = w.pompa, o = w.oszczednosci, c = w.co2;
    var oszczednoscKlasa = o.oszczednosc_roczna > 0 ? 'good' : (o.oszczednosc_roczna < 0 ? 'bad' : '');
    var znak = o.oszczednosc_roczna > 0 ? '+' : '';
    var html = '';

    html += karta('Zapotrzebowanie', fmt.kwh(z.total_kwh),
      'ogrzewanie ' + fmt.kwh(z.co_kwh) + ' + ciepła woda ' + fmt.kwh(z.cwu_kwh));
    html += karta('Moc pompy', fmt.liczba(p.moc_dobrana_kw) + ' kW',
      'wymagane ' + fmt.liczba(p.moc_wymagana_kw, 1) + ' kW, dobrane z listy typowych wielkości', 'hl');
    html += karta('Sprawność roczna', fmt.liczba(p.scop, 2),
      'prąd ' + fmt.kwh(p.energia_kwh) + ' na rok');
    html += karta('Koszt roczny', fmt.zl(p.koszt_roczny),
      'przy ' + fmt.liczba(p.cena_kwh, 2) + ' zł/kWh, taryfa ' + p.taryfa);

    html += karta('Oszczędność roczna', znak + fmt.zl(o.oszczednosc_roczna),
      'wobec: ' + esc(o.obecne_label.toLowerCase()), oszczednoscKlasa);
    html += karta('Okres zwrotu',
      o.zwrot_lat === null ? '—' : fmt.liczba(o.zwrot_lat, 1) + ' lat',
      o.zwrot_lat === null ? 'wpisz koszt inwestycji, żeby policzyć' : 'inwestycja netto ' + fmt.zl(o.inwestycja_netto));
    html += karta('Koszt w 10 lat', fmt.zl(o.koszt10_pompa),
      'obecne źródło: ' + fmt.zl(o.koszt10_obecne));
    html += karta('Emisja CO2', fmt.liczba(c.pompa_kg) + ' kg',
      c.redukcja_kg >= 0
        ? 'o ' + fmt.liczba(c.redukcja_kg) + ' kg mniej niż obecnie' + (c.redukcja_proc !== null ? ' (' + Math.round(c.redukcja_proc) + '%)' : '')
        : 'o ' + fmt.liczba(Math.abs(c.redukcja_kg)) + ' kg więcej niż obecnie',
      c.redukcja_kg >= 0 ? 'good' : 'bad');

    $('#res-kpi').innerHTML = html;
    $('#res-subtitle').textContent = state.wejscie.nazwa + ' · ' + fmt.liczba(w.budynek.powierzchnia) +
      ' m² · ' + w.budynek.epoka.label + ' · strefa ' + w.budynek.strefa.id;
  }

  function renderChart(w) {
    var lista = w.zrodla.slice().sort(function (a, b) {
      if (a.jest_pompa) return -1;
      if (b.jest_pompa) return 1;
      return a.koszt_roczny - b.koszt_roczny;
    });
    var max = lista.reduce(function (m, z) { return Math.max(m, z.koszt_roczny); }, 1);
    $('#res-chart').innerHTML = lista.map(function (z) {
      var proc = Math.max(2, (z.koszt_roczny / max) * 100);
      return '<li class="' + (z.jest_pompa ? 'is-pompa' : '') + '">' +
        '<span class="bar-label">' + esc(z.label) + '</span>' +
        '<span class="bar-value">' + fmt.zl(z.koszt_roczny) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + proc.toFixed(1) + '%"></span></span>' +
        '</li>';
    }).join('');
  }

  function renderTabela(w) {
    var lista = w.zrodla.slice().sort(function (a, b) {
      if (a.jest_pompa) return -1;
      if (b.jest_pompa) return 1;
      return a.koszt_roczny - b.koszt_roczny;
    });
    $('#res-table tbody').innerHTML = lista.map(function (z) {
      return '<tr class="' + (z.jest_pompa ? 'is-pompa' : '') + '">' +
        '<td>' + esc(z.label) + '</td>' +
        '<td>' + fmt.liczba(z.sprawnosc, 2) + '</td>' +
        '<td>' + fmt.zl(z.koszt_roczny) + '</td>' +
        '<td>' + fmt.liczba(z.co2_kg) + ' kg</td>' +
        '</tr>';
    }).join('');
    $('#res-table-note').textContent = 'Sprawność: dla pompy SCOP, dla kotłów sprawność sezonowa, dla grzejników elektrycznych 1,0. ' +
      'Ceny paliw są edytowalne w pliku data/wskazniki.json.';
  }

  function renderZwrot(w) {
    var o = w.oszczednosci;
    var items = [
      ['Inwestycja brutto', fmt.zl(o.inwestycja_brutto), 'kwota z oferty'],
      ['Dotacja', fmt.zl(o.dotacja), 'kwota wpisana ręcznie'],
      ['Inwestycja netto', fmt.zl(o.inwestycja_netto), 'do zwrotu'],
      ['Oszczędność roczna', (o.oszczednosc_roczna > 0 ? '+' : '') + fmt.zl(o.oszczednosc_roczna), 'wobec ' + o.obecne_label.toLowerCase()],
      ['Okres zwrotu', o.zwrot_lat === null ? '—' : fmt.liczba(o.zwrot_lat, 1) + ' lat', 'prosty, bez inflacji'],
      ['10 lat z pompą', fmt.zl(o.koszt10_pompa), 'inwestycja + 10 lat prądu'],
      ['10 lat bez zmiany', fmt.zl(o.koszt10_obecne), '10 lat obecnego źródła'],
      ['Różnica w 10 lat', (o.roznica10 > 0 ? '+' : '') + fmt.zl(o.roznica10), o.roznica10 > 0 ? 'pompa tańsza' : 'pompa droższa']
    ];
    $('#res-zwrot').innerHTML = items.map(function (it) {
      return '<div class="kpi-card"><div class="k-label">' + esc(it[0]) + '</div>' +
        '<div class="k-value">' + it[1] + '</div><div class="k-note">' + esc(it[2]) + '</div></div>';
    }).join('');
  }

  function renderZalozenia(w) {
    var b = w.budynek, z = w.zapotrzebowanie, p = w.pompa;
    var lista = [
      'Metoda wskaźnikowa: ' + b.epoka.q + ' W/m² dla epoki ' + b.epoka.label + ', strefa ' + b.strefa.id +
        ' z temperaturą projektową ' + b.strefa.te + ' °C i ' + fmt.liczba(b.strefa.hdd20) + ' stopniodniami.',
      'Moc na ogrzewanie ' + fmt.liczba(z.moc_co_kw, 2) + ' kW przy różnicy temperatur ' + (20 - b.strefa.te) +
        ' K daje współczynnik strat ' + fmt.liczba(z.wspolczynnik_w_k, 0) + ' W/K.',
      'Ciepła woda: ' + b.osoby + ' os. × 600 kWh = ' + fmt.kwh(z.cwu_kwh) + '.',
      'Moc wymagana: (' + fmt.liczba(z.moc_co_kw, 2) + ' + ' + fmt.liczba(z.moc_cwu_kw, 2) + ') × ' +
        fmt.liczba(p.margines, 2) + ' = ' + fmt.liczba(p.moc_wymagana_kw, 2) + ' kW, dobrano ' + p.moc_dobrana_kw + ' kW.',
      'Sprawność: pompa ' + (p.zrodlo_dolne === 'grunt' ? 'gruntowa' : 'powietrzna') + ' przy ' + p.zasilanie +
        ' °C zasilania, SCOP ' + fmt.liczba(p.scop, 2) + ' (interpolacja tabeli 35 °C i 55 °C).',
      'Prąd: ' + fmt.kwh(p.energia_kwh) + ' × ' + fmt.liczba(p.cena_kwh, 2) + ' zł/kWh (taryfa ' + p.taryfa + ').'
    ];
    if (z.ozc_reczne) {
      lista.splice(2, 0, 'Roczne zapotrzebowanie z audytu OZC: ' + fmt.kwh(z.ozc_reczne) + ' (zamiast wyliczenia wskaźnikowego).');
    }
    $('#res-zalozenia').innerHTML = lista.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  }

  function renderWyniki(w) {
    renderOstrzezenia(w);
    renderKpi(w);
    renderChart(w);
    renderTabela(w);
    renderZwrot(w);
    renderZalozenia(w);
    odswiezNawigacje();
  }

  function obliczIZaokresl() {
    var d = zbierzDane();
    var w;
    try {
      w = KPC.oblicz(d, state.data);
    } catch (e) {
      $('#form-error').textContent = e.message;
      $('#form-error').hidden = false;
      return;
    }
    state.wynik = w;
    state.wejscie = d;
    renderWyniki(w);
    if (window.KPCReport) window.KPCReport.render(w, d, state.data);
    pokaz('results');
  }

  /* ---------- biblioteka ---------- */

  function wczytajBiblioteke() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function zapiszBiblioteke(arr) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(arr));
      return true;
    } catch (e) {
      toast('Nie udało się zapisać: pamięć przeglądarki jest pełna.');
      return false;
    }
  }

  function renderBiblioteka() {
    var arr = wczytajBiblioteke();
    var box = $('#lib-list');
    odswiezNawigacje();
    if (!arr.length) {
      box.innerHTML = '<div class="empty">Nic tu jeszcze nie ma. Policz budynek i kliknij „Zapisz w bibliotece”.</div>';
      return;
    }
    box.innerHTML = arr.map(function (b) {
      var podsumowanie = '';
      try {
        var w = KPC.oblicz(b.dane, state.data);
        podsumowanie = fmt.liczba(w.budynek.powierzchnia) + ' m² · moc ' + w.pompa.moc_dobrana_kw +
          ' kW · koszt ' + fmt.zl(w.pompa.koszt_roczny) + '/rok';
      } catch (e) {
        podsumowanie = 'Dane niepełne';
      }
      var data = b.zapisano ? new Date(b.zapisano).toLocaleDateString('pl-PL') : '';
      return '<div class="lib-item"><div><h3>' + esc(b.nazwa) + '</h3>' +
        '<p class="lib-meta">' + esc(podsumowanie) + (data ? ' · zapisano ' + esc(data) : '') + '</p></div>' +
        '<div class="lib-actions">' +
        '<button type="button" class="btn" data-lib-load="' + esc(b.id) + '">Otwórz</button>' +
        '<button type="button" class="btn" data-lib-export="' + esc(b.id) + '">JSON</button>' +
        '<button type="button" class="btn" data-lib-del="' + esc(b.id) + '">Usuń</button>' +
        '</div></div>';
    }).join('');
  }

  function zapiszBiezacy() {
    if (!state.wynik) { toast('Najpierw policz budynek.'); return; }
    var arr = wczytajBiblioteke();
    var d = state.wejscie;
    var id = 'b' + Date.now().toString(36);
    arr.unshift({ id: id, nazwa: d.nazwa, zapisano: new Date().toISOString(), dane: d });
    if (arr.length > 50) arr = arr.slice(0, 50);
    if (zapiszBiblioteke(arr)) {
      toast('Zapisano „' + d.nazwa + '”.');
      renderBiblioteka();
    }
  }

  function nazwaPliku(rozszerzenie) {
    var n = (state.wejscie && state.wejscie.nazwa ? state.wejscie.nazwa : 'kalkulacja')
      .toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]+/gi, '-').replace(/^-|-$/g, '');
    var d = new Date().toISOString().slice(0, 10);
    return 'pompa-ciepla-' + (n || 'kalkulacja') + '-' + d + '.' + rozszerzenie;
  }

  function pobierz(nazwa, tekst, typ) {
    var blob = new Blob([tekst], { type: typ || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nazwa;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function eksportJSON(budynki) {
    var dane = budynki || (state.wejscie ? [{ nazwa: state.wejscie.nazwa, dane: state.wejscie }] : []);
    if (!dane.length) { toast('Nie ma czego eksportować.'); return; }
    var paczka = {
      aplikacja: 'kalkulator-pompy-ciepla',
      wersja: '1.0',
      wersja_danych: state.data.wersja,
      eksport: new Date().toISOString(),
      budynki: dane.map(function (b) {
        var wynik = null;
        try { wynik = KPC.oblicz(b.dane, state.data); } catch (e) { wynik = null; }
        return { nazwa: b.nazwa, dane: b.dane, wynik: wynik };
      })
    };
    pobierz(nazwaPliku('json'), JSON.stringify(paczka, null, 2));
    toast('Zapisano plik JSON.');
  }

  function importJSON(plik) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var budynki = obj.budynki ? obj.budynki : (Array.isArray(obj) ? obj : [obj]);
        var arr = wczytajBiblioteke();
        var dodane = 0;
        budynki.forEach(function (b) {
          var dane = b.dane || b;
          if (!dane || !dane.powierzchnia) return;
          arr.unshift({
            id: 'b' + Date.now().toString(36) + dodane,
            nazwa: b.nazwa || dane.nazwa || 'Budowa z pliku',
            zapisano: new Date().toISOString(),
            dane: dane
          });
          dodane++;
        });
        if (!dodane) { toast('W pliku nie ma budynków do wczytania.'); return; }
        zapiszBiblioteke(arr);
        renderBiblioteka();
        toast('Wczytano ' + dodane + ' budynków.');
      } catch (e) {
        toast('To nie jest poprawny plik JSON z tej aplikacji.');
      }
    };
    reader.readAsText(plik);
  }

  /* ---------- zdarzenia ---------- */

  function podepnijZdarzenia() {
    document.addEventListener('click', function (e) {
      var nav = e.target.closest('[data-nav]');
      if (nav) {
        var w = nav.getAttribute('data-nav');
        if ((w === 'results' || w === 'report') && !state.wynik) { toast('Najpierw policz budynek.'); return; }
        if (w === 'report' && window.KPCReport) window.KPCReport.render(state.wynik, state.wejscie, state.data);
        if (w === 'library') renderBiblioteka();
        pokaz(w);
        return;
      }

      var przyklad = e.target.closest('[data-przyklad]');
      if (przyklad) {
        var klucz = przyklad.getAttribute('data-przyklad');
        wypelnijFormularz(PRZYKLADY[klucz]);
        pokaz('wizard');
        obliczIZaokresl();
        return;
      }

      var load = e.target.closest('[data-lib-load]');
      if (load) {
        var id = load.getAttribute('data-lib-load');
        var b = wczytajBiblioteke().filter(function (x) { return x.id === id; })[0];
        if (b) { wypelnijFormularz(b.dane); obliczIZaokresl(); }
        return;
      }

      var del = e.target.closest('[data-lib-del]');
      if (del) {
        var idDel = del.getAttribute('data-lib-del');
        var arr = wczytajBiblioteke().filter(function (x) { return x.id !== idDel; });
        zapiszBiblioteke(arr);
        renderBiblioteka();
        toast('Usunięto z biblioteki.');
        return;
      }

      var exp = e.target.closest('[data-lib-export]');
      if (exp) {
        var idExp = exp.getAttribute('data-lib-export');
        var bb = wczytajBiblioteke().filter(function (x) { return x.id === idExp; });
        if (bb.length) eksportJSON(bb);
        return;
      }
    });

    $('#form').addEventListener('input', function (e) {
      if (e.target.id === 'f-zasilanie') zasilanieReczne = true;
      if (e.target.id === 'f-rok') odswiezEpoke();
      if (e.target.id === 'f-strefa') pokazStrefaHint();
      przeliczPodglad();
    });

    $('#form').addEventListener('change', function (e) {
      if (e.target.name === 'instalacjaId') { ustawZasilanieZInstalacji(); pokazInstalacjaHint(); }
      if (e.target.name === 'taryfa') odswiezTaryfe();
      if (e.target.id === 'f-strefa') {
        var s = state.data.strefy.filter(function (x) { return x.id === $('#f-strefa').value; })[0];
        if (s && !zasilanieReczne) { /* temperatura projektowa zawsze ze strefy */ }
        if (s) $('#f-te').value = String(s.te);
      }
      przeliczPodglad();
    });

    $('#btn-next').addEventListener('click', function () {
      if (walidujKrok(state.krok)) pokazKrok(Math.min(4, state.krok + 1));
    });
    $('#btn-prev').addEventListener('click', function () {
      wyczyscBledy();
      pokazKrok(Math.max(1, state.krok - 1));
    });
    $('#form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!walidujKrok(4)) return;
      obliczIZaokresl();
    });

    $('#btn-zapisz').addEventListener('click', zapiszBiezacy);
    $('#btn-json').addEventListener('click', function () { eksportJSON(); });
    $('#btn-json-2').addEventListener('click', function () { eksportJSON(); });
    $('#btn-export-all').addEventListener('click', function () { eksportJSON(wczytajBiblioteke()); });
    $('#btn-import').addEventListener('click', function () { $('#file-import').click(); });
    $('#file-import').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = '';
    });
    $('#btn-print').addEventListener('click', function () {
      if (!state.wynik) { toast('Najpierw policz budynek.'); return; }
      window.print();
    });
    window.addEventListener('beforeprint', function () {
      if (state.wynik && window.KPCReport) window.KPCReport.render(state.wynik, state.wejscie, state.data);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.widok === 'wizard') { /* nic, zostawiamy */ }
    });
  }

  /* ---------- start ---------- */

  function pokazBladDanych(komunikat) {
    var box = document.createElement('div');
    box.className = 'card';
    box.innerHTML = '<h2>Nie udało się wczytać danych</h2>' +
      '<p>' + esc(komunikat) + '</p>' +
      '<p class="hint">Plik <code>data/wskazniki.json</code> jest wczytywany przez przeglądarkę. ' +
      'Otwórz aplikację przez serwer HTTP: <code>python -m http.server 8000</code> i wejdź na ' +
      '<code>http://localhost:8000</code>. Otwarcie pliku bezpośrednio z dysku blokuje wczytywanie danych.</p>';
    $('#view-start').prepend(box);
  }

  function start() {
    $('#rok').textContent = String(new Date().getFullYear());
    podepnijZdarzenia();

    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        state.data = data;
        zbudujSlowniki();
        pokazKrok(1);
        pokazStrefaHint();
        pokazEpokaHint();
        pokazInstalacjaHint();
        odswiezTaryfe();
        przeliczPodglad();
        odswiezNawigacje();
        pokaz('start');
      })
      .catch(function (e) {
        pokazBladDanych('Brak danych wskaźników (' + e.message + ').');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
