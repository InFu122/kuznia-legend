// Zadania dzienne i tygodniowe, kalendarz logowania, samouczek.
import type { MissionKind } from '../engine/types';
import { locale } from '../i18n/core';

/** Część gry, do której prowadzi zadanie. Codziennie po jednym zadaniu z każdej odblokowanej części. */
export type MissionPart = 'kuznia' | 'krainy' | 'lochy' | 'arena' | 'klan' | 'rozwoj';
export const MISSION_PARTS: MissionPart[] = ['kuznia', 'krainy', 'lochy', 'arena', 'klan', 'rozwoj'];
export const PART_NAME: Record<MissionPart, string> = { kuznia: 'Kuźnia', krainy: 'Krainy', lochy: 'Lochy', arena: 'Arena', klan: 'Klan', rozwoj: 'Rozwój' };
/** Punkty aktywności za zadanie dzienne z danej części (razem 100). */
export const PART_PTS: Record<MissionPart, number> = { kuznia: 10, krainy: 20, lochy: 20, arena: 20, klan: 20, rozwoj: 10 };
/** Jedno zdanie o części gry: podpis przy pierwszych zadaniach z niej (PART_HINTS razy). */
export const PART_HINT: Record<MissionPart, string> = {
  kuznia: 'Kuźnia: z rudy powstają przedmioty, a lepsza kuźnia daje rzadsze.',
  krainy: 'Krainy: boss na 10. etapie otwiera drogę do następnej krainy.',
  lochy: 'Lochy: klucze wracają codziennie, a każdy loch daje coś innego.',
  arena: 'Arena: walczysz z kopiami innych graczy, wygrane dają Żetony na sklep Areny.',
  klan: 'Klan: datki i ataki dają Monety klanowe i skrzynie dla całego klanu.',
  rozwoj: 'Rozwój: runy, umiejętności i towarzysze wzmacniają bohatera na stałe.',
};
export const PART_HINTS = 3;

export interface MissionDef {
  kind: MissionKind;
  part: MissionPart;
  n: string;          // opis z {n} = cel (przy celu 1 część „: {n}” znika)
  daily: number;      // cel dzienny (0 = nie ma w dziennych)
  weekly: number;     // cel tygodniowy (0 = nie ma w tygodniowych)
}

/**
 * Zadania (grudzień 2026): każde prowadzi do konkretnego miejsca w grze i daje się zrobić w zwykłej sesji, bez szczęścia
 * i bez czekania na innych. Dzienne to akcje gracza (bez liczników, które rosną same w tle), tygodniowe to cele na kilka dni.
 * Silnik losuje tylko zadania, które gracz na pewno może dziś wykonać (`canDo` w silniku).
 */
export const MISSIONS: Record<MissionKind, MissionDef> = {
  smelt: { kind: 'smelt', part: 'kuznia', n: 'Wytop przedmioty: {n}', daily: 30, weekly: 400 },
  jump: { kind: 'jump', part: 'kuznia', n: 'Wykuj przedmioty z przeskokiem: {n}', daily: 3, weekly: 0 },
  refine: { kind: 'refine', part: 'kuznia', n: 'Użyj rafinacji rud', daily: 1, weekly: 0 },
  mix: { kind: 'mix', part: 'kuznia', n: 'Wytop przedmiot z domieszką żywiołu', daily: 1, weekly: 0 },
  bossTry: { kind: 'bossTry', part: 'krainy', n: 'Wyzwij bossa', daily: 1, weekly: 0 },
  stage: { kind: 'stage', part: 'krainy', n: 'Zdobądź nowe etapy: {n}', daily: 2, weekly: 0 },
  boss: { kind: 'boss', part: 'krainy', n: 'Pokonaj bossów: {n}', daily: 0, weekly: 6 },
  dung: { kind: 'dung', part: 'lochy', n: 'Zużyj klucze w lochach: {n}', daily: 2, weekly: 12 },
  dungEv: { kind: 'dungEv', part: 'lochy', n: 'Zagraj w Loch sezonowy', daily: 1, weekly: 0 },
  dungMix: { kind: 'dungMix', part: 'lochy', n: 'Zagraj w różnych lochach: {n}', daily: 2, weekly: 0 },
  arena: { kind: 'arena', part: 'arena', n: 'Stocz walki na Arenie: {n}', daily: 2, weekly: 0 },
  arenaWin: { kind: 'arenaWin', part: 'arena', n: 'Wygraj walki na Arenie: {n}', daily: 1, weekly: 8 },
  donate: { kind: 'donate', part: 'klan', n: 'Wpłać datek do Wspólnej Kuźni', daily: 1, weekly: 0 },
  cboss: { kind: 'cboss', part: 'klan', n: 'Zaatakuj bossa klanu', daily: 1, weekly: 0 },
  dragon: { kind: 'dragon', part: 'klan', n: 'Zaatakuj smoka w Smoczym Leżu', daily: 1, weekly: 0 },
  war: { kind: 'war', part: 'klan', n: 'Zaatakuj w wojnie klanów', daily: 1, weekly: 0 },
  join: { kind: 'join', part: 'klan', n: 'Dołącz do klanu', daily: 1, weekly: 0 },
  clanPts: { kind: 'clanPts', part: 'klan', n: 'Zdobądź punkty do Skrzyni tygodnia klanu: {n}', daily: 0, weekly: 40 },
  rune: { kind: 'rune', part: 'rozwoj', n: 'Ulepsz runy: {n}', daily: 1, weekly: 5 },
  scroll: { kind: 'scroll', part: 'rozwoj', n: 'Otwórz Zwój zaklęć', daily: 1, weekly: 0 },
  pet: { kind: 'pet', part: 'rozwoj', n: 'Ulepsz chowańca albo wierzchowca', daily: 1, weekly: 0 },
  saddle: { kind: 'saddle', part: 'rozwoj', n: 'Otwórz Siodło', daily: 1, weekly: 0 },
  research: { kind: 'research', part: 'rozwoj', n: 'Rozpocznij badania w Akademii: {n}', daily: 1, weekly: 2 },
  evpts: { kind: 'evpts', part: 'rozwoj', n: 'Zdobądź punkty wydarzenia: {n}', daily: 30, weekly: 300 },
};
export const DAILY_COUNT = 6;
export const WEEKLY_COUNT = 4;
/** Nagroda za każde zadanie (od razu przy odbiorze): Księgi Wiedzy i złoto w falach z najdalszego etapu. */
export const DAILY_BOOKS = 1;
export const WEEKLY_BOOKS = 3;
export const MISSION_GOLD_WAVES = { daily: 30, weekly: 200 } as const;
/** Punkty za zadanie tygodniowe; punkty z zadań dziennych też wchodzą do paska tygodnia. */
export const WEEKLY_PTS = 50;
/** Dodatkowe punkty za zadanie „Nowość” (pojawia się w dniu odblokowania Areny, klanu, Run albo chowańców). */
export const NEW_BONUS = 10;
/** Progi skrzyń na pasku dnia (ze 100 punktów) i tygodnia (z 900: 7 dni po 100 i 4 zadania po 50). */
export const DAY_BOXES = [20, 40, 60, 80] as const;
export const WEEK_BOXES = [200, 400, 600] as const;
export const DAY_PTS_MAX = 100;
/** Darmowe wymiany zadania dziennie. */
export const MISSION_REROLLS = 1;

/** Kalendarz logowania: 7 dni, 7. dnia epicka umiejętność (od razu losowanie od rzadkości Epicki wzwyż, to nie przedmiot). */
/** Złoto w kalendarzu: codziennie, z każdym dniem więcej (w falach złota z najdalszego etapu). */
export const LOGIN_GOLD_WAVES = [500, 600, 700, 800, 1000, 1200, 1500] as const;
/**
 * Klejnoty za 7. dzień kalendarza (grudzień 2026). Klejnoty są w portfelu serwera: serwer dodaje je przy zapisie, w którym
 * kalendarz przeszedł przez 7. dzień — najwyżej raz na LOGIN_GEMS_GAP_MS (tydzień kalendarzowy z zapasem na strefy czasu).
 */
export const LOGIN_WEEK_GEMS = 10;
export const LOGIN_GEMS_GAP_MS = 5.5 * 86400000;

export const LOGIN_DAYS = [
  { n: 'Księgi Wiedzy' },
  { n: 'Worek rudy' },
  { n: 'Księgi Wiedzy' },
  { n: 'Zwoje zaklęć' },
  { n: 'Rzadka ruda' },
  { n: 'Kamienie i jajo' },
  { n: 'Epicka umiejętność' },
] as const;

/* ---------- samouczek ---------- */

export type TutTab = 'kuznia' | 'bohater' | 'nauka' | 'krainy' | 'lochy' | 'kodeks';

export interface TutStep {
  id: string;
  t: string;          // tytuł kroku
  d: string;          // co zrobić
  tab: TutTab;        // zakładka z przyciskiem
  target: string | string[]; // selektor wskazywanego elementu (pierwszy widoczny z listy)
  act?: 'tap' | 'look';       // „look” — bez dłoni i przyciemnienia (czekanie na postęp)
}

/**
 * Pierwsze 15 minut: pętla gry po kolei (wytop → ekwipunek → walka i ruda → ulepszenie kuźni), potem umiejętność, boss i loch.
 * Jeden krok to jedna czynność; tekst w dymku krótki (gracze nie czytają długich), resztę mówi sama gra.
 */
export const TUTORIAL: TutStep[] = [
  { id: 'smelt1', t: 'Wykuj broń', d: 'Bohater czeka na broń. Dotknij Wytop, a ruda zamieni się w przedmiot.', tab: 'kuznia', target: '.btn-forge' },
  { id: 'equip1', t: 'Załóż broń', d: 'Więcej Mocy to silniejszy bohater. Załóż miecz, a bohater ruszy do walki.', tab: 'kuznia', target: ['.result-actions .btn', '.dock-go.decide'] },
  { id: 'smelt3', t: 'Kuj dalej', d: 'Pokonani wrogowie zostawiają rudę. Przetop ją na kolejne części ekwipunku.', tab: 'kuznia', target: '.btn-forge' },
  { id: 'upgrade', t: 'Ulepsz kuźnię', d: 'Złoto z nagród wystarczy na ulepszenie. Lepsza kuźnia to rzadsze przedmioty.', tab: 'kuznia', target: '.upgrade-btn' },
  { id: 'stage5', t: 'Naprzód', d: 'Bohater walczy sam. Na 5. etapie odblokujesz umiejętności.', tab: 'kuznia', target: '.arena .track', act: 'look' },
  { id: 'skill', t: 'Pierwsza umiejętność', d: 'Otwórz Zwój zaklęć, a bohater nauczy się zaklęcia.', tab: 'bohater', target: ['.btn-scroll', '[data-sub="skills"]'] },
  { id: 'boss1', t: 'Boss krainy', d: 'Na 10. etapie czeka Herszt Bandytów. Wyzwij go!', tab: 'kuznia', target: ['.arena-actions .btn', '.arena .track'] },
  { id: 'dung1', t: 'Pierwszy loch', d: 'Lochy dają złoto i rudy. Wejdź do Skarbca Złota.', tab: 'lochy', target: ['.di-go', '.dungrow'] },
];

/** Tekst zadania z celem (nieznany rodzaj ze starego zapisu: pusty). */
export const missionText = (kind: MissionKind, goal: number) => {
  const d = MISSIONS[kind];
  if (!d) return '';
  return goal === 1 ? d.n.replace(': {n}', '') : d.n.replace('{n}', goal.toLocaleString(locale()));
};
