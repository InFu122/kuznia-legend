// Umiejętności, chowańce i wierzchowce. Rzadkość (0–4) korzysta z nazw i kolorów RAR: Zwykły … Legendarny.
import type { MountId, PetId, SkillId } from '../engine/types';

/* ---------- umiejętności ---------- */

export type SkillKind = 'dmg' | 'shield' | 'heal' | 'buffDmg' | 'buffSpd' | 'buffLs' | 'stun' | 'dot' | 'buffDef' | 'meteor'
  | 'slow' | 'multi' | 'mark';

export interface SkillDef {
  n: string;
  r: number;           // rzadkość 0–4
  kind: SkillKind;
  v: number;           // wartość na 1. poziomie (% obrażeń, % zdrowia, % premii albo sekundy ogłuszenia)
  dur: number;         // czas działania w ms (wzmocnienia, tarcza, jad, znak, spowolnienie)
  cd: number;          // odnowienie w ms
  d: string;           // opis z {v}
  /** Meteoryt: stałe ogłuszenie w sekundach (nie rośnie z poziomem). */
  stun?: number;
  /** Podwójne Cięcie: liczba ciosów po `v`% (każdy może być krytyczny). */
  hits?: number;
  /** Drugi efekt (rośnie z poziomem jak `v`): +% obrażeń na czas `dur` (Krwawe Ostrze). */
  xDmg?: number;
  /** Drugi efekt (stały): +% szansy na krytyk na czas `dur` (Gniew Burzy). */
  xCrit?: number;
  /** Drugi efekt (rośnie z poziomem): podpalenie, łącznie `burn`% obrażeń przez `burnDur` ms (Oddech Smoka). */
  burn?: number; burnDur?: number;
  /** Eliksir: leczy, gdy zdrowie spadnie poniżej tej części (domyślnie 0,6). */
  below?: number;
}

/**
 * Trzy umiejętności rzucają się same, gdy są gotowe. Duplikaty ze Zwojów podnoszą poziom.
 * Grudzień 2026 (umiejętności na nowo): krótsze odnowienie i mniejsze trafienia, żeby każda wchodziła 2–4 razy w walce
 * z bossem; siła rośnie o ok. 10% na stopień rzadkości (na sekundę: Zwykły ok. 18%, Legendarny ok. 26% obrażeń), a rzadkość
 * daje ciekawszy efekt (legendarne: dwa efekty albo wzmacnianie innych). Wcześniej Oddech Smoka 600% co 22 s kładł bossa
 * jednym uderzeniem.
 */
export const SKILLS: Record<SkillId, SkillDef> = {
  deszcz: { n: 'Deszcz Strzał', r: 0, kind: 'dmg', v: 75, dur: 0, cd: 4000, d: 'zadaje {v}% obrażeń' },
  tarcza: { n: 'Tarcza Run', r: 0, kind: 'shield', v: 13, dur: 5000, cd: 9000, d: 'tarcza pochłania {v}% zdrowia przez 5 s' },
  siec: { n: 'Rzut Sieci', r: 0, kind: 'slow', v: 30, dur: 4000, cd: 8000, d: 'wróg atakuje o {v}% wolniej przez 4 s' },
  okrzyk: { n: 'Okrzyk Bojowy', r: 1, kind: 'buffDmg', v: 40, dur: 4000, cd: 8000, d: '+{v}% obrażeń przez 4 s' },
  eliksir: { n: 'Eliksir Życia', r: 1, kind: 'heal', v: 12, dur: 0, cd: 8000, below: 0.8, d: 'leczy {v}% zdrowia, gdy spadnie poniżej 80%' },
  ciecie: { n: 'Podwójne Cięcie', r: 1, kind: 'multi', v: 55, hits: 2, dur: 0, cd: 5000, d: 'dwa ciosy po {v}% obrażeń, każdy może być krytyczny' },
  kula: { n: 'Ognista Kula', r: 2, kind: 'dmg', v: 140, dur: 0, cd: 6000, d: 'zadaje {v}% obrażeń' },
  nova: { n: 'Lodowa Nova', r: 2, kind: 'stun', v: 2, dur: 0, cd: 8000, d: 'zamraża wroga na {v} s' },
  jad: { n: 'Jadowy Pocisk', r: 2, kind: 'dot', v: 160, dur: 4000, cd: 6000, d: 'zatruwa wroga: {v}% obrażeń przez 4 s' },
  krwawe: { n: 'Krwawe Ostrze', r: 3, kind: 'buffLs', v: 15, xDmg: 10, dur: 4000, cd: 9000, d: '+{v}% kradzieży życia i więcej obrażeń przez 4 s' },
  burza: { n: 'Gniew Burzy', r: 3, kind: 'buffSpd', v: 45, xCrit: 10, dur: 4000, cd: 9000, d: '+{v}% szybkości ataku i szansy na krytyk przez 4 s' },
  skora: { n: 'Kamienna Skóra', r: 3, kind: 'buffDef', v: 25, dur: 4500, cd: 8000, d: 'otrzymujesz o {v}% mniej obrażeń przez 4,5 s' },
  oddech: { n: 'Oddech Smoka', r: 4, kind: 'dmg', v: 130, burn: 110, burnDur: 4000, dur: 0, cd: 8000, d: 'zadaje {v}% obrażeń i podpala wroga' },
  meteor: { n: 'Meteoryt', r: 4, kind: 'meteor', v: 160, dur: 0, cd: 8000, stun: 1.5, d: 'zadaje {v}% obrażeń i ogłusza wroga na 1,5 s' },
  znak: { n: 'Znak Łowcy', r: 4, kind: 'mark', v: 45, dur: 6000, cd: 9000, d: 'wróg otrzymuje o {v}% więcej obrażeń przez 6 s' },
};
/** Kamienna Skóra: najwyżej tyle % mniej otrzymywanych obrażeń. */
export const DEF_MAX = 60;
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const SKILL_SLOTS = 3;
/** Pierwsze rzucenie w walce: umiejętności po kolei (miejsca 1, 2, 3), żeby nie wchodziły wszystkie naraz. */
export const SKILL_START_MS = [1500, 3000, 4500];
export const SKILL_MAX = 10;
/** Wartość umiejętności rośnie o 8% bazowej na poziom. */
export const SKILL_GROWTH = 0.08;

/* ---------- chowańce ---------- */

export type PetTrait = 'crit' | 'goldPct' | 'hpPct' | 'eldmg' | 'rarePct' | 'spd' | 'ls' | 'regen' | 'bossPct' | 'revive' | 'dbl' | 'dodge' | 'critd';

export interface PetDef {
  n: string;
  r: number;
  atk: number;         // obrażenia ataku chowańca w % obrażeń bohatera
  int: number;         // odstęp między atakami w ms
  trait: PetTrait;
  tv: number;          // wartość cechy na 1. poziomie
  d: string;           // opis cechy z {v}
  /** Druga cecha (rośnie z poziomem i gwiazdkami tak samo jak pierwsza). */
  trait2?: PetTrait; tv2?: number; d2?: string;
  /** Przebudzenie: cecha, którą epicki lub legendarny chowaniec dostaje przy komplecie gwiazdek (rośnie z poziomem). */
  aw?: PetTrait; awv?: number; awd?: string;
}

export const PETS: Record<PetId, PetDef> = {
  wilczek: { n: 'Wilczek', r: 0, atk: 12, int: 1500, trait: 'crit', tv: 3, d: '+{v}% szansy na krytyk' },
  kruk: { n: 'Kruk', r: 0, atk: 8, int: 1200, trait: 'goldPct', tv: 2, d: '+{v}% złota (najwyżej 10%)' },
  zolw: { n: 'Żółw Skalny', r: 1, atk: 9, int: 2000, trait: 'hpPct', tv: 10, d: '+{v}% zdrowia' },
  salamandra: { n: 'Salamandra', r: 1, atk: 13, int: 1500, trait: 'eldmg', tv: 8, d: '+{v}% obrażeń z żywiołów' },
  sowa: { n: 'Sowa Śnieżna', r: 2, atk: 11, int: 1300, trait: 'rarePct', tv: 15, d: '+{v}% szansy na rzadką rudę (względnie)' },
  // Grudzień 2026: Gryfiątko 5 (dawniej 8 — rzadkie biło legendarne), Wilkor mniej kradzieży życia (limit 15%) i podwójny cios,
  // Feniks zamiast regeneracji (limit 3%/s osiągał już w połowie) Odrodzenie raz na walkę.
  gryfiatko: { n: 'Gryfiątko', r: 2, atk: 16, int: 1400, trait: 'spd', tv: 5, d: '+{v}% szybkości ataku' },
  wilkor: { n: 'Wilkor Cienia', r: 3, atk: 20, int: 1300, trait: 'ls', tv: 2.5, d: '+{v}% kradzieży życia', trait2: 'dbl', tv2: 2, d2: '{v}% szansy na podwójny cios',
    aw: 'dodge', awv: 0.8, awd: '+{v}% uniku' },
  feniks: { n: 'Feniks', r: 4, atk: 24, int: 1500, trait: 'revive', tv: 10, d: 'Odrodzenie: raz na przeciwnika bohater wstaje z {v}% zdrowia (najwyżej 50%)',
    aw: 'regen', awv: 0.2, awd: '+{v}% regeneracji zdrowia na sekundę' },
  // Grudzień 2026: drugi epicki chowaniec.
  skarabeusz: { n: 'Złoty Skarabeusz', r: 3, atk: 17, int: 1100, trait: 'critd', tv: 8, d: '+{v}% obrażeń krytycznych',
    aw: 'crit', awv: 1, awd: '+{v}% szansy na krytyk' },
  smoczek: { n: 'Smoczek', r: 4, atk: 30, int: 1600, trait: 'bossPct', tv: 15, d: '+{v}% obrażeń wobec bossów',
    aw: 'critd', awv: 3, awd: '+{v}% obrażeń krytycznych' },
};
export const PET_IDS = Object.keys(PETS) as PetId[];
/** Czas wykluwania jaja według rzadkości. */
export const HATCH_MS = [30, 60, 120, 240, 480].map(m => m * 60000);

/* ---------- wierzchowce ---------- */

/** Cecha wierzchowca (grudzień 2026): mała premia obok obrażeń i zdrowia, rośnie z poziomem i gwiazdkami jak premie. */
export type MountTrait = 'spd' | 'dodge' | 'crit' | 'ls' | 'eldmg' | 'regen' | 'critd' | 'bossPct' | 'goldPct' | 'dbl';

export interface MountDef { n: string; r: number; dmg: number; hp: number; trait: MountTrait; tv: number; d: string }

export const MOUNTS: Record<MountId, MountDef> = {
  kon: { n: 'Koń Bojowy', r: 0, dmg: 3, hp: 3, trait: 'spd', tv: 1, d: '+{v}% szybkości ataku' },
  dzik: { n: 'Dzik Pancerny', r: 0, dmg: 2, hp: 5, trait: 'dodge', tv: 1, d: '+{v}% uniku' },
  wilk: { n: 'Wilk Stepowy', r: 1, dmg: 5, hp: 2, trait: 'crit', tv: 1, d: '+{v}% szansy na krytyk' },
  ogar: { n: 'Ogar Tropiciel', r: 1, dmg: 4, hp: 4, trait: 'goldPct', tv: 1, d: '+{v}% złota' },
  niedzwiedz: { n: 'Niedźwiedź Wojenny', r: 2, dmg: 5, hp: 7, trait: 'ls', tv: 0.8, d: '+{v}% kradzieży życia' },
  jaszczur: { n: 'Jaszczur Pustyni', r: 2, dmg: 7, hp: 4, trait: 'eldmg', tv: 3, d: '+{v}% obrażeń z żywiołów' },
  jednorozec: { n: 'Jednorożec', r: 3, dmg: 7, hp: 9, trait: 'regen', tv: 0.3, d: '+{v}% regeneracji zdrowia na sekundę' },
  gryf: { n: 'Gryf', r: 3, dmg: 9, hp: 7, trait: 'critd', tv: 3, d: '+{v}% obrażeń krytycznych' },
  smok: { n: 'Smok Cienia', r: 4, dmg: 12, hp: 12, trait: 'bossPct', tv: 4, d: '+{v}% obrażeń wobec bossów' },
  wywerna: { n: 'Wywerna Gromu', r: 4, dmg: 14, hp: 10, trait: 'dbl', tv: 1.5, d: '{v}% szansy na podwójny cios' },
};
export const MOUNT_IDS = Object.keys(MOUNTS) as MountId[];

/* ---------- wspólne ---------- */

/** Szanse rzadkości przy otwieraniu Zwoju albo Siodła (w %). */
export const DRAW_ODDS = [45, 30, 16, 7, 2];
export const COMPANION_MAX = 40;   // maks. poziom chowańca i wierzchowca
export const STARS_MAX = 5;        // duplikaty dają gwiazdki
export const STAR_BONUS = 0.15;    // +15% za gwiazdkę
/** Kopia ponad 5 gwiazdek zamienia się w Kamienie — tym więcej, im rzadszy towarzysz (Zwykły … Legendarny). */
export const DUPE_STONES = [10, 20, 40, 80, 150];
export const dupeStones = (r: number) => DUPE_STONES[Math.max(0, Math.min(DUPE_STONES.length - 1, r))];
/** Koszt ulepszenia chowańca/wierzchowca z poziomu l na l+1 (w Kamieniach). */
export const levelCost = (lvl: number, r: number) => Math.round(4 * Math.pow(1.17, lvl - 1) * (1 + 0.25 * r));
/** Mnożnik siły chowańca/wierzchowca od poziomu i gwiazdek. */
export const companionMult = (lvl: number, stars: number) => (1 + 0.05 * (lvl - 1)) * (1 + STAR_BONUS * stars);

/** Odblokowania (indeks krainy, do której trzeba dotrzeć). */
export const SKILLS_UNLOCK_G = 4;   // 5. etap pierwszej krainy
/** Prezent po przeróbce umiejętności (grudzień 2026): Zwoje na wypróbowanie nowych umiejętności, raz na gracza z odblokowanymi umiejętnościami. */
export const SKILL_GIFT = { id: 'umiejetnosci-2', scrolls: 3 } as const;
export const PETS_UNLOCK_LAND = 4;  // akt II
export const MOUNTS_UNLOCK_LAND = 8; // akt III

/* ---------- Kramik za Kamienie (grudzień 2026) ---------- */

/**
 * Jaja i siodła za Kamienie: dla gracza, który woli odłożyć Kamienie zamiast ulepszać obecnych towarzyszy.
 * Każdy towar raz na dzień albo raz na tydzień. Ceny wyraźnie wyższe niż Kamienie z kopii przy komplecie gwiazdek
 * (DUPE_STONES), więc kupowanie i odzyskiwanie się nie opłaca. Rzadkie jajo kosztuje mniej więcej tyle co jeden
 * poziom chowańca w połowie gry: poziom teraz albo losowanie.
 */
export type StoneShopId = 'jajo2' | 'jajo3' | 'jajo4' | 'siodlo' | 'siodlo3' | 'siodlo4';
export interface StoneShopDef {
  n: string; d: string; kind: 'pet' | 'mount';
  /** Jajo: rzadkość chowańca. Siodło: najniższa rzadkość losowania (0 — zwykłe Siodło do zapasu). */
  r: number;
  cost: number;
  /** Raz na tydzień (bez tego raz na dzień). */
  week?: boolean;
  /** Od której krainy (indeks najdalszej krainy). */
  land: number;
}
export const STONE_SHOP: Record<StoneShopId, StoneShopDef> = {
  jajo2: { n: 'Rzadkie jajo', d: 'Rzadki chowaniec', kind: 'pet', r: 2, cost: 300, land: PETS_UNLOCK_LAND },
  jajo3: { n: 'Epickie jajo', d: 'Epicki chowaniec', kind: 'pet', r: 3, cost: 1000, week: true, land: 8 },
  jajo4: { n: 'Legendarne jajo', d: 'Legendarny chowaniec', kind: 'pet', r: 4, cost: 3000, week: true, land: 12 },
  siodlo: { n: 'Siodło', d: 'trafia do Siodeł', kind: 'mount', r: 0, cost: 250, land: MOUNTS_UNLOCK_LAND },
  siodlo3: { n: 'Epickie siodło', d: 'od razu: Epicki lub lepszy', kind: 'mount', r: 3, cost: 1000, week: true, land: 10 },
  siodlo4: { n: 'Legendarne siodło', d: 'od razu: Legendarny', kind: 'mount', r: 4, cost: 3000, week: true, land: 12 },
};
export const STONE_SHOP_IDS = Object.keys(STONE_SHOP) as StoneShopId[];

/** Wartość cechy wierzchowca na danym poziomie i z gwiazdkami. */
export const mountTraitValue = (id: MountId, lvl: number, stars: number) => Math.round(MOUNTS[id].tv * companionMult(lvl, stars) * 10) / 10;

/** Wartość umiejętności na danym poziomie. */
export const skillValue = (id: SkillId, lvl: number) => Math.round(SKILLS[id].v * (1 + SKILL_GROWTH * (lvl - 1)) * 10) / 10;
/** Drugi efekt umiejętności na danym poziomie (rośnie jak `v`). */
export const skillSub = (base: number, lvl: number) => Math.round(base * (1 + SKILL_GROWTH * (lvl - 1)) * 10) / 10;
/** Obrażenia chowańca na trafienie w % obrażeń bohatera. */
export const petAtkPct = (id: PetId, lvl: number, stars: number) => PETS[id].atk * companionMult(lvl, stars);
/** Wartość cechy chowańca na danym poziomie i z gwiazdkami. */
export const petTraitValue = (id: PetId, lvl: number, stars: number) =>
  capTrait(PETS[id].trait, Math.round(PETS[id].tv * (1 + 0.05 * (lvl - 1)) * (1 + STAR_BONUS * stars) * 10) / 10);
/**
 * Premia do złota z cechy chowańca (Kruk) najwyżej tyle — także z badaniem Więź. Listopad 2026: dawniej bez limitu
 * (na 40. poziomie z 5 gwiazdkami i Więzią ok. +62%), złota było kilka razy za dużo.
 */
export const PET_GOLD_MAX = 10;
/** Odrodzenie (Feniks): najwyżej tyle % zdrowia. */
export const REVIVE_MAX = 50;
export const capTrait = (trait: PetTrait, v: number) => (trait === 'goldPct' ? Math.min(PET_GOLD_MAX, v) : trait === 'revive' ? Math.min(REVIVE_MAX, v) : v);
/** Wartość drugiej cechy chowańca (Wilkor: podwójny cios). */
export const petTrait2Value = (id: PetId, lvl: number, stars: number) =>
  Math.round((PETS[id].tv2 ?? 0) * (1 + 0.05 * (lvl - 1)) * (1 + STAR_BONUS * stars) * 10) / 10;

/** Przebudzenie (grudzień 2026): epicki lub legendarny chowaniec z kompletem gwiazdek budzi trzecią cechę. */
export const petAwakened = (id: PetId, stars: number) => !!PETS[id].aw && stars >= STARS_MAX;
/** Wartość cechy Przebudzenia na danym poziomie (zawsze z kompletem gwiazdek). */
export const petAwakenValue = (id: PetId, lvl: number) =>
  Math.round((PETS[id].awv ?? 0) * (1 + 0.05 * (lvl - 1)) * (1 + STAR_BONUS * STARS_MAX) * 10) / 10;

/** Kopia umiejętności z kompletem poziomów daje Księgi Wiedzy (według rzadkości umiejętności). */
export const SKILL_DUPE_BOOKS = [2, 3, 5, 8, 12];
