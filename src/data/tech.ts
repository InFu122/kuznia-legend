import type { TechId } from '../engine/types';

export type TechBranch = 'kucie' | 'walka' | 'ekonomia' | 'towarzysze';
export type TechEffect =
  | 'jumpRel' | 'saveOre' | 'forgeTime' | 'forgeCost' | 'autoSpeed'
  | 'dmgPct' | 'hpPct' | 'crit' | 'bossPct'
  | 'goldPct' | 'extraOre' | 'offlineMin' | 'rarePct'
  | 'eggPct' | 'hatchTime' | 'compPct' | 'compCost'
  | 'runeCost' | 'abyssPct' | 'keys' | 'bossLoot' | 'eggUp';

export interface TechDef {
  n: string;
  branch: TechBranch;
  eff: TechEffect;
  per: number;     // wartość efektu na poziom
  max: number;
  req: number;     // wymagany poziom kuźni
  b0: number;      // Księgi Wiedzy: koszt poziomu l (0-based) = b0 × (l + 1)
  d: string;       // opis z {v} = łączna wartość
  /**
   * Kolejne stopnie badania: [poziom kuźni, ile poziomów dochodzi]. Stopień II otwiera się na 40., III na 100. poziomie
   * kuźni — badania starczają na całą grę (kuźnia do 200), a nie tylko na pierwsze miesiące.
   */
  tiers?: readonly (readonly [number, number])[];
  /**
   * Grudzień 2026: badanie podzielone na `split` razy więcej poziomów, każdy o `split` razy mniejszym efekcie, koszcie
   * i czasie — razem tyle samo co dawniej. `per`, `max` i `tiers` są już w nowych poziomach; `b0` i wzory kosztu liczą
   * się w dawnych (poziom l to dawny poziom ⌊l / split⌋, a koszt dzieli się przez `split`).
   */
  split?: number;
  /**
   * Droższe dalsze poziomy: od poziomu `from` (liczonego od 0) Księgi i złoto ×`k`, a ostatni poziom trwa co najmniej
   * `floorH` godzin (wcześniejsze proporcjonalnie, jak próg I stopnia w tech.ts).
   */
  pricey?: { from: number; k: number; floorH: number };
  /** Mistrzostwo gałęzi: otwiera się po I stopniu wszystkich badań gałęzi, poziomy prawie bez końca. */
  mastery?: true;
  /** Drugi efekt tego samego badania (Mistrzostwo Walki: obrażenia i zdrowie). */
  eff2?: TechEffect;
}

/** Mistrzostwo gałęzi: tyle poziomów (praktycznie bez końca — sto poziomów to ponad 100 tys. Ksiąg). */
export const MASTERY_MAX = 100;
/** Kolejka badań: tyle badań może czekać za trwającym (Księgi i złoto płaci się przy dodaniu). */
export const TECH_QUEUE = 3;
/**
 * Miejsca w kolejce: pierwsze za darmo, drugie (150) i trzecie (500) kupuje się na zawsze za Klejnoty (po kolei). `TECH_SLOT_IDS[i]`
 * — zakup (i + 1). miejsca na liście jednorazowych zakupów `shop.once` (prowadzi ją serwer), `TECH_SLOT_GEMS[i]` — cena.
 */
export const TECH_SLOT_IDS = ['', 'kolejka2', 'kolejka3'] as const;
export const TECH_SLOT_GEMS = [0, 150, 500] as const;

/** Stopnie badań: od tych poziomów kuźni dochodzą kolejne poziomy istniejących badań. */
export const TECH_TIER_FORGE = [40, 100] as const;
const II = TECH_TIER_FORGE[0], III = TECH_TIER_FORGE[1];

export const TECH_BRANCHES: { id: TechBranch; n: string }[] = [
  { id: 'kucie', n: 'Kucie' },
  { id: 'walka', n: 'Walka' },
  { id: 'ekonomia', n: 'Ekonomia' },
  { id: 'towarzysze', n: 'Towarzysze' },
];

/** Drzewko technologii Akademii Kowalskiej. Odblokowuje się na 3. poziomie kuźni. */
export const TECH: Record<TechId, TechDef> = {
  // Grudzień 2026: badania z `split: 2` mają dwa razy więcej poziomów o połowę słabszych (łącznie bez zmian).
  k_hart: { n: 'Hartowanie', branch: 'kucie', eff: 'jumpRel', per: 1.25, max: 20, req: 3, b0: 2, d: '+{v}% szansy na przeskok (względnie)', tiers: [[II, 6], [III, 6]], split: 2 },
  k_miech: { n: 'Wielkie miechy', branch: 'kucie', eff: 'forgeTime', per: 1.5, max: 20, req: 5, b0: 2, d: '−{v}% czasu ulepszeń kuźni', split: 2 },
  k_auto: { n: 'Wprawne ręce', branch: 'kucie', eff: 'autoSpeed', per: 4, max: 10, req: 6, b0: 2, d: 'auto-wytop szybszy o {v}%', tiers: [[II, 6]], split: 2 },
  k_oszcz: { n: 'Oszczędny wytop', branch: 'kucie', eff: 'saveOre', per: 2, max: 10, req: 8, b0: 3, d: '{v}% szansy, że ruda się nie zużyje', tiers: [[II, 4], [III, 4]], split: 2 },
  k_tanie: { n: 'Cech kowali', branch: 'kucie', eff: 'forgeCost', per: 2, max: 10, req: 12, b0: 3, d: '−{v}% kosztu ulepszeń kuźni', split: 2 },
  w_ostrze: { n: 'Ostrze', branch: 'walka', eff: 'dmgPct', per: 3, max: 20, req: 3, b0: 1, d: '+{v}% obrażeń', tiers: [[II, 5], [III, 5]] },
  w_pancerz: { n: 'Pancerz', branch: 'walka', eff: 'hpPct', per: 3, max: 20, req: 3, b0: 1, d: '+{v}% zdrowia', tiers: [[II, 5], [III, 5]] },
  w_precyzja: { n: 'Precyzja', branch: 'walka', eff: 'crit', per: 0.5, max: 20, req: 7, b0: 2, d: '+{v}% szansy na krytyk', tiers: [[II, 6], [III, 6]], split: 2 },
  w_pogromca: { n: 'Łowca bossów', branch: 'walka', eff: 'bossPct', per: 1.5, max: 20, req: 10, b0: 2, d: '+{v}% obrażeń wobec bossów', tiers: [[II, 6], [III, 6]], split: 2 },
  // Listopad 2026: razem do +25% (dawniej +50% — złota było kilka razy za dużo).
  e_kupiec: { n: 'Kupiec', branch: 'ekonomia', eff: 'goldPct', per: 1.25, max: 20, req: 4, b0: 1, d: '+{v}% złota z walki i sprzedaży', split: 2 }, // bez kolejnych stopni: złota w późnej grze i tak jest dość
  e_gornik: { n: 'Górnik', branch: 'ekonomia', eff: 'extraOre', per: 1, max: 20, req: 4, b0: 1, d: '{v}% szansy na dodatkową rudę z fali', tiers: [[II, 6], [III, 6]], split: 2 },
  // Listopad 2026: 12 poziomów po 15 min, limit offline najwyżej 4 h (dawniej 14 + 4 poziomy po 30 min, do 10 h).
  // Grudzień 2026: poziomy 5–12 (limit ponad 2 h) ×3 Księgi i złoto, ostatni poziom 24 h — limit offline to cel średniej gry.
  e_noc: { n: 'Nocna zmiana', branch: 'ekonomia', eff: 'offlineMin', per: 15, max: 12, req: 5, b0: 1, d: '+{v} limitu nagród offline (bazowo 1 h)', pricey: { from: 4, k: 3, floorH: 24 } },
  e_poszuk: { n: 'Poszukiwacz', branch: 'ekonomia', eff: 'rarePct', per: 2.5, max: 20, req: 9, b0: 2, d: '+{v}% szansy na rzadką rudę (względnie)', tiers: [[II, 6], [III, 6]], split: 2 },
  t_hodowca: { n: 'Hodowca', branch: 'towarzysze', eff: 'eggPct', per: 5, max: 20, req: 8, b0: 2, d: '+{v}% szansy na jajo z bossów i lochów (względnie)', tiers: [[II, 6], [III, 6]], split: 2 },
  t_wylegarnia: { n: 'Wylęgarnia', branch: 'towarzysze', eff: 'hatchTime', per: 2.5, max: 20, req: 9, b0: 2, d: '−{v}% czasu wykluwania jaj', tiers: [[II, 4], [III, 4]], split: 2 },
  t_wiez: { n: 'Więź', branch: 'towarzysze', eff: 'compPct', per: 1, max: 20, req: 11, b0: 3, d: '+{v}% siły chowańców i wierzchowców', tiers: [[II, 6], [III, 6]], split: 2 },
  t_stajnia: { n: 'Stajnia', branch: 'towarzysze', eff: 'compCost', per: 2, max: 10, req: 13, b0: 3, d: '−{v}% Kamieni na ulepszenia chowańców i wierzchowców', tiers: [[II, 4], [III, 4]], split: 2 },
  // Badania późnej gry (od 30. poziomu kuźni)
  k_runy: { n: 'Mistrz run', branch: 'kucie', eff: 'runeCost', per: 4, max: 6, req: 30, b0: 4, d: '−{v}% złota i rudy na poziomy run', tiers: [[III, 4]] },
  w_otchlan: { n: 'Zew Otchłani', branch: 'walka', eff: 'abyssPct', per: 4, max: 10, req: 110, b0: 6, d: '+{v}% obrażeń wobec wrogów Otchłani' },
  e_klucz: { n: 'Klucznik', branch: 'ekonomia', eff: 'keys', per: 1, max: 1, req: 45, b0: 25, d: '+{v} klucz dziennie do każdego lochu z kluczami', tiers: [[III, 1]] },
  e_zyla: { n: 'Bogate złoża', branch: 'ekonomia', eff: 'bossLoot', per: 10, max: 8, req: 70, b0: 5, d: '+{v}% rzadkiej rudy z bossów krain', tiers: [[III, 4]] },
  t_gniazdo: { n: 'Złote gniazdo', branch: 'towarzysze', eff: 'eggUp', per: 4, max: 10, req: 60, b0: 5, d: '{v}% szansy, że jajo z bossa będzie o rzadkość lepsze' },
  // Mistrzostwo gałęzi (grudzień 2026): po I stopniu wszystkich badań gałęzi, 100 poziomów (praktycznie bez końca).
  // Koszt: 20 Ksiąg więcej z każdym poziomem, złoto jak część ulepszenia kuźni, czas od 1 h do 12 h (tech.ts).
  m_kucie: { n: 'Mistrzostwo Kucia', branch: 'kucie', eff: 'jumpRel', per: 0.5, max: MASTERY_MAX, req: 3, b0: 20, d: '+{v}% szansy na przeskok (względnie)', mastery: true },
  m_walka: { n: 'Mistrzostwo Walki', branch: 'walka', eff: 'dmgPct', eff2: 'hpPct', per: 0.5, max: MASTERY_MAX, req: 3, b0: 20, d: '+{v}% obrażeń i zdrowia', mastery: true },
  m_ekonomia: { n: 'Mistrzostwo Ekonomii', branch: 'ekonomia', eff: 'goldPct', per: 0.5, max: MASTERY_MAX, req: 4, b0: 20, d: '+{v}% złota z walki i sprzedaży', mastery: true },
  m_towarzysze: { n: 'Mistrzostwo Towarzyszy', branch: 'towarzysze', eff: 'compPct', per: 0.5, max: MASTERY_MAX, req: 8, b0: 20, d: '+{v}% siły chowańców i wierzchowców', mastery: true },
};
export const TECH_IDS = Object.keys(TECH) as TechId[];
export const TECH_UNLOCK_FORGE = 3;
