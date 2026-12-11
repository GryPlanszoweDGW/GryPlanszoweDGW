ROZDZIELONA STRONA — INSTRUKCJA

Otwórz index.html przez serwer WWW (zalecane), nie zmieniaj nazw ani położenia plików.

css/       — style strony podzielone na osobne pliki w kolejności oryginału.
js/        — skrypty wydzielone z oryginalnego HTML i ładowane w tej samej kolejności.
index.html — główny dokument, który łączy style i skrypty.

Ważne:
- Zachowana została kolejność ładowania skryptów.
- Wszystkie gry mają już własny katalog w gry/ (patrz niżej). Kategorie „Państwa-Miasta” są teraz w gry/panstwa-miasta/panstwa-miasta.html.
- Zewnętrzne biblioteki Firebase pozostały podłączone tak jak w oryginale.


DODATKOWY PODZIAŁ GIER:
Każda gra osadzona wcześniej jako iframe srcdoc została wyodrębniona do katalogu gry/<nazwa>/<nazwa>.html. Główny projekt ładuje teraz te pliki z dysku przez iframe src. Możesz przesłać osobny plik HTML konkretnej gry do edycji. Współpraca z platformą (np. logowanie/statystyki) nadal korzysta z komunikacji z główną stroną, więc przy zmianach integracji może być potrzebny także odpowiedni plik wspólny JS.


STRUKTURA GIER (każda gra = osobny HTML + osobny CSS):
Każda gra w katalogu gry/<nazwa>/ ma teraz dwa pliki:
  <nazwa>.html — struktura i logika gry
  <nazwa>.css  — wygląd, motyw, kolory, czcionki gry (dawny blok <style>)
Aby zmienić wygląd jednej gry, edytuj tylko jej plik .css (np. gry/tabu/tabu.css).
Gra Prawdziwe życie ma dodatkowo plik .js.
Tukan jest teraz ładowany z gry/tukan/tukan.html (wcześniej z kopii zaszytej w core-platform.js),
dzięki czemu zmiany w tukan.html i tukan.css są od razu widoczne na stronie.


WSZYSTKIE 30 GIER SĄ TERAZ OSOBNYMI PLIKAMI:
Do dotychczasowych 22 dołączyło 8 gier, które wcześniej były wbudowane w core-platform.js,
categories-panstwa-miasta.js i game-kropki-kwadraty.js:
  gry/monopoly/             — Monopoly (piłkarskie + zwykłe): monopoly.html, monopoly.css, monopoly-classic.js
  gry/zgadywanie-literek/   — Zgadywanie literek
  gry/czolko/               — Czółko
  gry/panstwa-miasta/       — Państwa Miasta
  gry/statki/               — Statki
  gry/lamanie-kodu/         — Łamanie kodu
  gry/kim-jestem/           — Kim jestem?
  gry/uno/                  — UNO
UWAGA: dawny katalog gry/panstwa-miasta/ zawierał w rzeczywistości grę „Postaw na milion” —
zmieniono go na gry/postaw-na-milion/ (postaw-na-milion.html/.css), a nazwę panstwa-miasta
dostała prawdziwa gra Państwa Miasta. Plik js/categories-panstwa-miasta.js i js/monopoly-classic.js
zostały usunięte z js/ (ich zawartość jest teraz w katalogach gier).

Jak te gry łączą się z platformą:
- Każda gra czyta konto, bazę Firebase i statystyki przez window.parent.PLATFORM_BRIDGE
  (definicja na końcu js/games-glue.js). Na początku każdego pliku gry jest krótki blok
  „most do platformy”.
- Otwieranie/zamykanie gier: funkcje xxxOpen()/xxxExit() w js/games-glue.js.
- Gry udostępniają platformie funkcje: __show, __leave, __joinFromHub(kod), __setNick, __setCol, __inRoom.
- Gry otwiera się tylko przez index.html (samodzielnie, bez platformy, działają tryby lokalne;
  tryby online wymagają Firebase z index.html).


NOWOCZESNY HUB (css/modern-hub.css + js/modern-hub.js):
- Boczne menu (Gry, Rankingi, Serwery, Znajomi, Sklep), blok „Gra dnia”, losowanie, wyszukiwarka, „Ostatnio grane”, gry w rzędach kategorii.
- 4 motywy (Baśniowa noc, Leśna polana, Złoty zmierzch, Zimowa Baśń) – wybór zapisuje się w przeglądarce.
- To nakładka: logika gier, konta i Firebase bez zmian. Wszystkie id (#hub, #hubsubg, #hubp...) zostały.
- Jedyna zmiana w starym kodzie: js/core-platform.js, hubTab() – podświetlanie kafelka po data-n zamiast po kolejności.
- Kategorie gier zmienisz w tablicy CATS na górze js/modern-hub.js (numery jak w hubTab).
- Aby wrócić do starego wyglądu: usuń z index.html linię css/modern-hub.css i skrypt js/modern-hub.js.
- Menu „Konto” (prawy górny róg): avatar, portfel, osiągnięcia i „Ustawienia konta” w jednym rozwijanym panelu. Zmiany w starym kodzie: js/economy.js (bar) i js/core-platform.js (accAchPlace) – portfel i przycisk osiągnięć zawsze w pasku konta.
- Okna (komunikaty, Konto, Panel admina i jego podstrony, Osiągnięcia, Logi zmian, Kalendarz adwentowy) korzystają z tych samych zmiennych motywu (--mh-*, ustawiane na <html> i #hub), więc zmieniają się razem z wybranym motywem. Style okien: koniec css/modern-hub.css.
- Panel admina jest teraz w menu „Konto” (widoczny tylko dla administratora): js/core-platform.js, accBar(). Stary przycisk #msgAdminBtn w menu bocznym został usunięty.
- Rzędy gier mają strzałki ‹ › na krawędziach (tylko na komputerze, pojawiają się gdy jest co przewijać); na telefonie przewija się palcem. Kod: addCat() w js/modern-hub.js, style na końcu css/modern-hub.css.
- Statystyki (Rankingi → Statystyki): układ kart (filtry, podsumowanie z pierścieniem, siatka „Podział na gry / Z kim grasz / Ostatnie gry”). Znaczniki w stRender() (js/core-platform.js), style w ostatniej sekcji css/modern-hub.css.
- Czas gry (Rankingi → Czas gry): karty z paskami czasu i zakładki Moje/Znajomi w motywie (js/playtime.js + sekcja CZAS GRY w css/modern-hub.css).
