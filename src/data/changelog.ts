// Dziennik zmian („Co nowego”): po aktualizacji gra pokazuje najnowszy wpis, dopóki gracz nie zaznaczy
// „Nie pokazuj ponownie” (wtedy zapisuje opts.logSeen = id wpisu). Wszystkie wpisy są też w Kodeksie.
//
// PRZED KAŻDYM WYDANIEM (AAB do Google Play): dopisz NOWY wpis NA POCZĄTKU listy, z nowym `id`, także po angielsku (`en`).
// Bez nowego wpisu gracze po aktualizacji nie zobaczą okna (ostatni wpis już widzieli).
// Piszemy dla gracza: krótko, konkretnie, bez nazw technicznych.

export interface LogEntry {
  /** Niepowtarzalny identyfikator wpisu (np. data wydania). */
  id: string;
  /** Data do wyświetlenia. */
  date: string;
  add?: string[];
  change?: string[];
  fix?: string[];
  remove?: string[];
  /** Ten sam wpis po angielsku. Gracz po angielsku widzi tylko wpisy, które go mają (od wersji z językiem angielskim). */
  en?: { date: string; add?: string[]; change?: string[]; fix?: string[]; remove?: string[] };
}

export const CHANGELOG: LogEntry[] = [
  {
    id: '2026-12-20',
    date: '20 grudnia 2026',
    add: [
      'Trzy nowe umiejętności: Rzut Sieci (wróg atakuje wolniej), Podwójne Cięcie (dwa ciosy, każdy może być krytyczny) i Znak Łowcy (wróg otrzymuje więcej obrażeń ze wszystkich źródeł).',
      'Prezent: 3 Zwoje zaklęć na wypróbowanie nowych umiejętności (dla graczy, którzy mają już umiejętności).',
      'Nowe zadania dzienne: po jednym z każdej części gry. Każde daje od razu Księgę i złoto, a punkty aktywności otwierają skrzynie na pasku dnia i tygodnia.',
      'Przycisk Idź przy zadaniu prowadzi tam, gdzie je wykonasz. Jedno zadanie dziennie możesz wymienić na inne.',
    ],
    change: [
      'Umiejętności na nowo: działają kilka razy w każdej walce i ruszają po kolei (slot 1, 2, 3). Legendarne są najmocniejsze, ale nie pokonują bossa ani rywala jednym uderzeniem.',
      'Nowa zakładka Umiejętności: założone w jednym rzędzie, kolekcja według rzadkości (widać też brakujące) i okno umiejętności z zamianą slotu jednym dotknięciem.',
      'Na Arenie nie ma już przewagi atakującego: ciosy obu stron z tej samej chwili liczą się jednocześnie.',
      'Walka na Arenie i w wojnie klanów pokazuje się w oknie nad grą. Nowe stany w walce: Spowolniony, Naznaczony i Podpalony.',
      'Ogłuszenie trwa na bossie krócej niż na zwykłym wrogu.',
      'Spokojniejsze ikonki miejsc w Runach.',
    ],
    fix: [
      'Okno Zadań otwiera się już bez błędu u graczy w klanie.',
    ],
    en: {
      date: '20 December 2026',
      add: [
        'Three new skills: Net Throw (the enemy attacks slower), Double Slash (two blows, each can crit) and Hunter\'s Mark (the enemy takes more damage from every source).',
        'Gift: 3 Spell Scrolls to try the new skills (for players who already have skills).',
        'New daily tasks: one from each part of the game. Each gives a Tome and gold right away, and activity points open chests on the daily and weekly bars.',
        'The Go button next to a task takes you where you can do it. You can swap one task for another once a day.',
      ],
      change: [
        'Skills reworked: they trigger several times in every fight and start one after another (slot 1, 2, 3). Legendary skills are the strongest, but no longer defeat a boss or a rival in one hit.',
        'New Skills tab: equipped skills in one row, a collection by rarity (missing ones shown too) and a skill window that swaps slots with one tap.',
        'No more attacker advantage in the Arena: blows from both sides at the same moment count at the same time.',
        'Arena and clan war fights now play in a window over the game. New fight states: Slowed, Marked and Burning.',
        'Stuns last shorter on bosses than on regular enemies.',
        'Calmer slot icons in Runes.',
      ],
      fix: [
        'The Tasks window opens without an error for players in a clan.',
      ],
    },
  },
  {
    id: '2026-12-19',
    date: '19 grudnia 2026',
    add: [
      'Walka na Arenie na całym ekranie: trwa dłużej, a w trakcie widać umiejętności z odnowieniem, stany bohaterów, liczniki i przebieg walki.',
      'Liga Areny pokazuje, ile zostało do końca tygodnia i jaką nagrodę daje Twoja strefa.',
      'Prezent dnia w Sklepie otwiera się z animacją.',
    ],
    change: [
      'Arena ma własny kafelek w Menu, a Przygoda dwa kafelki z obrazkiem: Krainy i Lochy.',
      'Walki na Arenie i w wojnie klanów trwają dłużej, więc umiejętności mają czas zadziałać.',
      'Inni rywale na Arenie: 3 razy dziennie za darmo, potem za złoto.',
      'Nowy wygląd Run: krąg poziomów i premie w jednym pasku.',
      'Skrzynia tygodnia klanu pokazuje nagrody w zwykłym oknie nagród.',
      'Loch sezonowy jest łatwiejszy: piętra zaczynają się dalej przed frontem, a boss ma mniej Zdrowia. Zwój ze skrzyni bossa dostajesz za pierwsze zwycięstwo w wydarzeniu.',
      'Sztolnia daje mniej rudy na piętro.',
    ],
    fix: [
      'Bohater wraca na front po wycofaniu się do poprzedniej krainy, także po ponownym uruchomieniu gry.',
    ],
    en: {
      date: 'December 19, 2026',
      add: [
        'Full-screen Arena fights: they last longer, and you can see skills with cooldowns, hero states, live stats and the fight log.',
        'The Arena league shows how long until the week ends and what reward your zone gives.',
        'The Daily Gift in the Shop opens with an animation.',
      ],
      change: [
        'The Arena has its own tile in the Menu, and Adventure has two picture tiles: Realms and Dungeons.',
        'Arena and clan war fights last longer, so skills have time to work.',
        'New rivals in the Arena: free 3 times a day, then for gold.',
        'New Runes look: a ring of levels and all bonuses in one strip.',
        'The clan Weekly Chest shows rewards in the usual rewards window.',
        'The Seasonal Dungeon is easier: floors start further behind your front and the boss has less Health. The Spell Scroll from the boss chest comes with your first win in each event.',
        'The Shaft gives less ore per floor.',
      ],
      fix: [
        'Your hero returns to the front after falling back to the previous land, also after restarting the game.',
      ],
    },
  },
  {
    id: '2026-12-18',
    date: '18 grudnia 2026',
    add: [
      'Nowe okno po pokonaniu bossa krainy: pieczęć „Pokonany!”, nagrody odliczane po kolei i karta nowej krainy.',
      'W lochu łup widać w worku na scenie, z dużymi liczbami.',
      'Czerwone kropki w Przygodzie: zostały klucze do lochów albo walki na Arenie.',
      'Krótki samouczek Run po ich odblokowaniu.',
      'Nowe tła w pixel arcie: sala kowala w karcie Bohatera, zbrojownia za Ekwipunkiem, huta za Rafinacją rud i osobna scena dla każdej gałęzi Nauki.',
    ],
    change: [
      'Wyraźniejszy pasek Krainy · Lochy · Arena, z ikonami.',
      'Kod przeniesienia jest czytelniejszy, a kreska przy wpisywaniu wstawia się sama.',
      'Szybszy początek gry: w samouczku każdy nowy przedmiot trafia w puste miejsce na sprzęt, a złota na pierwsze ulepszenie kuźni wystarcza od razu.',
      'Pierwszy loch: w czasie walki samouczek prosi o cierpliwość, a ekran sam przewija się do walki.',
    ],
    en: {
      date: 'December 18, 2026',
      add: [
        'A new window after beating a land boss: a "Defeated!" stamp, rewards counting up one by one and a card for the new land.',
        'In dungeons your loot shows in a bag on the battlefield, with big numbers.',
        'Red dots in Adventure: dungeon keys or Arena fights left.',
        'A short Runes tutorial once they unlock.',
        'New pixel art backgrounds: the smithy hall on the Hero card, the armory behind Gear, the smelter behind Ore refining and a scene for each Research branch.',
      ],
      change: [
        'A clearer Realms · Dungeons · Arena bar, with icons.',
        'The transfer code is easier to read, and the dash is added for you while typing.',
        'A faster start: in the tutorial every new item fills an empty gear slot, and you have enough gold for the first forge upgrade right away.',
        'First dungeon: during the fight the tutorial asks you to wait, and the screen scrolls to the fight by itself.',
      ],
    },
  },
  {
    id: '2026-12-16-b',
    date: '16 grudnia 2026',
    add: [
      'Nowe nagłówki w Sklepie: Kram Kupca pokazuje, za ile przyjdzie nowy towar, a Kryształowa Grota, ile masz Klejnotów.',
      'Okno potwierdzenia przed zakupem złotej ścieżki przepustki: widzisz nagrody, ile odbierzesz od razu, ile Klejnotów wraca i kiedy kończy się sezon.',
    ],
    change: [
      'Sufit rzadkości: im wyższy poziom kuźni, tym rzadsze przedmioty może wykuć. Epicki od 10. poziomu kuźni, Heroiczny od 20., Legendarny od 32., Pradawny od 45., Mityczny od 60., Boski od 81. W kuźni widzisz, jaka rzadkość będzie następna i od którego poziomu.',
      'Masz już Legendarny przedmiot przed 32. poziomem kuźni? Zostaje u ciebie, a kolejne wypadną od 32. poziomu.',
      'Smocze Turnie: wrogowie są trochę słabsi.',
    ],
    en: {
      date: 'December 16, 2026',
      add: [
        'New Shop headers: the Merchant\'s Stall shows when new stock arrives, and the Crystal Grotto shows how many Gems you have.',
        'A confirmation window before buying the pass Golden track: see the rewards, how many you claim right away, how many Gems come back and when the season ends.',
      ],
      change: [
        'Rarity ceiling: the higher your forge level, the rarer the items it can make. Epic from forge level 10, Heroic from 20, Legendary from 32, Ancient from 45, Mythic from 60, Divine from 81. The forge shows the next rarity and its level.',
        'Already have a Legendary item below forge level 32? You keep it, and the next ones drop from level 32.',
        'Dragon Crags: enemies are a bit weaker.',
      ],
    },
  },
  {
    id: '2026-12-16',
    date: '16 grudnia 2026',
    add: [
      'Okno potwierdzenia przy zakupach za Klejnoty, w sklepie Areny i w sklepie klanowym: widzisz, co dostajesz, szanse przy towarach losowych, limit i ile waluty zostanie.',
    ],
    change: [
      'Podgląd bohatera: bohater na tle krainy, Moc, Kuźnia i najdalsza kraina w dużych kafelkach, przedmioty w kolorach rzadkości, a karta przedmiotu rozwija się pod nim.',
      'Ranking, Arena i liga: strzałka przy graczu podpowiada, że po dotknięciu zobaczysz jego bohatera.',
      'Wygląd: dotknięcie rzeczy, której nie masz, od razu otwiera okno zakupu z podglądem, a dotknięcie twojej od razu ją zakłada.',
      'Szanse wytopu zmieniają się z poziomem kuźni płynnie. Dawniej np. Mithril między 22. a 23. poziomem nagle tracił szansę na Epicki, a potem powoli ją odzyskiwał.',
      'Start gry: czarny ekran zamiast logo na szarym tle, a zaraz po nim ekran ładowania.',
    ],
    en: {
      date: 'December 16, 2026',
      add: [
        'A confirmation window for purchases with Gems, in the Arena shop and in the clan shop: see what you get, the odds for random goods, the limit and how much currency is left.',
      ],
      change: [
        'Hero preview: your hero against the land, Power, Forge and the farthest land in big tiles, items in rarity colors, and the item card opens right below it.',
        'Rankings, Arena and League: an arrow next to a player shows that a tap opens their hero.',
        'Look: tapping something you don\'t own opens the purchase window with a preview right away, and tapping yours puts it on.',
        'Smelting odds change smoothly with the forge level. Before, e.g. Mithril between level 22 and 23 suddenly lost its Epic chance and then slowly regained it.',
        'Game start: a black screen instead of the logo on grey, then the loading screen right away.',
      ],
    },
  },
  {
    id: '2026-12-15',
    date: '15 grudnia 2026',
    add: [
      'Sklep za Kamienie w zakładkach Chowaniec i Wierzchowiec: jaja i siodła, aż po Legendarne, raz na dzień albo raz w tygodniu. Kamienie wydasz na poziomy albo na nowych towarzyszy.',
      'Wibracje w rytm otwierania: zwoje, jaja, siodła, skrzynie i nagrody stukają w telefon, tym mocniej, im rzadszy łup. Wyłączysz je w Kodeksie (Wibracje).',
    ],
    change: [
      'Złoto: Skarbiec daje trochę mniej, za to pierwsze pokonanie bossa, Wieża, Arena, przepustka i wydarzenia dają wyraźnie więcej. Każda aktywność pomaga w ulepszaniu kuźni.',
      'Przygoda: krainy widać od razu pod walką, a pozostałe akty są zwinięte.',
      'Klan: zamiast 7 małych zakładek są 4 większe (Klan, Walki, Kuźnia, Sklep). Walki i Kuźnia mają drugą linię, a liczba na zakładce mówi, ile czeka w środku.',
      'Skrzynie zadań i osiągnięcia otwierają się w oknie z nagrodami.',
      'Zbieranie sił przed trudną krainą: duży pasek tylko na początku gry, potem krótka informacja.',
    ],
    fix: [
      'Po wejściu do gry z powiadomienia okno aktualizacji pojawia się od razu na starcie, a nie w trakcie gry.',
      'Opis Kamieni w sklepie: podnoszą poziomy towarzyszy, a nie gwiazdki.',
    ],
    remove: [
      'Kafelki i opis farmienia w Przygodzie (przepustka jest zawsze w Menu), „i” przy złocie i licznik Pieczęci Legendy w Ekwipunku.',
    ],
    en: {
      date: 'December 15, 2026',
      add: [
        'Stone Shop in the Pet and Mount tabs: eggs and saddles, up to Legendary, once a day or once a week. Spend Stones on levels or on new companions.',
        'Vibration in rhythm with openings: scrolls, eggs, saddles, chests and rewards tap your phone, harder for rarer loot. Turn it off in the Codex (Vibration).',
      ],
      change: [
        'Gold: the Gold Vault gives a bit less, while first boss kills, the Tower, the Arena, the Pass and events give clearly more. Every activity helps you upgrade the forge.',
        'Adventure: lands are visible right under the battle, and the other acts are folded.',
        'Clan: 4 bigger tabs instead of 7 small ones (Clan, Fights, Forge, Shop). Fights and Forge have a second row, and the number on a tab shows how much is waiting inside.',
        'Quest chests and achievements open in a reward window.',
        'Regrouping before a hard land: the big bar only early in the game, then a short message.',
      ],
      fix: [
        'After opening the game from a notification, the update window now shows right at start, not in the middle of play.',
        'Stones description in the shop: they raise companion levels, not stars.',
      ],
      remove: [
        'Tiles and the farming tip in Adventure (the Pass is always in the Menu), the "i" next to gold and the Legend Seal counter in Gear.',
      ],
    },
  },
  {
    id: '2026-12-13',
    date: '13 grudnia 2026',
    add: [
      'Nowy samouczek „Ścieżka kowala”: krok po kroku, bez zasypywania nowymi funkcjami. Na końcu ceremonia „Jesteś kowalem!” z nagrodą.',
      'Okno „Skąd wziąć złoto?”: dotknij złota u góry ekranu albo przycisku pod ulepszeniem, gdy brakuje złota. Widać w nim, ile dają Skarbiec, prezent dnia, zadania i inne źródła, a „Pokaż” prowadzi prosto na miejsce. Złotą passę obejrzysz od razu w tym oknie.',
      'Prezent na powrót: po 3 dniach przerwy czekają złoto, ruda, Księgi Wiedzy i Zwoje.',
      'Polecany klan: gdy klan się odblokuje, gra podpowie aktywny klan, do którego dołączysz jednym dotknięciem.',
    ],
    change: [
      'Nowe okno „Witaj z powrotem”: łupy za nieobecność, wydarzenia i limit nagród offline w jednym miejscu.',
      'Odbiór nagrody dziennej ma animację, a 7. dzień pokazuje też złoto. Kalendarz pokazuje nagrody na kolejne dni.',
      'Gdy kraina jest za trudna, bohater zatrzymuje się etap niżej i zbiera siły, zamiast ginąć w kółko. „Spróbuj teraz” wraca od razu.',
      'Przypomnienia w telefonie o nagrodzie dnia i o prezencie na powrót (gdy masz włączone powiadomienia).',
    ],
    en: {
      date: 'December 13, 2026',
      add: [
        'New tutorial, Smith\'s Path: step by step, without a flood of new features. It ends with the "You are a smith now!" ceremony and a reward.',
        '"Where to get gold?" window: tap your gold at the top of the screen, or the button under an upgrade when you are short of gold. It shows how much the Gold Vault, the Daily Gift, quests and other sources give, and "Show" takes you straight there. You can watch the Golden Streak ad right in this window.',
        'Welcome-back gift: after a 3-day break, gold, ore, Tomes of Knowledge and Scrolls are waiting for you.',
        'Suggested clan: once clans unlock, the game suggests an active clan you can join with one tap.',
      ],
      change: [
        'New welcome-back window: offline loot, events and the offline reward limit in one place.',
        'Claiming the daily reward is animated, and day 7 now shows gold too. The calendar shows rewards for the coming days.',
        'When a land is too hard, the hero stops a stage lower and regroups instead of dying over and over. "Try now" goes back right away.',
        'Phone reminders for the daily reward and the welcome-back gift (if notifications are on).',
      ],
    },
  },
  {
    id: '2026-12-11',
    date: '11 grudnia 2026',
    add: [
      'Peleryny zamiast strojów: animowane, falują na wietrze i widać je w walce. Jeśli miałeś strój, masz teraz pasującą pelerynę.',
      'Nowe peleryny w nagrodach wydarzeń: Płaszcz Feniksa (Festiwal Kuźni) i Płaszcz Widma (Noc Upiorów). W sklepie w zakładce Wygląd: Płaszcz Królewski, Gwiezdny, Lodowy i Płaszcz Zorzy.',
      'Nowe ramki awatara (Smocza, Burzowa, Gwiaździsta) i style nicku (Runiczny, Królewski z koroną).',
      'Animacja losowania: jajo pęka i wyskakuje chowaniec, a z otwartej bramy stajni wychodzi wierzchowiec.',
      'Samouczek pokazuje, jak dokończyć ulepszenie kuźni od razu. Pierwsze przyspieszenie jest za darmo, a za ulepszenie kuźni dostajesz 10 Klejnotów.',
    ],
    change: [
      'Wyklute jajo czeka w Inkubatorze na przycisk Odbierz.',
      'Panel Bohatera pokazuje Twój awatar z ramką i nick w wybranym stylu. Dotknij awatara, żeby zmienić wygląd.',
      'Akademia ma nowe tło: biblioteka nocą.',
      'Po pewnym czasie gry pojawi się prośba o opinię w Google Play. Możesz ją zawsze pominąć.',
    ],
    fix: [
      'Kupiona ramka i styl nicku od razu się zakładają.',
      'Przycisk przyspieszenia nie odsyła już do Sklepu, zanim się on odblokuje.',
    ],
    en: {
      date: 'December 11, 2026',
      add: [
        'Capes replace outfits: animated, flowing in the wind and visible in battle. If you had an outfit, you now have a matching cape.',
        'New capes as event rewards: Phoenix Cloak (Forge Festival) and Wraith Cloak (Night of Wraiths). In the Look tab of the shop: Royal, Starry, Frost and Aurora Cloaks.',
        'New avatar frames (Dragon, Storm, Starry) and name styles (Runic, Royal with a crown).',
        'Draw animations: the egg cracks and a pet pops out, and a mount walks out of the opening stable gate.',
        'The tutorial shows how to finish a forge upgrade instantly. Your first speed-up is free, and the forge upgrade step gives 10 Gems.',
      ],
      change: [
        'A hatched egg waits in the Incubator for you to tap Claim.',
        'The Hero panel shows your framed avatar and styled name. Tap the avatar to change your look.',
        'The Academy has a new background: a library at night.',
        'After some playtime you will be asked for a review on Google Play. You can always skip it.',
      ],
      fix: [
        'A bought frame or name style is put on right away.',
        'The speed-up button no longer sends you to the Shop before it unlocks.',
      ],
    },
  },
  {
    id: '2026-12-10',
    date: '10 grudnia 2026',
    add: [
      'Nowa zakładka Wygląd w sklepie: animowane ramki awatara (Płomienna, Runiczny Krąg, Królewska) i style nicku (Złoty Połysk, Żar, Szron, Zorza) za Klejnoty. Przed zakupem przymierzysz je na sobie.',
      'Ramkę i styl nicku widzą inni gracze w rankingach, na arenie, w klanie, w wojnie klanów i na czacie. Na czacie przy wiadomościach widać awatary.',
      'Okno Wygląd ma nową sekcję: Styl nicku.',
    ],
    change: [
      'Muzyka gra od razu po włączeniu gry.',
      'Akademia: trwające badanie ma duże miejsce nad kolejką.',
      'Przepustka: czytelniejsze nagrody z kilkoma przedmiotami naraz.',
      'Bez połączenia z serwerem gra jasno mówi, co nie działa, a napis Offline na górze ekranu łączy ponownie po dotknięciu.',
    ],
    en: {
      date: 'December 10, 2026',
      add: [
        'A new Look tab in the shop: animated avatar frames (Blazing, Rune Circle, Royal) and name styles (Golden Gleam, Ember, Frost, Aurora) for Gems. Try them on before you buy.',
        'Other players see your frame and name style in rankings, the arena, your clan, clan wars and chat. Chat messages now show avatars.',
        'The Look window has a new section: Name style.',
      ],
      change: [
        'Music starts as soon as the game launches.',
        'Academy: the current research has a big slot above the queue.',
        'Pass: rewards with several items are easier to read.',
        'Without a server connection the game clearly says what is unavailable, and tapping Offline at the top of the screen reconnects.',
      ],
    },
  },
  {
    id: '2026-12-08',
    date: '8 grudnia 2026',
    add: [
      'Akademia w nowej odsłonie: kolejka badań, drobniejsze poziomy (łącznie dają tyle samo) i Mistrzostwo gałęzi, gdy zbadasz jej podstawy do końca.',
      'Dodatkowe miejsca w kolejce badań za Klejnoty.',
      'Cechy wierzchowców: każdy wierzchowiec ma własną premię, np. szybkość ataku, unik albo obrażenia wobec bossów.',
      'Przebudzenie: epicki i legendarny chowaniec z kompletem 5 gwiazdek dostaje trzecią cechę.',
      'Nowe umiejętności: Jadowy Pocisk, Kamienna Skóra i Meteoryt.',
      'Nowi towarzysze: Złoty Skarabeusz, Ogar Tropiciel i Wywerna Gromu.',
      'Kalendarz logowania: 7. dzień daje dodatkowo 10 Klejnotów.',
      'Ekran „i” z opisem umiejętności. Kopia umiejętności na maksymalnym poziomie daje Księgi Wiedzy.',
    ],
    change: [
      'Nauka ma własny przycisk na dolnym pasku, a Kuźnia jest na środku.',
      'Wyższe poziomy badań trwają dłużej, a Nocna zmiana jest droższa.',
      'Feniks ma Odrodzenie, Wilkor Cienia szansę na podwójny cios, a Oddech Smoka bije mocniej i częściej. Gryfiątko daje mniej szybkości ataku.',
      'Reklama za Klejnoty daje 5 Klejnotów.',
      'Oferty specjalne pokazują Klejnoty jako część zawartości, obok złota i srebra.',
    ],
    en: {
      date: 'December 8, 2026',
      add: [
        'A new Smiths\' Academy: a research queue, finer levels (same total gain) and branch Mastery once you finish the branch basics.',
        'Extra research queue slots for Gems.',
        'Mount traits: every mount has its own bonus, such as attack speed, dodge or damage against bosses.',
        'Awakening: an epic or legendary pet with all 5 stars gains a third trait.',
        'New skills: Venom Bolt, Stoneskin and Meteor.',
        'New companions: Golden Scarab, Tracker Hound and Thunder Wyvern.',
        'Login calendar: day 7 also gives 10 Gems.',
        'An “i” screen describing skills. A copy of a max level skill gives Tomes of Knowledge.',
      ],
      change: [
        'Research has its own button on the bottom bar, with the Forge in the middle.',
        'Higher research levels take longer, and Night Shift costs more.',
        'Phoenix has Rebirth, Shadow Direwolf a chance to strike twice, and Dragon\'s Breath hits harder and more often. Griffin Chick gives less attack speed.',
        'Gem reward ads give 5 Gems.',
        'Special offers show Gems as part of the contents, next to gold and silver.',
      ],
    },
  },
  {
    id: '2026-12-06-b',
    date: '6 grudnia 2026',
    change: [
      'Reklamy za nagrody działają już na stałe. Graczy z Unii Europejskiej przy pierwszej reklamie Google zapyta o zgodę na wykorzystanie danych. Decyzję zmienisz w Kodeksie, w części Konto (Prywatność reklam).',
    ],
    fix: [
      'Poprawki bezpieczeństwa: serwer lepiej chroni ekwipunek i rankingi przed oszustwami.',
    ],
    en: {
      date: 'December 6, 2026',
      change: [
        'Reward ads are now live. Players in the European Union will be asked by Google for consent to use their data before the first ad. You can change your choice in the Codex, under Account (Ad privacy).',
      ],
      fix: [
        'Security fixes: the server better protects gear and rankings against cheating.',
      ],
    },
  },
  {
    id: '2026-12-06',
    date: '6 grudnia 2026',
    add: [
      'Oferty specjalne: przy nowej rudzie w kuźni i nowym akcie pojawia się tania oferta na kilka dni. Ikona z odliczaniem jest przy polu walki i w sklepie.',
      'Gra po angielsku (Legend Forge). Język dobiera się według telefonu, zmienisz go w Kodeksie, w Ustawieniach.',
      'Leża Bossów: nowy wybór bossa z rudą unikalną, jej zapasem i Mocą bossa. Dawni bossowie są łatwiejsi.',
      'Ołtarze Żywiołów: w niedzielę sam wybierasz żywioł, a w oknie lochu widać żywioły całego tygodnia.',
      'Okno po zakupie Klejnotów: potwierdzenie udanego zakupu albo powód, gdy się nie udał.',
    ],
    change: [
      'Lochy: Głęboka Sztolnia, Ołtarze, Kopalnia, Labirynt i Zbrojownia są łatwiejsze i dają dużo więcej łupu. Sztolnia co 5 pięter pokazuje, ile rudy dadzą kolejne piętra.',
      'Umiejętności zaczynają od zera przy wejściu do lochu i przy walce z bossem.',
      'Kalendarz logowania: codziennie złoto, z każdym dniem więcej. Misje dzienne i tygodniowe dają też złoto.',
    ],
    fix: [
      'Okno wytopu: Moc nowego przedmiotu nie nachodzi już na nazwę założonego.',
    ],
    en: {
      date: 'December 6, 2026',
      add: [
        'Special offers: when you unlock a new ore in the forge or a new act, a cheap offer appears for a few days. Its icon with a countdown is next to the battlefield and in the shop.',
        'The game is now in English (Legend Forge). The language follows your phone; you can change it in the Codex, under Settings.',
        "Bosses' Lairs: a new boss picker with each boss's unique ore, how much you have and the boss's Power. Earlier bosses are easier.",
        'Elemental Altars: on Sunday you choose the element yourself, and the dungeon window shows the elements of the whole week.',
        'Gem purchase window: a confirmation when the purchase succeeds, or the reason when it fails.',
      ],
      change: [
        'Dungeons: the Deep Shaft, Altars, Mine, Labyrinth and Armory are easier and give much more loot. Every 5 floors the Deep Shaft shows how much ore the next floors will give.',
        'Skills start from zero when you enter a dungeon and when you fight a boss.',
        'Login calendar: gold every day, more each day. Daily and weekly missions also give gold.',
      ],
      fix: [
        "Smelting window: the new item's Power no longer overlaps the name of the equipped one.",
      ],
    },
  },
  {
    id: '2026-12-03',
    date: '3 grudnia 2026',
    fix: [
      'Sklep: ceny pakietów Klejnotów znowu wczytują się z Google Play.',
      'Boss klanowy i smok: kolejny atak można wykonać dopiero po zakończeniu walki.',
    ],
  },
  {
    id: '2026-12-02-b',
    date: '2 grudnia 2026',
    add: [
      'Ustawienia (Kodeks): możesz wyłączyć przewijanie do wybranej zakładki.',
    ],
    change: [
      'Nowe nagrody: misja dzienna daje 2 Księgi Wiedzy, Skrzynia za komplet najlepszą rudę, Zwój i Kamienie, a Skrzynia tygodnia także Pieczęć Legendy.',
      'Kalendarz logowania: więcej złota, najlepsza ruda, ruda unikalna z najdalszego ukończonego kompletu i Rzadkie jajo.',
      'Prezent dnia daje dużo więcej złota.',
      'Krótszy opis Sławy i krótsze powitanie w grze.',
      'Pole walki: „Boss czeka” zamiast „Farma”, ikony Przepustki i Wydarzenia bez plakietki 0.',
      'Karty ekwipunku: kropki legendy pod ikoną, rzadkość i poziom bez ucinania.',
    ],
    fix: [
      'Przewijanie do zakładki zatrzymuje się, gdy dotkniesz ekranu.',
      'Przycisk Wytop z domieszką ma pełną wysokość.',
      'Długie nazwy lochów mieszczą się w dwóch linijkach.',
    ],
  },
  {
    id: '2026-12-02',
    date: '2 grudnia 2026',
    fix: [
      'Na dole zakładek nie ma już dużej pustej przestrzeni.',
    ],
  },
  {
    id: '2026-11-29-c',
    date: '29 listopada 2026',
    add: [
      'Sklep klanowy: Rzadka ruda ×10 z twojej najdalszej krainy (zamiast Smoczej Stali) i Epickie jajo na 9. poziomie klanu.',
    ],
    change: [
      'Pieczęć Legendy daje 20 000 Sławy: przedmiot od razu staje się Przebudzony.',
      'Wierzchowiec stoi na polu walki obok bohatera i jest dobrze widoczny.',
      'Zakładki w Bohaterze, klanie, arenie i Kodeksie po wyborze przewijają się na górę ekranu, tak jak w Przygodzie.',
      'Okno przedmiotu: czytelniejsze Przekuwanie z paskiem jakości rzutu, mniejszy przycisk Pieczęci Legendy, koszt zmiany cechy z ikonką złota.',
      'Ceny pakietów Klejnotów pochodzą wprost z Google Play.',
    ],
    fix: [
      'Na telefonie pasek zakładek nie chowa się już pod paskiem z godziną i baterią.',
    ],
  },
  {
    id: '2026-11-29-b',
    date: '29 listopada 2026',
    add: [
      'Skrzynia tygodnia: za komplet misji tygodniowych dostajesz epicką umiejętność, rzadką rudę, Księgi Wiedzy i Kamienie.',
      'Klejnoty za reklamę także z pola walki: ikonka pod ×2 ruda i ×2 złoto.',
    ],
    change: [
      'Cechy przebudzenia: zamiast „Zguby” i „Pogromcy” przebudzony przedmiot daje dodatkową statystykę do wyboru (★): krytyk, obrażenia krytyczne, szybkość ataku, kradzież życia, unik albo regenerację. Liczy się do Mocy. Dawne cechy zamieniły się same, a pierwszy wybór jest darmowy.',
      'Porównanie nowego przedmiotu uwzględnia legendę, którą przejmie po założeniu: połowę Sławy, próg i wybraną cechę ★. Lepszy przedmiot nie zostanie już sprzedany przez pomyłkę.',
      'Misje dzienne są trochę trudniejsze, ale zawsze do zrobienia: badania są tylko w tygodniowych, a bossów pokonasz w Leżu Bossów.',
      'Nowy wygląd zadań i kalendarza logowania. 7. dzień kalendarza to epicka umiejętność, losowana od razu.',
      'Karta przedmiotu pokazuje, co daje każdy próg legendy. Kuźnia ma krótsze opisy i nowe kamienie milowe.',
      'Sklep: Księgi Wiedzy i Zwoje zaklęć zdobywasz tylko w grze, zniknął Wóz rudy, Kamienie kupisz raz dziennie, a reklama daje 10 Klejnotów.',
    ],
  },
  {
    id: '2026-11-29',
    date: '29 listopada 2026',
    change: [
      'Czat klanu nie pokazuje już twoich własnych próśb o pomoc i o rudę.',
      'Prośby, przy których nie da się już pomóc (spełnione, wygasłe albo takie, w których już pomogłeś), tracą przycisk „Pomóż”.',
    ],
  },
  {
    id: '2026-11-27-b',
    date: '27 listopada 2026',
    add: [
      'Walki na arenie i bitwy wojny klanów pokazują cały przebieg: ciosy, trafienia krytyczne, uniki i umiejętności. Odtwarzanie można przyspieszyć albo pominąć.',
      'Seria wygranych na arenie: od 3 wygranych z rzędu więcej złota, a za 3. i 5. wygraną z rzędu dodatkowe Żetony.',
      'Rewanż: przez 24 h możesz zaatakować kogoś, kto pokonał twoją obronę. Wygrana daje podwójne złoto i 3 Żetony.',
      'Atak na smoka i bossa klanowego to teraz seria ciosów z oceną ciosu, awansem w rankingu i rekordem.',
      'Łup z ataku: każdy atak na smoka albo bossa klanowego ma szansę na dodatkową nagrodę.',
      'Cios ostateczny: kto dobije bossa klanowego albo fazę smoka, dostaje dodatkową skrzynię.',
    ],
    change: [
      'Nowy balans złota: ulepszenia kuźni od 11. poziomu są droższe, a złota jest mniej, więc znowu trzeba nim gospodarować.',
      'Badanie Kupiec daje +2,5% złota na poziom (najwyżej +25%).',
      'Kruk daje najwyżej 10% złota.',
      'Nocna zmiana ma 12 poziomów po 15 min: nagrody offline najwyżej za 4 h. Za zbadane poziomy ponad limit wracają Księgi.',
    ],
  },
  {
    id: '2026-11-27',
    date: '27 listopada 2026',
    add: [
      'Gdy kraina jest za trudna i bohater pada już na 1. etapie, na ekranie walki pojawia się przycisk powrotu do poprzedniej krainy.',
      'Rano, o 9:00, przychodzi przypomnienie o prezencie dnia w sklepie.',
    ],
    change: [
      'Wydarzenie i przepustka w Przygodzie są czytelniejsze: wyraźna linia nagród, a złota ścieżka zajmuje mniej miejsca i nadal pokazuje nagrody.',
      'Na ekranie walki przepustka i wydarzenie są po lewej stronie, a reklamy po prawej.',
      'Zakładka Runy jest niższa i czytelniejsza, a miejsca w ekwipunku mają własne ikony.',
      'Powiadomienia mają spokojniejsze i czytelniejsze treści.',
      'Bardzo duże liczby (złoto, Moc, obrażenia) pokazują się skrótem, np. 1,54 bln.',
      'Po zmianie zakładki Krainy, Lochy albo Arena pasek zakładek jest na górze ekranu.',
    ],
    fix: [
      'Czas ulepszania kuźni nie zasłania już przycisku „i”.',
      'Różnice szans w podglądzie ulepszenia kuźni zgadzają się z pokazanymi liczbami.',
      'Na wąskich telefonach mieszczą się górny pasek, zakładki bohatera, lista rywali na arenie oraz wydarzenie i przepustka w Przygodzie.',
    ],
  },
  {
    id: '2026-11-26',
    date: '26 listopada 2026',
    change: [
      'Ulepszenie kuźni pokazuje, jaki poziom będą miały nowe przedmioty, i jak zmieni się szansa na każdą rzadkość z wybranej rudy.',
    ],
    fix: [
      'Po wyjściu z gry nie otwiera się już ekran „Alarmy i przypomnienia”, a próbne powiadomienie przychodzi od razu.',
      'Zmiana zakładki Wojna albo Smok w klanie nie przewija już ekranu na samą górę.',
    ],
  },
  {
    id: '2026-11-25-2',
    date: '25 listopada 2026 (wieczór)',
    add: [
      'Przyspieszenie reklamą: ulepszenie kuźni i badanie w Akademii można raz skrócić reklamą o 10% pełnego czasu (co najmniej o 5 minut).',
      'Pomoc klanu także przy badaniach: do 10 pomocy, każda skraca badanie o 3%.',
      'Czat klanu pokazuje prośby o pomoc i o rudę z przyciskiem „Pomóż” oraz wiadomość, gdy ktoś zbierze pełną pomoc albo komplet rudy.',
      'Wydarzenie w Menu, obok Przepustki, z czasem do końca i kropką, gdy nagrody czekają.',
      'W oknie „i” krainy można przewijać sąsiednie krainy (strzałki albo przesunięcie palcem), żeby porównać łupy, i od razu przenieść się do walki.',
    ],
    change: [
      'Arena w nowej odsłonie: ocena, liga i walki na dziś w jednym nagłówku, przy rywalach trudność i stawka oceny, liga ze strefami awansu i spadku oraz osobna zakładka Obrona.',
      'Powiadomienia: włączenie w Kodeksie pyta telefon o zgodę, przełącznik pokazuje, czy naprawdę działają, a „Wyślij próbne” sprawdza je od razu. Po pierwszej krainie gra raz przypomni, co dają.',
      'Rzadkie przedmioty świecą i mają promienie także w siatce ekwipunku, nie tylko w szczegółach.',
      'Runy przed 10. poziomem kuźni mówią wprost, kiedy się odblokują, a karta Rafinacji jest widoczna od początku.',
      'Stare wiadomości czatu znikają: globalnego po dobie, klanowego po 3 dniach.',
      'Bez paska przewijania po prawej stronie ekranu.',
    ],
    fix: [
      'Powiadomienia telefonu (gotowa kuźnia, koniec badania, jajo, pełne łupy) wcześniej w ogóle nie przychodziły, teraz działają.',
      'Ataki na bossa klanowego i smoka oraz walki na arenie znów działają (wcześniej kończyły się błędem i nie dawały nagrody).',
      'Pomoc klanu działa też przy ulepszeniach kuźni powyżej 30. poziomu.',
    ],
  },
  {
    id: '2026-11-25',
    date: '25 listopada 2026',
    add: [
      'Jakość przedmiotów I–V: każdy wytop losuje jakość, która podnosi wszystkie statystyki przedmiotu (II: +4%, III: +8%, IV: +13%, V: +20%). Jakość V trafia się w 3 wytopach na 100. W podglądzie przedmiotu widać, ile daje jego jakość.',
      'Herb klanu: Przywódca wybiera kolor i symbol, a herb widać na banerze, w wyszukiwarce i na wojnie.',
      'Skrzynia tygodnia: datki, ataki na bossa i smoka, pomoc, dary rudy i bitwy dają klanowi wspólne punkty. Otwierają one 5 skrzyń dla każdego, kto w tym tygodniu dołożył choć punkt.',
      'Kowal tygodnia: najlepszy członek klanu w tygodniu dostaje Monety klanowe i Pieczęć Legendy oraz złotą odznakę.',
    ],
    change: [
      'Klan w nowej odsłonie: baner z poziomem klanu, „Dziś dla klanu”, zakładki z ikonami, arena bossa i smoka z podium, pomoc z paskami postępu, sklep w kafelkach i tablica wyniku wojny.',
      'Ruda unikalna daje teraz pewną jakość IV albo V zamiast przeskoku rzadkości.',
      'Domieszki żywiołów są ok. 5 razy słabsze: to dodatek, a nie konieczność. Moc postaci z domieszkami może przez to trochę spaść.',
      'Złoto z fal nie maleje już w dalszych krainach, a Skarbiec Złota płaci więcej (jeden klucz to ok. 1/5–1/3 ulepszenia kuźni).',
      'Krainy 15–16 i pierwszy krąg Otchłani są łagodniejsze.',
    ],
    fix: [
      'Okno „Witaj z powrotem” nie pokazuje się drugi raz po odebraniu nagrody dziennej.',
      'Nowy nick nie wraca już do starego po synchronizacji z serwerem.',
    ],
  },
  {
    id: '2026-11-23',
    date: '23 listopada 2026',
    add: [
      'Nowa Przepustka Kowala: nagrody jako karty na torze przesuwanym w bok (kolor karty mówi, ile nagroda jest warta), podgląd wszystkiego, co daje złota ścieżka, i okno z odebranymi nagrodami.',
      'Nowe okno wydarzenia: główna nagroda (strój i ramka) od razu na widoku, tor progów jak w przepustce i loch sezonowy pod ręką.',
      'Arena to teraz trzecia zakładka Przygody, obok Krain i Lochów. Nad zakładkami Przygody widać trwające wydarzenie i sezon.',
      'Przed wejściem do lochu pokazuje się okno ze strażnikiem, nagrodą i informacją, ile kluczy zostanie.',
    ],
    change: [
      'Kodeks podzielony na zakładki: Kowal, Kolekcja, Ustawienia i Konto.',
      'Bohater: założony ekwipunek jako karty z opisem każdej części, a Runy w osobnej zakładce z podsumowaniem premii.',
      'Kuźnia: czytelniejsze ulepszenie, wytop i rafinacja (z przyciskiem „Wszystko”).',
      'Auto-wytop ustawiasz tylko przyciskiem Auto na pasku. Gdy skończy się wybrana ruda, auto-wytop sam się wyłącza.',
      'Umiejętności: sloty jak karty i krótsza lista.',
      'Lochy: niższe, czytelniejsze karty.',
      'Przycisk „i” zawsze w prawym górnym rogu.',
      'Zostały tylko czerwone, delikatnie migające kropki, gdy masz coś do odebrania albo otwarcia.',
    ],
    remove: [
      'Premie za zestawy wyposażenia. Ruda unikalna nadal daje pewny przeskok rzadkości.',
    ],
    fix: [
      'Okno „Witaj z powrotem” pokazuje się przy starcie tylko raz.',
    ],
  },
  {
    id: '2026-11-22c',
    date: '22 listopada 2026',
    add: [
      'Regulamin gry: link w Kodeksie, obok polityki prywatności.',
    ],
    change: [
      'W sklepie, pod Klejnotami, krótka informacja: Klejnoty i Pakiet Nowicjusza dostajesz od razu po zakupie (z linkiem do regulaminu).',
      'Polityka prywatności i strona usuwania konta opisują logowanie przez Google.',
    ],
    fix: [
      'Logowanie przez Google: gdy się nie uda, gra pokazuje szczegóły błędu i przycisk „Kopiuj szczegóły”. Łatwiej zgłosić problem.',
    ],
  },
  {
    id: '2026-11-22b',
    date: '22 listopada 2026',
    add: [
      'Logowanie przez Google: w Kodeksie → Konto połączysz postęp z kontem Google, a na nowym telefonie albo po ponownej instalacji wczytasz kowala przyciskiem „Zaloguj przez Google” w oknie powitalnym. To dobrowolne, kod przeniesienia nadal działa.',
      'Szanse losowań w sklepie: przycisk „Szanse” przy Zwoju zaklęć, Siodle i Rzadkim jaju pokazuje, z jakim prawdopodobieństwem trafisz każdą rzadkość i każdą rzecz.',
      'Ruda unikalna na pasku wytopu: wybierasz ją obok domieszki, a przycisk Wytop pokazuje, czym właśnie wytapiasz.',
    ],
    change: [
      'Kopia chowańca lub wierzchowca, który ma już 5 gwiazdek, daje tym więcej Kamieni, im rzadszy jest towarzysz: od 10 (Zwykły) do 150 (Legendarny).',
      'Przy każdym chowańcu i wierzchowcu widać 5 gwiazdek: zdobyte złote, brakujące szare. Okno „i” wyjaśnia, skąd biorą się gwiazdki i co dają kopie.',
    ],
    fix: [
      'Boski ekwipunek jest czytelniejszy: spokojniejsza poświata, a nazwa przedmiotu na ciemnym tle.',
    ],
  },
  {
    id: '2026-11-22',
    date: '22 listopada 2026',
    add: [
      'Runy aż do Boskiej Rudy: każda runa ma teraz 50 poziomów, po 5 na każdą rudę (rzadkie rudy kosztują mniej sztuk).',
      'Przebudzenie: sam wybierasz cechę przedmiotu: przeciw Bestiom, Nieumarłym, Demonom, Smokom albo bossom. Gra podpowiada, z kim walczysz teraz i kogo spotkasz dalej. Pierwszy wybór jest darmowy (także dla przedmiotów przebudzonych wcześniej), każda kolejna zmiana kosztuje złoto.',
      'Przekuwanie z potwierdzeniem i losowaniem: wartość nabija się na twoich oczach, a kolor paska pokazuje, jak dobry jest rzut.',
      'Otwieranie zwojów, siodeł i jaj z dreszczykiem: poświata przechodzi przez kolejne rzadkości aż do wylosowanej.',
      'Ulepszanie chowańców i wierzchowców w oknie z podglądem: co się zmieni i ile Mocy zyskasz.',
    ],
    change: [
      'Przebudzony przedmiot daje +15% do statystyki głównej (było +10%).',
      'Karta przedmiotu pokazuje wszystkie progi legendy i skąd bierze się Sława Czynów.',
      'Premie bohatera (wobec rodzajów wrogów, bossów i inne) mają ikonki i rozwijają się po dotknięciu.',
      'Nowe karty umiejętności: rodzaj, główna wartość, odnowienie i postęp do następnego poziomu.',
      'Powiadomienia nie zasłaniają złota, Klejnotów ani Mocy, a przy otwartym oknie czekają, aż je zamkniesz.',
      'Poziomy run 26–30 kosztują teraz Obsydian zamiast Smoczej Stali.',
    ],
    remove: [
      'Powiadomienie „Sprzedano za … złota”: monety lecą prosto do licznika złota.',
    ],
  },
  {
    id: '2026-11-21',
    date: '21 listopada 2026',
    add: [
      'Okno „Co nowego”: po każdej aktualizacji zobaczysz tu, co się zmieniło. Wszystkie wpisy znajdziesz też w Kodeksie.',
      'Wybór muzyki: nutka obok Mocy. Muzyka automatyczna albo wybrany utwór (gra do końca, potem wraca automat).',
      'Ekran nie gaśnie w czasie gry, a po minucie bez dotyku gra się przyciemnia, żeby oszczędzać baterię. Dotknij, aby wrócić. Oba ustawienia są w Kodeksie.',
      'Gdy wyjdzie nowa wersja, gra poprosi o aktualizację. Wszyscy grają na tej samej.',
    ],
    change: [
      'Pasek wytopu: domieszka to zakładka nad rudą, a przycisk Wytop pokazuje rudę i domieszkę (np. „Żelazo + Żarowiec”).',
      'Muzyka lochu i bossa gra co najmniej 15 sekund, nawet gdy boss padnie szybciej.',
      'Napis „Offline” wisi pod górnym paskiem i nie zasłania Mocy.',
    ],
  },
];

/** Najnowszy wpis (pusty napis, gdy dziennik jest pusty). */
export const LATEST_LOG = CHANGELOG[0]?.id ?? '';

/** Wpisy w języku gry: po polsku wszystkie, w innym języku tylko przetłumaczone. */
export function logList(lang: string): LogEntry[] {
  if (lang === 'pl') return CHANGELOG;
  return CHANGELOG.filter(e => e.en).map(e => ({ id: e.id, ...e.en! }));
}
