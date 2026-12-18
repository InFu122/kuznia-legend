// Wydarzenia co 2 tygodnie z lochem sezonowym. Do 17.01.2027 na zmianę Festiwal Kuźni, Wielkie Łowy, Noc Upiorów;
// od 18.01.2027 kalendarz roczny (`EVENT_YEAR`, 26 wydarzeń, potem od początku), zob. plan przepustek i wydarzeń na rok.
import type { FoeType } from '../engine/types';
import type { FrameId, SkinId } from './cosmetics';
import { PASS, type PassItem } from './shop';

export type EventKind = 'kuznia' | 'lowy' | 'upiory' | 'wieza' | 'smoki' | 'wiosna' | 'gwiazdy' | 'zniwa' | 'jarmark';
export interface EventDef {
  n: string;            // nazwa wydarzenia
  cur1: string;         // punkt wydarzenia („Iskra”)
  cur: string;          // punkty wydarzenia (liczba mnoga, np. „Iskry”)
  curGen: string;       // dopełniacz („Iskier”)
  d: string;            // za co są punkty
  dung: string;         // loch sezonowy
  foes: string[];       // wrogowie lochu
  boss: string;         // boss ostatniego piętra
  type: FoeType;
  skin?: SkinId;        // peleryna za ostatni próg (nowe wydarzenie dostaje ją przed pierwszym startem)
  frame?: FrameId;      // ramka za ostatni próg
  /** Punkty za: wytop, wroga, bossa krainy, klucz w lochu, piętro Wieży. */
  w: { sm: number; k: number; b: number; keys: number; tw: number };
}

export const EVENTS: Record<EventKind, EventDef> = {
  kuznia: {
    n: 'Festiwal Kuźni', cur1: 'Iskra', cur: 'Iskry', curGen: 'Iskier', d: 'Każdy wytop to Iskra (także auto-wytop). Bossowie krain i klucze w lochach też sypią Iskrami.',
    dung: 'Ognista Otchłań', foes: ['Ognisty chochlik', 'Lawowy golem', 'Salamandra', 'Żarzący się szkielet'], boss: 'Władca Płomieni', type: 'Demony', skin: 'ognisty', frame: 'iskra',
    w: { sm: 1, k: 0.02, b: 10, keys: 10, tw: 1 },
  },
  lowy: {
    n: 'Wielkie Łowy', cur1: 'Trofeum', cur: 'Trofea', curGen: 'Trofeów', d: 'Co 10 pokonanych wrogów to Trofeum, boss krainy: 30. Liczą się też nagrody za nieobecność.',
    dung: 'Lodowa Grota', foes: ['Lodowy wilk', 'Śnieżny troll', 'Mroźny niedźwiedź', 'Szronowy gryf'], boss: 'Pradawny Mamut', type: 'Bestie', skin: 'lowca', frame: 'szron',
    w: { sm: 0.2, k: 0.1, b: 30, keys: 10, tw: 1 },
  },
  upiory: {
    n: 'Noc Upiorów', cur1: 'Świeca', cur: 'Świece', curGen: 'Świec', d: 'Każdy klucz zużyty w lochu to 40 Świec, piętro Wieży Wyzwań: 5.',
    dung: 'Nawiedzone Katakumby', foes: ['Błędny ognik', 'Upiór', 'Kościany rycerz', 'Banshee'], boss: 'Królowa Upiorów', type: 'Nieumarli', skin: 'upiorny', frame: 'widmo',
    w: { sm: 0.2, k: 0.02, b: 10, keys: 40, tw: 5 },
  },
  wieza: {
    n: 'Oblężenie Wieży', cur1: 'Błyskawica', cur: 'Błyskawice', curGen: 'Błyskawic', d: 'Każde piętro Wieży Wyzwań to 25 Błyskawic, klucz zużyty w lochu: 30. Bossowie krain też się liczą.',
    dung: 'Wieża Burz', foes: ['Burzowy sokół', 'Harpia', 'Chochlik', 'Burzowa wywerna'], boss: 'Władca Burz', type: 'Demony', skin: 'obleznik', frame: 'blanki',
    w: { sm: 0, k: 0, b: 10, keys: 30, tw: 25 },
  },
  smoki: {
    n: 'Smocze Polowanie', cur1: 'Smocza Łuska', cur: 'Smocze Łuski', curGen: 'Smoczych Łusek', d: 'Boss krainy to 60 Smoczych Łusek, klucz zużyty w lochu: 30.',
    dung: 'Smocze Gniazdo', foes: ['Wywerna', 'Smoczy kultysta', 'Młody smok', 'Magmowy golem'], boss: 'Smocza Matka', type: 'Smoki', skin: 'smokobojca', frame: 'smocze_oko',
    w: { sm: 0, k: 0, b: 60, keys: 30, tw: 0 },
  },
  wiosna: {
    n: 'Święto Wiosny', cur1: 'Pąk', cur: 'Pąki', curGen: 'Pąków', d: 'Co 50 pokonanych wrogów to Pąk, klucz zużyty w lochu: 15.',
    dung: 'Dziki Gaj', foes: ['Leśny wilk', 'Dzik', 'Grzybołak', 'Olbrzymi pająk'], boss: 'Pradawny Ent', type: 'Bestie', skin: 'wianki', frame: 'wianek',
    w: { sm: 0, k: 0.02, b: 0, keys: 15, tw: 0 },
  },
  gwiazdy: {
    n: 'Gwiezdny Deszcz', cur1: 'Odłamek Gwiazdy', cur: 'Odłamki Gwiazd', curGen: 'Odłamków Gwiazd', d: 'Co 10 wytopów to 3 Odłamki Gwiazd, piętro Wieży Wyzwań: 20.',
    dung: 'Krater Meteoru', foes: ['Gwiezdny pomiot', 'Pustkowiec', 'Strażnik krateru', 'Kryształowy golem'], boss: 'Gwiezdny Golem', type: 'Bestie', skin: 'meteorowy', frame: 'smuga',
    w: { sm: 0.3, k: 0, b: 0, keys: 0, tw: 20 },
  },
  zniwa: {
    n: 'Złote Żniwa', cur1: 'Kłos', cur: 'Kłosy', curGen: 'Kłosów', d: 'Co 100 pokonanych wrogów to Kłos, co 10 wytopów też.',
    dung: 'Spichlerz Zbójców', foes: ['Wściekły pies', 'Kret olbrzymi', 'Goblin z workiem', 'Dziki odyniec'], boss: 'Król Szczurów', type: 'Bestie', skin: 'zniwiarski', frame: 'klosowa',
    w: { sm: 0.1, k: 0.01, b: 0, keys: 0, tw: 0 },
  },
  jarmark: {
    n: 'Zimowy Jarmark', cur1: 'Piernik', cur: 'Pierniki', curGen: 'Pierników', d: 'Wszystko po trochu: wytopy, wrogowie, bossowie krain, klucze w lochach i piętra Wieży.',
    dung: 'Mroźny Jarmark', foes: ['Śnieżny wilk', 'Yeti', 'Lodowy żywiołak', 'Chochlik'], boss: 'Mroźny Krampus', type: 'Demony', skin: 'jarmarczny', frame: 'piernikowa',
    w: { sm: 0.1, k: 0.005, b: 20, keys: 15, tw: 5 },
  },
};
/** Kolejność przed kalendarzem rocznym (wydarzenia 0–5, do 17.01.2027). */
export const EVENT_ORDER: EventKind[] = ['kuznia', 'lowy', 'upiory'];
/** Pierwsze wydarzenie kalendarza rocznego (18.01.2027, razem z sezonem 4 przepustki). */
export const EVENT_YEAR_FROM = 6;
/** Rok wydarzeń: po 2 w każdym z 13 sezonów (jak tabela w planie na rok), potem od początku. */
export const EVENT_YEAR: EventKind[] = [
  'kuznia', 'wieza', 'smoki', 'upiory', 'lowy', 'wiosna', 'kuznia', 'wieza', 'wiosna', 'smoki', 'upiory', 'kuznia', 'wieza',
  'smoki', 'gwiazdy', 'zniwa', 'lowy', 'zniwa', 'kuznia', 'wieza', 'upiory', 'gwiazdy', 'lowy', 'smoki', 'jarmark', 'lowy',
];
/** Rodzaj wydarzenia numer `i` (0 = od 26.10.2026). */
export function eventKindAt(i: number): EventKind {
  if (i < EVENT_YEAR_FROM) return EVENT_ORDER[((i % EVENT_ORDER.length) + EVENT_ORDER.length) % EVENT_ORDER.length];
  return EVENT_YEAR[(i - EVENT_YEAR_FROM) % EVENT_YEAR.length];
}

export const EVENT = {
  DAYS: 14,
  EPOCH: PASS.EPOCH,     // pierwsze wydarzenie zaczyna się razem z 1. sezonem przepustki
  DAY_CAP: 400,          // punkty z codziennej gry (bez lochu sezonowego) — najwyżej tyle dziennie
  KEYS: 2,               // klucze do lochu sezonowego dziennie
  FLOORS: 10,
  FLOOR_PTS: 4,          // punkty za piętro: 4 + piętro (do 18.12.2026: 10 + 5 × piętro, gdy mało kto dochodził dalej niż do 4. piętra)
  FLOOR_STEP: 1,
  FRONT_GAP: 12,         // piętro 1 = 11 etapów przed najdalszym etapem kampanii, każde następne o etap dalej…
  STRENGTH_STEP: 0.03,   // …i +3% siły; boss (10. piętro) 2 etapy przed frontem
  BOSS_HP: 0.6,          // Zdrowie bossa lochu względem bossa krainy (było 0,8)
  RUN_CHECK: 375,        // kontrola zapisu na serwerze: punkty za jedno przejście liczone hojnie (dawne zasady), żeby stare wersje gry przechodziły
} as const;
/** Najwięcej punktów za jedno przejście lochu sezonowego. */
export const EVENT_RUN_MAX = Array.from({ length: EVENT.FLOORS }, (_, i) => EVENT.FLOOR_PTS + EVENT.FLOOR_STEP * (i + 1)).reduce((a, b) => a + b, 0);

/** Progi nagród wydarzenia (rosnąco). Ostatni daje też pelerynę i ramkę wydarzenia (Kodeks → Wygląd). */
export const EVENT_MILESTONES: { pts: number; r: PassItem[] }[] = [
  { pts: 100, r: [{ k: 'gold', n: 100 }] },
  { pts: 250, r: [{ k: 'ore', n: 60 }] },
  { pts: 500, r: [{ k: 'books', n: 3 }] },
  { pts: 800, r: [{ k: 'stones', n: 30 }] },
  { pts: 1200, r: [{ k: 'gold', n: 250 }] },
  { pts: 1700, r: [{ k: 'scrolls', n: 1 }] },
  { pts: 2300, r: [{ k: 'ore', n: 150 }] },
  { pts: 3000, r: [{ k: 'egg', n: 2 }] },
  { pts: 3800, r: [{ k: 'books', n: 6 }] },
  { pts: 4700, r: [{ k: 'saddles', n: 1 }] },
  { pts: 5700, r: [{ k: 'seals', n: 2 }] },
  { pts: 7000, r: [{ k: 'egg', n: 3 }, { k: 'scrolls', n: 2 }, { k: 'divine', n: 1 }] },
];
