/*
 * AWARYJNIE: faktury Booking.com / raporty rozliczen IdoBooking z Gmaila na Dysk Google
 * (bez Tampermonkey i bez klikania po Gmailu - dziala po stronie Google, przez GmailApp)
 *
 * Kiedy uzywac: gdy skrypt Tampermonkey (SKRYPT-2-gmail-booking) nic nie znajduje,
 * gubi maile albo nie otwiera zalacznikow. Ten skrypt nie zalezy od wygladu Gmaila.
 *
 * JAK URUCHOMIC (raz, ok. 3 minuty):
 *  1. Wejdz na https://script.google.com (na koncie, na ktore przychodza faktury) -> Nowy projekt.
 *  2. Usun przykladowy kod, wklej caly ten plik, zapisz (Ctrl+S).
 *  3. Ustawienia projektu (ikona kola zebatego) -> Strefa czasowa: (GMT+01:00) Warszawa.
 *  4. U gory wybierz funkcje "sprawdz" i kliknij Uruchom. Za pierwszym razem Google zapyta
 *     o zgode na dostep do Gmaila i Dysku - zatwierdz (to Twoj wlasny skrypt).
 *     W "Dzienniku wykonywania" zobaczysz, ile maili pasuje - nic sie jeszcze nie zapisuje.
 *  5. Wybierz funkcje "pobierzFaktury" i kliknij Uruchom. Pliki trafia do folderu na Dysku
 *     "Faktury z Gmaila / ..." plus jeden ZIP ze wszystkimi. Link do folderu jest w dzienniku.
 *  6. Druk: otworz folder, zaznacz pliki -> Pobierz (Dysk sam spakuje) albo otwieraj po kolei
 *     i drukuj Ctrl+P.
 *
 * Co zmieniasz: tylko blok USTAWIENIA ponizej.
 */

// ============================== USTAWIENIA ==============================
var USTAWIENIA = {
  // 'booking' = faktury Booking.com, 'raporty' = raporty rozliczen rezerwacji z IdoBooking
  RODZAJ: 'booking',

  // Miesiac, ktorego dotyczy faktura, w formacie 'RRRR-MM' (np. '2026-10').
  // Puste '' = poprzedni miesiac. Dla Booking.com mail przychodzi miesiac pozniej -
  // skrypt sam to uwzglednia. Dla raportow = miesiac wyslania maila.
  MIESIAC: '',

  // Albo dokladne daty przyjscia maila 'RRRR-MM-DD' (gdy oba pola wypelnione, MIESIAC jest pomijany)
  OD: '',
  DO: '',

  // Poszerzenie okresu o tyle dni z obu stron (0, 3, 7...)
  ZAPAS_DNI: 0,

  // Ile rozmow maksymalnie przejrzec
  LIMIT: 300,
};
// ========================================================================

var RODZAJE = {
  booking: {
    nazwa: 'Faktury Booking.com',
    zapytanie: 'has:attachment from:(booking.com) (invoice OR faktura OR filename:invoice OR filename:faktura)',
    szerzej: 'from:(booking.com)',
    plik: ['invoice', 'faktura'],
    przesuniecie: 1,
  },
  raporty: {
    nazwa: 'Raporty rozliczen IdoBooking',
    // Gmail nie odmienia polskich slow - stad formy z ogonkami i bez; KSeF = maile z dopiskiem o KSeF
    zapytanie: 'has:attachment ("raport rozliczenia" OR "raportu rozliczenia" OR "raport rozliczeń" OR "raportu rozliczeń"'
      + ' OR "raport rozliczen" OR "rozliczenie rezerwacji" OR "rozliczenia rezerwacji" OR KSeF'
      + ' OR filename:IdoBookingReport OR filename:raport)',
    szerzej: '(raport OR rozliczenia OR rozliczenie OR rozliczeń OR rozliczen OR KSeF OR IdoBookingReport)',
    plik: ['idobookingreport', 'raport', 'rozlicz'],
    przesuniecie: 0,
  },
};

function dwa_(n) { return (n < 10 ? '0' : '') + n; }
function dzien_(d) { return d.getFullYear() + '-' + dwa_(d.getMonth() + 1) + '-' + dwa_(d.getDate()); }

// okres przyjscia maila [poczatek, koniec) w strefie czasowej projektu
function okres_() {
  var U = USTAWIENIA;
  var R = RODZAJE[U.RODZAJ];
  if (!R) throw new Error('Nieznany RODZAJ: ' + U.RODZAJ + ' (dozwolone: booking, raporty)');
  var start;
  var koniec;
  if (U.OD && U.DO) {
    var a = U.OD.split('-').map(Number);
    var b = U.DO.split('-').map(Number);
    start = new Date(a[0], a[1] - 1, a[2]);
    koniec = new Date(b[0], b[1] - 1, b[2] + 1);
  } else {
    var y;
    var m;
    if (U.MIESIAC) {
      var p = U.MIESIAC.split('-').map(Number);
      y = p[0];
      m = p[1];
    } else {
      var t = new Date();
      var prev = new Date(t.getFullYear(), t.getMonth() - 1, 1);
      y = prev.getFullYear();
      m = prev.getMonth() + 1;
    }
    start = new Date(y, m - 1 + R.przesuniecie, 1);
    koniec = new Date(y, m + R.przesuniecie, 1);
  }
  var z = Number(U.ZAPAS_DNI) || 0;
  start.setDate(start.getDate() - z);
  koniec.setDate(koniec.getDate() + z);
  return { start: start, koniec: koniec, R: R };
}

// sekundy od 1970 - jednoznaczne, niezalezne od strefy czasowej Gmaila
function zapytanie_(baza, o) {
  return baza + ' after:' + (Math.floor(o.start.getTime() / 1000) - 1) + ' before:' + Math.floor(o.koniec.getTime() / 1000);
}

function szukaj_(q) {
  var wynik = [];
  for (var s = 0; s < USTAWIENIA.LIMIT; s += 100) {
    var partia = GmailApp.search(q, s, Math.min(100, USTAWIENIA.LIMIT - s));
    wynik = wynik.concat(partia);
    if (partia.length < 100) break;
  }
  return wynik;
}

// zbiera pasujace zalaczniki z KAZDEJ wiadomosci w rozmowie, ale tylko z wiadomosci z okresu
// (Gmail sklada kolejne faktury o tym samym temacie w jedna rozmowe)
function zbierz_(o) {
  var q = zapytanie_(o.R.zapytanie, o);
  var watki = szukaj_(q);
  var pliki = [];
  var bezPliku = [];
  var widziane = {};
  watki.forEach(function (w) {
    w.getMessages().forEach(function (msg) {
      var d = msg.getDate();
      if (d < o.start || d >= o.koniec) return;
      var znalezione = 0;
      msg.getAttachments({ includeInlineImages: false }).forEach(function (att) {
        var nazwa = att.getName() || 'zalacznik';
        var niska = nazwa.toLowerCase();
        var jestPdf = /\.pdf$/i.test(nazwa) || /pdf/i.test(att.getContentType());
        var pasuje = o.R.plik.some(function (x) { return niska.indexOf(x) >= 0; });
        if (!jestPdf || !pasuje) return;
        var klucz = nazwa + '|' + att.getSize();
        if (widziane[klucz]) return;
        widziane[klucz] = true;
        znalezione++;
        pliki.push({ att: att, nazwa: nazwa, data: d, od: msg.getFrom(), temat: msg.getSubject() });
      });
      if (!znalezione) bezPliku.push(dzien_(d) + ' | ' + msg.getSubject());
    });
  });
  return { q: q, watki: watki.length, pliki: pliki, bezPliku: bezPliku };
}

function opisOkresu_(o) {
  return dzien_(o.start) + ' - ' + dzien_(new Date(o.koniec.getTime() - 1)) + ' (strefa projektu: ' + Session.getScriptTimeZone() + ')';
}

/** KROK 1: tylko sprawdza i opisuje w dzienniku - niczego nie zapisuje */
function sprawdz() {
  var o = okres_();
  Logger.log(o.R.nazwa + ', maile z okresu: ' + opisOkresu_(o));
  var z = zbierz_(o);
  Logger.log('Zapytanie: ' + z.q);
  Logger.log('Rozmow pasujacych: ' + z.watki + ', plikow do pobrania: ' + z.pliki.length);
  z.pliki.forEach(function (p, i) { Logger.log((i + 1) + '. ' + dzien_(p.data) + ' | ' + p.nazwa + ' | ' + p.temat); });
  if (z.bezPliku.length) {
    Logger.log('Wiadomosci z okresu BEZ pasujacego PDF (' + z.bezPliku.length + '):');
    z.bezPliku.forEach(function (x) { Logger.log('  - ' + x); });
  }
  if (!z.pliki.length) {
    var q2 = zapytanie_(o.R.szerzej, o);
    var w2 = szukaj_(q2);
    Logger.log('Nic nie pasuje. Szersze szukanie (' + q2 + '): rozmow ' + w2.length + '.');
    w2.slice(0, 20).forEach(function (w) {
      var msg = w.getMessages()[0];
      Logger.log('  - ' + dzien_(msg.getDate()) + ' | ' + msg.getSubject() + ' | zalacznikow: ' + msg.getAttachments({ includeInlineImages: false }).length);
    });
    Logger.log('Jesli tu widac faktury, a wyzej nie - przyslij ten dziennik, poprawie filtr. '
      + 'Mozesz tez ustawic ZAPAS_DNI: 7 albo podac OD i DO.');
  }
}

/** KROK 2: zapisuje pasujace PDF-y do folderu na Dysku + jeden ZIP */
function pobierzFaktury() {
  var o = okres_();
  var z = zbierz_(o);
  Logger.log(o.R.nazwa + ', maile z okresu: ' + opisOkresu_(o) + '. Plikow: ' + z.pliki.length);
  if (!z.pliki.length) { Logger.log('Brak plikow - uruchom najpierw "sprawdz".'); return; }

  var glowny = folder_(DriveApp.getRootFolder(), 'Faktury z Gmaila');
  var nazwaFolderu = o.R.nazwa + ' ' + dzien_(o.start) + ' do ' + dzien_(new Date(o.koniec.getTime() - 1));
  var cel = folder_(glowny, nazwaFolderu);

  var istniejace = {};
  var it = cel.getFiles();
  while (it.hasNext()) { var f = it.next(); istniejace[f.getName()] = true; }

  var bloby = [];
  z.pliki.forEach(function (p, i) {
    var przedrostek = dwa_(i + 1) + '_' + dzien_(p.data) + '_';
    var nazwa = przedrostek + p.nazwa.replace(/[\\/:*?"<>|]/g, '_');
    var blob = p.att.copyBlob().setName(nazwa);
    bloby.push(blob);
    if (istniejace[nazwa]) { Logger.log('juz jest: ' + nazwa); return; }
    cel.createFile(blob);
    Logger.log('zapisano: ' + nazwa);
  });

  var zipNazwa = nazwaFolderu.replace(/\s+/g, '_') + '.zip';
  if (!istniejace[zipNazwa]) cel.createFile(Utilities.zip(bloby, zipNazwa));
  Logger.log('GOTOWE. Folder: ' + cel.getUrl());
}

function folder_(rodzic, nazwa) {
  var it = rodzic.getFoldersByName(nazwa);
  return it.hasNext() ? it.next() : rodzic.createFolder(nazwa);
}
