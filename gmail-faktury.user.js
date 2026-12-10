// ==UserScript==
// @name         Gmail - masowe pobieranie i druk zalacznikow (Booking.com)
// @namespace    iai.idobooking.support
// @version      3.7.0
// @description  Wyszukuje w Gmailu faktury Booking.com albo raporty rozliczen rezerwacji z IdoBooking, pokazuje kazdy mail z jego statusem, drukuje i zapisuje tylko to, co zaznaczysz
// @author       Support IdoBooking
// @match        https://mail.google.com/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js
// @require      https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js
// @grant        GM_info
// @grant        GM_xmlhttpRequest
// @connect      mail.google.com
// @connect      mail-attachment.googleusercontent.com
// @connect      googleusercontent.com
// @run-at       document-idle
// @homepageURL  https://github.com/Cisek25/idobooking-skrypty
// @updateURL    https://raw.githubusercontent.com/Cisek25/idobooking-skrypty/main/gmail-faktury.user.js
// @downloadURL  https://raw.githubusercontent.com/Cisek25/idobooking-skrypty/main/gmail-faktury.user.js
// ==/UserScript==

/* eslint-disable no-console */
/*
 * 3.7.0
 *  - nowa opcja "Faktury (KSeF, od dowolnego nadawcy)": zwykle faktury od roznych firm (PDF), dowolna nazwa pliku.
 *  - debuger (czarna skrzynka) zawsze wlaczony: kazdy krok zapisany w pamieci przegladarki (przetrwa F5),
 *    przycisk "Raport debugera" kopiuje wszystko do schowka (adresy e-mail maskowane).
 * 3.5.1
 *  - autoaktualizacja: Tampermonkey sam pobiera nowe wersje z GitHuba (Cisek25/idobooking-skrypty).
 *    Instalacja raz: otworz link z @downloadURL i kliknij "Zainstaluj" - starej wersji nie trzeba usuwac.
 * 3.5.0 (po zgloszeniu: "nie dziala", podejrzenie miesiecy)
 *  - NAPRAWA DAT: Gmail liczy after:/before: z sama data w czasie pacyficznym (USA), nie polskim,
 *    wiec maile z pierwszych godzin miesiaca wpadaly do zlego miesiaca. Teraz okres idzie do
 *    Gmaila jako dokladny czas (sekundy od 1970) liczony od polnocy czasu polskiego.
 *    W logu widac czytelnie, od kiedy do kiedy szukamy.
 *  - pole "Zapas": okres poszerzony o 3 albo 7 dni z obu stron (faktura przyszla pozniej/wczesniej)
 *  - NAPRAWA: Booking.com wysyla polskim obiektom maile z tematem "Faktura", nie "invoice".
 *    Temat nie jest juz wymagany; szukamy invoice OR faktura w calym mailu albo w nazwie pliku.
 *    Pole "Nazwa pliku zawiera" przyjmuje kilka wariantow rozdzielonych "|" (invoice|faktura).
 *  - NAPRAWA: przed szukaniem skrypt czysci widok (puste wyszukiwanie), zeby nie zebrac wierszy
 *    z poprzednio otwartej skrzynki, gdy Gmail jeszcze nie odswiezyl listy.
 *  - NAPRAWA WATKOW: kolejne faktury z tym samym tematem Gmail sklada w jedna rozmowe, a starsze
 *    wiadomosci sa zwiniete i ich zalacznikow nie ma na stronie. Mail jest teraz otwierany z poziomu
 *    wynikow wyszukiwania, a gdy brak pliku - skrypt klika "Rozwin wszystko" i sprawdza jeszcze raz.
 *  - przycisk "Szukaj szerzej (awaryjnie)": tylko nadawca i okres, bez tematu i bez wymogu
 *    zalacznika - pokazuje, czy w ogole sa jakies maile w tym okresie
 *  - awaryjnie bez Gmaila w przegladarce: SKRYPT-2b-gmail-faktury-AppsScript.gs (zapis na Dysk Google)
 *  - RAPORTY (te z dopiskiem o KSeF): Gmail nie odmienia polskich slow, wiec "raport rozliczenia"
 *    nie znajdowal maili z "rozliczeń". Dodane formy z ogonkami i bez, "rozliczenie rezerwacji",
 *    slowo KSeF; nazwa pliku moze zawierac idobookingreport, raport albo rozlicz.
 * 3.4.0 (obejscie: panel IdoBooking zwraca HTTP 500 przy pobieraniu rozliczen z wlascicielami)
 *  - pole "Czego szukasz": Faktury Booking.com albo Raporty rozliczen rezerwacji (IdoBooking).
 *    Raporty to maile z PDF-em IdoBookingReport....pdf (temat/tresc "raport rozliczenia
 *    rezerwacji", z dopiskiem o KSeF albo bez) - szukane w calej poczcie, takze w wyslanych
 *  - dla raportow "Maile z miesiaca" = data wyslania maila (bez przesuniecia o miesiac)
 *  - nazwy plikow do druku/zapisu: data maila + adresat/nadawca + nazwa zalacznika
 *    (wszystkie raporty nazywaja sie podobnie, wiec sama nazwa nic nie mowi)
 *  - ostatnio wybrany rodzaj jest zapamietywany
 * 3.3.0
 *  - zamiast duzego przycisku w rogu jest mala okragla ikonka (spinacz); opis po najechaniu myszka
 *  - przycisk "Kopiuj log" w naglowku okna - caly log do schowka, do wklejenia w zgloszeniu
 * 3.2.0 (po zgloszeniu: "zeby pobrac pazdziernik, musze zaznaczyc listopad")
 *  - pole "Faktury za miesiac" oznacza teraz miesiac, ktorego dotyczy faktura. Booking.com wysyla
 *    fakture na poczatku nastepnego miesiaca, wiec skrypt sam szuka maili z miesiaca nastepnego
 *    (wybierasz pazdziernik - przeszukiwane sa maile z listopada)
 *  - pola "od - do" bez zmian: to nadal daty przyjscia maila
 * 3.1.1
 *  - pole okresu opisane jako "Miesiac przyjscia maila" (liczy sie data maila, nie faktury),
 *    przycisk "Dowolna data", podpowiedz przy braku wynikow; usuniety napis "null" w liczniku
 * 3.1.0 (po zrzutach od klientki: "znajduje 50, zaznacza 27")
 *  - NAPRAWA: Gmail czasem pokazuje najpierw sam link podgladu zalacznika, bez kafla z nazwa.
 *    Skrypt bral wtedy caly napis ("Podglad zalacznika invoice-...pdf ... 86 KB") jako nazwe,
 *    przez co filtr "tylko PDF" odrzucal fakture. Teraz nazwa jest wyciagana z napisu
 *    (invoice-....pdf), a kafel i link tego samego pliku licza sie jako jeden plik.
 *  - NAPRAWA: kolejne strony wynikow (powyzej 50 maili) otwierane adresem /p2, /p3...
 *    zamiast klikania strzalki Gmaila, ktora nie zawsze reagowala (Gmail 51, zebrano 50)
 *  - przycisk "WSZYSTKO NARAZ": szuka, sprawdza (z jedna automatyczna powtorka nieudanych)
 *    i otwiera okienko druku ze wszystkimi fakturami
 *  - "Sprawdz ponownie nieudane" obejmuje tez maile, w ktorych plik nie przeszedl filtra
 * 3.0.0
 *  - PELNA KONTROLA: jedno duze okno z tabela - kazdy znaleziony mail w osobnym wierszu,
 *    z jego statusem (czeka / sprawdzam / jest faktura / brak zalacznika / blad) i powodem,
 *    pod nim jego pliki z polami do zaznaczania i informacja, dlaczego plik pominieto
 *  - licznik na gorze: ile maili, ile sprawdzonych, ile z faktura, ile bez, ile bledow,
 *    ile plikow zaznaczonych; ile wynikow podaje sam Gmail i ile stron wynikow przejrzano
 *  - kroki osobno: 1. Szukaj maili, 2. Sprawdz zalaczniki, 3. Drukuj zaznaczone / Zapisz zaznaczone
 *  - "Sprawdz ponownie nieudane", "Zaznacz tylko pasujace", "Zaznacz/Odznacz wszystkie"
 *  - druk i zapis to dwa osobne przyciski; okienko druku jak w skrypcie panelu
 *    (zaznaczanie plikow, jeden wydruk albo kazdy osobno, druk dwustronny)
 * 2.0.0 - naprawa przycisku, ktory nic nie robil (Gmail blokuje wstawianie HTML-a tekstem)
 */
(function () {
  'use strict';

  const VERSION = '3.7.0';
  const P = 'gmx';

  // rodzaje wyszukiwania; monthShift = o ile miesiecy pozniej przychodzi mail niz okres, ktorego dotyczy
  const PRESETS = {
    booking: {
      label: 'Faktury Booking.com', from: 'booking.com', subj: '', fname: 'invoice|faktura',
      extra: '(invoice OR faktura OR filename:invoice OR filename:faktura)',
      loose: 'from:(booking.com)',
      monthShift: 1, monthLabel: 'Faktury za miesiac', defMonth: true,
      monthTip: 'Miesiac, ktorego dotyczy faktura. Booking.com wysyla ja na poczatku nastepnego miesiaca, wiec skrypt sam przeszukuje maile z nastepnego miesiaca. Pola "od - do" to daty przyjscia maila.',
      title: 'Faktury Booking.com', base: 'booking_faktury',
    },
    ksef: {
      label: 'Faktury (KSeF, od dowolnego nadawcy)', from: '', subj: '', fname: '',
      // zwykle faktury kosztowe/sprzedazowe od roznych firm - nadawca dowolny; Gmail nie odmienia,
      // stad kilka form slowa; nazwa pliku dowolna (FV_123.pdf, 2026_11_xx.pdf), wiec bez filtra nazwy
      extra: '(faktura OR faktury OR fakture OR fakturę OR "faktura VAT" OR e-faktura OR KSeF OR invoice'
        + ' OR filename:faktura OR filename:fv OR filename:fa OR filename:ksef OR filename:invoice)',
      loose: '(faktura OR faktury OR fakturę OR KSeF OR invoice OR FV)',
      monthShift: 0, monthLabel: 'Maile z miesiaca', defMonth: true,
      monthTip: 'Miesiac, w ktorym przyszedl mail z faktura. Nadawca dowolny - mozesz wpisac konkretna firme w polu "Nadawca".',
      title: 'Faktury KSeF', base: 'faktury_ksef',
    },
    raporty: {
      label: 'Raporty rozliczen rezerwacji (IdoBooking)', from: '', subj: '', fname: 'idobookingreport|raport|rozlicz',
      // Gmail nie odmienia polskich slow: "rozliczenia" nie znajdzie "rozliczeń" - stad obie formy i wariant bez ogonkow;
      // KSeF = maile z dopiskiem o KSeF, ktore moga miec inny temat
      extra: '("raport rozliczenia" OR "raportu rozliczenia" OR "raport rozliczeń" OR "raportu rozliczeń" OR "raport rozliczen"'
        + ' OR "rozliczenie rezerwacji" OR "rozliczenia rezerwacji" OR KSeF OR filename:IdoBookingReport OR filename:raport)',
      loose: '(raport OR rozliczenia OR rozliczenie OR rozliczeń OR rozliczen OR KSeF OR IdoBookingReport)',
      monthShift: 0, monthLabel: 'Maile z miesiaca', defMonth: false,
      monthTip: 'Miesiac wyslania maila z raportem. Bez okresu skrypt znajdzie wszystkie raporty. Szukanie obejmuje cala poczte, takze wyslane.',
      title: 'Raporty rozliczen rezerwacji', base: 'raporty_rozliczen',
    },
  };
  const PRESET_KEY = P + '-preset';
  const CFG = {
    threadOpenTimeoutMs: 15000, // ile czekac, az mail sie otworzy
    attachmentWaitMs: 5000,     // ile czekac na kafle zalacznikow w otwartym mailu
    betweenThreadsMs: 500,      // przerwa miedzy mailami
    maxPages: 20,               // ile stron wynikow Gmaila przejsc maksymalnie (po 50 maili)
  };

  // ------------------------------------------------------------------ pomocnicze
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const kb = (n) => Math.round(n / 1024) + ' kB';
  const today = () => new Date().toISOString().slice(0, 10);
  const pad2 = (n) => String(n).padStart(2, '0');
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  // ---------------------------------------------------- DEBUGER (czarna skrzynka)
  // Zawsze wlaczony. Zapisuje kazdy krok skryptu (zapytanie, adresy, ile wierszy i kafli
  // znalazl Gmail, czemu plik odrzucono, bledy) w pamieci przegladarki - przetrwa F5.
  // Przycisk "Raport debugera" kopiuje calosc do schowka. Adresy e-mail sa maskowane.
  const TRACE_KEY = P + '-trace';
  const TRACE_MAX = 3000;
  let TRACE = [];
  try { TRACE = JSON.parse(localStorage.getItem(TRACE_KEY) || '[]'); } catch (e) { TRACE = []; }
  let traceTimer = null;
  const mask = (s) => String(s == null ? '' : s)
    .replace(/[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})/gi, '***@$1');
  function trace(cat, msg, data) {
    const d = new Date();
    let extra = '';
    if (data !== undefined) {
      try { extra = ' ' + mask(typeof data === 'string' ? data : JSON.stringify(data)); } catch (e) { extra = ' [dane]'; }
    }
    TRACE.push(d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0')
      + ' [' + cat + '] ' + mask(msg) + extra.slice(0, 1500));
    if (TRACE.length > TRACE_MAX) TRACE = TRACE.slice(-TRACE_MAX);
    clearTimeout(traceTimer);
    traceTimer = setTimeout(() => {
      try { localStorage.setItem(TRACE_KEY, JSON.stringify(TRACE)); } catch (e) { TRACE = TRACE.slice(-800); }
    }, 300);
  }
  // stan DOM Gmaila - gdy Gmail zmieni wyglad, tu od razu widac, ktory selektor przestal dzialac
  function domSnapshot() {
    const root = document.querySelector('div[role="main"]') || document;
    const cnt = (s) => { try { return root.querySelectorAll(s).length; } catch (e) { return 'x'; } };
    return {
      hash: location.hash.slice(0, 160),
      wiersze_trzA: cnt('tr.zA'),
      id_watku: cnt('[data-legacy-thread-id]'),
      tytul_h2hP: cnt('h2.hP'),
      kafle_download_url: cnt('[download_url]'),
      linki_view_att: cnt('a[href*="view=att"]'),
      wiadomosci_adn: cnt('.adn'),
      pole_q: document.querySelectorAll('input[name="q"]').length,
    };
  }
  window.addEventListener('error', (e) => {
    const st = (e.error && e.error.stack) || '';
    if (/gmx|userscript|tampermonkey/i.test(st + (e.filename || ''))) trace('BLAD-JS', e.message, st.split('\n').slice(0, 4).join(' | '));
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason || {};
    const st = String(r.stack || '');
    if (/gmx|userscript|tampermonkey/i.test(st)) trace('BLAD-PROMISE', String(r.message || r), st.split('\n').slice(0, 4).join(' | '));
  });
  trace('START', 'skrypt zaladowany, wersja ' + VERSION, {
    tm: typeof GM_info !== 'undefined' ? GM_info.version : '?',
    ua: navigator.userAgent.slice(0, 140),
    jezyk_gmaila: document.documentElement.lang || '?',
    strefa: (Intl.DateTimeFormat().resolvedOptions().timeZone || '?'),
    konto: (location.pathname.match(/\/u\/(\d+)/) || [])[1] || '0',
  });

  // budowanie elementow bez innerHTML (Gmail na to nie pozwala)
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    kids.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }

  // ikona kreskowa (SVG trzeba budowac przez createElementNS - Gmail nie pozwala na innerHTML)
  function svgIcon(paths, size) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    const a = { viewBox: '0 0 24 24', width: size || 18, height: size || 18, fill: 'none', stroke: 'currentColor',
      'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    Object.entries(a).forEach(([k, v]) => svg.setAttribute(k, String(v)));
    [].concat(paths).forEach((d) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* zapasowa droga nizej */ }
    const ta = h('textarea', { style: 'position:fixed;left:-9999px;top:0' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function slug(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^\w\s.()-]/g, '').trim().replace(/\s+/g, '_').slice(0, 90) || 'plik';
  }

  function lib(name) {
    try {
      if (name === 'PDFLib' && typeof PDFLib !== 'undefined') return PDFLib;
      if (name === 'JSZip' && typeof JSZip !== 'undefined') return JSZip;
    } catch (e) { /* brak w tym zakresie */ }
    return window[name] || null;
  }

  function isPdf(bytes) {
    const b = new Uint8Array(bytes, 0, Math.min(1024, bytes.byteLength));
    for (let i = 0; i < b.length - 3; i++) {
      if (b[i] === 0x25 && b[i + 1] === 0x50 && b[i + 2] === 0x44 && b[i + 3] === 0x46) return true;
    }
    return false;
  }
  const isPdfName = (n) => /\.pdf$/i.test(n);
  const mimeOf = (n) => (isPdfName(n) ? 'application/pdf' : 'application/octet-stream');

  function visible(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename, style: 'display:none' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function uniqueNames(items) {
    const used = {};
    return items.map((f) => {
      let n = f.name;
      if (used[n]) n = n.replace(/(\.[^.]+)?$/, '_' + (used[f.name] + 1) + '$1');
      used[f.name] = (used[f.name] || 0) + 1;
      return Object.assign({}, f, { name: n });
    });
  }

  async function zipBlob(items) {
    const ZIP = lib('JSZip');
    if (!ZIP) throw new Error('Nie zaladowala sie biblioteka ZIP. Odswiez Gmaila (F5).');
    const zip = new ZIP();
    uniqueNames(items).forEach((f) => zip.file(f.name, f.bytes));
    return zip.generateAsync({ type: 'blob' });
  }

  // scalanie PDF-ow; pad = pusta strona po dokumencie o nieparzystej liczbie stron
  async function mergePdfs(items, onStep, pad) {
    const LIB = lib('PDFLib');
    if (!LIB) throw new Error('Nie zaladowala sie biblioteka PDF (pdf-lib). Odswiez Gmaila (F5); jesli nie pomoze - kliknij Diagnostyka.');
    const out = await LIB.PDFDocument.create();
    const skipped = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      try {
        const src = await LIB.PDFDocument.load(it.bytes, { ignoreEncryption: true });
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
        if (pad && pages.length % 2 === 1 && i < items.length - 1) {
          const { width, height } = pages[pages.length - 1].getSize();
          out.addPage([width, height]);
        }
        if (onStep) onStep(i + 1, items.length, it.name, pages.length);
      } catch (e) {
        skipped.push(it.name);
        if (onStep) onStep(i + 1, items.length, it.name, -1);
      }
      await sleep(0);
    }
    const pageCount = out.getPageCount();
    if (!pageCount) throw new Error('Scalony plik nie ma ani jednej strony - zaden PDF nie dal sie wczytac.');
    return { bytes: await out.save(), skipped, pageCount };
  }

  async function saveFiles(files, fmt, baseName) {
    if (!files.length) throw new Error('Nic nie jest zaznaczone.');
    if (fmt === 'zip') {
      saveBlob(await zipBlob(files), baseName + '_' + today() + '.zip');
      return 'Zapisano ZIP z ' + files.length + ' plikami (folder Pobrane).';
    }
    if (fmt === 'pdf') {
      const pdfs = files.filter((f) => isPdfName(f.name));
      if (!pdfs.length) throw new Error('Wsrod zaznaczonych nie ma PDF-ow - wybierz zapis jako ZIP albo osobne pliki.');
      const rest = files.length > pdfs.length ? ' Pliki inne niz PDF pominieto (zapisz je jako ZIP).' : '';
      if (pdfs.length === 1) {
        saveBlob(new Blob([pdfs[0].bytes], { type: 'application/pdf' }), pdfs[0].name);
        return 'Zapisano 1 plik PDF (folder Pobrane).' + rest;
      }
      const m = await mergePdfs(pdfs, null, false);
      saveBlob(new Blob([m.bytes], { type: 'application/pdf' }), baseName + '_scalone_' + today() + '.pdf');
      return 'Zapisano jeden PDF: ' + (pdfs.length - m.skipped.length) + ' plikow, ' + m.pageCount + ' stron (folder Pobrane).' + rest;
    }
    const list = uniqueNames(files);
    for (const f of list) {
      saveBlob(new Blob([f.bytes], { type: mimeOf(f.name) }), f.name);
      await sleep(400);
    }
    return 'Zapisano ' + list.length + ' plikow osobno (folder Pobrane). Chrome moze raz zapytac o zgode na pobranie wielu plikow.';
  }

  function fmtSelect() {
    return h('select', { title: 'W jakiej postaci zapisac' },
      h('option', { value: 'pdf' }, 'jako jeden PDF'),
      h('option', { value: 'zip' }, 'jako ZIP'),
      h('option', { value: 'each' }, 'jako osobne pliki'));
  }

  // pobranie zalacznika: najpierw zwykle zadanie, a gdy Gmail przekieruje na serwer
  // z zalacznikami (inna domena), przez Tampermonkey
  function gmGet(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') { reject(new Error('brak GM_xmlhttpRequest')); return; }
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'arraybuffer',
        anonymous: false,
        timeout: 90000,
        onload: (r) => ((r.status >= 200 && r.status < 300 && r.response)
          ? resolve(r.response) : reject(new Error('HTTP ' + r.status))),
        onerror: () => reject(new Error('blad sieci')),
        ontimeout: () => reject(new Error('przekroczony czas')),
      });
    });
  }

  async function downloadAttachment(url) {
    try {
      const r = await fetch(url, { credentials: 'include' });
      trace('POBIERZ', 'fetch status ' + r.status + ', typ ' + (r.headers.get('content-type') || '?'));
      if (r.ok) {
        const b = await r.arrayBuffer();
        if (b.byteLength) return { bytes: b, via: 'fetch' };
        trace('POBIERZ', 'fetch zwrocil 0 bajtow');
      }
    } catch (e) { trace('POBIERZ', 'fetch nieudany (przekierowanie?): ' + (e && e.message)); }
    try {
      const b = await gmGet(url);
      trace('POBIERZ', 'tampermonkey OK, ' + b.byteLength + ' B');
      return { bytes: b, via: 'tampermonkey' };
    } catch (e) {
      trace('POBIERZ', 'tampermonkey nieudany: ' + (e && e.message));
      throw e;
    }
  }

  // ------------------------------------------------------------------- style UI
  const CSS = `
  #${P}-fab{position:fixed;right:18px;bottom:18px;z-index:2147482000;width:36px;height:36px;padding:0;border-radius:50%;
    display:flex;align-items:center;justify-content:center;background:#fff;color:#1a73e8;border:1px solid #dadce0;
    box-shadow:0 1px 4px rgba(0,0,0,.25);opacity:.85;cursor:pointer;transition:opacity .15s,background .15s}
  #${P}-fab:hover,#${P}-fab:focus-visible{opacity:1;background:#e8f0fe}
  .${P}-btn{height:30px;padding:0 12px;border:0;border-radius:4px;background:#1a73e8;color:#fff;font:600 12px Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap}
  .${P}-btn:hover{filter:brightness(.94)}
  .${P}-btn.sec{background:#5f6368}
  .${P}-btn.ok{background:#188038}
  .${P}-btn.danger{background:#c5221f}
  .${P}-btn.big{height:34px;padding:0 16px;font-size:13px}
  .${P}-btn.sm{height:22px;padding:0 8px;font-size:11px}
  .${P}-btn:disabled{opacity:.45;cursor:default}
  .${P}-sep{width:1px;height:24px;background:#dadce0;margin:0 4px;display:inline-block;vertical-align:middle}

  .${P}-center{position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:13px/1.45 Roboto,Arial,sans-serif;color:#202124}
  .${P}-cwin{background:#fff;border-radius:10px;width:min(1280px,97vw);height:94vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35);overflow:hidden}
  .${P}-chead{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid #e0e0e0;background:#f8f9fa}
  .${P}-chead b{font-size:15px}
  .${P}-chead small{color:#80868b;margin-right:auto}
  .${P}-sect{padding:8px 16px;border-bottom:1px solid #eee;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .${P}-sect label{font-weight:600;color:#5f6368;font-size:12px}
  .${P}-sect input[type=text],.${P}-sect input[type=month],.${P}-sect input[type=date],.${P}-sect select{height:30px;padding:2px 8px;border:1px solid #dadce0;border-radius:4px;font-size:13px}
  .${P}-sect input[type=text]{width:140px}
  .${P}-steplbl{font-weight:700;color:#1a73e8;margin-right:4px}
  .${P}-summary{padding:8px 16px;background:#e8f0fe;border-bottom:1px solid #d2e3fc;display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px}
  .${P}-summary span b{font-size:14px}
  .${P}-summary .bad b{color:#c5221f}
  .${P}-summary .good b{color:#188038}
  .${P}-tablewrap{flex:1;overflow:auto;min-height:0}
  .${P}-table{width:100%;border-collapse:collapse;font-size:12px}
  .${P}-table th{position:sticky;top:0;background:#f1f3f4;text-align:left;padding:6px 8px;border-bottom:1px solid #dadce0;z-index:1}
  .${P}-table td{padding:6px 8px;border-bottom:1px solid #f1f3f4;vertical-align:top}
  .${P}-table tr.off td{color:#9aa0a6}
  .${P}-table .st{font-weight:600;white-space:nowrap}
  .${P}-table .st.ok{color:#188038}
  .${P}-table .st.brak{color:#b06000}
  .${P}-table .st.blad{color:#c5221f}
  .${P}-table .st.work{color:#1a73e8}
  .${P}-table .note{color:#5f6368;font-size:11px;font-weight:400}
  .${P}-file{display:flex;gap:6px;align-items:flex-start;margin:2px 0}
  .${P}-file.skip span{color:#9aa0a6}
  .${P}-file em{font-style:normal;font-size:11px;color:#b06000}
  .${P}-file em.okl{color:#188038}
  .${P}-file em.errl{color:#c5221f}
  .${P}-empty{padding:40px;text-align:center;color:#5f6368}
  .${P}-log{max-height:110px;overflow:auto;background:#f8f9fa;border-top:1px solid #e0e0e0;padding:6px 16px;font-family:monospace;font-size:11px;white-space:pre-wrap}
  .${P}-log .err{color:#c5221f}
  .${P}-log .ok{color:#188038}

  .${P}-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:13px/1.45 Roboto,Arial,sans-serif}
  .${P}-win{background:#fff;border-radius:8px;width:min(1240px,97vw);height:93vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35);overflow:hidden}
  .${P}-head{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid #e5e5e5;background:#f8f9fa}
  .${P}-head b{font-size:14px;color:#202124}
  .${P}-head .${P}-btn{margin-left:auto}
  .${P}-hint2{padding:8px 14px;background:#fef7e0;border-bottom:1px solid #f6e3a1;color:#5b4a1d}
  .${P}-body{flex:1;display:flex;min-height:0}
  .${P}-files{width:360px;display:flex;flex-direction:column;border-right:1px solid #e5e5e5;min-height:0}
  .${P}-tools{padding:8px 10px;border-bottom:1px solid #e5e5e5;background:#fcfcfc;display:flex;flex-direction:column;gap:6px}
  .${P}-tools .${P}-btn{height:24px;padding:0 8px;font-size:11px}
  .${P}-tools label{font-size:12px;color:#444;display:flex;gap:6px;align-items:flex-start;cursor:pointer}
  .${P}-flist{flex:1;overflow:auto}
  .${P}-item{display:flex;flex-direction:column;gap:4px;padding:7px 10px;border-bottom:1px solid #f1f3f4}
  .${P}-item.cur{background:#e8f0fe}
  .${P}-item.off .${P}-nm{color:#9aa0a6;text-decoration:line-through}
  .${P}-item label{display:flex;gap:7px;align-items:flex-start;cursor:pointer;font-size:12px;color:#202124;word-break:break-all}
  .${P}-item .act{display:flex;gap:6px;padding-left:20px}
  .${P}-item .${P}-btn{height:22px;padding:0 8px;font-size:11px}
  .${P}-view{flex:1;display:flex;flex-direction:column;min-width:0;position:relative;background:#525659}
  .${P}-view iframe{flex:1;width:100%;border:0;background:#525659}
  .${P}-view iframe.${P}-gone{position:absolute;left:-10000px;top:0;width:800px;height:600px;flex:none}
  .${P}-ph{margin:auto;max-width:420px;color:#eee;text-align:center;padding:20px;line-height:1.6}
  .${P}-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;border-top:1px solid #e5e5e5;background:#f8f9fa}
  .${P}-foot select{height:34px;border:1px solid #dadce0;border-radius:4px;padding:0 6px}
  .${P}-status{font-size:12px;color:#3c4043;flex-basis:100%}
  .${P}-status.err{color:#c5221f;font-weight:600}
  `;

  function injectCss() {
    if ($('#' + P + '-css')) return;
    const s = document.createElement('style');
    s.id = P + '-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function makeLogger(box) {
    return {
      clear() { box.textContent = ''; },
      line(msg, cls) {
        trace(cls === 'err' ? 'LOG-BLAD' : 'LOG', msg);
        box.appendChild(h('div', { class: cls || null }, msg));
        box.scrollTop = box.scrollHeight;
      },
    };
  }

  // =========================================================================
  //  OKIENKO DRUKU I ZAPISU (jak w skrypcie panelu)
  //  Nic nie drukuje sie i nie zapisuje samo. Drukuje i zapisuje sie tylko to,
  //  co jest zaznaczone na liscie po lewej.
  // =========================================================================
  function openViewer(files, title, log, baseName) {
    const old = $('.' + P + '-ov');
    if (old) old.remove();

    const checked = new Set(files.map((f, i) => i));
    let order = files.map((f, i) => i);
    let merged = null;
    let frame = null;
    let shownKey = null;
    let frameReady = false;
    let seq = null;
    const urls = [];

    const B = (label, a, cls, i) => h('button', { type: 'button', class: P + '-btn ' + (cls || ''), 'data-a': a, 'data-i': i === undefined ? null : i }, label);
    const status = h('span', { class: P + '-status' });
    const countEl = h('b', {});
    const padCb = h('input', { type: 'checkbox' });
    const listBox = h('div', { class: P + '-flist' });
    const view = h('div', { class: P + '-view' },
      h('div', { class: P + '-ph' }, 'Zaznacz po lewej, co chcesz wydrukowac, i kliknij zielony przycisk na dole. Podglad pliku: przycisk "Podglad" przy pliku. Nic nie zapisuje sie na dysku, dopoki nie klikniesz "Zapisz".'));
    const bPrintMerged = B('', 'print-merged', 'ok big');
    const bPrintEach = B('', 'print-each', 'ok big');
    const bPreview = B('Podglad zaznaczonych', 'preview-sel', 'sec big');
    const bNext = B('Nastepny teraz', 'seq-next', 'ok big');
    const bStop = B('Przerwij kolejke', 'seq-stop', 'danger big');
    const bSave = B('', 'save', 'big');
    const fmt = fmtSelect();
    bNext.hidden = true;
    bStop.hidden = true;
    const foot = h('div', { class: P + '-foot' },
      bPrintMerged, bPrintEach, bPreview, bNext, bStop, h('span', { class: P + '-sep' }), bSave, fmt, status);

    const ov = h('div', { class: P + '-ov' },
      h('div', { class: P + '-win', role: 'dialog', 'aria-label': 'Druk i zapis' },
        h('div', { class: P + '-head' }, h('b', {}, title + ' - plikow: ' + files.length), B('Zamknij', 'close', 'sec')),
        h('div', { class: P + '-hint2' },
          h('strong', {}, 'Jak drukowac: '),
          'zaznacz po lewej, co ma byc wydrukowane, i kliknij zielony przycisk. Otworzy sie okno drukowania Chrome - wybierz drukarke i kliknij Drukuj. ',
          h('strong', {}, 'Kazdy osobno'),
          ' = okno drukowania przy kazdym pliku (wystarczy Enter), nastepny plik otwiera sie sam. Nic nie drukuje sie i nie zapisuje samo. ',
          'Gdyby okno drukowania sie nie pokazalo: zapisz "jako jeden PDF", otworz plik z folderu Pobrane i wydrukuj Ctrl+P.'),
        h('div', { class: P + '-body' },
          h('div', { class: P + '-files' },
            h('div', { class: P + '-tools' },
              h('div', {}, B('Zaznacz wszystkie', 'sel-all', 'sec'), ' ', B('Odznacz wszystkie', 'sel-none', 'sec'), ' ', B('Odwroc kolejnosc', 'reverse', 'sec')),
              h('div', {}, countEl),
              h('label', {}, padCb, h('span', {}, 'druk dwustronny - kazdy dokument zaczyna sie od nowej kartki'))),
            listBox),
          view),
        foot));
    document.body.appendChild(ov);

    const chosenIdx = () => order.filter((i) => checked.has(i));
    const chosenFiles = () => chosenIdx().map((i) => files[i]);
    const chosenPdfs = () => chosenFiles().filter((f) => isPdfName(f.name));

    function setStatus(msg, isErr) {
      status.textContent = msg;
      status.className = P + '-status' + (isErr ? ' err' : '');
      if (log) log.line(msg, isErr ? 'err' : null);
    }

    function updateCounts() {
      const n = chosenFiles().length;
      const np = chosenPdfs().length;
      countEl.textContent = 'Zaznaczono ' + n + ' z ' + files.length;
      bPrintMerged.textContent = 'Drukuj zaznaczone - jeden wydruk (' + np + ')';
      bPrintEach.textContent = 'Drukuj zaznaczone - kazdy osobno (' + np + ')';
      bSave.textContent = 'Zapisz zaznaczone (' + n + ')';
      if (!seq) {
        bPrintMerged.disabled = !np;
        bPrintEach.disabled = np < 2;
        bPreview.disabled = !np;
        bSave.disabled = !n;
      }
    }

    function renderList() {
      listBox.textContent = '';
      order.forEach((i, pos) => {
        const f = files[i];
        const cb = h('input', { type: 'checkbox', 'data-i': i });
        cb.checked = checked.has(i);
        const pdf = isPdfName(f.name);
        listBox.appendChild(h('div', { class: P + '-item' + (checked.has(i) ? '' : ' off') + (shownKey === 'f' + i ? ' cur' : ''), 'data-key': 'f' + i },
          h('label', {}, cb, h('span', { class: P + '-nm' }, (pos + 1) + '. ' + f.name + ' (' + kb(f.bytes.byteLength) + ')')),
          h('span', { class: 'act' },
            pdf ? B('Podglad', 'show', 'sec', i) : null,
            pdf ? B('Drukuj ten', 'print1', 'ok', i) : null,
            B('Zapisz ten', 'save1', '', i))));
      });
      updateCounts();
    }

    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    function close() {
      if (seq) seq.stop = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
      ov.remove();
      document.removeEventListener('keydown', onKey, true);
    }
    document.addEventListener('keydown', onKey, true);
    ov.addEventListener('keydown', (e) => e.stopPropagation());

    function show(key, bytes) {
      return new Promise((resolve) => {
        if (shownKey === key && frameReady) { resolve(); return; }
        const ph = $('.' + P + '-ph', view);
        if (ph) ph.remove();
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        urls.push(url);
        if (frame) frame.classList.add(P + '-gone');
        const gone = $$('iframe.' + P + '-gone', view);
        if (gone.length > 3) gone[0].remove();
        const f = h('iframe', { title: 'Podglad PDF' });
        frame = f;
        frameReady = false;
        shownKey = key;
        f.addEventListener('load', () => { if (frame === f) frameReady = true; setTimeout(resolve, 1000); });
        f.src = url;
        view.appendChild(f);
        $$('.' + P + '-item', listBox).forEach((el) => el.classList.toggle('cur', el.dataset.key === key));
      });
    }

    function printFrame(label) {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        setStatus('Otwarto okno drukowania: ' + label + '. Wybierz drukarke i kliknij Drukuj.');
      } catch (e) {
        setStatus('Okno drukowania nie otworzylo sie (' + e.message + '). Uzyj ikony drukarki w podgladzie albo zapisz "jako jeden PDF" i wydrukuj Ctrl+P.', true);
      }
    }

    async function ensureMerged() {
      const pdfIdx = chosenIdx().filter((i) => isPdfName(files[i].name));
      if (!pdfIdx.length) throw new Error('Nic z PDF-ow nie jest zaznaczone.');
      const key = 'm:' + pdfIdx.join(',') + (padCb.checked ? ':pad' : '');
      if (merged && merged.key === key) return merged;
      const items = pdfIdx.map((i) => files[i]);
      setStatus('Scalam ' + items.length + ' plikow...');
      const m = await mergePdfs(items, (i, n, name, pages) => {
        status.textContent = 'Scalam ' + i + '/' + n + ': ' + name + (pages < 0 ? ' - POMINIETY (nie da sie wczytac)' : ' (' + pages + ' str.)');
      }, padCb.checked);
      merged = Object.assign({ key }, m);
      setStatus('Scalono: ' + (items.length - m.skipped.length) + ' plikow, ' + m.pageCount + ' stron.'
        + (m.skipped.length ? ' Pominieto: ' + m.skipped.join(', ') : ''), m.skipped.length > 0);
      return merged;
    }

    async function showChosen() {
      const pdfs = chosenPdfs();
      if (pdfs.length === 1) { const i = files.indexOf(pdfs[0]); await show('f' + i, pdfs[0].bytes); return pdfs[0].name; }
      const m = await ensureMerged();
      await show(m.key, m.bytes);
      return 'zaznaczone scalone (' + m.pageCount + ' stron)';
    }

    function waitPrintDialog() {
      return new Promise((resolve) => {
        let sawDialog = false;
        let warned = false;
        const t0 = Date.now();
        const done = () => { clearInterval(iv); seq.next = null; resolve(); };
        seq.next = done;
        const iv = setInterval(() => {
          if (seq.stop) { done(); return; }
          if (!document.hasFocus()) { sawDialog = true; return; }
          if (sawDialog) { clearInterval(iv); seq.next = null; setTimeout(resolve, 800); return; }
          if (!warned && Date.now() - t0 > 5000) {
            warned = true;
            status.textContent = 'Nie widze okna drukowania. Gdy ten wydruk ruszy, kliknij "Nastepny teraz".';
          }
        }, 250);
      });
    }

    function seqUi(on) {
      $$('[data-a]', ov).forEach((b) => {
        if (b === bNext || b === bStop) b.hidden = !on;
        else if (b.dataset.a !== 'close') b.disabled = on;
      });
      $$('input, select', ov).forEach((x) => { x.disabled = on; });
      if (!on) updateCounts();
    }

    async function printEach() {
      const list = chosenPdfs();
      seq = { stop: false, next: null };
      seqUi(true);
      let n = 0;
      try {
        for (let k = 0; k < list.length; k++) {
          if (seq.stop) break;
          const f = list[k];
          await show('f' + files.indexOf(f), f.bytes);
          if (seq.stop) break;
          printFrame(f.name);
          status.textContent = 'Wydruk ' + (k + 1) + ' z ' + list.length + ': ' + f.name
            + '. W oknie drukowania kliknij Drukuj (albo Enter) - nastepny plik otworzy sie sam.';
          await waitPrintDialog();
          n++;
        }
      } finally {
        const stopped = seq.stop;
        seq = null;
        seqUi(false);
        setStatus(stopped
          ? 'Kolejka przerwana. Obsluzono ' + n + ' z ' + list.length + ' plikow.'
          : 'Koniec kolejki: ' + n + ' plikow, kazdy jako osobny wydruk.', stopped);
      }
    }

    listBox.addEventListener('change', (e) => {
      const i = Number(e.target.dataset.i);
      if (Number.isNaN(i)) return;
      if (e.target.checked) checked.add(i); else checked.delete(i);
      const item = e.target.closest('.' + P + '-item');
      if (item) item.classList.toggle('off', !e.target.checked);
      updateCounts();
    });
    padCb.addEventListener('change', () => { merged = null; });

    ov.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]');
      if (!b || !ov.contains(b)) return;
      const a = b.dataset.a;
      if (a === 'close') { close(); return; }
      if (a === 'seq-next') { if (seq && seq.next) seq.next(); return; }
      if (a === 'seq-stop') { if (seq) { seq.stop = true; if (seq.next) seq.next(); } return; }
      if (seq) return;
      if (a === 'sel-all') { order.forEach((i) => checked.add(i)); renderList(); return; }
      if (a === 'sel-none') { checked.clear(); renderList(); return; }
      if (a === 'reverse') { order = order.slice().reverse(); merged = null; renderList(); return; }
      const i = b.dataset.i !== undefined ? Number(b.dataset.i) : -1;
      b.disabled = true;
      try {
        if (a === 'show') await show('f' + i, files[i].bytes);
        if (a === 'print1') { await show('f' + i, files[i].bytes); printFrame(files[i].name); }
        if (a === 'save1') { saveBlob(new Blob([files[i].bytes], { type: mimeOf(files[i].name) }), files[i].name); setStatus('Zapisano: ' + files[i].name + ' (folder Pobrane).'); }
        if (a === 'preview-sel') setStatus('Podglad: ' + await showChosen() + '.');
        if (a === 'print-merged') printFrame(await showChosen());
        if (a === 'print-each') await printEach();
        if (a === 'save') setStatus(await saveFiles(chosenFiles(), fmt.value, baseName));
      } catch (err) {
        setStatus('BLAD: ' + err.message, true);
      } finally {
        b.disabled = false;
        if (!seq) updateCounts();
      }
    });

    renderList();
    setStatus('Gotowe do druku: ' + files.length + ' plikow. Nic jeszcze nie zostalo wydrukowane ani zapisane.');
  }

  // =========================================================================
  //  GMAIL: wyszukiwanie, otwieranie maili, odczyt zalacznikow
  // =========================================================================
  function mainArea() {
    return $$('div[role="main"]').find(visible) || document.body;
  }

  // okres przyjscia maila jako [poczatek, koniec) w czasie lokalnym (polskim) albo null
  function mailRange(v) {
    const shift = v.monthShift === undefined ? 1 : v.monthShift;
    let start = null;
    let end = null;
    if (v.d1 && v.d2) {
      const [y1, m1, a1] = v.d1.split('-').map(Number);
      const [y2, m2, a2] = v.d2.split('-').map(Number);
      start = new Date(y1, m1 - 1, a1);
      end = new Date(y2, m2 - 1, a2 + 1); // do konca dnia "do"
    } else if (v.month) {
      // v.month = miesiac okresu; mail przychodzi shift miesiecy pozniej (faktura Booking: 1, raport: 0)
      const [y, mo] = v.month.split('-').map(Number);
      start = new Date(y, mo - 1 + shift, 1);
      end = new Date(y, mo + shift, 1);
    }
    if (!start) return null;
    const margin = Number(v.margin) || 0;
    start.setDate(start.getDate() - margin);
    end.setDate(end.getDate() + margin);
    return { start, end };
  }

  const fmtDay = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

  function buildQuery(v) {
    const parts = [];
    if (v.loose) {
      // awaryjnie: tylko nadawca/slowa kluczowe i okres, bez tematu i bez wymogu zalacznika
      if (v.looseQ) parts.push(v.looseQ);
    } else {
      parts.push('has:attachment');
      if (v.from) parts.push('from:(' + v.from + ')');
      if (v.subj) parts.push('subject:(' + v.subj + ')');
      if (v.extra) parts.push(v.extra);
      if (v.pdfOnly) parts.push('filename:pdf');
    }
    // Gmail liczy after:/before: z sama data w czasie pacyficznym (USA). Sekundy od 1970 sa
    // jednoznaczne, wiec granice miesiaca wypadaja dokladnie o polnocy czasu polskiego.
    const r = mailRange(v);
    if (r) {
      parts.push('after:' + (Math.floor(r.start.getTime() / 1000) - 1));
      parts.push('before:' + Math.floor(r.end.getTime() / 1000));
    }
    return parts.join(' ');
  }

  function describeRange(v) {
    const r = mailRange(v);
    if (!r) return 'dowolna data';
    const last = new Date(r.end.getTime() - 1);
    return 'maile od ' + fmtDay(r.start) + ' do ' + fmtDay(last) + ' wlacznie (czas polski)';
  }

  function threadRows() {
    return $$('tr.zA', mainArea()).filter(visible).map((tr) => {
      const idEl = tr.querySelector('[data-legacy-thread-id]');
      const subjEl = tr.querySelector('.bog');
      const fromEl = tr.querySelector('.yP[email], .zF[email], [email]');
      const dateEl = tr.querySelector('td.xW span[title], .xW span');
      return {
        id: idEl ? idEl.getAttribute('data-legacy-thread-id') : '',
        subject: subjEl ? subjEl.textContent.trim() : '',
        from: fromEl ? (fromEl.getAttribute('email') || fromEl.textContent || '').trim() : '',
        date: dateEl ? (dateEl.getAttribute('title') || dateEl.textContent || '').trim() : '',
      };
    }).filter((r) => r.id);
  }

  // licznik Gmaila "1-50 z 73" (jesli da sie odczytac)
  function gmailTotal() {
    const re = /(\d[\d\s.,]*)\s*[–-]\s*(\d[\d\s.,]*)\s*(?:z|of)\s*(?:okolo|około|about|many|wielu)?\s*(\d[\d\s.,]*)/i;
    for (const el of $$('.Dj, [aria-label] .ts').filter(visible)) {
      const m = (el.textContent || '').match(re);
      if (m) return parseInt(m[3].replace(/[^\d]/g, ''), 10);
    }
    return null;
  }

  function noResultsShown() {
    return /Brak wiadomo|No messages matched|nie pasuj/i.test(mainArea().textContent || '');
  }

  async function waitFor(fn, timeout, isAborted) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (isAborted && isAborted()) return null;
      const v = fn();
      if (v) return v;
      await sleep(250);
    }
    return null;
  }

  // klucz zalacznika niezalezny od tego, skad go odczytano: watek/wiadomosc + numer zalacznika
  function attKey(url) {
    try {
      const u = new URL(url, location.href);
      const th = u.searchParams.get('th') || u.searchParams.get('permmsgid') || '';
      const at = u.searchParams.get('attid') || u.searchParams.get('realattid') || '';
      return th && at ? th + '|' + at : url;
    } catch (e) { return url; }
  }

  // nazwa pliku z tekstu przycisku Gmaila, np. "Podglad zalacznika invoice-1666.pdfPodglad ... 86 KB"
  const FILE_RE = /[^\s/\\:*?"<>|]+?\.(pdf|png|jpe?g|gif|webp|heic|docx?|xlsx?|csv|zip|txt|xml)\b/i;
  function nameFromText(t) {
    const clean = String(t || '').replace(/Podgl[aą]d za[lł][aą]cznika|Preview attachment|Pobierz za[lł][aą]cznik|Pobierz|Download attachment|Download/gi, ' ');
    const m = clean.match(FILE_RE);
    return m ? m[0] : '';
  }
  function mimeFromName(n) {
    if (/\.pdf$/i.test(n)) return 'application/pdf';
    if (/\.(png|jpe?g|gif|webp|heic)$/i.test(n)) return 'image/*';
    return '';
  }

  function attachmentsInOpenThread() {
    const root = mainArea();
    const byKey = new Map();
    // 1) kafle z atrybutem download_url: "<mime>:<nazwa>:<url>" (najpewniejsza nazwa)
    $$('[download_url]', root).forEach((el) => {
      const box = el.closest('.adn') || el.parentElement;
      if (!visible(el) && !visible(box)) return;
      const raw = el.getAttribute('download_url') || '';
      const i1 = raw.indexOf(':');
      const i2 = raw.indexOf(':', i1 + 1);
      if (i1 < 0 || i2 < 0) return;
      const url = raw.slice(i2 + 1);
      if (!/^https?:/.test(url)) return;
      byKey.set(attKey(url), { mime: raw.slice(0, i1), name: raw.slice(i1 + 1, i2), url, src: 'kafel' });
    });
    // 2) linki zalacznikow (Gmail czasem pokazuje je wczesniej niz kafel z nazwa)
    $$('a[href*="view=att"]', root).filter(visible).forEach((a) => {
      const href = a.href;
      if (!/[?&]attid=/.test(href)) return;
      const key = attKey(href);
      if (byKey.has(key)) return;
      const tile = a.closest('.aZo, [download_url], [aria-label]');
      const name = nameFromText(a.getAttribute('aria-label')) || nameFromText(a.textContent)
        || nameFromText(tile && (tile.getAttribute('aria-label') || tile.textContent)) || 'zalacznik';
      byKey.set(key, { mime: mimeFromName(name), name, url: href, src: 'link' });
    });
    return Array.from(byKey.values()).map((a) => Object.assign(a, { key: attKey(a.url) }));
  }

  // =========================================================================
  //  OKNO GLOWNE - pelna kontrola nad tym, co znaleziono i co pojdzie do druku
  // =========================================================================
  const S = {
    emails: [],     // {id, subject, from, date, use, status, note, atts:[{name,mime,url,match,reason,use,bytes,loadNote,loadErr}]}
    query: '',
    gmailTotal: null,
    pages: 0,
    busy: false,
    abort: false,
  };

  let center = null;

  function buildCenter() {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const defMonth = prev.getFullYear() + '-' + pad2(prev.getMonth() + 1);

    const inp = (attrs) => h('input', attrs);
    const B = (label, a, cls) => h('button', { type: 'button', class: P + '-btn ' + (cls || ''), 'data-a': a }, label);
    const f = {
      from: inp({ type: 'text', value: 'booking.com' }),
      subj: inp({ type: 'text', value: 'invoice' }),
      fname: inp({ type: 'text', value: 'invoice' }),
      month: inp({ type: 'month', value: defMonth }),
      d1: inp({ type: 'date' }),
      d2: inp({ type: 'date' }),
      pdfOnly: inp({ type: 'checkbox', checked: true }),
      margin: h('select', { title: 'Poszerz okres o kilka dni z obu stron (gdy faktura przyszla pozniej albo wczesniej)' },
        h('option', { value: '0' }, 'bez zapasu'),
        h('option', { value: '3' }, '+/- 3 dni'),
        h('option', { value: '7' }, '+/- 7 dni')),
    };
    const kind = h('select', { title: 'Czego szukasz w poczcie' },
      Object.entries(PRESETS).map(([k, p]) => h('option', { value: k }, p.label)));
    let saved = '';
    try { saved = localStorage.getItem(PRESET_KEY) || ''; } catch (e) { saved = ''; }
    kind.value = PRESETS[saved] ? saved : 'booking';
    const monthLbl = h('label', {}, '');
    const titleEl = h('b', {}, '');
    const preset = () => PRESETS[kind.value] || PRESETS.booking;
    function applyPreset() {
      const p = preset();
      f.from.value = p.from;
      f.subj.value = p.subj;
      f.fname.value = p.fname;
      f.month.value = p.defMonth ? defMonth : '';
      f.d1.value = '';
      f.d2.value = '';
      monthLbl.textContent = p.monthLabel;
      monthLbl.title = p.monthTip;
      f.month.title = p.monthTip;
      titleEl.textContent = p.title + ' z Gmaila';
      try { localStorage.setItem(PRESET_KEY, kind.value); } catch (e) { /* bez zapamietania */ }
    }
    const fmt = fmtSelect();
    const summary = h('div', { class: P + '-summary' });
    const tbody = h('tbody', {});
    const tableWrap = h('div', { class: P + '-tablewrap' },
      h('table', { class: P + '-table' },
        h('thead', {}, h('tr', {},
          h('th', { style: 'width:34px' }, '#'),
          h('th', { style: 'width:30px', title: 'Uwzglednij ten mail' }, 'Mail'),
          h('th', { style: 'width:150px' }, 'Data'),
          h('th', {}, 'Temat'),
          h('th', { style: 'width:190px' }, 'Status'),
          h('th', { style: 'width:36%' }, 'Pliki (zaznaczone = do druku / zapisu)'))),
        tbody),
      h('div', { class: P + '-empty', 'data-empty': '1' }, 'Ustaw filtry i kliknij "1. Szukaj maili". Nic nie jest drukowane ani zapisywane, dopoki nie klikniesz kroku 3.'));
    const logBox = h('div', { class: P + '-log' });

    const btn = {
      all: B('WSZYSTKO NARAZ: znajdz, sprawdz i pokaz do druku', 'all', 'ok big'),
      search: B('1. Szukaj maili', 'search', 'big'),
      check: B('2. Sprawdz zalaczniki zaznaczonych maili', 'check', 'big'),
      retry: B('Sprawdz ponownie nieudane', 'retry', 'sec'),
      stop: B('Przerwij', 'stop', 'danger'),
      print: B('3. Drukuj zaznaczone', 'print', 'ok big'),
      save: B('Zapisz zaznaczone', 'save', 'big'),
    };

    const el = h('div', { class: P + '-center', style: 'display:none' },
      h('div', { class: P + '-cwin', role: 'dialog', 'aria-label': 'Zalaczniki z Gmaila' },
        h('div', { class: P + '-chead' },
          titleEl, h('small', {}, 'v' + VERSION),
          B('Diagnostyka', 'diag', 'sec'),
          B('Kopiuj log', 'copy-log', 'sec'),
          B('Raport debugera', 'debug-report', 'sec'),
          h('button', { type: 'button', class: P + '-btn sec', 'data-a': 'hide' }, 'Zamknij okno (wyniki zostaja)')),
        h('div', { class: P + '-sect' },
          h('span', { class: P + '-steplbl' }, 'Szukaj:'),
          h('label', {}, 'Czego szukasz'), kind,
          h('label', {}, 'Nadawca'), f.from,
          h('label', {}, 'Temat zawiera'), f.subj,
          monthLbl, f.month,
          h('label', {}, 'lub od'), f.d1, h('label', {}, 'do'), f.d2,
          h('label', {}, 'Zapas'), f.margin,
          B('Dowolna data', 'no-date', 'sec'),
          btn.search,
          B('Szukaj szerzej (awaryjnie)', 'search-loose', 'sec')),
        h('div', { class: P + '-sect' },
          h('span', { class: P + '-steplbl' }, 'Pliki:'),
          h('label', {}, 'Nazwa pliku zawiera'), f.fname,
          h('label', {}, f.pdfOnly, ' tylko PDF'),
          B('Zaznacz tylko pasujace', 'only-match', 'sec'),
          B('Zaznacz wszystkie pliki', 'all-files', 'sec'),
          B('Odznacz wszystkie pliki', 'no-files', 'sec'),
          h('span', { class: P + '-sep' }),
          B('Zaznacz wszystkie maile', 'all-mails', 'sec'),
          B('Odznacz wszystkie maile', 'no-mails', 'sec')),
        h('div', { class: P + '-sect' },
          btn.all,
          h('span', { class: 'note', style: 'color:#5f6368;font-size:12px' }, 'albo krok po kroku:'),
          btn.check, btn.retry, btn.stop,
          h('span', { class: P + '-sep' }),
          btn.print, btn.save, fmt),
        summary,
        tableWrap,
        logBox));
    document.body.appendChild(el);

    const log = makeLogger(logBox);
    log.line('Wersja ' + VERSION + '. Krok 1: szukanie maili. Krok 2: otwarcie kazdego zaznaczonego maila i odczyt plikow. Krok 3: druk albo zapis tylko zaznaczonych plikow.');

    // klawisze i klikniecia w oknie nie moga uruchamiac skrotow ani akcji Gmaila
    el.addEventListener('keydown', (e) => e.stopPropagation());

    applyPreset();
    kind.addEventListener('change', () => {
      applyPreset();
      S.emails = [];
      S.query = '';
      S.gmailTotal = null;
      S.pages = 0;
      render();
      log.line('Rodzaj: ' + preset().label + '. Filtry ustawione na nowo - kliknij "1. Szukaj maili".');
    });

    const v = (loose) => ({
      from: f.from.value.trim(), subj: f.subj.value.trim(), month: f.month.value,
      d1: f.d1.value, d2: f.d2.value, pdfOnly: f.pdfOnly.checked,
      extra: preset().extra, monthShift: preset().monthShift, margin: f.margin.value,
      loose: !!loose,
      looseQ: preset().from === f.from.value.trim() || !f.from.value.trim()
        ? preset().loose : 'from:(' + f.from.value.trim() + ')',
    });

    function evalMatch(a) {
      const fn = f.fname.value.trim().toLowerCase();
      const isP = /pdf/i.test(a.mime) || isPdfName(a.name);
      if (f.pdfOnly.checked && !isP) return { match: false, reason: 'pominiety: to nie PDF' };
      const alts = fn.split('|').map((x) => x.trim()).filter(Boolean);
      if (alts.length && !alts.some((x) => a.name.toLowerCase().includes(x))) {
        return { match: false, reason: 'pominiety: nazwa nie zawiera "' + alts.join('" ani "') + '"' };
      }
      return { match: true, reason: '' };
    }

    const chosenAtts = () => S.emails.filter((m) => m.use).flatMap((m) => m.atts.filter((a) => a.use).map((a) => ({ m, a })));

    function render() {
      const E = S.emails;
      const cnt = (st) => E.filter((m) => m.status === st).length;
      const checkedMails = E.filter((m) => m.use).length;
      const withMatch = E.filter((m) => m.status === 'ok' && m.atts.some((a) => a.match)).length;
      const okNoMatch = E.filter((m) => m.status === 'ok' && !m.atts.some((a) => a.match)).length;
      const chosen = chosenAtts();
      const notChecked = E.filter((m) => m.use && m.status === 'czeka').length;

      summary.textContent = '';
      const item = (label, val, cls) => h('span', { class: cls || null }, label + ': ', h('b', {}, String(val)));
      if (S.query) {
        summary.append(...[
          item('Znalezionych maili', E.length),
          S.gmailTotal !== null ? item('Gmail podaje wynikow', S.gmailTotal, S.gmailTotal !== E.length ? 'bad' : 'good') : null,
          item('stron wynikow', S.pages),
          item('zaznaczonych maili', checkedMails),
          item('jeszcze niesprawdzonych', notChecked, notChecked ? 'bad' : null),
          item('z pasujaca faktura', withMatch, 'good'),
          item('bez pasujacego pliku', cnt('brak') + okNoMatch, (cnt('brak') + okNoMatch) ? 'bad' : null),
          item('bledow', cnt('blad'), cnt('blad') ? 'bad' : null),
          item('PLIKOW DO DRUKU / ZAPISU', chosen.length, 'good'),
        ].filter(Boolean));
      }

      tbody.textContent = '';
      $('[data-empty]', tableWrap).style.display = E.length ? 'none' : 'block';
      E.forEach((m, idx) => {
        const mcb = h('input', { type: 'checkbox', 'data-m': idx });
        mcb.checked = m.use;
        const stTxt = {
          czeka: 'czeka na sprawdzenie', work: 'sprawdzam...', ok: 'sprawdzony', brak: 'brak zalacznika', blad: 'blad',
        }[m.status] || m.status;
        const stCls = { ok: 'ok', brak: 'brak', blad: 'blad', work: 'work' }[m.status] || '';
        const filesCell = h('td', {});
        if (!m.atts.length) filesCell.append(h('span', { class: 'note' }, m.status === 'czeka' ? '-' : 'brak plikow'));
        m.atts.forEach((a, ai) => {
          const acb = h('input', { type: 'checkbox', 'data-m': idx, 'data-a2': ai });
          acb.checked = a.use;
          filesCell.append(h('label', { class: P + '-file' + (a.use ? '' : ' skip') }, acb,
            h('span', {}, a.name),
            a.reason ? h('em', {}, a.reason) : null,
            a.loadNote ? h('em', { class: a.loadErr ? 'errl' : 'okl' }, a.loadNote) : null));
        });
        tbody.append(h('tr', { class: m.use ? null : 'off' },
          h('td', {}, String(idx + 1)),
          h('td', {}, mcb),
          h('td', {}, m.date || ''),
          h('td', {}, m.subject || '(bez tematu)', h('div', { class: 'note' }, m.from || '')),
          h('td', {}, h('div', { class: 'st ' + stCls }, stTxt), m.note ? h('div', { class: 'note' }, m.note) : null),
          filesCell));
      });

      const busy = S.busy;
      btn.search.disabled = busy;
      btn.check.disabled = busy || !E.some((m) => m.use && m.status !== 'ok');
      btn.check.textContent = '2. Sprawdz zalaczniki zaznaczonych maili (' + E.filter((m) => m.use && m.status !== 'ok').length + ')';
      const nRetry = E.filter((m) => m.status === 'blad' || m.status === 'brak' || (m.status === 'ok' && !m.atts.some((a) => a.match))).length;
      btn.retry.disabled = busy || !nRetry;
      btn.retry.textContent = 'Sprawdz ponownie nieudane (' + nRetry + ')';
      btn.all.disabled = busy;
      btn.stop.disabled = !busy;
      btn.print.disabled = busy || !chosen.length;
      btn.save.disabled = busy || !chosen.length;
      btn.print.textContent = '3. Drukuj zaznaczone (' + chosen.length + ' plikow)';
      btn.save.textContent = 'Zapisz zaznaczone (' + chosen.length + ')';
    }

    tbody.addEventListener('change', (e) => {
      const t = e.target;
      const mi = Number(t.dataset.m);
      if (Number.isNaN(mi)) return;
      if (t.dataset.a2 !== undefined) S.emails[mi].atts[Number(t.dataset.a2)].use = t.checked;
      else S.emails[mi].use = t.checked;
      render();
    });

    async function runBusy(fn) {
      if (S.busy) return;
      S.busy = true;
      S.abort = false;
      render();
      try {
        await fn();
      } catch (err) {
        console.error('[' + P + ']', err);
        trace('WYJATEK', (err && err.message) || String(err), String((err && err.stack) || '').split('\n').slice(0, 5).join(' | '));
        log.line('BLAD: ' + (err && err.message ? err.message : String(err)), 'err');
      } finally {
        S.busy = false;
        render();
      }
    }

    // ---------------------------------------------------------- krok 1: szukaj
    async function doSearch(loose) {
      const vv = v(loose);
      const q = buildQuery(vv);
      S.query = q;
      S.emails = [];
      S.gmailTotal = null;
      S.pages = 0;
      render();
      log.line((loose ? 'Szukam SZERZEJ (awaryjnie, bez tematu i bez wymogu zalacznika): ' : 'Szukam: ') + q);
      log.line('Okres: ' + describeRange(vv) + '.');
      trace('SZUKAJ', 'parametry', { rodzaj: preset().label, filtry: vv, zapytanie: q });
      const base = '#search/' + encodeURIComponent(q);
      const sb = () => $$('input[name="q"]').find(visible);
      // czysty widok: najpierw wyszukiwanie bez wynikow, zeby nie zebrac wierszy z poprzedniego
      // widoku (skrzynka, poprzednie szukanie), gdy Gmail jeszcze nie odswiezyl listy
      location.hash = '#search/' + encodeURIComponent('gmxpusto' + Date.now());
      await waitFor(() => (!threadRows().length ? true : null), 6000, () => S.abort);
      let prevFirst = null;
      // kolejne strony wynikow otwieramy adresem (#search/.../p2, /p3 ...), bez klikania strzalek Gmaila
      for (let page = 1; page <= CFG.maxPages; page++) {
        if (S.abort) { log.line('Przerwano szukanie.', 'err'); break; }
        location.hash = page === 1 ? base : base + '/p' + page;
        await sleep(1200);
        if (page === 1) {
          // czekamy, az Gmail pokaze wyniki TEGO wyszukiwania (pole wyszukiwania = nasze zapytanie)
          await waitFor(() => (sb() && norm(sb().value) === norm(q)) || !sb(), 6000, () => S.abort);
        }
        const rows = await waitFor(() => {
          const r = threadRows();
          if (r.length && r[0].id !== prevFirst) return r;
          return noResultsShown() ? [] : null;
        }, 12000, () => S.abort);
        trace('SZUKAJ', 'strona ' + page + ': ' + (rows === null ? 'TIMEOUT 12 s (Gmail nie pokazal listy ani komunikatu o braku wynikow)' : rows.length + ' wierszy'),
          { dom: domSnapshot(), pole_q: (sb() && sb().value) || '', licznik: gmailTotal(), brak_wynikow: noResultsShown(),
            wiersze: (rows || []).slice(0, 60).map((r) => r.id + ' | ' + r.date + ' | ' + r.subject.slice(0, 70)) });
        if (!rows || !rows.length) {
          if (page === 1) {
            log.line('Gmail nie pokazal zadnych wynikow dla tego zapytania. Sprawdz nadawce, temat i okres.', 'err');
            log.line(preset().monthShift
              ? '"' + preset().monthLabel + '" przeszukuje maile z miesiaca NASTEPNEGO po wybranym. Jesli mail przyszedl w innym terminie, podaj daty maila w polach "od - do" albo kliknij "Dowolna data".'
              : 'Sprobuj bez okresu ("Dowolna data") albo podaj daty maila w polach "od - do".', 'err');
            if (!loose) log.line('Mozesz tez kliknac "Szukaj szerzej (awaryjnie)" albo ustawic "Zapas" na +/- 7 dni.', 'err');
          }
          break;
        }
        if (page === 1) S.gmailTotal = gmailTotal();
        let added = 0;
        rows.forEach((r) => {
          if (!S.emails.some((m) => m.id === r.id)) {
            S.emails.push(Object.assign(r, { use: true, status: 'czeka', note: '', atts: [] }));
            added++;
          }
        });
        S.pages = page;
        log.line('Strona wynikow ' + page + ': ' + rows.length + ' maili (nowych ' + added + ', razem ' + S.emails.length + ')');
        render();
        if (!added || rows.length < 50) break; // ostatnia strona
        if (S.gmailTotal !== null && S.emails.length >= S.gmailTotal) break;
        prevFirst = rows[0].id;
      }
      location.hash = base;
      if (S.gmailTotal !== null && S.gmailTotal !== S.emails.length) {
        log.line('UWAGA: Gmail podaje ' + S.gmailTotal + ' wynikow, a zebrano ' + S.emails.length + '. Sprobuj wezszego okresu (np. jeden miesiac) i szukaj ponownie.', 'err');
      }
      log.line('Znaleziono ' + S.emails.length + ' maili. Teraz krok 2: "Sprawdz zalaczniki".', 'ok');
    }

    // ------------------------------------------------- krok 2: sprawdz zalaczniki
    const thOf = (url) => { try { return new URL(url, location.href).searchParams.get('th') || ''; } catch (e) { return ''; } };

    // przycisk Gmaila "Rozwin wszystko" (starsze wiadomosci w rozmowie sa zwiniete i ich zalacznikow nie ma na stronie)
    function clickExpandAll() {
      const b = $$('[aria-label], [data-tooltip]', mainArea()).filter(visible).find((x) =>
        /rozwi[nń] wszystk|expand all/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.getAttribute('data-tooltip') || '')));
      if (!b) return false;
      b.click();
      return true;
    }

    async function readThread(m, prevKeys) {
      // otwieramy mail z poziomu wynikow wyszukiwania - Gmail rozwija wtedy wiadomosci pasujace
      // do zapytania (przy kilku fakturach w jednej rozmowie); awaryjnie zwykly adres #all/
      const routes = ['#search/' + encodeURIComponent(S.query) + '/' + m.id, '#all/' + m.id];
      let r = null;
      for (let k = 0; k < routes.length; k++) {
        r = await readThreadAt(m, prevKeys, routes[k], k === 0 ? 8000 : CFG.threadOpenTimeoutMs);
        if (!r || r.status !== 'blad') break;
      }
      return r;
    }

    async function readThreadAt(m, prevKeys, route, openTimeout) {
      trace('MAIL', 'otwieram ' + m.id + ' trasa ' + route.split('/')[0] + ' (limit ' + Math.round(openTimeout / 1000) + ' s)', m.subject.slice(0, 80));
      const t0 = Date.now();
      location.hash = route;
      const key = norm(m.subject).slice(0, 25);
      // zalacznik musi nalezec do TEGO maila: odrzucamy kafle, ktore Gmail jeszcze trzyma po
      // poprzednio otwartym mailu (w adresie zalacznika th = identyfikator watku)
      const otherIds = new Set(S.emails.map((x) => x.id).filter((id) => id !== m.id));
      const fresh = () => attachmentsInOpenThread().filter((x) => {
        if (prevKeys.has(x.key)) return false;
        const th = thOf(x.url);
        return !(th && th !== m.id && otherIds.has(th));
      });
      const opened = await waitFor(() => {
        const hs = $$('h2.hP').filter(visible).map((x) => norm(x.textContent));
        if (key && hs.some((x) => x.includes(key))) return true;
        return fresh().length ? true : null;
      }, openTimeout, () => S.abort);
      if (S.abort) return null;
      if (!opened) {
        trace('MAIL', m.id + ' NIE OTWORZYL SIE', { dom: domSnapshot(), tytuly: $$('h2.hP').map((x) => x.textContent.trim().slice(0, 60)), szukany_klucz: key });
        return { status: 'blad', note: 'mail nie otworzyl sie w ' + Math.round(openTimeout / 1000) + ' s' };
      }
      trace('MAIL', m.id + ' otwarty po ' + (Date.now() - t0) + ' ms');
      let first = await waitFor(() => { const a = fresh(); return a.length ? a : null; }, CFG.attachmentWaitMs, () => S.abort);
      if (!first) {
        const all = attachmentsInOpenThread();
        trace('MAIL', m.id + ': brak swiezych kafli po ' + CFG.attachmentWaitMs + ' ms', { dom: domSnapshot(),
          wszystkie_kafle: all.map((x) => ({ nazwa: x.name, src: x.src, th: thOf(x.url),
            odrzucony: prevKeys.has(x.key) ? 'z poprzedniego maila' : (thOf(x.url) && thOf(x.url) !== m.id ? 'inny watek' : '') })) });
      }
      if (!first && !S.abort && clickExpandAll()) {
        trace('MAIL', m.id + ': kliknieto Rozwin wszystko');
        // zalacznik mogl byc w zwinietej, starszej wiadomosci tej samej rozmowy
        first = await waitFor(() => { const a = fresh(); return a.length ? a : null; }, CFG.attachmentWaitMs, () => S.abort);
      }
      if (S.abort) return null;
      if (!first) {
        trace('MAIL', m.id + ': WYNIK brak zalacznika', { dom: domSnapshot() });
        return { status: 'brak', note: 'w otwartym mailu nie ma zalacznika' };
      }
      // chwila na dorysowanie pozostalych kafli (pelne nazwy, kolejne zalaczniki)
      await sleep(1000);
      const atts = fresh();
      trace('MAIL', m.id + ': WYNIK ' + (atts.length || first.length) + ' zalacznikow', (atts.length ? atts : first).map((x) => x.name + ' [' + x.mime + ', ' + x.src + ']'));
      return { status: 'ok', atts: atts.length ? atts : first };
    }

    const needsRetry = (m) => m.status === 'blad' || m.status === 'brak' || (m.status === 'ok' && !m.atts.some((a) => a.match));

    async function doCheck(onlyFailed) {
      const list = S.emails.filter((m) => m.use && (onlyFailed ? needsRetry(m) : m.status !== 'ok'));
      if (!list.length) { log.line('Nie ma czego sprawdzac.'); return; }
      const backHash = '#search/' + encodeURIComponent(S.query);
      log.line('Sprawdzam ' + list.length + ' maili. W trakcie nie klikaj w Gmailu - skrypt sam otwiera maile.');
      let prevKeys = new Set();
      for (let i = 0; i < list.length; i++) {
        if (S.abort) { log.line('Przerwano sprawdzanie.', 'err'); break; }
        const m = list[i];
        m.status = 'work';
        m.note = '';
        render();
        const r = await readThread(m, prevKeys);
        if (!r) { m.status = 'czeka'; break; }
        m.status = r.status;
        m.note = r.note || '';
        m.atts = [];
        if (r.atts) {
          prevKeys = new Set(r.atts.map((a) => a.key));
          m.atts = r.atts.map((a) => {
            const ev = evalMatch(a);
            return Object.assign({}, a, { match: ev.match, reason: ev.reason, use: ev.match, bytes: null, loadNote: '', loadErr: false });
          });
          trace('FILTR', m.id, m.atts.map((a) => a.name + ' -> ' + (a.match ? 'PASUJE' : 'odrzucony') + ' (' + a.reason + ')'));
          if (!m.atts.some((a) => a.match)) m.note = 'jest zalacznik, ale zaden plik nie pasuje do filtra';
        }
        render();
        await sleep(CFG.betweenThreadsMs);
      }
      location.hash = backHash;
      const E = S.emails;
      log.line('Sprawdzone: z pasujaca faktura ' + E.filter((m) => m.status === 'ok' && m.atts.some((a) => a.match)).length
        + ', brak zalacznika ' + E.filter((m) => m.status === 'brak').length
        + ', bledy ' + E.filter((m) => m.status === 'blad').length
        + '. Plikow zaznaczonych do druku: ' + chosenAtts().length + '.', 'ok');
    }

    // ----------------------------------------- krok 3: wczytaj zaznaczone pliki
    async function loadChosen() {
      const list = chosenAtts();
      if (!list.length) throw new Error('Zaden plik nie jest zaznaczony.');
      log.line('Wczytuje ' + list.length + ' zaznaczonych plikow (nic nie zapisuje na dysku)...');
      const files = [];
      let failed = 0;
      for (let i = 0; i < list.length; i++) {
        if (S.abort) { log.line('Przerwano wczytywanie.', 'err'); break; }
        const { m, a } = list[i];
        try {
          if (!a.bytes) {
            a.loadNote = 'wczytuje...';
            a.loadErr = false;
            render();
            const d = await downloadAttachment(a.url);
            const wantPdf = /pdf/i.test(a.mime) || isPdfName(a.name);
            if (wantPdf && !isPdf(d.bytes)) throw new Error('Gmail zwrocil strone zamiast pliku PDF');
            a.bytes = d.bytes;
            await sleep(200);
          }
          a.loadNote = 'wczytany, ' + kb(a.bytes.byteLength);
          a.loadErr = false;
          // raporty nazywaja sie prawie tak samo - dopisujemy date maila i adresata/nadawce
          let name = kind.value === 'raporty'
            ? pad2(i + 1) + '_' + slug([m.date, (m.from || '').split('@')[0], a.name].filter(Boolean).join(' '))
            : pad2(i + 1) + '_' + slug(a.name);
          if ((/pdf/i.test(a.mime) || isPdfName(a.name)) && !isPdfName(name)) name += '.pdf';
          files.push({ name, bytes: a.bytes });
        } catch (e) {
          failed++;
          a.loadNote = 'BLAD wczytania: ' + e.message;
          a.loadErr = true;
          log.line('BLAD ' + a.name + ' (' + (m.subject || '').slice(0, 40) + '): ' + e.message, 'err');
        }
        render();
      }
      log.line('Wczytano ' + files.length + ' z ' + list.length + (failed ? ', bledow: ' + failed + ' (opisane przy plikach w tabeli)' : '') + '.', failed ? 'err' : 'ok');
      return files;
    }

    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b || !el.contains(b)) return;
      e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'hide') { el.style.display = 'none'; return; }
      if (a === 'copy-log') {
        const txt = titleEl.textContent + ' v' + VERSION + '\n' + Array.from(logBox.children).map((c) => c.textContent).join('\n');
        copyText(txt).then((ok) => log.line(ok ? 'Log skopiowany - wklej go w wiadomosci.' : 'Nie udalo sie skopiowac - zaznacz tekst logu recznie.', ok ? 'ok' : 'err'));
        return;
      }
      if (a === 'debug-report') {
        const stan = S.emails.map((m, i) => (i + 1) + '. ' + m.id + ' | ' + m.status + (m.note ? ' (' + m.note + ')' : '') + ' | '
          + m.subject.slice(0, 60) + ' | pliki: ' + (m.atts.map((x) => x.name + (x.match ? '+' : '-') + (x.use ? '*' : '')
          + (x.loadErr ? ' BLAD:' + x.loadNote : '')).join(', ') || '-'));
        const txt = ['=== RAPORT DEBUGERA - ' + titleEl.textContent + ' v' + VERSION + ' - ' + new Date().toString() + ' ===',
          'Tampermonkey: ' + (typeof GM_info !== 'undefined' ? GM_info.version : '?') + ' | PDF: ' + (lib('PDFLib') ? 'OK' : 'BRAK')
            + ' | ZIP: ' + (lib('JSZip') ? 'OK' : 'BRAK'),
          'Strefa: ' + (Intl.DateTimeFormat().resolvedOptions().timeZone || '?') + ' | jezyk Gmaila: ' + (document.documentElement.lang || '?'),
          'Zapytanie: ' + S.query, 'Okres z filtrow: ' + describeRange(v(false)), 'Zapytanie awaryjne: ' + buildQuery(v(true)),
          'DOM teraz: ' + JSON.stringify(domSnapshot()),
          '', '--- STAN MAILI (' + S.emails.length + '; + pasuje, * zaznaczony) ---'].concat(stan,
          ['', '--- LOG OKNA ---'], Array.from(logBox.children).map((c) => c.textContent),
          ['', '--- CZARNA SKRZYNKA (' + TRACE.length + ' wpisow, najnowsze na dole) ---'], TRACE).map(mask).join('\n');
        copyText(txt).then((ok) => log.line(ok ? 'Raport debugera skopiowany (' + Math.round(txt.length / 1024) + ' kB) - wklej go w wiadomosci.'
          : 'Nie udalo sie skopiowac raportu.', ok ? 'ok' : 'err'));
        return;
      }
      if (a === 'stop') { S.abort = true; log.line('Przerywam...', 'err'); return; }
      if (S.busy) return;
      if (a === 'search') runBusy(() => doSearch(false));
      if (a === 'search-loose') runBusy(() => doSearch(true));
      if (a === 'all') {
        runBusy(async () => {
          await doSearch(false);
          if (S.abort || !S.emails.length) return;
          await doCheck(false);
          if (S.abort) return;
          // jedna automatyczna powtorka dla maili, ktore za pierwszym razem nie daly pliku
          if (S.emails.some((m) => m.use && needsRetry(m))) {
            log.line('Powtarzam sprawdzenie maili bez pliku albo z bledem...');
            await doCheck(true);
          }
          if (S.abort) return;
          const files = await loadChosen();
          if (files.length) openViewer(files, preset().title + ' - do druku ' + files.length + ' plikow z ' + S.emails.length + ' znalezionych maili', log, preset().base);
        });
      }
      if (a === 'check') runBusy(() => doCheck(false));
      if (a === 'retry') runBusy(() => doCheck(true));
      if (a === 'print') {
        runBusy(async () => {
          const files = await loadChosen();
          if (files.length) openViewer(files, preset().title + ' - do druku ' + files.length + ' plikow z ' + S.emails.length + ' znalezionych maili', log, preset().base);
        });
      }
      if (a === 'save') {
        runBusy(async () => {
          const files = await loadChosen();
          if (files.length) log.line(await saveFiles(files, fmt.value, preset().base), 'ok');
        });
      }
      if (a === 'only-match') { S.emails.forEach((m) => m.atts.forEach((x) => { const ev = evalMatch(x); x.match = ev.match; x.reason = ev.reason; x.use = ev.match; })); render(); }
      if (a === 'all-files') { S.emails.forEach((m) => m.atts.forEach((x) => { x.use = true; })); render(); }
      if (a === 'no-files') { S.emails.forEach((m) => m.atts.forEach((x) => { x.use = false; })); render(); }
      if (a === 'all-mails') { S.emails.forEach((m) => { m.use = true; }); render(); }
      if (a === 'no-date') { f.month.value = ''; f.d1.value = ''; f.d2.value = ''; log.line('Okres wyczyszczony - szukanie obejmie maile z dowolnej daty.'); }
      if (a === 'no-mails') { S.emails.forEach((m) => { m.use = false; }); render(); }
      if (a === 'diag') runBusy(() => diagnostics(log, v));
    });

    render();
    return el;
  }

  async function diagnostics(log, v) {
    log.line('--- diagnostyka, wersja ' + VERSION + (typeof GM_info !== 'undefined' ? ' / Tampermonkey ' + GM_info.version : '') + ' ---');
    log.line('PDF (pdf-lib): ' + (lib('PDFLib') ? 'OK' : 'BRAK') + ', ZIP (JSZip): ' + (lib('JSZip') ? 'OK' : 'BRAK')
      + ', GM_xmlhttpRequest: ' + (typeof GM_xmlhttpRequest === 'function' ? 'OK' : 'BRAK'));
    log.line('widok Gmaila: ' + location.hash.split('/')[0] + ', konto ' + ((location.pathname.match(/\/u\/(\d+)/) || [])[1] || '0'));
    log.line('wiersze listy (widoczne): ' + $$('tr.zA', mainArea()).filter(visible).length + ', z identyfikatorem maila: ' + threadRows().length
      + ', licznik Gmaila: ' + (gmailTotal() === null ? 'nie odczytano' : gmailTotal()));
    const atts = attachmentsInOpenThread();
    log.line('zalaczniki w otwartym mailu: ' + atts.length + (atts.length ? ' - ' + atts.slice(0, 4).map((a) => a.name + ' [' + a.src + ']').join(', ') : ''));
    if (atts.length) {
      try {
        const d = await downloadAttachment(atts[0].url);
        log.line('test wczytania pierwszego zalacznika: ' + kb(d.bytes.byteLength) + ', droga: ' + d.via + ', PDF: ' + (isPdf(d.bytes) ? 'tak' : 'nie'), 'ok');
      } catch (e) {
        log.line('test wczytania NIEUDANY: ' + e.message, 'err');
      }
    } else {
      log.line('Aby sprawdzic wczytywanie: zamknij okno, otworz jeden mail z faktura, wroc ikonka w rogu i kliknij Diagnostyka.');
    }
    log.line('zapytanie z obecnych filtrow: ' + buildQuery(v(false)));
    log.line('okres z obecnych filtrow: ' + describeRange(v(false)) + ' (strefa przegladarki: '
      + (Intl.DateTimeFormat().resolvedOptions().timeZone || '?') + ')');
    log.line('zapytanie awaryjne (szerzej): ' + buildQuery(v(true)));
  }

  // =========================================================================
  //  PRZYCISK W ROGU
  // =========================================================================
  function ui() {
    if ($('#' + P + '-fab') || !document.body) return;
    injectCss();
    const fab = h('button', { id: P + '-fab', type: 'button', title: 'Zalaczniki z Gmaila: faktury Booking.com, raporty rozliczen', 'aria-label': 'Zalaczniki z Gmaila: faktury Booking.com, raporty rozliczen' },
      svgIcon('M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48'));
    document.body.appendChild(fab);
    fab.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!center || !document.body.contains(center)) center = buildCenter();
      center.style.display = center.style.display === 'none' ? 'flex' : 'none';
    });
    console.log('[' + P + '] przycisk zalacznikow zaladowany, wersja ' + VERSION);
  }

  function tick() {
    try { ui(); } catch (e) { console.error('[' + P + '] blad budowy przycisku', e); }
  }
  setInterval(tick, 2000);
  tick();
})();
