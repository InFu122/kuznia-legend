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
- **Samouczek, pierwszy boss:** z kompletem 8 przedmiotów przycisk bossa 1. krainy pojawia się przed 10. etapem (`bossEarly`
  w `combat.ts`). **Nigdzie o tym nie piszemy** (ani w grze, ani w „Co nowego”): gracze nie mają szukać skrótów (decyzja Adama).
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

## Sprawy w toku (stan na 19 grudnia 2026)

- **Wydanie 19 grudnia** (wpis „Co nowego” `2026-12-19`): Arena w Menu i dłuższa walka na pełnym ekranie, płatne odświeżanie
  rywali, nowa liga i Runy, animacja prezentu dnia, okno Skrzyni tygodnia klanu, kafelki Przygody, łatwiejszy loch sezonowy,
  mniej rudy w Sztolni, naprawiony powrót na front, a w tle sezony przepustki i kalendarz wydarzeń na rok (widoczne od 18.01.2027).
  **Wymaga najpierw wdrożenia serwera** (`PVP_HP`, `rf` na Arenie, nagrody przepustki, Klejnoty za duplikaty wydarzeń), potem AAB.
  AAB tej wersji zbudowany 19 grudnia z `e32e9d1`.
- **Wydanie 20 grudnia** (wpis „Co nowego” `2026-12-20`, przygotowane 19.12 wieczorem): walka w oknie, nowe zadania, ikonki Run,
  umiejętności na nowo (etap 1 i 2, prezent 3 Zwojów) i nowa zakładka Umiejętności. **Najpierw wdrożenie serwera** (pojedynki
  na Arenie i w wojnie klanów liczy serwer, a nowe umiejętności musi znać `validate.ts`), potem AAB. Następne „Co nowego”
  obejmuje wszystko po commicie tego wydania.
- **Po wydaniu 19 grudnia (do następnego „Co nowego”):** walka na Arenie i w wojnie klanów w oknie nad grą zamiast na całym
  ekranie (wariant A wybrany przez Adama): `DuelReplay` w `.dxw` (przyciemnione tło, ekran Areny pod spodem), układ zwarty
  `.dxf.cmp.win`, liczniki w jednym pasku `.dxf-stats4`, kronika 3 ostatnie wpisy. Tylko aplikacja, bez serwera.
- **Umiejętności na nowo (19.12, w repo, do następnego „Co nowego”; najpierw wdrożenie serwera):** Claude Doc
  „Kuźnia Legend: umiejętności na nowo (propozycja)” (decyzje i wynik symulatora). **Etap 1:** limit trafienia
  umiejętności `B.BOSS_SKILL_CAP` 25% zdrowia bossa i strażnika (`Enemy.cap`, `capHit` w `combat.ts`), trucizna i podpalenie
  `B.BOSS_DOT_CAP` 5%/s; w pojedynku `B.PVP_SKILL_CAP` 20%, `B.PVP_DOT_CAP` 4%/s; start po kolei (`SKILL_START_MS` 1,5/3/4,5 s);
  pojedynek bez przewagi atakującego (losowa kolejność stron w kroku, `act(..., last)`, remis według zdrowia).
  **Etap 2:** nowe wartości 15 umiejętności (po 3 na rzadkość, odnowienie 4–9 s), nowe: Rzut Sieci (`slow`), Podwójne Cięcie
  (`multi`), Znak Łowcy (`mark`), połączenia `burn` (Oddech), `xCrit` (Burza), `xDmg` (Krwawe, `skillSub`), próg leczenia `below`;
  ogłuszenie bossa `B.BOSS_STUN` 0,75; wzór Mocy (`skillFactor`) przeliczony dla nowych rodzajów, tarczy i leczenia.
  Prezent 3 Zwoje raz na gracza z odblokowanymi umiejętnościami: lista `gifts` w zapisie, `oneTimeGifts` (daje aplikacja,
  serwer tylko przechowuje). Arena: stany Spowolniony, Naznaczony, Podpalony w `DuelReplay`. Symulator: legendarne ok. 15%
  statystyk nad zwykłymi, Arena 7–10 s, tempo kampanii ok. 10% szybsze.
- **Nowa zakładka Umiejętności (wariant A zatwierdzony 19.12, do następnego „Co nowego”; tylko aplikacja):**
  `src/ui/panels/SkillsBook.tsx`: Zwoje w jednym wierszu (`.sk2-scroll`, przycisk `.btn-scroll` zostaje dla Idź i samouczka),
  założone jako trzy kafelki, kolekcja w pięciu rzędach według rzadkości (brakujące jako cienie), okno `kind: 'skill'`
  (`SkillInfoView`: opis, poziom, kopie, następny poziom, zamiana w wybranym slocie, Zdejmij). Procenty bez części dziesiętnych
  od 10% (`rv` w `skillText.ts`), znacznik wzmocnień „Wsparcie” zamiast „Wzmocnienie”.
- **Dostęp do produkcji przyznany 18 grudnia 2026.** Decyzja Adama: najpierw **wcześniejszy dostęp (Early access) tylko w Polsce**
  z otwartymi zaproszeniami, żeby dopracować grę i sprawdzić serwer z obcymi graczami; pełne wydanie produkcyjne później.
  Test otwarty pominięty (działa tylko w krajach z wersją produkcyjną). Testerów testu zamkniętego nie usuwać.
  **Ścieżka „Kuźnia Legend - wczesny dostęp PL” ustawiona 18 grudnia:** Polska, otwarte zaproszenia z limitem 1000 osób
  (minimum Google), wersja 1.0.39 (1043) wysłana do sprawdzenia. Zakupy są tu prawdziwe (za darmo tylko konta z „Testowania licencji”).
  **Tego samego dnia rozszerzone na 34 kraje:** Polska, cała UE, Norwegia, Szwajcaria, Wielka Brytania, USA, Kanada,
  Australia, Nowa Zelandia (serwer w Polsce, gra po polsku i angielsku; reszta świata później).
  Kolejne wersje: ten sam AAB dodawać na test zamknięty i do wczesnego dostępu. Rozszerzenie krajów albo pełne wydanie: decyzja Adama
  po obserwacji serwera i opinii.
- **Arena i ekrany (w wydaniu 19 grudnia):** Arena to kafelek w Menu (`NAV_OF.arena = 'menu'`),
  Przygoda ma dwa kafelki z obrazkiem (Krainy: tło i nazwa bieżącej krainy, Lochy: klucze na dziś, `dungKeysLeft`).
  Pojedynek: `PVP_HP = 3` w `src/engine/duel.ts` (walka ok. 11 s zamiast 3–4 s; liczy serwer, także bitwy wojny klanów),
  odtworzenie w tempie walki (`DuelReplay`: wejście VS, stany, paski umiejętności z odnowieniem, liczniki, kronika; w wersji 19.12
  na całym ekranie, po niej w oknie nad grą).
  Inni rywale: 3 darmowe odświeżenia dziennie, potem złoto (`arenaRefreshCost`, płaci gra), serwer liczy `rf` i pozwala na 30.
  Liga z odliczaniem do końca tygodnia, Runy w karcie `runy` (krąg poziomów, premie w trzech polach), prezent dnia otwiera się
  animacją (`RewardOpen`), Skrzynia tygodnia klanu pokazuje zwykłe okno nagród (`ClaimReveal`).
  Sztolnia: `sztolniaOre` 1 + połowa piętra w górę. Powrót na front po wycofaniu: `holdBack` w zapisie, `restoreHold`.
  Loch sezonowy: `EVENT.FRONT_GAP`, `BOSS_HP`, punkty 4 + piętro, kontrola zapisu liczy dawne punkty (`RUN_CHECK`).
- **Nowe zadania dzienne i tygodniowe (zatwierdzone 19.12, w repo, do następnego „Co nowego”):** Claude Doc
  „Kuźnia Legend: nowe zadania dzienne i tygodniowe (propozycja)”. 6 zadań dziennie, po jednym z części gry (`MISSION_PARTS`:
  Kuźnia, Krainy, Lochy, Arena, Klan, Rozwój; punkty `PART_PTS`, razem 100), 4 tygodniowe po 50 pkt. Każde zadanie daje od razu
  1 Księgę i 30 fal złota (tygodniowe 3 Księgi i 200 fal), punkty otwierają skrzynie paska (`DAY_BOXES` 20/40/60/80, `WEEK_BOXES`
  200/400/600, `dayBoxReward`, `weekBoxReward`, `claimBox`). Suma nagród jak dawniej; symulator (30 dni): tempo ok. 10% szybsze.
  Losowanie tylko wykonalnych zadań (`canDo` w `src/engine/missions.ts`), zastępstwa zamkniętych części (`fill`), „Nowość” w dniu
  odblokowania Areny, klanu, Run, chowańców (`introduce`, +10 pkt), wymiana raz dziennie (`rerollMission`), auto-odbiór po północy
  (`settle`), stare zapisy przechodzą w `ensureMissions` (`v: 2`, `upgrade` wypłaca dawne misje). Klan z serwera:
  `clanLife.missions` → `game.clanMissions` (wojna, smok, punkty Skrzyni tygodnia). Arena i akcje klanu liczy interfejs
  (`game.trackMission`). „Idź”: `src/ui/missionGuide.ts` (`GuideId` = źródło złota albo `m:<rodzaj>`, cele `data-go`, `data-ctab`,
  `data-cgroup`). Tylko aplikacja, bez serwera.
- **Plan na rok:** Claude Doc „Kuźnia Legend: plan przepustek i wydarzeń na rok” (Adam zatwierdził decyzje 18.12): kalendarz
  13 sezonów i 26 wydarzeń wraca co rok od 18.01.2027, 6 nowych wydarzeń w 1. roku, kosmetyki sezonów i wydarzeń wracają po roku,
  duplikat = 50 Klejnotów za pelerynę, 25 za ramkę. Silnik kalendarza jest w wydaniu 19 grudnia (wdrożyć przed 18.01.2027).
  **Sezony przepustki** (`src/data/seasons.ts`, `seasonDef`, `passLevelsFor`): od sezonu 4 nazwa, tło i kosmetyki z `SEASON_YEAR`;
  ramka sezonu na 20. darmowym, peleryna na 30. złotym, dawne kosmetyki przepustki jednorazowe (`once`), duplikat w `passItemsReward`.
  Sezon bez kosmetyków (dawne sezony 1–3) daje dawne nagrody. Zmiana nagród
  przepustki = **najpierw wdrożenie serwera** (serwer liczy nagrody przepustki).
  **Kalendarz wydarzeń** (`EVENT_YEAR`, `eventKindAt` w `src/data/events.ts`): do 17.01.2027 stara kolejność, od 18.01 26 wydarzeń
  w roku, 9 rodzajów (nowe: `wieza`, `smoki`, `wiosna`, `gwiazdy`, `zniwa`, `jarmark`; sceny `ev_<rodzaj>`, ikony w `eventIcon`).
  Duplikat kosmetyku ostatniego progu: `eventDupGems`, Klejnoty wpłaca serwer przy zapisie (`eventDupGemsOnSave`).
  **Kosmetyki gotowe dla całego roku** (8 partii, zatwierdzone 18.12): każdy z 13 sezonów ma ramkę i pelerynę (`SEASON_YEAR`),
  każde z 6 nowych wydarzeń pelerynę i ramkę na ostatnim progu (`skin`, `frame` w `EVENTS`). Nowe tła sezonów w `DUNGEON_SCENES`:
  `turniej`, `kupala`, `jesien`, `zaduszki`, `snieg`, `przesilenie` (reszta sezonów używa istniejących scen). Wydarzenie bez kosmetyków pokazuje „Najlepsze nagrody wydarzenia”.
  Generatory grafiki partii (peleryny z kształtu + paleta + wzór, ramki sezonu 40 × 40 w 4 klatkach) były w /tmp czatu;
  nowe peleryny: wzór tylko po lewej stronie płaszcza (x < 10), bo resztę zasłania bohater.
- **Karta sklepu odświeżona 18 grudnia:** opisy PL/EN bez długich myślników i z aktualnymi faktami, nowe zrzuty PL/EN
  (`store/`, `store/en/`, skrypty `tools/store/zrzuty/`). Przy dużych zmianach wyglądu zrób zrzuty od nowa (opis w `store/opis.md`).
- **Ceny w Play Console:** Adam poprawia ceny w wierszu „Polska” według planu z `store/opis.md`.
- **Odłożone:** nowa mechanika Pieczęci Legendy (do wymyślenia później). Księgi i umiejętności zostają bez zmian (decyzja Adama).
