# Skrypty Tampermonkey - IdoBooking

## Gmail - faktury Booking.com i raporty rozliczeń

Masowe wyszukiwanie, druk i zapis załączników (faktury Booking.com, raporty rozliczeń rezerwacji IdoBooking) prosto z Gmaila.

### Instalacja (raz)

1. Zainstaluj w przeglądarce rozszerzenie **Tampermonkey**.
2. Kliknij: **[Zainstaluj skrypt](https://raw.githubusercontent.com/Cisek25/idobooking-skrypty/main/gmail-faktury.user.js)**
3. Tampermonkey pokaże ekran instalacji - kliknij **Zainstaluj** (albo **Aktualizuj**, jeśli była starsza wersja).
4. Odśwież Gmaila (F5). W prawym dolnym rogu pojawi się okrągła ikonka spinacza.

Aktualizacje przychodzą same - Tampermonkey sprawdza nową wersję automatycznie. Żeby wymusić od razu: ikona Tampermonkey > Panel > Narzędzia > „Sprawdź aktualizacje” (albo ponownie kliknij link z punktu 2).

### Gdy coś nie działa

W oknie skryptu kliknij **Raport debugera** - cały zapis działania skryptu trafia do schowka. Wklej go w wiadomości do wsparcia.

### Wariant awaryjny (bez przeglądarki)

`gmail-faktury-awaryjny.gs` - Google Apps Script: zapisuje załączniki do folderu na Dysku Google („Faktury z Gmaila”) i tworzy ZIP. Instrukcja na początku pliku.
