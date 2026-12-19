// Umiejętności (Zwoje zaklęć), chowańce (Jaja i wykluwanie), wierzchowce (Siodła) i Pieczęcie Legendy.
import {
  COMPANION_MAX, DRAW_ODDS, dupeStones, HATCH_MS, MOUNTS, MOUNTS_UNLOCK_LAND, MOUNT_IDS, PETS, PETS_UNLOCK_LAND, PET_IDS,
  SEAL_FAME, SKILLS, SKILLS_UNLOCK_G, SKILL_DUPE_BOOKS, SKILL_GIFT, SKILL_IDS, SKILL_MAX, STARS_MAX, STONE_SHOP, levelCost, type StoneShopId,
} from '../data';
import { toast, type Ctx } from './context';
import { baseName, todayStr } from './formulas';
import { checkLegend } from './legend';
import { track, weekStr } from './missions';
import { pick } from './rng';
import { techMods } from './mods';
import { fullStats, invalidate } from './stats';
import type { GameState, MountId, PetId, SkillId, SlotId } from './types';

export const skillsUnlocked = (s: GameState) => s.bestG >= SKILLS_UNLOCK_G;

/**
 * Jednorazowe prezenty po aktualizacji. Daje je aplikacja po wczytaniu zapisu (serwer tylko przechowuje listę `gifts`),
 * więc stara aplikacja, która nie zna prezentu, nie może go dostać kilka razy. Zwraca liczbę Zwojów, które gracz dostał.
 */
export function oneTimeGifts(s: GameState): number {
  if (s.gifts.includes(SKILL_GIFT.id)) return 0;
  s.gifts = [...s.gifts, SKILL_GIFT.id];
  if (!skillsUnlocked(s)) return 0; // umiejętności i tak dopiero przed nim
  s.scrolls += SKILL_GIFT.scrolls;
  return SKILL_GIFT.scrolls;
}
export const petsUnlocked = (s: GameState) => s.maxLand >= PETS_UNLOCK_LAND;
export const mountsUnlocked = (s: GameState) => s.maxLand >= MOUNTS_UNLOCK_LAND;

/** Losuje rzadkość 0–4 według DRAW_ODDS (od rzadkości `min` wzwyż). */
export function drawRarity(ctx: Ctx, min = 0): number {
  const odds = DRAW_ODDS.map((p, r) => (r >= min ? p : 0));
  let x = ctx.rng.next() * odds.reduce((a, b) => a + b, 0);
  for (let r = 0; r < odds.length; r++) { x -= odds[r]; if (x < 0) return r; }
  return min;
}

/* ---------- umiejętności ---------- */

/** Ile kopii trzeba, żeby wejść z poziomu `lvl` na następny. */
export const skillNeed = (lvl: number) => lvl;

/** Otwiera Zwój: nowa umiejętność albo kopia, która podnosi poziom. */
/** Wynik losowania: co wypadło i jak zmienił się poziom (umiejętność) albo gwiazdki (chowaniec, wierzchowiec). */
export interface DrawResult<K> { id: K; dupe: boolean; from: number; to: number; cards?: number; need?: number; stones?: number; books?: number }

export function openScroll(ctx: Ctx): DrawResult<SkillId> | null {
  const s = ctx.s;
  if (s.scrolls < 1 || !skillsUnlocked(s)) return null;
  s.scrolls--;
  track(ctx, 'scroll');
  return drawSkill(ctx, 0);
}

/** Losuje umiejętność od rzadkości `min` (epicka umiejętność z kalendarza i Skrzyni tygodnia: min = 3). */
export function drawSkill(ctx: Ctx, min: number): DrawResult<SkillId> {
  const s = ctx.s;
  const r = drawRarity(ctx, min);
  const id = pick(ctx.rng, SKILL_IDS.filter(k => SKILLS[k].r === r));
  const dupe = !!s.skills.lv[id];
  const from = s.skills.lv[id] ?? 0;
  if (!dupe) {
    s.skills.lv[id] = 1;
    s.skills.cards[id] = 0;
    const free = s.skills.eq.indexOf(null);
    if (free >= 0) s.skills.eq[free] = id;
  } else if ((s.skills.lv[id] ?? 1) >= SKILL_MAX) {
    // Kopia umiejętności z kompletem poziomów: Księgi Wiedzy zamiast przepadającej karty.
    const books = SKILL_DUPE_BOOKS[SKILLS[id].r] ?? 2;
    s.books += books;
    invalidate(ctx);
    ctx.dirty = true;
    return { id, dupe, from, to: SKILL_MAX, cards: 0, need: 0, books };
  } else {
    s.skills.cards[id] = (s.skills.cards[id] ?? 0) + 1;
    let lvl = s.skills.lv[id] ?? 1;
    while (lvl < SKILL_MAX && (s.skills.cards[id] ?? 0) >= skillNeed(lvl)) { s.skills.cards[id]! -= skillNeed(lvl); lvl++; }
    s.skills.lv[id] = lvl;
  }
  invalidate(ctx);
  ctx.dirty = true;
  const to = s.skills.lv[id] ?? 1;
  return { id, dupe, from, to, cards: s.skills.cards[id] ?? 0, need: to < SKILL_MAX ? skillNeed(to) : 0 };
}

export function equipSkill(ctx: Ctx, id: SkillId | null, slot: number): boolean {
  const eq = ctx.s.skills.eq;
  if (slot < 0 || slot >= eq.length || (id && !ctx.s.skills.lv[id])) return false;
  const was = id ? eq.indexOf(id) : -1;
  if (was >= 0) eq[was] = eq[slot]; // zamiana miejscami
  eq[slot] = id;
  invalidate(ctx);
  ctx.dirty = true;
  return true;
}

/* ---------- chowańce ---------- */

/** Dodaje chowańca albo wierzchowca do kolekcji; duplikat daje gwiazdkę (albo Kamienie po 5 gwiazdkach). */
function grant<K extends string>(ctx: Ctx, coll: Partial<Record<K, { lvl: number; stars: number }>>, id: K, r: number): DrawResult<K> {
  const c = coll[id];
  if (!c) { coll[id] = { lvl: 1, stars: 0 }; return { id, dupe: false, from: 0, to: 0 }; }
  const from = c.stars;
  if (c.stars < STARS_MAX) { c.stars++; return { id, dupe: true, from, to: c.stars }; }
  const n = dupeStones(r);
  ctx.s.stones += n;
  return { id, dupe: true, from, to: from, stones: n };
}

export function startHatch(ctx: Ctx, r: number): boolean {
  const s = ctx.s;
  if (s.hatch || !petsUnlocked(s) || (s.eggs[r] ?? 0) < 1) return false;
  s.eggs[r]--;
  const t = Math.round(HATCH_MS[r] * (1 - techMods(s).hatchTime / 100)); // Wylęgarnia
  s.hatch = { r, left: t, total: t };
  ctx.dirty = true;
  return true;
}

/** Jajo w Inkubatorze już się wykluło i czeka, aż gracz odbierze chowańca (zakładka Chowaniec). */
export const hatchReady = (s: GameState): boolean => !!s.hatch && s.hatch.left <= 0;

/**
 * Odlicza wykluwanie. Wyklute jajo zostaje w Inkubatorze (left = 0), aż gracz je odbierze — wtedy losuje się
 * chowaniec i gra pokazuje animację wykluwania. Zwraca true, gdy jajo właśnie się wykluło.
 */
export function tickHatch(ctx: Ctx, ms: number, quiet = false): boolean {
  const h = ctx.s.hatch;
  if (!h || h.left <= 0) return false;
  h.left = Math.max(0, h.left - ms);
  if (h.left > 0) return false;
  ctx.dirty = true;
  if (!quiet) toast(ctx, 'Jajo się wykluło! Odbierz chowańca w zakładce Chowaniec.', 'good');
  return true;
}

/** Odbiór wyklutego jaja: losuje chowańca tej rzadkości i dodaje go do kolekcji (albo gwiazdkę). */
export function claimHatch(ctx: Ctx): DrawResult<PetId> | null {
  const s = ctx.s, h = s.hatch;
  if (!h || h.left > 0) return null;
  s.hatch = null;
  const id = pick(ctx.rng, PET_IDS.filter(k => PETS[k].r === h.r));
  const res = grant(ctx, s.pets, id, PETS[id].r);
  if (!s.petSel) s.petSel = id;
  invalidate(ctx);
  ctx.dirty = true;
  return res;
}

export function selectPet(ctx: Ctx, id: PetId | null): boolean {
  if (id && !ctx.s.pets[id]) return false;
  ctx.s.petSel = id;
  invalidate(ctx);
  ctx.dirty = true;
  return true;
}

/* ---------- wierzchowce ---------- */

export function openSaddle(ctx: Ctx): DrawResult<MountId> | null {
  const s = ctx.s;
  if (s.saddles < 1 || !mountsUnlocked(s)) return null;
  s.saddles--;
  track(ctx, 'saddle');
  return drawMount(ctx, 0);
}

/** Losuje wierzchowca od rzadkości `min` (Siodło: 0, Epickie i Legendarne siodło z Kramiku: 3 i 4). */
function drawMount(ctx: Ctx, min: number): DrawResult<MountId> {
  const s = ctx.s;
  const r = drawRarity(ctx, min);
  const id = pick(ctx.rng, MOUNT_IDS.filter(k => MOUNTS[k].r === r));
  const res = grant(ctx, s.mounts, id, MOUNTS[id].r);
  if (!s.mountSel) s.mountSel = id;
  invalidate(ctx);
  ctx.dirty = true;
  return res;
}

export function selectMount(ctx: Ctx, id: MountId | null): boolean {
  if (id && !ctx.s.mounts[id]) return false;
  ctx.s.mountSel = id;
  invalidate(ctx);
  ctx.dirty = true;
  return true;
}

/* ---------- Kramik za Kamienie ---------- */

/** Okres zakupu towaru: dzień albo tydzień (czas lokalny). */
export const stoneShopKey = (id: StoneShopId, now: number) => (STONE_SHOP[id].week ? weekStr(now) : todayStr(now));
/** Czy towar jest już w Kramiku (chowańce albo wierzchowce odblokowane i dość daleka kraina). */
export const stoneShopOpen = (s: GameState, id: StoneShopId) =>
  (STONE_SHOP[id].kind === 'pet' ? petsUnlocked(s) : mountsUnlocked(s)) && s.maxLand >= STONE_SHOP[id].land;
/** Czy towar kupiono już w tym okresie. */
export const stoneShopBought = (s: GameState, id: StoneShopId, now: number) => s.stoneShop[id] === stoneShopKey(id, now);

/** Dlaczego nie da się kupić towaru (albo null). */
export function stoneShopBlock(s: GameState, id: StoneShopId, now: number): string | null {
  if (!stoneShopOpen(s, id)) return 'jeszcze niedostępne';
  if (stoneShopBought(s, id, now)) return STONE_SHOP[id].week ? 'w tym tygodniu kupione' : 'dziś kupione';
  if (s.stones < STONE_SHOP[id].cost) return 'za mało Kamieni';
  return null;
}

/**
 * Zakup w Kramiku. Jajo trafia do jaj, zwykłe Siodło do Siodeł, a Epickie i Legendarne siodło otwiera się od razu
 * (wynik losowania w `draw`).
 */
export function buyStoneItem(ctx: Ctx, id: StoneShopId): { draw?: DrawResult<MountId> } | null {
  const s = ctx.s, it = STONE_SHOP[id];
  if (stoneShopBlock(s, id, ctx.now())) return null;
  s.stones -= it.cost;
  s.stoneShop[id] = stoneShopKey(id, ctx.now());
  ctx.dirty = true;
  if (it.kind === 'pet') { s.eggs[it.r] = (s.eggs[it.r] ?? 0) + 1; return {}; }
  if (it.r === 0) { s.saddles++; return {}; }
  return { draw: drawMount(ctx, it.r) };
}

/* ---------- ulepszanie Kamieniami ---------- */

export function upgradeCost(kind: 'pet' | 'mount', id: PetId | MountId, lvl: number, s?: GameState): number {
  const r = kind === 'pet' ? PETS[id as PetId].r : MOUNTS[id as MountId].r;
  return Math.max(1, Math.round(levelCost(lvl, r) * (1 - (s ? techMods(s).compCost : 0) / 100))); // Stajnia
}

export function levelUp(ctx: Ctx, kind: 'pet' | 'mount', id: PetId | MountId): boolean {
  const s = ctx.s;
  const c = kind === 'pet' ? s.pets[id as PetId] : s.mounts[id as MountId];
  if (!c || c.lvl >= COMPANION_MAX) return false;
  const cost = upgradeCost(kind, id, c.lvl, s);
  if (s.stones < cost) return false;
  s.stones -= cost;
  c.lvl++;
  track(ctx, 'pet');
  invalidate(ctx);
  ctx.dirty = true;
  return true;
}

/* ---------- Pieczęcie Legendy ---------- */

/** Pieczęć Legendy dodaje SEAL_FAME Sławy Czynów założonemu przedmiotowi. */
export function useSeal(ctx: Ctx, slot: SlotId): boolean {
  const it = ctx.s.eq[slot];
  if (!it || ctx.s.seals < 1) return false;
  ctx.s.seals--;
  it.fame += SEAL_FAME;
  checkLegend(ctx, it, false);
  toast(ctx, `${baseName(it)}: +${SEAL_FAME} Sławy Czynów`, 'good');
  ctx.dirty = true;
  return true;
}

/** Moc bohatera teraz i po ulepszeniu towarzysza o poziom (okno ulepszenia pokazuje różnicę). */
export function levelPreview(ctx: Ctx, kind: 'pet' | 'mount', id: PetId | MountId): { now: number; next: number } {
  const s = ctx.s;
  const c = kind === 'pet' ? s.pets[id as PetId] : s.mounts[id as MountId];
  const now = fullStats(ctx).power;
  if (!c || c.lvl >= COMPANION_MAX) return { now, next: now };
  return { now, next: powerWith(ctx, () => { c.lvl++; }, () => { c.lvl--; }) };
}

/* ---------- „Załóż najlepsze” ---------- */

/** Moc bohatera po chwilowej zmianie stanu (zmiana jest cofana). */
function powerWith(ctx: Ctx, apply: () => void, undo: () => void): number {
  apply();
  const p = fullStats(ctx).power;
  undo();
  return p;
}

/** Zakłada umiejętności, które razem dają najwięcej Mocy. Zwraca true, gdy coś się zmieniło. */
export function equipBestSkills(ctx: Ctx): boolean {
  const s = ctx.s;
  const owned = (Object.keys(s.skills.lv) as SkillId[]).filter(id => (s.skills.lv[id] ?? 0) > 0);
  const n = Math.min(s.skills.eq.length, owned.length);
  if (!n) return false;
  const before = s.skills.eq.slice();
  let best: SkillId[] = [], bp = -1;
  const pickN = (start: number, cur: SkillId[]) => {
    if (cur.length === n) {
      const p = powerWith(ctx, () => { s.skills.eq = [...cur, ...Array(before.length - n).fill(null)]; }, () => { s.skills.eq = before.slice(); });
      if (p > bp) { bp = p; best = cur.slice(); }
      return;
    }
    for (let i = start; i < owned.length; i++) pickN(i + 1, [...cur, owned[i]]);
  };
  pickN(0, []);
  // Zostaw kolejność slotów, w których już są wybrane umiejętności.
  const eq: (SkillId | null)[] = before.map(id => (id && best.includes(id) ? id : null));
  for (const id of best) if (!eq.includes(id)) eq[eq.indexOf(null)] = id;
  const changed = eq.join() !== before.join();
  s.skills.eq = eq;
  invalidate(ctx);
  if (changed) ctx.dirty = true;
  return changed;
}

/** Wybiera chowańca, który daje najwięcej Mocy. */
export function selectBestPet(ctx: Ctx): boolean {
  const s = ctx.s;
  const was = s.petSel;
  let best = was, bp = -1;
  for (const id of Object.keys(s.pets) as PetId[]) {
    const p = powerWith(ctx, () => { s.petSel = id; }, () => { s.petSel = was; });
    if (p > bp) { bp = p; best = id; }
  }
  if (!best || best === was) return false;
  return selectPet(ctx, best);
}

/** Wybiera wierzchowca, który daje najwięcej Mocy. */
export function selectBestMount(ctx: Ctx): boolean {
  const s = ctx.s;
  const was = s.mountSel;
  let best = was, bp = -1;
  for (const id of Object.keys(s.mounts) as MountId[]) {
    const p = powerWith(ctx, () => { s.mountSel = id; }, () => { s.mountSel = was; });
    if (p > bp) { bp = p; best = id; }
  }
  if (!best || best === was) return false;
  return selectMount(ctx, best);
}
