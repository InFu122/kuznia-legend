// Sklep, Klejnoty (waluta premium), reklamy z nagrodą i Przepustka Kowala. Te same liczby czyta gra i serwer.
import { seasonDef } from './seasons';

/* ---------- Klejnoty za prawdziwe pieniądze ---------- */

/** Pakiety Klejnotów. `id` = identyfikator produktu w Google Play. Ceny ustawia się tylko w Konsoli Play: gra pokazuje te z Google Play. */
/** `play` — identyfikator produktu w Google Play, gdy jest inny niż `id` (usuniętego identyfikatora Google nie pozwala użyć drugi raz). */
export interface GemPack { id: string; n: string; gems: number; bonus: number; once?: boolean; d?: string; play?: string }
export const GEM_PACKS: GemPack[] = [
  { id: 'starter', play: 'starter_pack', n: 'Pakiet Nowicjusza', gems: 300, bonus: 0, once: true, d: '300 Klejnotów, 10 Ksiąg Wiedzy, 2 Zwoje zaklęć i Rzadkie jajo, tylko raz' },
  { id: 'gems_100', n: 'Garść Klejnotów', gems: 100, bonus: 0 },
  { id: 'gems_550', n: 'Sakiewka Klejnotów', gems: 500, bonus: 50 },
  { id: 'gems_1200', n: 'Szkatuła Klejnotów', gems: 1000, bonus: 200 },
  { id: 'gems_2600', n: 'Kufer Klejnotów', gems: 2000, bonus: 600 },
  { id: 'gems_7000', n: 'Skarbiec Klejnotów', gems: 5000, bonus: 2000 },
];
/** Identyfikator produktu w Google Play. */
export const playId = (p: GemPack) => p.play ?? p.id;
/** Pakiet po identyfikatorze produktu z Google Play. */
export const packByPlayId = (pid: string) => GEM_PACKS.find(p => playId(p) === pid);
export const STARTER_EXTRA = { books: 10, scrolls: 2, eggs: { 2: 1 } };

/* ---------- towary za Klejnoty ---------- */

export type GemItemId = 'zloto' | 'kamienie' | 'siodlo' | 'jajo' | 'klucze';
export interface GemItem { n: string; d: string; cost: number; day: number; need?: 'skills' | 'pets' | 'mounts' | 'dungeons' }
/**
 * Towary za Klejnoty z dziennym limitem (od północy UTC). Listopad 2026: bez Ksiąg Wiedzy, Zwojów zaklęć i Wozu rudy
 * (Księgi i Zwoje tylko z gry; Wóz dawał 600 najlepszej rudy dziennie, czyli wprost rzadsze przedmioty), Kamienie raz dziennie.
 */
export const GEM_SHOP: Record<GemItemId, GemItem> = {
  zloto: { n: 'Sakwa złota', d: 'złoto za 300 fal z najdalszego etapu', cost: 40, day: 5 },
  kamienie: { n: 'Kamienie ×30', d: 'do poziomów chowańców i wierzchowców', cost: 40, day: 1 },
  siodlo: { n: 'Siodło', d: 'losuje wierzchowca', cost: 120, day: 1, need: 'mounts' },
  jajo: { n: 'Rzadkie jajo', d: 'wykluwa chowańca co najmniej rzadkiego', cost: 150, day: 1, need: 'pets' },
  klucze: { n: 'Komplet kluczy', d: 'odnawia dzisiejsze klucze do wszystkich lochów', cost: 80, day: 1, need: 'dungeons' },
};
export const GEM_ITEM_IDS = Object.keys(GEM_SHOP) as GemItemId[];

/**
 * Przyspieszenie Klejnotami: kuźnia i badania w Nauce — 1 Klejnot za każdą rozpoczętą minutę (kuźnia i Nauka
 * to główne źródła siły, więc pieniądze nie mogą ich tanio zastąpić). Zawsze co najmniej 1.
 */
export const SPEEDUP_MIN_PER_GEM = { forge: 1, tech: 1 } as const;
export const speedupGems = (ms: number, what: 'forge' | 'tech' = 'forge') =>
  (ms > 0 ? Math.max(1, Math.ceil(ms / 60000 / SPEEDUP_MIN_PER_GEM[what])) : 0);

/**
 * Pierwsze przyspieszenie ulepszenia kuźni za darmo (samouczek): raz na konto, przy ulepszeniu najwyżej do poziomu `maxLvl`
 * (żeby nie odkładać go na wielogodzinne ulepszenie). Zużyte jest na liście `once` (shop/iap) pod kluczem `key`.
 */
export const FREE_SPEEDUP = { key: 'przyspieszenie-gratis', maxLvl: 3 } as const;

/** Darmowy prezent dnia w sklepie: złoto za 100 fal i 30 sztuk najlepszej rudy. */
export const DAILY_GIFT = { goldWaves: 500, ore: 30 };

/* ---------- reklamy z nagrodą ---------- */

export type BuffId = 'ruda' | 'zloto';
/** Wzmocnienia za obejrzaną reklamę: ×2 ruda albo ×2 złoto z fal (także w nagrodach za nieobecność) przez godzinę. */
export const AD_BUFFS: Record<BuffId, { n: string; d: string; mult: number; ms: number; day: number }> = {
  ruda: { n: 'Gorączka rudy', d: '×2 ruda z fal przez godzinę', mult: 2, ms: 3600000, day: 4 },
  zloto: { n: 'Złota passa', d: '×2 złoto z fal przez godzinę', mult: 2, ms: 3600000, day: 4 },
};
export const BUFF_IDS = Object.keys(AD_BUFFS) as BuffId[];
export const AD = {
  GEMS: 5,                    // Klejnoty za reklamę (sklep i ikonka na polu walki); grudzień 2026: 5 zamiast 10
  GEMS_DAY: 1,
  BUFF_MAX_MS: 3 * 3600000,   // kolejne reklamy przedłużają wzmocnienie najwyżej do 3 godzin naprzód
  OFFER_EVERY_MS: 4 * 60000,  // co tyle minut gry na polu walki pojawia się ikonka reklamy
  OFFER_SHOW_MS: 90000,       // ikonka znika po 1,5 minuty
  TEST_AD_MS: 5000,           // reklama testowa (zanim gra dostanie prawdziwe reklamy)
  ARENA_DAY: 2,               // +1 walka na arenie za reklamę — tyle razy dziennie
  UP_PCT: 10,                 // reklama skraca ulepszenie kuźni albo badanie o 10% jego pełnego czasu…
  UP_MIN_MS: 5 * 60000,       // …co najmniej o 5 minut; raz na jedno ulepszenie i raz na jedno badanie
} as const;
/** O ile reklama skraca ulepszenie albo badanie o pełnym czasie `full`, gdy zostało `left`. */
export const adUpCut = (full: number, left: number) => Math.max(0, Math.min(left, Math.max(AD.UP_MIN_MS, Math.round((full * AD.UP_PCT) / 100))));
/** Rodzaje reklam z nagrodą (dzienne liczniki w sklepie). */
export type AdKind = BuffId | 'gems' | 'arena';
/** Ile reklam danego rodzaju dziennie. */
export const adMax = (k: AdKind): number => (k === 'gems' ? AD.GEMS_DAY : k === 'arena' ? AD.ARENA_DAY : AD_BUFFS[k]?.day ?? 0);

/* ---------- Przepustka Kowala ---------- */

export const PASS = {
  LEVELS: 30,
  XP_PER_LVL: 1200,             // 30 poziomów = 36 000 pkt ≈ 24 dni z dziennym limitem (sezon ma 28)
  DAY_CAP: 1500,              // najwyżej tyle punktów przepustki dziennie
  SEASON_DAYS: 28,
  EPOCH: Date.UTC(2026, 9, 26), // poniedziałek 26 października 2026 — początek sezonu 1
  PREM_COST: 500,             // złota ścieżka za Klejnoty
  // punkty: wytop 0,1 · wróg 0,02 · boss krainy 40 · klucz w lochu 20 · piętro Wieży 5
  XP_SMELT: 0.1, XP_KILL: 0.02, XP_BOSS: 40, XP_KEY: 20, XP_TOWER: 5,
} as const;

/** Nagroda przepustki: rodzaj i ilość (złoto liczone w falach z najdalszego etapu, ruda — najlepsza wytapiana, `divine` — Boska Ruda). */
export type PassKind = 'gold' | 'ore' | 'divine' | 'books' | 'stones' | 'scrolls' | 'gems' | 'egg' | 'saddles' | 'seals' | 'skin' | 'frame';
/** `id` — peleryna albo ramka (dla rodzaju `skin` / `frame`). */
export interface PassItem { k: PassKind; n: number; id?: string; once?: boolean }
export interface PassLevel { free: PassItem[]; prem: PassItem[] }

/**
 * Nagrody 30 poziomów. Co poziom jedna nagroda na każdej ścieżce; co 5 poziomów kamień milowy (Klejnoty i coś więcej).
 * Sezon z własnymi kosmetykami: ramka sezonu na 20. darmowym, peleryna sezonu na 30. złotym. Dawne kosmetyki przepustki
 * (Proporzec, Płaszcz Wędrowca, Szkarłatny Płaszcz) są jednorazowe (`once`): kto je ma, nie widzi ich i nie dostaje nic w zamian.
 */
function passLevels(season?: { frame?: string; cape?: string }): PassLevel[] {
  const out: PassLevel[] = [];
  const own = !!season?.frame;
  for (let L = 1; L <= PASS.LEVELS; L++) {
    const c = (L - 1) % 4;
    const free: PassItem[] = L % 5 === 0 ? [{ k: 'gems', n: 15 }]
      : [[{ k: 'gold', n: 80 + 10 * L }], [{ k: 'ore', n: 30 + 3 * L }], [{ k: 'books', n: 1 + Math.floor(L / 10) }], [{ k: 'stones', n: 10 + Math.floor(L / 2) }]][c] as PassItem[];
    const prem: PassItem[] = [[{ k: 'gold', n: 200 + 20 * L }], [{ k: 'ore', n: 80 + 6 * L }], [{ k: 'books', n: 3 + Math.floor(L / 6) }], [{ k: 'scrolls', n: 1 }]][c] as PassItem[];
    if (L % 5 === 0) prem.push({ k: 'gems', n: L === PASS.LEVELS ? 100 : 30 });
    if (own) {
      if (L === 10) free.push({ k: 'egg', n: 1 });
      if (L === 20) free.push({ k: 'frame', n: 1, id: season!.frame });
      if (L === 25) free.push({ k: 'skin', n: 1, id: 'nocny', once: true });
      if (L === 30) free.push({ k: 'egg', n: 2 }, { k: 'stones', n: 20 });
    } else if (L === 20) free.push({ k: 'skin', n: 1, id: 'nocny', once: true });
    if (L === 10) prem.push({ k: 'egg', n: 2 }, { k: 'frame', n: 1, id: 'przepustka', once: true });
    if (L === 15) prem.push({ k: 'saddles', n: 1 });
    if (L === 20) prem.push({ k: 'egg', n: 3 });
    if (L === 25) prem.push({ k: 'seals', n: 2 }, ...(own ? [{ k: 'skin', n: 1, id: 'szkarlat', once: true } as PassItem] : []));
    if (L === 30) prem.push({ k: 'egg', n: 4 }, { k: 'divine', n: 1 }, own ? { k: 'skin', n: 1, id: season!.cape } : { k: 'skin', n: 1, id: 'szkarlat', once: true });
    out.push({ free, prem });
  }
  return out;
}
/** Nagrody kolejnych poziomów dawnych sezonów (indeks 0 = poziom 1). */
export const PASS_LEVELS = passLevels();
/** Nagrody poziomów w sezonie `n` (z kosmetykami sezonu, gdy je ma). */
export const passLevelsFor = (n: number): PassLevel[] => passLevels(seasonDef(n));
