# Serwer gry na Dockerze (CasaOS)

Serwer to trzy kontenery uruchamiane jednym poleceniem:

| Kontener | Co robi | Port |
| --- | --- | --- |
| `web` | gra w przeglądarce (nginx); przekazuje API Nakamy pod tym samym adresem | 8080 |
| `nakama` | serwer gry Nakama 3.30.0 z modułem Kuźni Legend (konta, zapis, wytop, Zbrojownia, arena, rankingi, klany, czat) | 7350 (API i czat), 7351 (konsola) |
| `postgres` | baza danych PostgreSQL 16 | tylko wewnątrz Dockera |

## Pierwsze uruchomienie

Potrzebujesz terminala na serwerze (SSH albo terminal w CasaOS). Docker i Docker Compose są w CasaOS od razu.

```bash
# 1. Pobierz projekt (jeśli nie ma gita: sudo apt install git)
git clone https://github.com/InFu122/kuznia-legend.git
cd kuznia-legend

# 2. Ustaw hasła i klucze — zmień wszystkie wartości, same litery i cyfry
cp .env.example .env
nano .env            # klucze możesz wygenerować: openssl rand -hex 16

# 3. Zbuduj i uruchom (pierwszy raz kilka minut)
docker compose up -d --build
docker compose ps    # wszystkie trzy kontenery powinny mieć status running / healthy
```

Potem:

- **gra:** `http://ADRES-SERWERA:8080` — na telefonie w tej samej sieci Wi-Fi też działa,
- **konsola Nakamy:** `http://ADRES-SERWERA:7351` — login `admin` i hasło z `.env`; widać tam konta, zapisy i rankingi.
  Nowa konsola (Nakama 3.30) przez zwykłe `http://` na adresie IP pokazuje białą stronę: działa tylko na `https://` albo `localhost`.
  Dlatego konsola jest udostępniona przez **Tailscale Serve, tylko w sieci Tailscale** (nie w internecie):
  `sudo tailscale serve --bg --https=8443 http://127.0.0.1:7351`, adres `https://adamserver.taild0a9c3.ts.net:8443`
  (z każdego urządzenia z aplikacją Tailscale). `tailscale serve status` musi pokazywać przy 8443 „tailnet only”,
  a „Funnel on” tylko przy grze (443 → 8080). **Nigdy `tailscale funnel` dla konsoli.** Wyłączenie: `sudo tailscale serve --https=8443 off`.

Adres serwera sprawdzisz w CasaOS albo poleceniem `hostname -I`.

Interfejs CasaOS („Zainstaluj aplikację niestandardową”) nie umie budować obrazów z kodu, dlatego pierwsze uruchomienie robimy w terminalu. Po nim kontenery widać też w panelu CasaOS.

## Sprawdzenie, czy serwer działa

Z dowolnego komputera z Node.js:

```bash
node tools/server-check.mjs http://ADRES-SERWERA:8080 TWÓJ_NAKAMA_SERVER_KEY
```

Skrypt loguje się kontem testowym i sprawdza czas serwera, zapis, ziarna wytopu i rankingi.

## Codzienna obsługa

```bash
git pull && docker compose up -d --build                  # aktualizacja gry i serwera
docker compose logs -f nakama                             # logi serwera
docker compose down                                       # wyłączenie (dane zostają)
```

`docker compose down -v` usuwa także bazę z kontami i zapisami — używaj tylko, gdy chcesz zacząć od zera.

### Kopie zapasowe bazy graczy

Usługa `kopia` robi kopię bazy (konta, zapisy, klany) do katalogu `kopie/` obok `docker-compose.yml`:
od razu po starcie serwera (np. po zaniku prądu) i potem codziennie o 4:00 czasu polskiego (3:00 UTC).
Zostaje 14 najnowszych kopii (liczba: `KOPIE_ILE` w `.env`), starsze znikają same.

```bash
ls -lh kopie/                                  # lista kopii
docker compose logs kopia                      # czy kopie się udają („kopia gotowa” albo „BŁĄD”)
```

Przywracanie bazy z kopii (gra na chwilę przestaje działać; postęp z czasu po kopii przepada):

```bash
docker compose stop nakama
docker compose exec -T postgres pg_restore -U nakama -d nakama --clean --if-exists < kopie/kuznia-2026-11-30_0300.dump
docker compose start nakama
```

Kopie leżą na tym samym dysku co baza — przed awarią dysku chroni dopiero kopia gdzie indziej. Co jakiś czas skopiuj
najnowszy plik z `kopie/` na pendrive albo do chmury (np. przez aplikację Pliki w CasaOS).

Jeśli port 8080 jest zajęty (np. przez inną aplikację CasaOS), zmień `WEB_PORT` w `.env` i uruchom `docker compose up -d` ponownie.

### Tempo testowe

Na czas testów serwer pozwala przyspieszyć grę: **Kodeks → Ustawienia → Tempo testowe ×1 / ×10 / ×50 / ×100** (walka, kuźnia, badania, wykluwanie i inne timery). Gdy tempo jest włączone, obok nazwy gry widać plakietkę „×10” itp. Limit ustawia zmienna `TEST_SPEED` w `.env` (bez niej: do ×100):

- `TEST_SPEED=100` — do ×100, `TEST_SPEED=10` — do ×10, `TEST_SPEED=1` — tempo testowe wyłączone.

W trybie testowym można też przestawić dzień wojny klanów i smoka (np. żeby sprawdzić sobotnią bitwę we wtorek). Adres otwierasz w przeglądarce albo `curl` z klucza `NAKAMA_HTTP_KEY` z `.env` (dni: 0 = poniedziałek … 6 = niedziela; `w` to numer tygodnia z odpowiedzi `war_state`, np. `w2965`):

```
curl -X POST "https://ADRES/v2/rpc/war_test_clock?http_key=KLUCZ&unwrap" -d '{"w":"w2965","d":5}'
curl -X POST "https://ADRES/v2/rpc/war_test_clock?http_key=KLUCZ&unwrap" -d '{"clear":true}'
```

Przy `TEST_SPEED=1` serwer odrzuca zmianę zegara.
- Po zmianie: `docker compose up -d` (w logach Nakamy: „tempo testowe: do ×100” albo „wyłączone”).

W trybie testowym serwer nie pilnuje tempa rozwoju kuźni. Po wyłączeniu pilnuje go od ostatniego zapisu, więc konta z testów grają dalej. Dzienne limity (arena, klan, klucze lochów) liczą się w prawdziwym czasie także przy przyspieszeniu. **Przed udostępnieniem gry innym graczom ustaw `TEST_SPEED=1`.**

## Jak gra korzysta z serwera

- Przy pierwszym uruchomieniu na urządzeniu gra zakłada konto sama (logowanie identyfikatorem urządzenia).
- Zapis trafia na serwer co 30 sekund i przy wyjściu z gry. Serwer sprawdza go i odrzuca niemożliwe wartości (np. poziom kuźni 99 albo przedmiot Boski z Miedzi) oraz kuźnię, która rośnie szybciej, niż pozwalają czasy ulepszeń.
- Gdy na serwerze jest nowszy zapis z innego urządzenia, gra bierze nowszy.
- Dzienne resety (klucze, misje, kalendarz) liczą się od zegara serwera, więc przestawianie zegara w telefonie nic nie daje.
- Rankingi (Moc, Wieża Wyzwań co tydzień, postęp, arena) liczy serwer z zapisu — gracz nie może wysłać sobie wyniku.
- Bez połączenia gra działa dalej i zapisuje lokalnie; co minutę próbuje połączyć się znowu.

### Nick

Każdy gracz ma na serwerze unikalny nick — „Adam”, „adam” i „Ádam” to ten sam nick. Przy pierwszym połączeniu gra zajmuje imię kowala, jeśli jest wolne; w przeciwnym razie (albo gdy to domyślny „Kowal”) serwer nadaje nick w stylu „Iskra_4821” i gra o tym informuje. Nick zmienisz w **Kodeks → Ustawienia** — raz na dobę, a wygenerowany nick od razu. Serwer odrzuca nicki zajęte, wulgarne i nazwy kowali-widm.

### Wytop

Wynik każdego wytopu losuje się z ziarna, które wydaje serwer (gra trzyma zapas na kilkaset wytopów, więc kuje bez czekania i także bez połączenia). Ten sam wytop zawsze daje ten sam przedmiot — wczytanie starszego zapisu nie pozwala wylosować go jeszcze raz. Serwer odtwarza wytop z ziarna i sprawdza każdy założony przedmiot.

Do rankingu Mocy i na arenę liczą się tylko przedmioty, których pochodzenie serwer potwierdził: wykute z ziarnem albo przedmioty dawnych kowali ze Zbrojowni. Przedmioty wykute przed tą aktualizacją działają w grze normalnie, ale do rankingu się nie liczą, dopóki ich nie wymienisz — wykuj nowe, a liczą się od razu. Kodeks pokazuje w karcie **Serwer gry**, ile założonych przedmiotów się nie liczy.

Z serwerem nie ma tempa testowego ×10.

### Grasz na telefonie i komputerze

1. Na urządzeniu, na którym masz postęp: **Kodeks → Konto → Pokaż kod**. Kod ma 8 znaków, działa 10 minut i tylko raz.
2. Na drugim urządzeniu: **Kodeks → Konto**, wpisz kod i potwierdź **Połącz z kontem z kodu**.

Od tej chwili oba urządzenia grają tym samym kowalem. Postęp z drugiego urządzenia (sprzed połączenia) zostaje zastąpiony, a jego konto znika z rankingów. Najlepiej grać na jednym urządzeniu naraz — przy równoczesnej grze na dwóch urządzeniach gra zachowa postęp tylko z jednego z nich.

### Zapomniana Zbrojownia (dawny Wielki Obieg)

Wielki Obieg (sprzedane przedmioty trafiające do innych graczy) jest usunięty. Serwer tworzy tylko przedmioty dawnych
kowali do skrzyń Zbrojowni i je podpisuje, żeby liczyły się do rankingów (RPC `obieg_sync` pod starą nazwą; przedmioty
wysyłane przez starsze wersje gry są ignorowane). Dawna pula w magazynie `obieg` nie jest już używana.

### Arena

Zakładka **Lochy → Arena** (po pokonaniu pierwszego bossa). Walczysz z kopiami bohaterów innych graczy z ich ostatniego zapisu; walkę liczy serwer, a gra ją odtwarza. 5 walk dziennie (nowe o północy czasu UTC), za wygraną ocena rośnie, za porażkę spada — także gdy ktoś zaatakuje ciebie. Gdy graczy jest mało, listę uzupełniają duchy areny (słabsza, równa i silniejsza kopia ciebie). Ranking areny jest w **Kodeks → Rankingi**.

**Ligi areny.** Pierwsza walka tygodnia (poniedziałek–niedziela, UTC — ten sam tydzień co wojna klanów) dopisuje cię do grupy 30 osób z twojej ligi: Brąz, Srebro, Złoto, Platyna, Diament III, II i I. Wygrana daje 20 pkt ligi z równym rywalem (od 10 do 30 zależnie od jego Mocy), porażka 3. Wolne miejsca w grupie zajmują duchy areny, których wynik rośnie przez tydzień. Po tygodniu najlepsza piątka awansuje, ostatnia piątka spada; tydzień rozlicza się przy pierwszym wejściu na arenę w nowym tygodniu. Sezon ligi trwa 28 dni (jak Przepustka Kowala): na koniec Klejnoty za najwyższą ligę sezonu (Srebro 20 … Diament I 300), a nowy sezon zaczyna się o jedną ligę niżej.

**Żetony Areny** (portfel serwera, klucz `tokens`): 5 za wygraną, 1 za porażkę i nagroda za miejsce w lidze na koniec tygodnia. **Sklep areny** (zakładka w oknie areny) sprzedaje za Żetony bilety na dodatkowe walki (3 dziennie), Księgi, Kamienie, Zwoje, Siodła, Rzadkie jaja i Pieczęcie Legendy, z dziennymi limitami.

### Profile graczy

Dotknięcie gracza w rankingu, na liście przeciwników areny, w tabeli ligi, na liście członków klanu albo „Profil” w menu wiadomości czatu otwiera jego profil: awatar w ramce, strój, tytuł kowala, klan, Moc, poziom kuźni, ligę i ocenę areny, Dziedzictwo oraz cały ekwipunek (dotknięcie przedmiotu pokazuje jego kartę) i statystyki bohatera. Statystyki liczy serwer z uznanych przedmiotów (jak na arenie). Własny profil: **Bohater → Podgląd bohatera** albo **Kodeks → Mój profil** (działa też bez serwera).

### Pierwsze kroki: samouczek i kłódki

- **Nowy gracz zaczyna od kuźni i walki.** Reszta otwiera się po kolei: Bohater (3. etap Spalonej Wioski), Zadania (2. poziom kuźni), Nauka i Sklep (3.), Auto-wytop (5.), Umiejętności (5. etap), Krainy, Lochy, Klan, Czat i Arena (po pierwszym bossie), Runy (10. poziom kuźni), Chowańce (po 4. krainie), Wierzchowce (po 8. krainie).
- Zablokowana zakładka albo przycisk ma **kłódkę**; dotknięcie pokazuje, co to za funkcja, kiedy się odblokuje i ile brakuje. Gdy funkcja się otworzy, gra ogłasza ją oknem, a „Pokaż” wskazuje ją palcem; zielona kropka znika po pierwszym otwarciu. Gracze, którzy już grali, nie dostają ogłoszeń za rzeczy, które znają.
- **Samouczek wskazuje palcem:** przyciemnia ekran wokół przycisku do naciśnięcia, animowana dłoń w niego stuka, a dymek mówi, co zrobić. Gdy przycisk jest na innej zakładce — wskazuje zakładkę; gdy gracz przewinie ekran — pokazuje przycisk ze strzałką. Podpowiedź można ukryć, a „Pokaż” w pasku samouczka przywraca ją.
- **Łup nad wrogiem:** po każdej pokonanej fali nad wrogiem na chwilę pojawia się, co wypadło (złoto, ruda — rzadka z nazwą i poświatą, domieszka, Księga, Zwój); po bossie także.

### Lochy po kolei

Lochy otwierają się stopniowo przez cztery akty: Skarbiec Złota po 1. bossie, loch sezonowy po 2., Głęboka Sztolnia po 3., Wieża Wyzwań od 6. poziomu kuźni, Ołtarze Żywiołów od 10., Leża Bossów po 5. bossie, Kopalnia Kryształów po 6., Labirynt Minotaura po 8., Zapomniana Zbrojownia po 10., Krypta Bohaterów po 11. bossie i pierwszym Zahartowanym przedmiocie. Gra ogłasza każdy nowy loch. Loch, w którym gracz już był, zostaje otwarty.

### Wydarzenia i lochy sezonowe

Co 2 tygodnie nowe wydarzenie (na zmianę: Festiwal Kuźni, Wielkie Łowy, Noc Upiorów) z własnymi punktami (Iskry, Trofea, Świece) i lochem sezonowym (Ognista Otchłań, Lodowa Grota, Nawiedzone Katakumby). Punkty za codzienną grę według wydarzenia (wytopy, wrogowie, klucze w lochach) — najwyżej 400 dziennie — i bez limitu za piętra lochu sezonowego (2 klucze dziennie, 10 pięter, na końcu boss i skrzynia). 12 progów nagród; nieodebrane trafiają do gracza same po końcu wydarzenia. Baner wydarzenia jest na górze zakładki **Lochy**. Punkty liczy gra; serwer w zapisie odrzuca więcej punktów, niż da się zdobyć w czasie wydarzenia.

### Wygląd: stroje i ramki

**Kodeks → Piętno Kowala → Wygląd**: 8 strojów bohatera (kolory i płaszcz) i 11 ramek awatara — wyłącznie ozdoby. Zdobywa się je w Przepustce Kowala (ramka na 10. poziomie złotej ścieżki, strój na 20. poziomie darmowej i na 30. złotej), za ostatni próg każdego wydarzenia (strój i ramka), za awanse w ligach areny (ramki lig, od Diamentu III strój Mistrza Areny), za miejsce klanu w pierwszej trójce sezonu wojen (ramka) i za Dziedzictwo (Złoty Kowal). Strój i ramkę widzą inni gracze w rankingach i na arenie.

### Klany

Zakładka **Klan** (po pokonaniu pierwszego bossa): wyszukiwanie, dołączanie, zakładanie klanu. Klan ma do 30 członków. Przywódca ustawia opis, tryb wstępu (otwarty, na prośbę, zamknięty), minimalną Moc i język, awansuje i degraduje (do 2 Zastępców i 5 Starszych) oraz może przekazać przywództwo. Zastępcy piszą ogłoszenia i wyrzucają, Starsi przyjmują prośby. Gdy Przywódca odchodzi, władzę przejmuje Zastępca, Starszy albo najdawniejszy członek; ostatni członek rozwiązuje klan.

### Życie klanu

W klanie zakładka **Klan** ma siedem części:

- **Wojna** — co tydzień klan walczy z klanem o podobnej Mocy (gdy takiego nie ma — z klanem-widmem). Poniedziałek: dobór i skład. Wtorek: każdy wytop to punkt. Środa: 5 pokonanych wrogów (także w nagrodach za nieobecność) to punkt. Czwartek: klucz w lochu 25 punktów, piętro Wieży 5. Piątek: atak na bossa klanowego 60 punktów. W te dni jedna osoba zdobywa najwyżej 300 punktów. Sobota: 3 ataki na obrońców wroga (pojedynki bohaterów jak na arenie). Niedziela: wynik, skrzynie dla wszystkich z punktami (zwycięzcy więcej, trzy najlepsze osoby w klanie — premia) i Doświadczenie klanu.
- **Sezon wojen i ranking klanów** — po każdej wojnie klan dostaje Puchary (wygrana 30, remis 15, porażka 5 i 1 za każde 1000 punktów klanu, do 20). Sezon trwa 28 dni, jak Przepustka Kowala i ligi areny. Po sezonie każdy, kto zdobył punkty w wojnie, dostaje Klejnoty i Monety według miejsca klanu, za który walczył (1. miejsce 150 Klejnotów i 800 Monet … pozostałe 15 i 100) — także gdy w międzyczasie zmienił klan. **Kodeks → Rankingi → Klany** pokazuje sezon wojen i Moc klanów (suma Mocy członków).
- **Smok** — Smocze Leże: co tydzień smok o czterech fazach, każda ze słabością na inny żywioł (przedmioty z tą domieszką: +10% obrażeń każdy, do +40%). 2 ataki dziennie. Przełamana faza daje skrzynię z rudą żywiołu na następną fazę, pokonany smok — wielką skrzynię ze Smoczą Stalą, Doświadczenie klanu i silniejszego smoka za tydzień.
- **Kuźnia** — Wspólna Kuźnia Klanu. 3 datki złota dziennie (koszt rośnie z postępem w kampanii, liczonym najwyżej 2 poziomy kuźni ponad twoją); każdy datek daje klanowi 10 Doświadczenia, a tobie 5 Monet klanowych. Pokonany boss klanowy też daje Doświadczenie. Klan ma 10 poziomów, każdy z premią dla wszystkich członków (złoto, obrażenia, zdrowie, ruda, czas ulepszeń kuźni, nagrody offline). Poziom klanu wpisuje do zapisu serwer.
- **Boss** — wspólny boss klanu. 3 ataki dziennie, obrażenia = twoja Moc w rankingu (±15%), za atak Monety i złoto (jak cała reszta złota w grze — według najdalszego etapu kampanii, ale najwyżej 2 poziomy kuźni ponad twoją; serwer liczy to w `goldStage`). Pokonany boss zostawia skrzynię każdemu, kto go atakował (pierwsze miejsce więcej i jajo), a następny jest silniejszy.
- **Pomoc** — prośba o pomoc przy ulepszeniu kuźni (każda pomoc −3% czasu, do 10 pomocy) i prośby o rudę (raz na 8 godzin). Pomoc i dary rudy dają Monety (10 nagradzanych dziennie). O pomoc poprosisz też w zakładce Kuźnia, w trakcie ulepszania.
- **Sklep** — towary za Monety klanowe z limitem tygodniowym (od poniedziałku); lepsze towary odblokowuje poziom klanu.

Dzienne limity i dni wojny liczą się od północy czasu UTC (w Polsce o 1:00 zimą, o 2:00 latem). Nagrody klanu (Monety, skrzynie, ruda od klanowiczów) czekają na serwerze, aż gra je odbierze i zapisze — żadna nie przepada ani nie przychodzi dwa razy.

### Nauka: gałąź Towarzysze

Czwarta gałąź Nauki (od 8. poziomu kuźni): Hodowca (do +100% szansy na jajo z bossów i lochów), Wylęgarnia (do −50% czasu wykluwania), Więź (do +20% siły chowańców i wierzchowców) i Stajnia (do −20% Kamieni na ich ulepszenia).

### Nauka: stopnie II i III i badania późnej gry

- **Stopnie badań:** na 40. poziomie kuźni otwiera się **II stopień**, na 100. — **III stopień**: istniejące badania dostają kolejne poziomy (Ostrze i Pancerz po +5 i +5, większość pozostałych po +3 i +3, Nocna zmiana +2 i +2 — do 10 h nagród offline). Wielkie miechy i Cech kowali zostają bez zmian, żeby kuźnia dalej rosła ok. roku, a Kupiec — bo złota w późnej grze i tak jest dość.
- **Nowe badania:** Mistrz run (od 30. poziomu kuźni, taniej run), Klucznik (od 45., +1 klucz dziennie do każdego lochu, na III stopniu +2), Złote gniazdo (od 60., szansa na lepsze jajo z bossa), Bogate złoża (od 70., więcej rzadkiej rudy z bossów krain), Zew Otchłani (od 110., więcej obrażeń wobec wrogów Otchłani).
- Późne poziomy kosztują więcej Ksiąg, część ceny ulepszenia kuźni w złocie i ok. doby–półtorej. Badań starcza mniej więcej na rok gry. Serwer pilnuje, żeby poziom badania nie przekraczał stopnia otwartego przez kuźnię.

### Osiągnięcia i Kolekcja Kowala

- **Osiągnięcia** — czwarta zakładka w oknie Zadań: 13 długich celów po kilka progów (np. wykuj 100 / 1000 / 10 000 przedmiotów), za każdy próg Księgi, Kamienie i złoto, wyżej także Zwoje i jaja.
- **Kolekcja Kowala** — karta w Kodeksie: każdy nowy model przedmiotu (rodzaj × ruda, razem 310) daje na zawsze +0,05% obrażeń i zdrowia. Po dotknięciu rudy widać, których modeli jeszcze brakuje.

### Rudy i Boskie przedmioty

- **10 rzadkości (zasady v6):** Zwykły, Niepospolity, Rzadki, **Wyjątkowy**, Epicki, **Heroiczny**, Legendarny, **Pradawny**, Mityczny, Boski. Nowe rzadkości siedzą pomiędzy dawnymi, więc siła przedmiotów rośnie mniejszymi krokami.
- **Ruda dojrzewa z kuźnią:** ruda nie ma już sztywnego minimum. Tuż po odblokowaniu daje mieszankę dwóch sąsiednich rzadkości (np. Żelazo na starcie pół na pół Zwykły i Niepospolity, Srebro na 5. poziomie ok. 50% Niepospolity), a z każdym poziomem kuźni wyniki przesuwają się w górę, aż do jakości docelowej rudy (Żelazo — Niepospolity od 6. poziomu, Srebro — Rzadki od 18., Mithril — Epicki od 40., Adamantyt i Obsydian — Legendarny od 70., Smocza Stal i Eteryt — Mityczny od 110.). Przeskok liczy się od wyniku bez przeskoku. W oknie „Jak działa wytop” można podejrzeć szanse na dowolnym poziomie kuźni.
- Przedmioty wykute wcześniej zostają bez zmian i dalej przechodzą kontrolę serwera (według zasad, z którymi powstały). **Najpierw zaktualizuj serwer**, potem aplikację — starsza aplikacja nie zna nowych rzadkości.

- *(zasady v4–v5, dawne wytopy)* **Nowa ruda wchodzi stopniowo:** Srebro (od 5. poziomu kuźni), Mithril (od 12.), Adamantyt (od 25.) i Smocza Stal (od 60.) tuż po odblokowaniu dają połowę wytopów o rzadkość niżej; z każdym poziomem kuźni mniej, a po 5 poziomach już zawsze pełne minimum. Kuźnia i karta ulepszenia pokazują, ile jeszcze zostało.

- **Nowe rudy:** Obsydian (od 40. poziomu kuźni, minimum Legendarny z lepszą jakością), Eteryt (od 85., minimum Mityczny) i bardzo rzadka **Boska Ruda** (od 120.; Gwiezdny Kruszec od 100.). Obsydian i Eteryt wypadają w aktach III i IV i da się je rafinować (Adamantyt → Obsydian → Smocza Stal → Eteryt → Gwiezdny Kruszec).
- **Boski tylko z przeskoku:** żadna ruda nie daje Boskiego na pewno. Gwiezdny Kruszec daje najmniej Mityczny i kilka % szansy na Boski, Boska Ruda — kilkanaście %. Gwarancja przeskoku i ruda unikalna nie prowadzą do Boskiego.
- **Skąd Boska Ruda:** bossowie krain aktu IV (rzadko), skrzynia bossa lochu sezonowego (5%), ostatni próg każdego wydarzenia i 30. poziom złotej ścieżki Przepustki. Nie wypada z fal, nie da się jej rafinować ani poprosić o nią klanu.
- **Boski przedmiot** ma własne imię, złotą ramkę i Boską aurę: +3% obrażeń i zdrowia całego bohatera za każdy założony. Serwer sam ogłasza nowy Boski przedmiot na czacie globalnym, a inni gracze widzą komunikat w grze.
- Boskie przedmioty wykute przed tą aktualizacją (np. z Gwiezdnego Kruszcu) zostają bez zmian i dalej liczą się do rankingów. **Najpierw zaktualizuj serwer**, potem aplikację.

### Runy i przekuwanie

- **Runy slotów** (zakładka Bohater, od 10. poziomu kuźni): każdy slot ma runę do 30. poziomu, +1% głównej statystyki założonego tam przedmiotu za poziom. Runa zostaje przy zmianie przedmiotu i w nowym pokoleniu. Kosztuje złoto i rudę: poziomy 1–5 Miedź, 6–10 Żelazo, 11–15 Srebro, 16–20 Mithril, 21–25 Adamantyt, 26–30 Smocza Stal — tu przydaje się nadmiar starych rud. Gdy danej rudy brakuje, gra płaci tą samą liczbą sztuk następnej lepszej rudy. Przycisk „i” przy runach wyjaśnia wszystko krok po kroku (tak samo przy chowańcach i wierzchowcach).
- **Przekuwanie** (okno założonego przedmiotu, od 15. poziomu kuźni): jedna statystyka dodatkowa losowana od nowa za rudę przedmiotu i złoto; potem wybierasz starą albo nową wersję. Z serwerem losuje i podpisuje serwer, więc przedmiot dalej liczy się do rankingów.

### Kuźnia do 200. poziomu i Otchłań

- **Gra jest długoterminowa:** kuźnia rośnie do 200. poziomu (mniej więcej rok gry). Pierwsze 20 poziomów mija w kilka dni, dalej każdy poziom to od półtora do prawie trzech dni. Rudy otwierają się stopniowo: Srebro 5., Mithril 12., Adamantyt 25., Obsydian 40., Smocza Stal 60., Eteryt 85., Gwiezdny Kruszec 100., Boska Ruda 120. poziom — najlepszy sprzęt to cel na wiele miesięcy, a nie na 40 dni.
- **Kampania** (16 krain) kończy się mniej więcej przy kuźni 120. Potem **Otchłań**: kręgi bez końca — znane krainy w mroczniejszej wersji, coraz silniejsi wrogowie i bossowie „z Otchłani”, rudy z końca gry; gdy kuźnia osiągnie 200. poziom, każdy kolejny krąg jest jeszcze trudniejszy. Ranking Postępu liczy także kręgi Otchłani.
- **Dziedzictwa (nowego pokolenia) już nie ma.** Kto je przeszedł, zachowuje na zawsze Gwiazdy Mistrza i Pamiątkę Rodu (karta w zakładce Bohater). Strój „Złoty Kowal” jest teraz za 100. poziom kuźni.
- Okno „i” przy poziomie kuźni pokazuje kamienie milowe (co otwiera który poziom i ile jeszcze czasu), najbliższe ulepszenia i jak skrócić czekanie.
- Gracze testowi z kuźnią powyżej 12. poziomu mogą stracić dostęp do części rud do czasu, aż kuźnia dogoni nowe progi — wykute przedmioty zostają i dalej liczą się do rankingów.

### Sklep i Przepustka Kowala

Przycisk z Klejnotem na górze ekranu (obok czatu i zadań) otwiera **Sklep** z trzema zakładkami:

- **Sklep** — darmowy prezent dnia, nagrody za reklamy (×2 ruda albo ×2 złoto na godzinę, 5 Klejnotów raz dziennie), towary za Klejnoty z dziennym limitem (złoto, ruda, Księgi, Kamienie, Zwój, Siodło, jajo, komplet kluczy) i przyspieszenia (dokończenie ulepszenia kuźni albo badania: 1 Klejnot za każdą minutę).
- **Przepustka** — sezon 28 dni, 30 poziomów. Punkty za wytopy, wrogów, bossów, klucze w lochach i piętra Wieży (najwyżej 1500 dziennie). Darmowa ścieżka dla wszystkich, złota za 500 Klejnotów.
- **Klejnoty** — pakiety. Dopóki serwer ma tryb testowy (`TEST_SPEED` większe niż 1), pakiety są bez płatności — do sprawdzenia sklepu. Przy `TEST_SPEED=1` zakup testowy jest wyłączony: w aplikacji z Google Play płaci się przez Google Play, a w przeglądarce pakietów nie ma.

Na polu walki co kilka minut pojawia się ikonka rudy albo złota z „×2” — po obejrzeniu reklamy (w aplikacji na Androida prawdziwa reklama AdMob z nagrodą, w przeglądarce reklama testowa — 5 sekund) przez godzinę wpada dwa razy więcej rudy albo złota, także w nagrodach za nieobecność. Klejnoty trzyma serwer, więc nie znikają przy „Nowej grze”.

Płatności w Google Play: gra wysyła token zakupu do serwera (`iap_google`), serwer sprawdza go u Google kluczem konta usługi z pliku `sekrety/google-play.json` (obok `docker-compose.yml`, poza repozytorium), wydaje pakiet raz na zakup (zakup zgłoszony przez inne konto odrzuca) i dopiero wtedy gra „zużywa” zakup w Google Play. Przerwany zakup gra dokańcza przy następnym uruchomieniu. Konfiguracja krok po kroku: [GOOGLE_PLAY.md](GOOGLE_PLAY.md).

### Usuwanie konta

Gracz usuwa konto w **Kodeks → Konto → Usuń konto…** (wpisuje USUŃ). Serwer (`account_delete`) usuwa wiadomości gracza z czatu, wypisuje go z klanu (przywództwo przechodzi na kolejnego członka, pusty klan znika), zwalnia nick, kasuje kod przeniesienia, miejsce w lidze, wpisy w rankingach i zgłoszenia uwag, a potem konto Nakamy z zapisem, portfelem i całym magazynem. Gra zapomina identyfikator urządzenia i startuje od zera na nowym koncie. Prośbę e-mailem obsługuje `account_delete_admin` (z kluczem `NAKAMA_HTTP_KEY`, opis w GOOGLE_PLAY.md). Strony `polityka-prywatnosci.html` i `usun-konto.html` buduje obraz `web` z szablonów w `deploy/strony/` (dane z `.env`: `OWNER_NAME`, `CONTACT_EMAIL`).


**Ikonki obok pola walki:** ×2 ruda i ×2 złoto za reklamę (godzina, kolejne reklamy przedłużają; zielona ikonka z minutami, gdy trwa) i Przepustka Kowala (poziom, czerwona kropka przy nagrodach). W oknie areny +1 walka za reklamę (2 dziennie). Limity reklam liczy serwer (`ad_reward`).
### Czat

Przycisk **Czat** na górze ekranu: kanał globalny i kanał klanu. Na globalnym piszesz od 5. poziomu kuźni (wcześniej tylko w klanie). Tryb wolny: 3 sekundy między wiadomościami na globalnym, 1 sekunda w klanie. Serwer zamienia wulgaryzmy na gwiazdki. Wiadomość innego gracza możesz wyciszyć (tylko na swoim urządzeniu) albo zgłosić. Gdy wykujesz przedmiot Mityczny lub Boski, na czacie klanu pojawia się jego karta, a przyciskiem pod przedmiotem możesz pochwalić się na czacie globalnym (raz na 10 minut). Nowy Boski przedmiot serwer ogłasza na czacie globalnym sam (raz na przedmiot).

Czat używa WebSocketu pod tym samym adresem co gra (`/ws` — nginx przekazuje go do Nakamy), więc nie trzeba otwierać nowych portów.

### Moderacja (konsola Nakamy, `http://ADRES-SERWERA:7351`)

- **Zgłoszenia:** Storage → kolekcja `reports` — kto zgłosił, czyja wiadomość i jej treść.
- **Blokada czatu:** Storage → kolekcja `chat`, klucz `bans` (serwer tworzy go przy starcie). Wpisz w wartości `{"ID-GRACZA": czas_końca_w_ms}` — np. `{"3f1c…": 4102444800000}` blokuje na zawsze, `{}` zdejmuje wszystkie blokady. ID gracza jest w zgłoszeniu (`sender`) i w zakładce Accounts.

## Gdy coś nie działa

| Objaw | Przyczyna | Co zrobić |
| --- | --- | --- |
| `nakama` ciągle się restartuje, w logach `password authentication failed for user "nakama"` | `POSTGRES_PASSWORD` zmienione w `.env` po pierwszym uruchomieniu — baza pamięta stare hasło | `docker compose exec postgres psql -U nakama -d nakama -c "ALTER USER nakama PASSWORD '$(grep '^POSTGRES_PASSWORD=' .env \| cut -d= -f2)';"` a potem `docker compose restart nakama` |
| `nakama` ciągle się restartuje, w logach `Encryption key and refresh token encryption cannot match` | `NAKAMA_SESSION_KEY` i `NAKAMA_REFRESH_KEY` mają tę samą wartość | wygeneruj różne klucze: `for k in NAKAMA_SESSION_KEY NAKAMA_REFRESH_KEY NAKAMA_HTTP_KEY NAKAMA_CONSOLE_KEY; do sed -i "s/^$k=.*/$k=$(openssl rand -hex 16)/" .env; done` a potem `docker compose up -d` |
| W grze „Brak serwera”, w Kodeksie „serwer odrzucił klucz gry” | `NAKAMA_SERVER_KEY` zmieniony bez przebudowania gry | `docker compose up -d --build` |
| W Kodeksie „błąd serwera 502” | gra działa, ale Nakama nie wstała | `docker compose logs nakama` — przyczyna jest w ostatnich liniach |
| „Serwer odrzucił zapis: kuźnia rośnie szybciej, niż pozwalają czasy ulepszeń” | kuźnia urosła szybciej niż w normalnej grze (np. przestawiony zegar w telefonie bez połączenia) | nic nie rób — gra zapisuje lokalnie, a serwer przyjmie zapis, gdy upłynie tyle czasu, ile trwają ulepszenia |
| „Czat: brak połączenia”, a gra zapisuje na serwerze | nginx nie przekazuje WebSocketu | sprawdź, czy kontener `web` jest z tej wersji (`docker compose up -d --build`); przy własnym reverse proxy włącz przekazywanie WebSocketów dla `/ws` |
| Pomoc klanu nie skróciła ulepszenia | gra odświeża klan co 3 minuty | otwórz zakładkę Klan — odświeża się od razu |
| Moc w rankingu niższa niż w grze | część założonych przedmiotów powstała przed aktualizacją 3b albo bez ziaren serwera | wykuj nowe przedmioty — liczą się od razu |

Przyczynę braku połączenia gra pokazuje w zakładce Kodeks, w karcie **Serwer gry**.

## Bezpieczeństwo

- Nie wystawiaj portów 7350, 7351 i 8080 do internetu bez HTTPS (przekierowaniem portów w routerze). Publiczny adres z HTTPS daje Tailscale Funnel — patrz [TEST.md](TEST.md); na zewnątrz widać wtedy tylko grę (8080), a konsola i baza zostają w domu.
- Przed udostępnieniem gry innym graczom wyłącz tempo testowe: `TEST_SPEED=1` w `.env`.
- `NAKAMA_SERVER_KEY` jest wbudowany w grę — to normalne w Nakamie. Tajne są pozostałe klucze i hasła z `.env`; plik `.env` nie trafia do repozytorium.

## Praca nad serwerem bez Dockera

```bash
npm run build:server      # moduł → server/build/index.js
# Nakama uruchomiona z --runtime.path server/build --config server/nakama.yml
VITE_SERVER_URL=/ npm run dev   # gra łączy się z Nakamą przez proxy Vite (domyślnie 127.0.0.1:7350)
```
