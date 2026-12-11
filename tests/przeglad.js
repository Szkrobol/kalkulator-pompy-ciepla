#!/usr/bin/env node
/* przeglad.js - przegląd aplikacji w prawdziwej przeglądarce (Chrome).
   Sprawdza: brak błędów w konsoli, brak requestów poza własną domeną,
   brak poziomego przewijania przy 360 px i 1280 px, zgodność wyników
   z przypadkami testowymi, liczbę stron raportu PDF.

   Uruchomienie:  node tests/przeglad.js
   Wymaga: google-chrome (albo CHROME=ścieżka) i python3 do serwera HTTP.
   Bez zależności npm. */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const HTTP_PORT = Number(process.env.PORT_HTTP || 8765);
const CDP_PORT = Number(process.env.PORT_CDP || 9333);
const CHROME = process.env.CHROME || 'google-chrome';
/* ADRES=https://... pomija lokalny serwer i sprawdza wersję online */
const ADRES = process.env.ADRES || '';

const wyniki = [];
function ok(nazwa, warunek, szczegol) {
  wyniki.push({ nazwa, ok: !!warunek, szczegol: szczegol || '' });
  console.log((warunek ? '  ok   ' : '  BŁĄD ') + nazwa + (warunek || !szczegol ? '' : '\n       ' + szczegol));
}

function czekaj(ms) { return new Promise((r) => setTimeout(r, ms)); }

function httpJson(port, sciezka) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: sciezka, method: 'GET' }, (res) => {
      let d = '';
      res.on('data', (c) => { d += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(new Error('Zła odpowiedź: ' + d.slice(0, 200))); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function httpPut(port, sciezka) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: sciezka, method: 'PUT' }, (res) => {
      let d = '';
      res.on('data', (c) => { d += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(new Error('Zła odpowiedź: ' + d.slice(0, 200))); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function czekajNaPort(port, prob = 100) {
  for (let i = 0; i < prob; i++) {
    try { return await httpJson(port, '/json/version'); } catch (e) { await czekaj(100); }
  }
  throw new Error('Nie wstał port ' + port);
}

function klientCdp(ws) {
  let id = 0;
  const oczekujace = new Map();
  const nasluch = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && oczekujace.has(msg.id)) {
      const p = oczekujace.get(msg.id);
      oczekujace.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method) {
      nasluch.forEach((f) => f(msg));
    }
  });
  return {
    send(method, params) {
      const mid = ++id;
      ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
      return new Promise((resolve, reject) => oczekujace.set(mid, { resolve, reject }));
    },
    on(fn) { nasluch.push(fn); },
    close() { try { ws.close(); } catch (e) { /* ignoruj */ } }
  };
}

async function main() {
  const serwer = ADRES ? null : spawn('python3', ['-m', 'http.server', String(HTTP_PORT), '--bind', '127.0.0.1'], {
    cwd: ROOT, stdio: 'ignore'
  });
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--remote-debugging-port=' + CDP_PORT,
    '--window-size=1280,900', 'about:blank'
  ], { stdio: 'ignore' });

  const sprzatanie = () => {
    try { chrome.kill('SIGKILL'); } catch (e) { /* ignoruj */ }
    try { if (serwer) serwer.kill('SIGKILL'); } catch (e) { /* ignoruj */ }
  };
  process.on('exit', sprzatanie);

  try {
    await czekajNaPort(CDP_PORT);
    const target = await httpPut(CDP_PORT, '/json/new?about:blank');
    const ws = await new Promise((resolve, reject) => {
      const s = new WebSocket(target.webSocketDebuggerUrl);
      s.addEventListener('open', () => resolve(s));
      s.addEventListener('error', reject);
    });
    const cdp = klientCdp(ws);

    const bledy = [];
    const requesty = [];
    cdp.on((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        bledy.push('wyjątek: ' + (d.exception && d.exception.description ? d.exception.description : d.text));
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        bledy.push('konsola: ' + msg.params.args.map((a) => a.value || a.description).join(' '));
      }
      if (msg.method === 'Network.requestWillBeSent') requesty.push(msg.params.request.url);
    });

    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');

    const adres = ADRES || ('http://127.0.0.1:' + HTTP_PORT + '/');

    async function ev(expr) {
      const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) {
        throw new Error('Błąd w przeglądarce: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
      }
      return r.result.value;
    }

    async function czekajNa(expr, opis, limit) {
      const doKiedy = Date.now() + (limit || 8000);
      while (Date.now() < doKiedy) {
        if (await ev(expr)) return true;
        await czekaj(100);
      }
      throw new Error('Nie doczekałem się: ' + opis);
    }

    async function ustawEkran(szerokosc, wysokosc, mobilny) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: szerokosc, height: wysokosc, deviceScaleFactor: mobilny ? 2 : 1, mobile: !!mobilny
      });
    }

    const miara = `(() => {
      const de = document.documentElement;
      const szer = de.clientWidth;
      const zle = Array.from(document.querySelectorAll('body *'))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > szer + 1; })
        .map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : ''))
        .slice(0, 6);
      return { scroll: de.scrollWidth, client: szer, zle: zle };
    })()`;

    console.log('\nWczytywanie strony');
    await cdp.send('Page.navigate', { url: adres });
    await czekajNa("document.querySelector('#live-kwh') && document.querySelector('#live-kwh').textContent !== '—'", 'dane wskaźników i podgląd na żywo');
    ok('strona startowa wczytuje dane wskaźników', true);
    /* czysty start: przegląd nie może zależeć od tego, co zostało w localStorage */
    await ev('localStorage.clear()');

    await ustawEkran(360, 800, true);
    await czekaj(150);
    let m = await ev(miara);
    ok('start: brak poziomego przewijania przy 360 px', m.scroll <= m.client, JSON.stringify(m));

    console.log('\nPrzykład A z kreatora');
    await ev("document.querySelector('[data-przyklad=\"A\"]').click()");
    await czekajNa("!document.querySelector('#view-results').hidden", 'widok wyników');
    const kpi = await ev(`(() => {
      const t = (sel) => { const el = document.querySelector(sel); return el ? el.textContent.trim() : null; };
      const karty = Array.from(document.querySelectorAll('#res-kpi .kpi-card')).map((c) => ({
        label: c.querySelector('.k-label').textContent.trim(),
        value: c.querySelector('.k-value').textContent.trim(),
        note: c.querySelector('.k-note').textContent.trim()
      }));
      return {
        karty: karty,
        wiersze: Array.from(document.querySelectorAll('#res-table tbody tr')).map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim())),
        tytul: t('#res-subtitle')
      };
    })()`);

    const karta = (label) => (kpi.karty.find((k) => k.label === label) || {}).value;
    ok('A: zapotrzebowanie 31 934 kWh', karta('Zapotrzebowanie') === '31 934 kWh', String(karta('Zapotrzebowanie')));
    ok('A: moc pompy 16 kW', karta('Moc pompy') === '16 kW', String(karta('Moc pompy')));
    ok('A: SCOP 2,90', karta('Sprawność roczna') === '2,90', String(karta('Sprawność roczna')));
    ok('A: koszt roczny 11 012 zł', karta('Koszt roczny') === '11 012 zł', String(karta('Koszt roczny')));
    ok('A: oszczędność +96 zł', karta('Oszczędność roczna') === '+96 zł', String(karta('Oszczędność roczna')));
    ok('A: tabela ma 6 źródeł', kpi.wiersze.length === 6, JSON.stringify(kpi.wiersze.map((r) => r[0])));

    m = await ev(miara);
    ok('wyniki: brak poziomego przewijania przy 360 px', m.scroll <= m.client, JSON.stringify(m));

    await ustawEkran(1280, 900, false);
    await czekaj(150);
    m = await ev(miara);
    ok('wyniki: brak poziomego przewijania przy 1280 px', m.scroll <= m.client, JSON.stringify(m));

    console.log('\nKreator krok po kroku');
    await ev("document.querySelector('[data-nav=\"wizard\"]').click()");
    await czekaj(150);
    await ev("document.querySelector('#f-powierzchnia').value = ''; document.querySelector('#btn-next').click()");
    await czekaj(150);
    const bladWalidacji = await ev("!document.querySelector('#form-error').hidden && document.querySelector('#form-error').textContent");
    ok('pustej powierzchni nie przepuszcza dalej', !!bladWalidacji, String(bladWalidacji));
    await ev("document.querySelector('#f-powierzchnia').value = '120'; document.querySelector('#btn-next').click()");
    await czekaj(120);
    ok('krok 2 po poprawnym kroku 1', await ev("!document.querySelector('.step[data-step=\"2\"]').hidden"));
    await ev("document.querySelector('#btn-next').click()");
    await czekaj(120);
    ok('krok 3', await ev("!document.querySelector('.step[data-step=\"3\"]').hidden"));
    await ev("document.querySelector('#btn-next').click()");
    await czekaj(120);
    ok('krok 4', await ev("!document.querySelector('.step[data-step=\"4\"]').hidden"));
    ok('pole taniej strefy ukryte przy G11', await ev("document.querySelector('#pole-tania').hidden === true"));
    await ev("document.querySelector('input[name=taryfa][value=G12]').click()");
    await czekaj(120);
    ok('pole taniej strefy widoczne przy G12', await ev("document.querySelector('#pole-tania').hidden === false"));
    const koszt = "Array.from(document.querySelectorAll('#res-kpi .kpi-card')).find(c => c.querySelector('.k-label').textContent.trim() === 'Koszt roczny').querySelector('.k-value').textContent.trim()";
    await ev("document.querySelector('#btn-oblicz').click()");
    await czekaj(300);
    ok('obliczenie z kroku 4 przechodzi do wyników', await ev("!document.querySelector('#view-results').hidden"));
    const kosztG12 = await ev(koszt);
    await ev("document.querySelector('[data-nav=\"wizard\"]').click(); document.querySelector('input[name=taryfa][value=G11]').click(); document.querySelector('#btn-oblicz').click()");
    await czekaj(300);
    const kosztG11 = await ev(koszt);
    const naLiczbe = (t) => Number(t.replace(/[^0-9,]/g, '').replace(',', '.'));
    ok('taryfa G12 daje niższy koszt roczny niż G11', naLiczbe(kosztG12) < naLiczbe(kosztG11), 'G12: ' + kosztG12 + ', G11: ' + kosztG11);
    ok('powrót do kroku 1 po Wstecz', await ev(`(() => {
      document.querySelector('[data-nav=\"wizard\"]').click();
      document.querySelector('#btn-prev').click(); document.querySelector('#btn-prev').click();
      document.querySelector('#btn-prev').click();
      return !document.querySelector('.step[data-step=\"1\"]').hidden;
    })()`));

    console.log('\nRaport i PDF');
    await ev("document.querySelector('[data-nav=\"report\"]').click()");
    await czekajNa("document.querySelectorAll('#report-root .page').length === 2", 'dwie strony raportu');
    const raport = await ev(`(() => {
      const p = document.querySelectorAll('#report-root .page');
      return {
        stron: p.length,
        tekst1: p[0] ? p[0].textContent : '',
        tekst2: p[1] ? p[1].textContent : ''
      };
    })()`);
    ok('raport ma dokładnie 2 strony', raport.stron === 2, String(raport.stron));
    ok('raport zawiera zastrzeżenie o OZC', /nie zastępuje audytu OZC/i.test(raport.tekst1 + raport.tekst2));
    ok('raport podaje moc 16 kW', /16 kW/.test(raport.tekst1));

    await ustawEkran(360, 800, true);
    await czekaj(150);
    m = await ev(miara);
    ok('raport: brak poziomego przewijania przy 360 px', m.scroll <= m.client, JSON.stringify(m));

    const pdf = await cdp.send('Page.printToPDF', {
      printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false
    });
    const bufor = Buffer.from(pdf.data, 'base64');
    const plikPdf = path.join(ROOT, 'tests', 'wyniki', 'raport-przyklad.pdf');
    fs.mkdirSync(path.dirname(plikPdf), { recursive: true });
    fs.writeFileSync(plikPdf, bufor);
    const stron = (bufor.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    ok('PDF ma 2 strony A4', stron === 2, 'stron w PDF: ' + stron + ', plik: ' + path.relative(ROOT, plikPdf));
    ok('PDF nie jest pusty', bufor.length > 8000, bufor.length + ' bajtów');

    console.log('\nBiblioteka i localStorage');
    await ev("document.querySelector('#btn-zapisz').click()");
    await czekaj(200);
    const zapisane = await ev("JSON.parse(localStorage.getItem('kpc.budynki.v1') || '[]').length");
    ok('zapis budynku do biblioteki', zapisane === 1, 'wpisów: ' + zapisane);
    await ev("document.querySelector('[data-nav=\"library\"]').click()");
    await czekaj(150);
    const wBibliotece = await ev("document.querySelectorAll('#lib-list .lib-item').length");
    ok('biblioteka pokazuje zapisany budynek', wBibliotece === 1, 'pozycji: ' + wBibliotece);
    m = await ev(miara);
    ok('biblioteka: brak poziomego przewijania przy 360 px', m.scroll <= m.client, JSON.stringify(m));

    console.log('\nZależności i konsola');
    const baza = adres.replace(/\/$/, '');
    /* pomijamy schematy, których aplikacja nie kontroluje: rozszerzenia przeglądarki, data:, about: */
    const obce = requesty.filter((u) => /^https?:/i.test(u) && u.indexOf(baza) !== 0);
    ok('zero requestów poza własną domeną', obce.length === 0, obce.slice(0, 5).join(', '));
    ok('zero błędów w konsoli', bledy.length === 0, bledy.slice(0, 5).join(' | '));

    cdp.close();
  } finally {
    sprzatanie();
  }

  const bledyRazem = wyniki.filter((w) => !w.ok).length;
  console.log('\n' + (wyniki.length - bledyRazem) + '/' + wyniki.length + ' sprawdzeń OK');
  process.exit(bledyRazem ? 1 : 0);
}

main().catch((e) => {
  console.error('\nPrzegląd przerwany: ' + e.message);
  process.exit(2);
});
