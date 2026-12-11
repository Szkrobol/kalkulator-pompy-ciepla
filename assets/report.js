/* report.js - dwustronicowy raport A4 dla klienta + druk do PDF. */
(function () {
  'use strict';

  var KPC = window.KPC;
  var fmt = KPC.format;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function dataDzis() {
    return new Date().toLocaleDateString('pl-PL');
  }

  function wiersz(lewa, prawa) {
    return '<tr><td>' + esc(lewa) + '</td><td>' + prawa + '</td></tr>';
  }

  function pudelko(etykieta, wartosc, opis, duze) {
    return '<div class="p-box' + (duze ? ' big' : '') + '">' +
      '<div class="k">' + esc(etykieta) + '</div>' +
      '<div class="v">' + wartosc + '</div>' +
      '<div class="n">' + opis + '</div></div>';
  }

  function paski(w) {
    var lista = w.zrodla.slice().sort(function (a, b) {
      if (a.jest_pompa) return -1;
      if (b.jest_pompa) return 1;
      return a.koszt_roczny - b.koszt_roczny;
    });
    var max = lista.reduce(function (m, z) { return Math.max(m, z.koszt_roczny); }, 1);
    return lista.map(function (z) {
      var proc = Math.max(1.5, (z.koszt_roczny / max) * 100);
      return '<div class="p-bar-row' + (z.jest_pompa ? ' hl' : '') + '">' +
        '<span>' + esc(z.label) + '</span>' +
        '<span class="p-bar-track"><span class="p-bar-fill" style="width:' + proc.toFixed(1) + '%"></span></span>' +
        '<span class="num">' + fmt.zl(z.koszt_roczny) + '</span></div>';
    }).join('');
  }

  function tabelaKosztow(w) {
    var lista = w.zrodla.slice().sort(function (a, b) {
      if (a.jest_pompa) return -1;
      if (b.jest_pompa) return 1;
      return a.koszt_roczny - b.koszt_roczny;
    });
    var rows = lista.map(function (z) {
      return '<tr class="' + (z.jest_pompa ? 'hl' : '') + '"><td>' + esc(z.label) + '</td>' +
        '<td>' + fmt.liczba(z.sprawnosc, 2) + '</td>' +
        '<td>' + fmt.zl(z.koszt_roczny) + '</td>' +
        '<td>' + fmt.liczba(z.co2_kg) + ' kg</td></tr>';
    }).join('');
    return '<table class="p-tab"><thead><tr><th>Źródło ciepła</th><th>Sprawność</th><th>Koszt w roku</th><th>CO2 w roku</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>';
  }

  function stopka(nr) {
    return '<div class="p-foot"><span>Kalkulator pompy ciepła · szkrobol.github.io/kalkulator-pompy-ciepla</span>' +
      '<span>Strona ' + nr + ' z 2</span></div>';
  }

  function render(w, wejscie, data) {
    var root = document.getElementById('report-root');
    if (!root) return;
    if (!w || !wejscie) {
      root.innerHTML = '<div class="page"><p>Najpierw policz budynek. Raport powstaje z danych z kreatora.</p></div>';
      return;
    }

    var b = w.budynek, z = w.zapotrzebowanie, p = w.pompa, o = w.oszczednosci, c = w.co2;
    var nazwa = wejscie.nazwa || 'Budynek';
    var zrodloTekst = p.zrodlo_dolne === 'grunt' ? 'gruntowa (odwierty)' : 'powietrzna';
    var obecne = o.obecne_label.toLowerCase();

    var str1 = '<article class="page">' +
      '<div class="page-head">' +
      '<div class="who">Kalkulacja pompy ciepła</div>' +
      '<h1>Dobór pompy ciepła i koszt ogrzewania</h1>' +
      '<p class="sub">' + esc(nazwa) + ' · ' + esc(dataDzis()) + '</p>' +
      '</div>' +

      '<div class="kpis">' +
      pudelko('Moc pompy', fmt.liczba(p.moc_dobrana_kw) + ' kW',
        'wymagane ' + fmt.liczba(p.moc_wymagana_kw, 1) + ' kW', true) +
      pudelko('Koszt ogrzewania', fmt.zl(p.koszt_roczny), 'w ciągu roku, razem z ciepłą wodą') +
      pudelko('Zwrot inwestycji', o.zwrot_lat === null ? 'brak danych' : fmt.liczba(o.zwrot_lat, 1) + ' lat',
        o.zwrot_lat === null ? 'nie podano kosztu inwestycji' : 'inwestycja netto ' + fmt.zl(o.inwestycja_netto)) +
      '</div>' +

      '<h3>Budynek</h3>' +
      '<table class="p-tab"><tbody>' +
      wiersz('Powierzchnia ogrzewana', fmt.liczba(b.powierzchnia) + ' m²') +
      wiersz('Rok budowy', b.rok ? String(b.rok) : 'nie podano') +
      wiersz('Izolacja (epoka)', esc(b.epoka.label) + ' · ' + b.epoka.q + ' W/m²') +
      wiersz('Strefa klimatyczna', 'strefa ' + esc(b.strefa.id) + ', temperatura projektowa ' + b.strefa.te + ' °C') +
      wiersz('Liczba osób', String(b.osoby)) +
      wiersz('Instalacja grzewcza', esc(b.instalacja.label) + ', zasilanie ' + p.zasilanie + ' °C') +
      '</tbody></table>' +

      '<h3>Zapotrzebowanie na ciepło</h3>' +
      '<p>W ciągu roku budynek potrzebuje <strong>' + fmt.kwh(z.total_kwh) + '</strong> ciepła: ' +
      fmt.kwh(z.co_kwh) + ' na ogrzanie pomieszczeń i ' + fmt.kwh(z.cwu_kwh) + ' na ciepłą wodę.</p>' +
      '<table class="p-tab"><tbody>' +
      wiersz('Moc potrzebna do ogrzewania', fmt.liczba(z.moc_co_kw, 2) + ' kW') +
      wiersz('Moc potrzebna do ciepłej wody', fmt.liczba(z.moc_cwu_kw, 2) + ' kW') +
      wiersz('Moc wymagana razem (z marginesem ' + fmt.liczba((p.margines - 1) * 100, 0) + '%)', fmt.liczba(p.moc_wymagana_kw, 2) + ' kW') +
      wiersz('Dobrana pompa', '<strong>' + p.moc_dobrana_kw + ' kW</strong>') +
      '</tbody></table>' +

      '<h3>Pompa ciepła</h3>' +
      '<p>Proponujemy pompę <strong>' + zrodloTekst + '</strong> o mocy <strong>' + p.moc_dobrana_kw +
      ' kW</strong>. Przy zasilaniu ' + p.zasilanie + ' °C jej sprawność roczna to <strong>' + fmt.liczba(p.scop, 2) +
      '</strong>, czyli 1 kWh prądu daje ' + fmt.liczba(p.scop, 2) + ' kWh ciepła. W ciągu roku zużyje ' +
      fmt.kwh(p.energia_kwh) + ' prądu.</p>' +
      (p.przewymiarowanie
        ? '<p><strong>Uwaga:</strong> dobrana moc jest znacznie większa od wymaganej. Przewymiarowana pompa pracuje krótkimi cyklami i zużywa więcej prądu.</p>'
        : '') +

      '<h3>Jak to policzone</h3>' +
      '<ul class="p-list">' +
      '<li>Ciepło liczone metodą wskaźnikową: ' + b.epoka.q + ' W/m² dla epoki ' + esc(b.epoka.label) + '.</li>' +
      '<li>Ciepła woda: ' + b.osoby + ' os. × 600 kWh = ' + fmt.kwh(z.cwu_kwh) + '.</li>' +
      '<li>Sprawność roczna ' + fmt.liczba(p.scop, 2) + ' dla pompy ' + zrodloTekst + ' przy ' + p.zasilanie + ' °C.</li>' +
      '<li>Cena prądu ' + fmt.liczba(p.cena_kwh, 2) + ' zł/kWh brutto, taryfa ' + p.taryfa + '.</li>' +
      '<li>Ceny paliw są przykładowe i edytowalne w pliku danych aplikacji.</li>' +
      '<li>Zwrot prosty: bez inflacji, bez kosztów serwisu i przeglądów.</li>' +
      '</ul>' +
      '<div class="p-legal">Kalkulacja szacunkowa. Nie zastępuje audytu OZC ani projektu instalacji. ' +
      'Rzeczywiste zużycie zależy od ocieplenia, szczelności budynku, sposobu użytkowania i pogody.</div>' +
      stopka(1) +
      '</article>';

    var oszczednoscTekst = o.oszczednosc_roczna > 0
      ? 'Oszczędzasz <strong>' + fmt.zl(o.oszczednosc_roczna) + '</strong> w ciągu roku.'
      : (o.oszczednosc_roczna < 0
        ? 'Uwaga: przy tych cenach pompa wychodzi drożej o <strong>' + fmt.zl(Math.abs(o.oszczednosc_roczna)) + '</strong> w ciągu roku.'
        : 'Koszt jest taki sam jak przy obecnym źródle.');

    var str2 = '<article class="page">' +
      '<div class="page-head">' +
      '<div class="who">' + esc(nazwa) + ' · ' + esc(dataDzis()) + '</div>' +
      '<h1>Koszty, oszczędność i zwrot</h1>' +
      '</div>' +

      '<h3>Koszt ogrzewania w ciągu roku</h3>' +
      '<div class="p-bars">' + paski(w) + '</div>' +
      '<p style="margin-top:3mm">Najtaniej wypada <strong>' +
      esc(w.zrodla.slice().sort(function (a, bb) { return a.koszt_roczny - bb.koszt_roczny; })[0].label.toLowerCase()) +
      '</strong>. Koszty policzone dla tego samego zapotrzebowania ' + fmt.kwh(z.total_kwh) + ' ciepła w roku.</p>' +

      '<h3>Porównanie źródeł</h3>' +
      tabelaKosztow(w) +
      '<p style="margin-top:2mm;font-size:8.5pt;color:#4b5563">Sprawność: dla pompy roczna (SCOP), dla kotłów sezonowa, dla grzejników elektrycznych 1,0.</p>' +

      '<h3>Oszczędność i zwrot</h3>' +
      '<p>Teraz płacisz około <strong>' + fmt.zl(o.koszt_obecne) + '</strong> rocznie za ' + esc(obecne) + '. ' +
      'Z pompą ciepła będzie to <strong>' + fmt.zl(p.koszt_roczny) + '</strong>. ' + oszczednoscTekst + '</p>' +
      '<table class="p-tab"><tbody>' +
      wiersz('Koszt inwestycji', fmt.zl(o.inwestycja_brutto)) +
      wiersz('Dotacja', fmt.zl(o.dotacja)) +
      wiersz('Inwestycja do zwrócenia', '<strong>' + fmt.zl(o.inwestycja_netto) + '</strong>') +
      wiersz('Okres zwrotu', o.zwrot_lat === null ? 'nie liczony' : '<strong>' + fmt.liczba(o.zwrot_lat, 1) + ' lat</strong>') +
      wiersz('10 lat z pompą (inwestycja + prąd)', fmt.zl(o.koszt10_pompa)) +
      wiersz('10 lat bez zmiany źródła', fmt.zl(o.koszt10_obecne)) +
      '</tbody></table>' +

      '<h3>Emisja CO2</h3>' +
      '<p>Pompa ciepła wyemituje <strong>' + fmt.liczba(c.pompa_kg) + ' kg</strong> CO2 w roku, ' + esc(obecne) +
      ' <strong>' + fmt.liczba(c.obecne_kg) + ' kg</strong>. ' +
      (c.redukcja_kg >= 0
        ? 'To mniej o ' + fmt.liczba(c.redukcja_kg) + ' kg' + (c.redukcja_proc !== null ? ' (' + Math.round(c.redukcja_proc) + '%)' : '') + '.'
        : 'To więcej o ' + fmt.liczba(Math.abs(c.redukcja_kg)) + ' kg. Emisja spadnie przy lepszej sprawności pompy lub czystszym prądzie.') +
      '</p>' +


      '<div class="p-legal">Dokument informacyjny, nie jest ofertą handlową. Kalkulacja szacunkowa, nie zastępuje audytu OZC. ' +
      'Przed decyzją sprawdź ofertę instalatora i aktualne ceny energii.</div>' +
      stopka(2) +
      '</article>';

    root.innerHTML = str1 + str2;
  }

  window.KPCReport = { render: render };
})();
