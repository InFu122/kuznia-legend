// Misje dzienne i tygodniowe, kalendarz logowania, samouczek.
import type { MissionKind } from '../engine/types';
import { locale } from '../i18n/core';

export interface MissionDef {
  kind: MissionKind;
  n: string;          // opis z {n} = cel (przy celu 1 część „: {n}” znika)
  daily: number;      // cel dzienny (0 = nie ma w dziennych)
  weekly: number;     // cel tygodniowy (0 = nie ma w tygodniowych)
}

/**
 * Pula misji. Silnik losuje 5 dziennych spośród odblokowanych i 4 tygodniowe. Listopad 2026: dzienne nieco trudniejsze
 * (testerzy robili je w kilka minut), a w puli są tylko misje wykonalne każdego dnia: badanie trwa często dłużej niż
 * dobę (jest tylko w tygodniowych), lepsze przedmioty do założenia trafiają się rzadko po 25. poziomie kuźni, bossa
 * zawsze można pokonać w Leżu Bossów (3 klucze dziennie).
 */
export const MISSIONS: Record<MissionKind, MissionDef> = {
  smelt: { kind: 'smelt', n: 'Przetop rudy: {n}', daily: 60, weekly: 500 },
  wave: { kind: 'wave', n: 'Pokonaj fale wrogów: {n}', daily: 250, weekly: 2000 },
  boss: { kind: 'boss', n: 'Pokonaj bossów: {n}', daily: 2, weekly: 12 },
  jump: { kind: 'jump', n: 'Wykuj przedmioty z przeskokiem: {n}', daily: 6, weekly: 40 },
  sell: { kind: 'sell', n: 'Sprzedaj przedmioty: {n}', daily: 20, weekly: 0 },
  equip: { kind: 'equip', n: 'Załóż nowe przedmioty: {n}', daily: 3, weekly: 0 },
  dung: { kind: 'dung', n: 'Ukończ wyprawy do lochów: {n}', daily: 2, weekly: 12 },
  research: { kind: 'research', n: 'Rozpocznij badania w Akademii: {n}', daily: 0, weekly: 2 },
  scroll: { kind: 'scroll', n: 'Otwórz Zwój zaklęć: {n}', daily: 1, weekly: 0 },
};
export const DAILY_COUNT = 5;
export const WEEKLY_COUNT = 4;
/** Nagroda za każdą misję dzienną: Księgi Wiedzy (grudzień 2026; dawniej złoto za 25 fal, niewidoczne na tle walki). */
export const DAILY_BOOKS = 2;
/** Nagroda tygodniowa za każdą misję: Księgi Wiedzy. */
export const WEEKLY_BOOKS = 5;
/** Misja „Załóż nowe przedmioty” tylko do tego poziomu kuźni (później lepszy przedmiot trafia się rzadko). */
export const EQUIP_MISSION_MAX_FORGE = 25;

/** Kalendarz logowania: 7 dni, 7. dnia epicka umiejętność (od razu losowanie od rzadkości Epicki wzwyż, to nie przedmiot). */
/** Złoto w kalendarzu: codziennie, z każdym dniem więcej (w falach złota z najdalszego etapu). */
export const LOGIN_GOLD_WAVES = [500, 600, 700, 800, 1000, 1200, 1500] as const;
/**
 * Klejnoty za 7. dzień kalendarza (grudzień 2026). Klejnoty są w portfelu serwera: serwer dodaje je przy zapisie, w którym
 * kalendarz przeszedł przez 7. dzień — najwyżej raz na LOGIN_GEMS_GAP_MS (tydzień kalendarzowy z zapasem na strefy czasu).
 */
export const LOGIN_WEEK_GEMS = 10;
export const LOGIN_GEMS_GAP_MS = 5.5 * 86400000;
/** Złoto za misję obok Ksiąg (w falach złota z najdalszego etapu). */
export const MISSION_GOLD_WAVES = { daily: 100, weekly: 400 } as const;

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

/** Tekst misji z celem. */
export const missionText = (kind: MissionKind, goal: number) =>
  goal === 1 ? MISSIONS[kind].n.replace(': {n}', '') : MISSIONS[kind].n.replace('{n}', goal.toLocaleString(locale()));
