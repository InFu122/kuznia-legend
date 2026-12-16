import {
  B, DIVINE_JUMP, ENEMY_SCALE_AT_BOSS, FORGE_AT_BOSS, GOLD_CUT, GOLD_CUT_FROM, GOLD_CUT_TO, GOLD_TIME_K, GOLD_WAVES, GOLD_WAVES_GROWTH, ITEM_LVL_GROWTH, ITEM_LVL_GROWTH_HI, ITEM_LVL_SOFT,
  JUMP_TABLE, LANDS, LEGEND, ORES, ORE_LVL_V4, ORE_ORDER, RANK_MAX, RARITY_AT_BOSS, RARITY_CAP, RAR, R, SLOTS, SMITH_TITLES, SUBS, UPGRADE_MIN, oreRank, qMult, rAt,
} from '../data';
import type { Awakening, GameState, Item, SlotId } from './types';
import { dec } from '../i18n/core';

/** Globalny indeks trudności: kraina × 10 + etap (kampania 0–159, dalej kręgi Otchłani). */
export const gOf = (land: number, stage: number) => land * 10 + (stage - 1);
export const curG = (s: GameState) => gOf(s.cur.land, s.cur.stage);

/** Rozbija indeks trudności na krainę i postęp w niej (0 = etap 1, 1 = boss). */
function landAt(g: number): [number, number] {
  const c = Math.max(0, g);
  const land = Math.floor(c / 10);
  return [land, Math.min(1, (c - land * 10) / 9)];
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const LAST = LANDS.length - 1;
/** Oczekiwany poziom kuźni przy bossie krainy L; w Otchłani +4 poziomy na krąg (do najwyższego poziomu). */
export const forgeAtBoss = (L: number) => (L <= LAST ? FORGE_AT_BOSS[L] : Math.min(B.FORGE_MAX, FORGE_AT_BOSS[LAST] + 4 * (L - LAST)));
/** Oczekiwany mnożnik rzadkości przy bossie krainy L (w Otchłani powoli do 6). */
export const rarityAtBoss = (L: number) => (L <= LAST ? RARITY_AT_BOSS[L] : Math.min(6, RARITY_AT_BOSS[LAST] + 0.035 * (L - LAST)));
/**
 * Mnożnik siły wrogów przy bossie krainy L. W Otchłani rośnie o 3% na krąg, a gdy kuźnia nie może już urosnąć
 * (najwyższy poziom), każdy krąg jest o 10% trudniejszy — Otchłań nie ma dna.
 */
export function enemyAtBoss(L: number): number {
  if (L <= LAST) return ENEMY_SCALE_AT_BOSS[L];
  const k = L - LAST;
  const capAt = Math.ceil((B.FORGE_MAX - FORGE_AT_BOSS[LAST]) / 4);
  return ENEMY_SCALE_AT_BOSS[LAST] * (1 + 0.03 * k) * Math.pow(1.1, Math.max(0, k - capAt));
}
/** Oczekiwany poziom kuźni gracza na etapie g. */
export function forgeExp(g: number): number {
  const [L, t] = landAt(g);
  return lerp(L === 0 ? 1 : forgeAtBoss(L - 1), forgeAtBoss(L), t);
}
/** Oczekiwany mnożnik rzadkości ekwipunku na etapie g. */
export function rarityExp(g: number): number {
  const [L, t] = landAt(g);
  return lerp(L === 0 ? 1 : rarityAtBoss(L - 1), rarityAtBoss(L), t);
}
/** Mnożnik siły wrogów na etapie g (kalibracja z symulatora). */
export function enemyScale(g: number): number {
  const [L, t] = landAt(g);
  return lerp(L === 0 ? 1 : enemyAtBoss(L - 1), enemyAtBoss(L), t);
}
/** Mnożnik siły przedmiotu z poziomu: +8% na poziom do ITEM_LVL_SOFT, dalej mniej (kuźnia rośnie do 200). */
export const lvlFactor = (lvl: number) =>
  Math.pow(ITEM_LVL_GROWTH, Math.min(lvl, ITEM_LVL_SOFT)) * Math.pow(ITEM_LVL_GROWTH_HI, Math.max(0, lvl - ITEM_LVL_SOFT));
/** Poziom przedmiotu wynika z poziomu kuźni, na której go wytopiono. */
export const itemLevelFor = (forgeLvl: number, extra: number) => Math.max(1, 2 * forgeLvl + extra);

/** Oczekiwane obrażenia i zdrowie gracza na etapie g — z nich skalują się wrogowie. */
/** Mnożnik z oczekiwanych substatów, żywiołów i legend — rośnie razem z rzadkością. */
export const extrasExp = (g: number) => 1.15 + 0.15 * (rarityExp(g) - 1);
export const Dstar = (g: number) => (10 + 23 * lvlFactor(2 * forgeExp(g) + 1) * rarityExp(g) * extrasExp(g)) * enemyScale(g);
export const Hstar = (g: number) => (100 + 150 * lvlFactor(2 * forgeExp(g) + 1) * rarityExp(g)) * enemyScale(g);
/** Złagodzenie pierwszej krainy dla gracza bez ekwipunku. */
export const early = (g: number) => (g < 10 ? 0.4 + 0.06 * g : 1);

/** Koszt ulepszenia kuźni do poziomu n: ×1,5 na poziom do 30., dalej ×1,04. */
export const upCost = (n: number) =>
  Math.round(B.UPGRADE_COST_BASE * Math.pow(B.UPGRADE_COST_MULT, Math.min(n, B.UPGRADE_COST_SOFT) - 1) * Math.pow(B.UPGRADE_COST_MULT_HI, Math.max(0, n - B.UPGRADE_COST_SOFT))
    * Math.pow(B.UPGRADE_COST_MULT_MID / B.UPGRADE_COST_MULT, Math.max(0, Math.min(n, B.UPGRADE_COST_MID_TO) - 10)));
/** Czas ulepszenia kuźni do poziomu n (tabela UPGRADE_MIN). Pierwsze ulepszenie trwa 30 s (samouczek). */
export const upTime = (n: number) => (UPGRADE_MIN[Math.max(2, Math.min(B.FORGE_MAX, n))] ?? 0) * 60000;
/** Fale złota na minutę czasu ulepszenia: GOLD_TIME_K do poziomu GOLD_CUT_FROM, potem płynnie do GOLD_TIME_K × GOLD_CUT. */
export const goldTimeK = (f: number) =>
  GOLD_TIME_K * (1 + (GOLD_CUT - 1) * Math.min(1, Math.max(0, (f - GOLD_CUT_FROM) / (GOLD_CUT_TO - GOLD_CUT_FROM))));
/** Ile fal walki „kosztuje” następne ulepszenie przy kuźni na poziomie f. */
export const goldWaves = (f: number) =>
  Math.max(GOLD_WAVES * Math.pow(GOLD_WAVES_GROWTH, Math.max(0, Math.min(f, B.UPGRADE_COST_SOFT) - 1)), goldTimeK(f) * (UPGRADE_MIN[Math.min(B.FORGE_MAX, f + 1)] ?? 0));
/**
 * Fale na ulepszenie po wygładzeniu: tyle, ile zakłada cel (`goldWaves`), ale tak, żeby złoto z fali nigdy nie malało
 * z postępem — gdy cel spada szybciej niż rośnie koszt (między 10. a ok. 18. poziomem kuźni czas ulepszeń rośnie
 * najszybciej), złoto z fali stoi w miejscu, aż koszty je dogonią. Listopad 2026: dawniej fale mogły rosnąć najwyżej
 * ×1,4 na poziom, przez co od 12. do 21. poziomu złota było 3–4 razy więcej, niż zakładał cel.
 */
// Tabela liczona od razu przy wczytaniu: serwer gry (Nakama) zamraża zmienne globalne po starcie,
// więc pamięci podręcznej uzupełnianej w trakcie gry nie wolno trzymać w tablicy czy obiekcie.
const smoothWaves: readonly number[] = (() => {
  const a = [0, goldWaves(1)];
  let per = upCost(2) / a[1]; // złoto z fali przy poprzednim poziomie
  for (let k = 2; k <= B.FORGE_MAX; k++) {
    const cost = upCost(Math.min(B.FORGE_MAX, k + 1));
    per = Math.max(per, cost / goldWaves(k));
    a[k] = cost / per;
  }
  return a;
})();
export function goldWavesSmooth(f: number): number {
  return smoothWaves[Math.max(1, Math.min(B.FORGE_MAX, Math.floor(f)))];
}
/** Złoto z fali na etapie g: koszt następnego ulepszenia oczekiwanej kuźni podzielony przez liczbę fal (rośnie z poziomem). */
export const goldWave = (g: number) => {
  const f = Math.min(B.FORGE_MAX, Math.ceil(forgeExp(g)));
  return Math.max(1, Math.round(upCost(Math.min(B.FORGE_MAX, f + 1)) / goldWavesSmooth(Math.max(1, f))));
};
/** Najmniejszy etap g, na którym gra oczekuje kuźni co najmniej f (powyżej najwyższego poziomu — bez granicy). */
const gAtForgeCache = new Map<number, number>();
export function gAtForge(f: number): number {
  if (f > B.FORGE_MAX) return Number.POSITIVE_INFINITY;
  let g = gAtForgeCache.get(f);
  if (g === undefined) {
    let lo = 0, hi = 10;
    while (forgeExp(hi) < f && hi < 1e6) hi *= 2;
    while (lo < hi) { const m = (lo + hi) >> 1; if (forgeExp(m) >= f) hi = m; else lo = m + 1; }
    g = lo;
    try { gAtForgeCache.set(f, g); } catch { /* serwer: zamrożone zmienne globalne — liczymy bez pamięci */ }
  }
  return g;
}
/**
 * Etap, od którego liczy się złoto gracza (fale, nagrody w „falach złota”, koszty run i przekuwania):
 * etap `g` (domyślnie najdalszy), ale nie dalej, niż przewiduje kuźnia gracza + B.GOLD_FORGE_AHEAD poziomy.
 * Dzięki temu gracz, który zaszedł daleko w kampanii z niską kuźnią, nie dostaje złota skrojonego na wyższy poziom.
 */
export const goldG = (s: Pick<GameState, 'bestG' | 'forge'>, g = s.bestG) =>
  Math.min(Math.max(0, g || 0), gAtForge(Math.max(1, (s.forge?.lvl || 1) + B.GOLD_FORGE_AHEAD)));
/** Złoto z fali dla gracza na etapie `g` (domyślnie najdalszym). */
export const goldWaveOf = (s: Pick<GameState, 'bestG' | 'forge'>, g = s.bestG) => goldWave(goldG(s, g));

/** Cena sprzedaży: mniej więcej pół fali złota za przedmiot Zwykły, więcej za rzadsze. */
export const sellPrice = (it: Item) => {
  const f = Math.min(B.FORGE_MAX, Math.floor(it.lvl / 2));
  return Math.max(1, Math.round((upCost(Math.min(B.FORGE_MAX, f + 1)) / (2 * goldWavesSmooth(Math.max(1, f)))) * (1 + (RAR[it.r]?.o ?? 0) * 0.5)));
};
/** Zalecana Moc na etapie `g` (0–159). */
export const recPowerAt = (g: number) => Math.round((Dstar(g) * 4 * 1.08 + Hstar(g) * 0.4) * early(g));
export const recPower = (land: number) => recPowerAt(land * 10 + 5);

/**
 * Wersja zasad przeskoku zapisana w przedmiocie (`jv`), żeby serwer sprawdzał każdy wytop według zasad,
 * z którymi powstał. 1 — do października 2026: ta sama szansa na każdą rzadkość. 2 — przeskok na
 * rzadkości Legendarną, Mityczną i Boską jest trudniejszy, a pewny przeskok nie daje Boskiego.
 * 3 — Gwiezdny Kruszec daje najmniej Mityczny, a Boski tylko z przeskoku z małą szansą
 * (mnożnik `div` rudy, domyślnie DIVINE_JUMP); nowe rudy: Obsydian, Eteryt, Boska Ruda.
 * 4 — ruda, która podnosi minimum rzadkości (Srebro, Mithril, Adamantyt, Smocza Stal), wchodzi stopniowo —
 * tuż po odblokowaniu część wytopów wychodzi o rzadkość niżej (`dropChance`).
 * 5 — kuźnia do 200. poziomu, rudy otwierają się dużo później (`oreLvl`; dawne poziomy w ORE_LVL_V4).
 * 6 — obecna: 10 rzadkości (RAR_ORDER) i płynne szanse: ruda nie ma twardego minimum, tylko rangę bazową
 * (`oreBase`), która rośnie z poziomem kuźni; przeskok liczy się od rangi nominalnej (`oreNominal`), a część
 * wytopów wychodzi o rangę niżej (`dropChance`). Do wersji 5 rzadkość to indeks 0–6 i rachunek na indeksach.
 */
export const JUMP_V = 9; // 7: jakość I–V, ruda unikalna daje jakość IV–V zamiast pewnego przeskoku; 8: szanse bez skoków przy zmianie rangi bazowej (smeltOdds); 9: sufit rzadkości zależny od poziomu kuźni (RARITY_CAP)
/** Od którego poziomu kuźni ruda daje się wytopić według zasad wersji `ver`. */
export const oreLvl = (ore: number, ver = JUMP_V) => (ver < 5 ? ORE_LVL_V4[ore] ?? ORES[ore]?.lvl ?? 1 : ORES[ore]?.lvl ?? 1);
/** Mnożnik szansy na przeskok, który kończy się na danej rzadkości (wersje 2–5, indeks dawnej rzadkości). */
export const JUMP_TO_MULT = [1, 1, 1, 1, 0.8, 0.55, 0.25];
/** Wersja 6: mnożnik przeskoku kończącego się na randze 0–9 (Heroiczny ×0,9, Legendarny ×0,8, Pradawny ×0,65, Mityczny ×0,55; Boski — według rudy). */
export const JUMP_TO_MULT_RANK = [1, 1, 1, 1, 1, 0.9, 0.8, 0.65, 0.55, 0.25];

/** Ranga bazowa rudy (ułamkowa, skala RAR_ORDER) na poziomie kuźni `flvl` — zasady v6. */
export function oreBase(ore: number, flvl: number): number {
  const O = ORES[ore];
  if (!O) return 0;
  const [b0, b1, full] = O.v6;
  const t = full <= O.lvl ? 1 : Math.max(0, Math.min(1, (flvl - O.lvl) / (full - O.lvl)));
  return b0 + (b1 - b0) * t;
}
/** Ranga nominalna (v6): wynik wytopu bez przeskoku. Ułamek rangi bazowej daje szansę na wynik o rangę niżej. */
export const oreNominal = (ore: number, flvl: number) => Math.max(0, Math.ceil(oreBase(ore, flvl) - 1e-9));

/** Bazowa szansa (w %) na przeskok o 1 i o 2 rzadkości na danym poziomie kuźni (z premią Hartowania `rel`). */
export function jumpBase(lvl: number, rel = 0): [number, number] {
  const k = 1 + rel / 100;
  for (let i = 0; i < JUMP_TABLE.length - 1; i++) {
    const [a, p1, q1] = JUMP_TABLE[i];
    const [b, p2, q2] = JUMP_TABLE[i + 1];
    if (lvl >= a && lvl <= b) {
      const t = (lvl - a) / (b - a);
      return [(p1 + (p2 - p1) * t) * k, (q1 + (q2 - q1) * t) * k];
    }
  }
  const last = JUMP_TABLE[JUMP_TABLE.length - 1];
  return [last[1] * k, last[2] * k];
}
/** Minimalna rzadkość rudy według zasad wersji `ver` (do wersji 2 Gwiezdny Kruszec dawał zawsze Boski). */
export const oreFloor = (ore: number, ver = JUMP_V) => (ver < 3 && ore === 6 ? 6 : ORES[ore]?.floor ?? 0);
/** Najwyższy przeskok rudy (do wersji 2: Smocza Stal o 1, Gwiezdny Kruszec wcale). */
export const maxJump = (ore: number, ver = JUMP_V) => (ver < 3 ? (ore === 6 ? 0 : ore === 5 ? 1 : 2) : ORES[ore]?.mj ?? 2);
/** Mnożnik szansy na przeskok kończący się rzadkością `r` (od wersji 3 Boski — według rudy; od wersji 6 `r` to ranga). */
const jumpToMult = (ore: number, r: number, ver: number) =>
  ver >= 6 ? (r >= RANK_MAX ? ORES[ore]?.div ?? DIVINE_JUMP : JUMP_TO_MULT_RANK[Math.max(0, r)])
    : ver >= 3 && r >= 6 ? ORES[ore]?.div ?? DIVINE_JUMP : JUMP_TO_MULT[Math.min(6, r)];

/**
 * Szansa (w %) na przeskok o 1 i o 2 rzadkości przy wytopie rudy `ore` (bez rudy — szansa bazowa).
 * Od wersji 2 przeskok tym trudniejszy, im rzadszy wynik (JUMP_TO_MULT). Gdy ruda przeskakuje najwyżej o 1,
 * obie szanse prowadzą do tej samej rzadkości (wytop sumuje je).
 */
export function jumpChances(lvl: number, rel = 0, ore = -1, ver = JUMP_V): [number, number] {
  const [p1, p2] = jumpBase(lvl, rel);
  if (ore < 0 || ver < 2 || !ORES[ore]) return [p1, p2];
  const f = ver >= 6 ? oreNominal(ore, lvl) : oreFloor(ore, ver);
  const m1 = jumpToMult(ore, f + 1, ver);
  const m2 = maxJump(ore, ver) >= 2 ? jumpToMult(ore, f + 2, ver) : m1;
  return [p1 * m1, p2 * m2];
}

/**
 * Czy pewny przeskok (po PITY_MAX wytopach bez przeskoku) działa dla tej rudy. Od wersji 2 nie daje Boskiego.
 * Od wersji 6 zależy od poziomu kuźni `flvl` (ranga nominalna rośnie z poziomem).
 */
export const pityAllowed = (ore: number, ver = JUMP_V, flvl = 1) =>
  maxJump(ore, ver) >= 1 && (ver < 2 || (ver >= 6 ? oreNominal(ore, flvl) + 1 < RANK_MAX : oreFloor(ore, ver) + 1 <= 5));

/** Czy ruda podnosi minimum rzadkości względem poprzedniej rudy w grze (Srebro, Mithril, Adamantyt, Smocza Stal). */
export function oreRamps(ore: number): boolean {
  const k = oreRank(ore);
  return k > 0 && !!ORES[ore] && ORES[ore].lvl > 1 && ORES[ore].floor > ORES[ORE_ORDER[k - 1]].floor;
}

/**
 * Szansa (w %) na wynik o rzadkość niżej niż minimum rudy (od wersji 4): ruda, która podnosi minimum, wchodzi
 * stopniowo — na poziomie kuźni, na którym się odblokowuje, B.RAMP_DROP %, potem mniej z każdym poziomem,
 * a po B.RAMP_LEVELS poziomach już zawsze pełne minimum. Spadek wypada przy najwyższych wynikach losowania.
 */
export function dropChance(ore: number, flvl: number, ver = JUMP_V): number {
  if (ver >= 8) return smeltOdds(ore, flvl, 0, ver).down;
  if (ver >= 6) {
    // Ułamek rangi bazowej: tyle wyników bez przeskoku (przy szansach bez Hartowania) wychodzi o rangę niżej.
    const frac = oreNominal(ore, flvl) - oreBase(ore, flvl);
    if (frac <= 1e-9) return 0;
    const [q1, q2] = jumpChances(flvl, 0, ore, ver);
    return frac * (100 - q1 - q2);
  }
  return ver < 4 || !oreRamps(ore) ? 0 : B.RAMP_DROP * Math.max(0, Math.min(1, 1 - (flvl - oreLvl(ore, ver)) / B.RAMP_LEVELS));
}

/**
 * Progi losowania wytopu (w %): `roll < up2` — wynik o 2 rangi wyżej niż nominalny, `roll < up2 + up1` — o 1 wyżej,
 * `roll >= 100 - down` (gdy nie ma przeskoku) — o 1 niżej, reszta — ranga nominalna.
 *
 * Wersja 8 (grudzień 2026): ranga bazowa rudy B rośnie z poziomem kuźni płynnie (np. Mithril 2,4 → 4). Wynik bez
 * przeskoku to ranga ⌈B⌉ albo, z szansą równą ułamkowi ⌈B⌉ − B, ranga niżej — a przeskok liczy się od tego wyniku.
 * Dawniej (v6–7) przeskok liczył się zawsze od ⌈B⌉, więc gdy B przechodziło przez liczbę całkowitą (Mithril między
 * 22. a 23. poziomem kuźni), szanse skakały: Epicki z 20% do 2%, Heroiczny z 3% do 19%, a potem Epicki powoli wracał.
 * Teraz szanse zmieniają się z poziomem płynnie. Spadek liczy się przy szansach bez Hartowania (jak w v6),
 * a Hartowanie dokłada szansy na przeskok kosztem wyniku nominalnego.
 */
/** Najwyższa ranga z tabeli sufitu (RARITY_CAP) na poziomie kuźni `flvl`. */
export function rarityCapAt(flvl: number): number {
  let c = RARITY_CAP[0][1];
  for (const [l, k] of RARITY_CAP) if (flvl >= l) c = k; else break;
  return c;
}
/**
 * Sufit rzadkości (v9): najwyższa ranga wytopu rudy `ore` na kuźni `flvl` — z tabeli, ale zawsze co najmniej o 1 nad
 * wynikiem bez przeskoku, żeby przeskok o 1 był możliwy z każdej rudy. Przed v9 — bez sufitu.
 */
export function rarityCap(ore: number, flvl: number, ver = JUMP_V): number {
  if (ver < 9) return RANK_MAX;
  return Math.min(RANK_MAX, Math.max(rarityCapAt(flvl), oreNominal(ore, flvl) + 1));
}
/** O ile rzadkości ruda `ore` może przeskoczyć na kuźni `flvl` (maxJump przycięty sufitem). */
export const jumpTop = (ore: number, flvl: number, ver = JUMP_V) =>
  Math.max(0, Math.min(maxJump(ore, ver), rarityCap(ore, flvl, ver) - oreNominal(ore, flvl)));
/** Następny próg sufitu rzadkości powyżej poziomu `flvl`: [poziom kuźni, ranga] albo null. */
export function nextRarityCap(flvl: number): [number, number] | null {
  return RARITY_CAP.find(([l]) => l > flvl) ?? null;
}

export function smeltOdds(ore: number, flvl: number, rel = 0, ver = JUMP_V): { up2: number; up1: number; down: number } {
  if (ver >= 9) {
    // Sufit rzadkości: przeskok o 2 ponad sufit staje się przeskokiem o 1 (tyle samo przeskoków, tylko krótsze).
    const o = smeltOdds(ore, flvl, rel, 8);
    return oreNominal(ore, flvl) + 2 > rarityCap(ore, flvl, ver) ? { up2: 0, up1: o.up1 + o.up2, down: o.down } : o;
  }
  const mj = maxJump(ore, ver);
  if (ver < 8) {
    const [p1, p2] = jumpChances(flvl, rel, ore, ver);
    return { up2: mj >= 2 ? p2 : 0, up1: mj >= 2 ? p1 : mj === 1 ? p1 + p2 : 0, down: dropChance(ore, flvl, ver) };
  }
  const n = oreNominal(ore, flvl);
  const fr = n - oreBase(ore, flvl);
  const frac = fr > 1e-9 ? Math.min(1, fr) : 0;
  // Szanse przeskoku o 1 i o 2 od rangi `f` (mnożniki według rangi, na której przeskok się kończy).
  const at = (f: number, r: number): [number, number] => {
    const [p1, p2] = jumpBase(flvl, r);
    const m1 = jumpToMult(ore, f + 1, ver);
    if (mj >= 2) return [p1 * m1, p2 * jumpToMult(ore, f + 2, ver)];
    return mj === 1 ? [(p1 + p2) * m1, 0] : [0, 0];
  };
  const [a1, a2] = at(n, rel);
  // Wynik o rangę niżej (szansa `frac`): przeskok o 1 kończy się na randze nominalnej (wliczony w nią), o 2 — o rangę wyżej.
  const b2 = frac > 0 ? at(n - 1, rel)[1] : 0;
  const [c1, c2] = frac > 0 ? at(n - 1, 0) : [0, 0];
  return { up2: (1 - frac) * a2, up1: (1 - frac) * a1 + frac * b2, down: frac * (100 - c1 - c2) };
}

/** Rzadkość (indeks w RAR) wytopu rudy `ore` na kuźni `flvl` z przeskokiem `jump` według zasad wersji `ver`. */
export const smeltRarity = (ore: number, flvl: number, jump: number, ver = JUMP_V) =>
  ver >= 6 ? rAt(Math.max(0, Math.min(RANK_MAX, oreNominal(ore, flvl) + jump))) : Math.max(0, Math.min(6, oreFloor(ore, ver) + jump));

/** Rozkład wyniku wytopu: lista [rzadkość (indeks w RAR), szansa w %], od najsłabszej. */
export function dist(ore: number, lvl: number, rel = 0, ver = JUMP_V): [number, number][] {
  const [p1, p2] = jumpChances(lvl, rel, ore, ver);
  const mj = maxJump(ore, ver);
  const pd = dropChance(ore, lvl, ver);
  if (ver >= 6) {
    // Przeskok ma pierwszeństwo przed spadkiem (gdy z Hartowaniem zakresy losowania zachodzą na siebie).
    const n = oreNominal(ore, lvl);
    const o = smeltOdds(ore, lvl, rel, ver);
    const up = mj >= 2 ? [o.up1, o.up2] : mj === 1 ? [o.up1] : [];
    const low = Math.max(0, Math.min(o.down, 100 - o.up1 - o.up2));
    const out: [number, number][] = low > 0 ? [[rAt(n - 1), low]] : [];
    out.push([rAt(n), 100 - low - up.reduce((a, b) => a + b, 0)]);
    up.forEach((p, i) => { if (p > 0 || i === 0) out.push([rAt(Math.min(RANK_MAX, n + 1 + i)), p]); });
    return out;
  }
  const r = oreFloor(ore, ver);
  const low: [number, number][] = pd > 0 ? [[r - 1, pd]] : [];
  if (mj === 0) return [...low, [r, 100 - pd]];
  if (mj === 1) return [...low, [r, 100 - p1 - p2 - pd], [r + 1, p1 + p2]];
  return [...low, [r, 100 - p1 - p2 - pd], [r + 1, p1], [r + 2, p2]];
}

/* ---------- cecha przebudzenia (Przebudzony, 20 000 Sławy) ---------- */

/**
 * Cecha przebudzenia: dodatkowa statystyka do wyboru (★), stała wartość. Liczy się do Mocy, a limity statystyk
 * (STAT_CAPS) pilnują, żeby nie dało się przesadzić. Listopad 2026: dawniej „Zguba …” (+25% obrażeń wobec jednego
 * rodzaju wrogów) i „Pogromca” (+15% wobec bossów) — sumowały się do +200%, a Moc tego nie pokazywała.
 */
export type AwStat = 'crit' | 'critd' | 'spd' | 'ls' | 'dodge' | 'regen';
export const AW_STATS: AwStat[] = ['crit', 'critd', 'spd', 'ls', 'dodge', 'regen'];
export const AW_V: Record<AwStat, number> = { crit: 1, critd: 4, spd: 1.5, ls: 0.5, dodge: 0.5, regen: 0.1 };
/** Cecha na start (i podpowiedź) według miejsca w ekwipunku. */
const AW_SLOT: Record<SlotId, AwStat> = {
  bron: 'critd', helm: 'regen', zbroja: 'dodge', rekawice: 'crit', buty: 'spd', pas: 'ls', pierscien: 'crit', amulet: 'critd',
};
export const awakeningOf = (s: AwStat): Awakening => ({ s, v: AW_V[s] });
/** „Szansa na krytyk +2%” — co daje cecha. */
export const awText = (a: Awakening) => `${SUBS[a.s].n} +${dec(String(a.v))}${SUBS[a.s].u}`;
/** Cecha na start: według miejsca w ekwipunku (gracz zmienia ją pierwszy raz za darmo). */
export function awakeningFor(it: Pick<Item, 'slot'>): Awakening {
  return awakeningOf(AW_SLOT[it.slot] ?? 'crit');
}
/** Cecha z zapisu: tylko znane statystyki (wartość zawsze z tabeli). Dawne cechy (Zguba, Pogromca) — brak. */
export function normAwakening(aw: unknown): Awakening | null {
  if (!aw || typeof aw !== 'object') return null;
  const a = aw as Partial<Awakening>;
  return a.s && (AW_STATS as string[]).includes(a.s) ? awakeningOf(a.s) : null;
}
/** Czy w zapisie jest cecha sprzed listopada 2026 (Zguba / Pogromca) — przy przeniesieniu gracz wybiera od nowa za darmo. */
export const oldAwakening = (aw: unknown) => !!aw && typeof aw === 'object' && 'kind' in (aw as object);

export const legStage = (fame: number) => (fame >= LEGEND[3].at ? 3 : fame >= LEGEND[2].at ? 2 : fame >= LEGEND[1].at ? 1 : 0);

export function mainVal(it: Item): number {
  return Math.round(SLOTS[it.slot].base * lvlFactor(it.lvl) * RAR[it.r].m * (ORES[it.ore]?.q ?? 1) * (1 + LEGEND[it.ls || 0].b) * qMult(it.q));
}

/** Boskie przedmioty mają własne imię — zawsze to samo dla danego przedmiotu (z numeru wytopu, rodzaju i kowala). */
export const DIV_A = ['Gniew', 'Łza', 'Serce', 'Pieśń', 'Oddech', 'Tchnienie', 'Szept', 'Blask', 'Furia', 'Duma', 'Wola', 'Gromowładztwo', 'Przysięga', 'Iskra', 'Korona', 'Sąd'];
export const DIV_B = ['Peruna', 'Świtu', 'Gwiazd', 'Burzy', 'Smoka', 'Bogów', 'Wieczności', 'Jutrzenki', 'Swarożyca', 'Tytanów', 'Niebios', 'Welesa', 'Słońca', 'Otchłani', 'Świętowita', 'Zorzy'];
export function divineName(it: Item): string {
  const key = `${it.sx ?? it.id}|${it.kind}|${it.smith}|${it.slot}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h >>>= 0;
  return `${DIV_A[h % DIV_A.length]} ${DIV_B[(h >>> 8) % DIV_B.length]}`;
}
export function baseName(it: Item): string {
  const adj = ORES[it.ore].adj[it.g === 'm' ? 0 : it.g === 'f' ? 1 : 2];
  return adj + ' ' + it.kind;
}
/** Nazwa przedmiotu: Boski ma własne imię, reszta — nazwę z rudy i rodzaju (cecha przebudzenia nie zmienia nazwy). */
/** Ile Sławy przejmie nowy przedmiot od założonego `old` (połowa; stary zostaje przetopiony). */
export const fameFrom = (old: Item | null | undefined): number => (old && old.fame > 0 ? Math.floor(old.fame * B.LEGEND_TRANSFER) : 0);
/** Cecha ★ po przejęciu legendy: ta, którą gracz wybrał w starym przedmiocie (albo domyślna dla miejsca). */
export const inheritedAw = (it: Pick<Item, 'slot'>, old: Item | null | undefined): Awakening =>
  old?.aw ? awakeningOf(old.aw.s) : awakeningFor(it);
/**
 * Przedmiot tak, jak będzie wyglądał zaraz po założeniu w miejsce `old`: z przejętą Sławą, progiem legendy i cechą ★.
 * Porównanie (Moc +/−, auto-wytop) liczy właśnie to — inaczej słabszy „goły” przedmiot wypadałby gorzej, choć
 * po założeniu od razu byłby Przebudzony.
 */
export function asEquipped(it: Item, old: Item | null | undefined): Item {
  const t = old && old.id !== it.id ? fameFrom(old) : 0;
  if (!t) return it;
  const fame = it.fame + t;
  const ls = Math.max(it.ls || 0, legStage(fame));
  return { ...it, fame, ls, aw: ls >= 3 ? it.aw ?? inheritedAw(it, old) : it.aw };
}
export const itemName = (it: Item) => (it.r === R.BOSKI ? divineName(it) : baseName(it));

export function smithTitle(fame: number) {
  let t: (typeof SMITH_TITLES)[number] = SMITH_TITLES[0];
  for (const x of SMITH_TITLES) if (fame >= x.at) t = x;
  return t;
}
export function nextSmithTitle(fame: number) {
  return SMITH_TITLES.find(x => x.at > fame) ?? null;
}

export function todayStr(now: number): string {
  const d = new Date(now);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
export function clockStr(now: number): string {
  const d = new Date(now);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
