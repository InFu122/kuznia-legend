import type { DungId } from '../engine/types';

export interface DungeonInfo {
  n: string;
  short: string;      // krótka nazwa nagrody
  reward: string;
  how: string;
  keys: number;       // klucze dziennie; 0 = bez limitu
}

export const DUNGEONS: Record<DungId, DungeonInfo> = {
  skarbiec: { n: 'Skarbiec Złota', short: 'Złoto', reward: 'Złoto', how: '30 sekund walki z goblinami niosącymi worki; każdy kolejny daje więcej złota. Jeden klucz to zwykle od 1/5 do 1/3 kosztu następnego ulepszenia kuźni.', keys: 2 },
  sztolnia: { n: 'Głęboka Sztolnia', short: 'Lepsza ruda', reward: 'Ruda o poziom lepsza niż w twojej krainie', how: 'Schodzisz piętro po piętrze, a każde kolejne daje więcej rudy. Co 5 pięter wybierasz: wyjść z łupem albo ryzykować; porażka zabiera połowę worka.', keys: 2 },
  wieza: { n: 'Wieża Wyzwań', short: 'Księgi Wiedzy', reward: 'Księgi Wiedzy co 5 pięter, złoto z każdego piętra', how: 'Nieskończone piętra coraz silniejszych strażników. Postęp zostaje, zaczynasz od pierwszego niepokonanego piętra.', keys: 0 },
  leza: { n: 'Leża Bossów', short: 'Rudy unikalne', reward: 'Rudy unikalne (pewna jakość IV–V)', how: 'Walka z silniejszą wersją pokonanego bossa. Każdy boss z rudą unikalną daje własną rudę.', keys: 3 },
  kopalnia: { n: 'Kopalnia Kryształów', short: 'Kamienie', reward: 'Kamienie do chowańców i wierzchowców', how: '10 fal kryształowych golemów, coraz silniejszych. Każda fala daje Kamienie; po 10. fali, Siodło (od aktu III).', keys: 2 },
  labirynt: { n: 'Labirynt Minotaura', short: 'Rzadkie rudy i Księgi', reward: 'Rzadkie rudy, Księgi Wiedzy, Zwoje', how: '10 komnat. Przed każdą wybierasz jedne z dwojga drzwi: walka, elita, skarb, źródło albo ołtarz z błogosławieństwem na resztę biegu. Na końcu czeka Minotaur.', keys: 1 },
  zbrojownia: { n: 'Zapomniana Zbrojownia', short: 'Przedmioty z historią', reward: 'Przedmioty dawnych kowali', how: 'Trzy skrzynie strzeżone przez duchy dawnych właścicieli. Każdy pokonany duch oddaje przedmiot z jego historią.', keys: 1 },
  krypta: { n: 'Krypta Bohaterów', short: 'Pieczęcie Legendy', reward: 'Pieczęcie Legendy (+20 000 Sławy Czynów)', how: 'Walczysz tylko przedmiotami z legendą, reszta zostaje przed wejściem. 5 strażników, a zasady zmieniają się co tydzień.', keys: 1 },
  sezon: { n: 'Loch sezonowy', short: 'Punkty wydarzenia', reward: 'Punkty wydarzenia, na końcu skrzynia', how: '10 pięter wrogów wydarzenia, coraz silniejszych; na ostatnim czeka boss. Każde piętro daje punkty wydarzenia, także gdy przegrasz dalej. Loch zmienia się z każdym wydarzeniem.', keys: 2 },
  oltarze: { n: 'Ołtarze Żywiołów', short: 'Domieszki', reward: 'Domieszki żywiołu dnia', how: '5 strażników żywiołu. Każdego dnia tygodnia inny żywioł, a w niedzielę wybierasz sam; porażka zabiera połowę nagrody.', keys: 2 },
};
export const DUNG_ORDER: DungId[] = ['skarbiec', 'sezon', 'sztolnia', 'wieza', 'oltarze', 'leza', 'kopalnia', 'labirynt', 'zbrojownia', 'krypta'];
/**
 * Kiedy loch się otwiera: po pokonaniu bossa krainy numer `boss` (od 1) i/lub od poziomu kuźni `forge`.
 * Lochy otwierają się po kolei przez cztery akty, a nie prawie wszystkie naraz.
 */
export const DUNG_UNLOCK: Record<DungId, { boss?: number; forge?: number }> = {
  skarbiec: { boss: 1 },
  sezon: { boss: 2 },
  sztolnia: { boss: 3 },
  wieza: { forge: 6 },
  oltarze: { forge: 10 },
  leza: { boss: 5 },
  kopalnia: { boss: 6 },
  labirynt: { boss: 8 },
  zbrojownia: { boss: 10 },
  krypta: { boss: 11 },
};
export const DUNG_SOON: string[] = [];

/* ---------- Labirynt Minotaura ---------- */

export type LabDoor = 'walka' | 'elita' | 'skarb' | 'zrodlo' | 'oltarz';
export const LAB_ROOMS = 10;
export const LAB_DOORS: Record<LabDoor, { n: string; d: string; w: number }> = {
  walka: { n: 'Walka', d: 'zwykły strażnik, rzadka ruda', w: 34 },
  elita: { n: 'Elita', d: 'silny strażnik, rudy i Księgi', w: 22 },
  skarb: { n: 'Skarb', d: 'skrzynia bez walki', w: 14 },
  zrodlo: { n: 'Źródło', d: 'pełne leczenie', w: 12 },
  oltarz: { n: 'Ołtarz', d: 'błogosławieństwo do końca biegu', w: 18 },
};
export const LAB_BLESSINGS = [
  { k: 'dmg', v: 20, n: '+20% obrażeń' },
  { k: 'hp', v: 25, n: '+25% wytrzymałości' },
  { k: 'ls', v: 8, n: '+8% kradzieży życia' },
] as const;

/* ---------- Krypta Bohaterów ---------- */

export type KryptaRule = 'zywioly' | 'szybkosc' | 'krew' | 'giganci';
/** Zasada tygodnia (numer tygodnia modulo 4). */
export const KRYPTA_RULES: Record<KryptaRule, { n: string; d: string }> = {
  zywioly: { n: 'Tydzień Ciszy Żywiołów', d: 'żywioły i domieszki nie działają' },
  szybkosc: { n: 'Tydzień Szybkości', d: 'obie strony atakują o 50% szybciej' },
  krew: { n: 'Tydzień Krwi', d: 'kradzież życia ×2, regeneracja wyłączona' },
  giganci: { n: 'Tydzień Gigantów', d: 'strażnicy mają 2× zdrowia, ale 0,6× obrażeń' },
};
export const KRYPTA_ORDER: KryptaRule[] = ['zywioly', 'szybkosc', 'krew', 'giganci'];
export const KRYPTA_FLOORS = 5;
/** Pieczęć Legendy: tyle Sławy Czynów dla wybranego założonego przedmiotu (listopad 2026: od razu próg Przebudzony; dawniej 1000). */
export const SEAL_FAME = 20000;
export const ZBROJOWNIA_CHESTS = 3;
export const KOPALNIA_WAVES = 10;
