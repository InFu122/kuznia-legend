# Kuźnia Legend: instrukcja dla Claude

Ten plik czyta każdy nowy czat z Claude na starcie. Opisuje projekt, zasady pracy z Adamem i sprawy w toku.
Aktualizuj go, gdy zmienia się procedura albo sprawa w toku się zamyka.

**Repozytorium jest publiczne.** Nic tajnego nie trafia do tego pliku, do kodu, commitów ani opisów.

## Kto i jak

- Grę tworzy **Adam**. Odpowiadaj mu **po polsku**, zwięźle i konkretnie.
- Adam pracuje z telefonu i komputera, nie zawsze śledzi każdy krok. Na końcu pracy: krótko, co wyszło, i jeden następny krok.
- Gdy pracuje w kilku czatach, na początku sesji zrób `git pull`, a po zmianach dopisz tu, co się zmieniło.

## Projekt w skrócie

**Kuźnia Legend** (po angielsku **Legend Forge**): mobilne idle RPG w stylu Forge Master. Gracz wytapia rudy w kuźni,
dostaje przedmioty losowej rzadkości, walczy falami w krainach, rozwija kuźnię, Akademię (badania), umiejętności,
chowańce i wierzchowce, gra w lochach, na Arenie i w klanie (boss, wojna, Smocze Leże). Pixel art 2D, średniowieczne fantasy.

- **Rzadkości** (od najniższej): Zwykły, Niepospolity, Rzadki, Wyjątkowy, Epicki, Heroiczny, Legendarny, Pradawny, Mityczny, Boski.
- **Waluty:** złoto, Klejnoty (płatne i z gry), Kamienie (towarzysze), Księgi Wiedzy (badania), Zwoje zaklęć (umiejętności),
  Żetony Areny, Monety klanowe, Pieczęcie Legendy. Księgi i Zwoje **nigdy** nie są do kupienia za Klejnoty.
- **Wydania:** Google Play, test zamknięty, numeracja 1.0.x. Wersja na iPhone'a wstrzymana.
- **Języki:** polski (główny) i angielski. Kolejne (DE/ES/PT-BR/FR) w planach.

Pełny opis zasad i gospodarki: Claude Doc **„Kuźnia Legend: podsumowanie gry i gospodarki”** na koncie Adama
(znajdziesz go narzędziem do artefaktów, szukając po tytule, albo poproś Adama o link). Opis techniczny: `docs/ARCHITEKTURA.md`.

## Technika

- Vite + Preact + TypeScript (strict), testy Vitest. Android przez Capacitor 8 (`android/`, `capacitor.config.ts`).
- Serwer: Nakama 3.30 (TypeScript, `server/src/`) + PostgreSQL + nginx, w Dockerze na domowym serwerze Adama (CasaOS),
  publicznie przez Tailscale Funnel. Opis: `docs/SERWER.md`, `docs/TEST.md`.
- `src/engine/`: czysty silnik gry (bez DOM i bez `Date.now()`, czas i losowość przez `Ctx`). Ten sam kod liczy serwer.
- `src/data/`: liczby i definicje (`balance.ts` to stałe balansu `B`). `src/ui/`: interfejs, `src/ui/panels/`: ekrany.
- `src/save/`: zapis lokalny i połączenie z serwerem. `src/i18n/`: tłumaczenia.
- `src/art/scenes.ts`: sceny w pixel arcie rysowane w kodzie (krainy i lochy 160 × 96, pionowe tła kart `CARD_SCENES` 120 × 240).
  Tło całej karty: `<CardScene id="…" />` (`src/ui/Banner.tsx`) jako pierwsze dziecko karty z klasą `has-scene`.
- Google Play krok po kroku: `docs/GOOGLE_PLAY.md`. Opisy do sklepu i plan cen: `store/opis.md`, `store/opis-en.md`.

### Komendy

```bash
npm run typecheck          # gra i serwer
npx vitest run             # wszystkie testy (muszą przejść przed commitem)
npm run build:server       # moduł Nakamy
npm run balance -- 2880 1 casual   # symulator: 120 dni, gracz 3 × 1 h dziennie; wypisuje tempo krain, kuźni i rzadkości
```

Do jednorazowych analiz (np. tylko złoto albo tylko towarzysze) skopiuj `tools/balance-sim.ts` do `tools/_nazwa.tmp.ts`,
zmień, uruchom `npx tsx tools/_nazwa.tmp.ts 2880 1 casual` i usuń plik przed commitem.

### Ważne mechanizmy, o których łatwo zapomnieć

- **Zapis:** zmiana znaczenia pól zapisu wymaga podniesienia `SAVE_VERSION` i migracji w `migrate()` (`src/engine/state.ts`)
  oraz sprawdzenia w `server/src/validate.ts`.
- **Wytop i serwer:** serwer odtwarza każdy wytop z ziarna (`src/engine/verify.ts`). Zmiana zasad wytopu (szanse, przeskoki,
  rzadkości) wymaga podniesienia `JUMP_V` (`src/engine/formulas.ts`) i znacznika wersji w `server/src/save.ts` / `common.ts`
  (`meta.jvN`), żeby stare przedmioty sprawdzały się według starych zasad. Teraz obowiązuje **v9** (sufit rzadkości).
- **Kolejność wdrożenia:** przy zmianach silnika lub serwera najpierw serwer, potem instalacja nowej wersji aplikacji.
  Inaczej serwer odrzuci nowe przedmioty albo zapis.
- **Ceny w sklepie Google:** gra pokazuje `priceString` z Google Play i zapamiętuje ceny do restartu (`pricesCache`
  w `src/ui/billing.ts`). Play Console przy cenie domyślnej dolicza VAT i zaokrągla, więc cenę dla Polski poprawia się
  w wierszu „Polska”. Plan cen: `store/opis.md`.

## Zasady pracy

1. **Zmiany w wyglądzie najpierw jako prototyp.** Zbuduj grę, pokaż zrzuty (często „przed i po”) albo krótkie wideo.
   Commit i push **dopiero po słowie „Zatwierdzam”**. Drobne poprawki, o które Adam prosi wprost, można wysłać od razu.
2. **Teksty dla gracza:** nigdy długi myślnik „—” (test `tests/i18n.test.ts` to sprawdza dla angielskiego). Pisz krótko,
   dla gracza, bez nazw technicznych. Nazwy walut i zasobów z wielkiej litery (Klejnoty, Kamienie, Księgi, Zwoje).
3. **Tłumaczenia:** kluczem jest polski tekst. Każdy nowy tekst potrzebuje angielskiego odpowiednika dopisanego na końcu
   `src/i18n/en/extra.ts` (przed ostatnim `};`). Tekst JSX z wyrażeniami zamienia się w klucz z `{0}`, `{1}`…
   Braki pokazuje `npx vitest run tests/i18n.test.ts` albo `npx tsx tools/i18n-missing.ts`.
4. **Przed commitem:** `npm run typecheck`, `npx vitest run`, a przy zmianach serwera `npm run build:server`.
   Opis commita po polsku, konkretny (np. „Wytop v9: sufit rzadkości zależny od poziomu kuźni”).
5. **Dokument „Kuźnia Legend: podsumowanie gry i gospodarki”** aktualizuj przy każdej zmianie zasad lub liczb, które opisuje
   (waluty, źródła, wytop, lochy, sklepy, tempo). Zwykłe poprawki zapisuj wprost, zmień datę pod tytułem na dzień zmiany,
   nie ruszaj niedokończonych dopisków Adama. Same zmiany wyglądu pomijaj. W odpowiedzi napisz, co zmieniłeś w dokumencie.
6. **Balans:** większe zmiany liczb sprawdzaj symulatorem i podawaj wynik „przed → po” (tempo krain, kuźni, rzadkości).

## Prototypy (zrzuty i wideo)

Narzędzie: `tools/proto/proto.py` (Playwright, ekran telefonu 390 × 844). Zapis gracza w połowie gry: `tools/proto/stan-sredni.json`.

```bash
npx vite build --outDir /tmp/dist-loc
(cd /tmp/dist-loc && python3 -m http.server 4175 >/dev/null 2>&1 &)
python3 tools/proto/proto.py 4175 /tmp/zrzut.png bohater pets
```

```python
import sys; sys.path.insert(0, 'tools/proto')
from proto import stan, otworz, zakladka, menu, nagraj, sync_playwright
with sync_playwright() as p:
    b, ctx, pg = otworz(p, stan(gems=900, maxLand=10))   # pola stanu do nadpisania
    with nagraj(ctx, pg, '/tmp/film.mp4'):               # opcjonalnie wideo
        menu(pg, 'sklep')                                # albo zakladka(pg, 'bohater', 'eq')
    pg.screenshot(path='/tmp/po.png'); b.close()
```

- **Przed i po:** `git stash`, zbuduj do `/tmp/dist-before` (port 4177), `git stash pop`, zbuduj „po” (port 4175).
- **Ekrany z serwerem** (klan, ranking, arena, profile): zbuduj z `VITE_SERVER_URL=https://mock.kl VITE_SERVER_KEY=x`
  do `/tmp/dist-mock` (port 4176) i podaj `otworz(p, S, 4176, mock={'clan_info': {...}, 'ranking': lambda dane: {...}})`.
  Odpowiedzi RPC podglądaj w `server/src/*.ts`.
- Serwery HTTP z `/tmp` znikają między turami czatu: uruchom je ponownie.
- Zrzuty i wideo wysyłaj Adamowi plikiem, z jednym zdaniem, co pokazują.

## Wydanie nowej wersji (gdy Adam napisze „wydaję”)

1. Sprawdź, na którym commicie był ostatni AAB:
   `gh run list --workflow play.yml --limit 3 --json headSha,status,createdAt`.
2. Dopisz wpis **na początku** `src/data/changelog.ts`: nowe `id` (data), polski tekst i pole `en`. Wszystko, co gracz
   zauważy od ostatniego AAB, krótko i dla gracza.
3. **Sprawdź dokument „Kuźnia Legend: podsumowanie gry i gospodarki”**: przejdź wszystkie zmiany od ostatniego AAB
   (`git log <commit AAB>..HEAD`) i dopisz w dokumencie to, czego jeszcze w nim brakuje (zasady, liczby, waluty, źródła,
   sklepy, tempo; same zmiany wyglądu pomijasz). Zmień datę pod tytułem. Adamowi napisz, co dopisałeś, albo że nic nie brakowało.
4. Testy, commit, push.
5. Powiedz Adamowi: **najpierw wdrożenie serwera**, potem budowa AAB.
   Serwer: `cd ~/kuznia-legend && git pull && docker compose up -d --build`.
   AAB: GitHub Actions → „Google Play (AAB)” → pole wersji zostaw puste.
6. Daj teksty „Co nowego w tej wersji” do Play Console: osobno `<pl-PL>`, `<en-GB>`, `<en-US>`, każdy najwyżej 500 znaków.

## Bezpieczeństwo

- `.env` jest tylko na serwerze. Nie powtarzaj wartości haseł i kluczy (baza, klucze sesji, odświeżania, HTTP i konsoli
  Nakamy, hasło konsoli, hasło magazynu kluczy). `NAKAMA_SERVER_KEY` nie jest tajny.
- Klucz przesyłania Androida (plik `.jks`) i jego hasło są tajne. Base64 klucza wpisuje się tylko w sekretach GitHuba.
- Katalog `sekrety/` (m.in. plik konta usługi Google Play) nigdy nie trafia do repo ani do nikogo, także do Claude'a.
  Jest w `.gitignore` i `.dockerignore`.
- Sekretu klienta OAuth nie wysyła się ani nie wpisuje nigdzie. Link do zgłoszeń z kluczem HTTP nie jest dla nikogo, także dla Claude'a.
- Porty 7350, 7351 i 8080 nie są wystawiane bez HTTPS. Publicznie tylko Tailscale Funnel na 8080.
- Na serwerze dla graczy zawsze `TEST_SPEED=1`.
- Gdy Adam chce wkleić hasło w czacie, poproś, żeby tego nie robił. Jego e-mail i adres nie trafiają nigdzie.
- W materiałach promocyjnych bez prawdziwych nicków testerów.
- Zasady Google Play: żadnych nagród za oceny i żadnych próśb podpowiadających 5 gwiazdek.

## Sprawy w toku (stan na 18 grudnia 2026)

- **Ostatni AAB:** commit `8106ba2` (16 grudnia, wytop v9, wpis „Co nowego” `2026-12-16-b`).
- **Następne „Co nowego”** musi zawierać: tła scen za kartami Bohater (sala kowala z kominkiem), Rafinacja rud (huta), Ekwipunek (zbrojownia) i drzewkiem
  Nauki (osobna scena dla każdej gałęzi) oraz czytelniejszy kod przeniesienia (znaki w kafelkach, kreska wstawia się sama).
  Do tego samouczek: wytopy trafiają w puste miejsca na sprzęt (komplet bez powtórek) i w czasie walki w pierwszym lochu
  zamiast dłoni prośba o cierpliwość. Wyraźniejszy pasek Krainy · Lochy · Arena (ikony, złota ramka), czerwone kropki,
  gdy zostały klucze do lochów albo walki na Arenie, oraz samouczek Run po ich odblokowaniu.
  Nowe okno pokonania bossa (promienie, pieczęć „Pokonany!”, „Zwycięstwo!”, nagrody z odliczaniem, karta nowej krainy)
  i łup w lochu w worku na scenie. Szybszy start samouczka: złoto na ulepszenie kuźni od razu (+100 złota za „Kuj dalej”).
  **Nie pisać** w „Co nowego” ani w grze, że z kompletem 8 przedmiotów pierwszego bossa można wyzwać przed 10. etapem
  (decyzja Adama: gracze nie mają szukać skrótów; to działa tylko w samouczku, `bossEarly` w `combat.ts`).
  **To wydanie wymaga najpierw wdrożenia serwera** (sprawdzanie znacznika `ts` w `verify.ts`).
- **Wniosek o produkcję wysłany 16 grudnia 2026 o 22:14** (odpowiedzi po angielsku). Google odpowiada e-mailem, zwykle do 7 dni.
  Do decyzji testerów nie usuwać. Po zgodzie: strona w sklepie (zrzuty ekranu), kraje, potem pierwsze wydanie produkcyjne.
  Przy odmowie: pytanie „co zrobiłeś inaczej” w ponownym wniosku, test trwa dalej.
- **Ceny w Play Console:** Adam poprawia ceny w wierszu „Polska” według planu z `store/opis.md`.
- **Odłożone:** nowa mechanika Pieczęci Legendy (do wymyślenia później). Księgi i umiejętności zostają bez zmian (decyzja Adama).
