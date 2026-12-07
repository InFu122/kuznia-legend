// Akademia Kowalska: badania za Księgi Wiedzy i złoto. Jeden slot badań naraz; czas biegnie też offline.
import { B, TECH, TECH_IDS, TECH_QUEUE, TECH_SLOT_GEMS, TECH_SLOT_IDS, TECH_TIME_MIN, TECH_UNLOCK_FORGE, type TechBranch } from '../data';
import { toast, type Ctx } from './context';
import { upCost } from './formulas';

/** Badania I stopnia liczą koszt i czas jak dawna kuźnia do 30. poziomu. */
const TECH_CAP = 30;
/** Badania późnej gry (II i III stopień, nowe badania od 30. poziomu kuźni): 80% kosztu ulepszenia kuźni na tym poziomie. */
const LATE_GOLD = 0.8;
/** …i czas: 24 h + 0,12 h za każdy „poziom kuźni” badania (np. II stopień ok. 29 h, III ok. 36 h). */
const lateMs = (fe: number) => Math.round((24 + 0.12 * fe) * 3600000);

/** Poziomy badania dostępne przy kuźni na poziomie `forge` (stopnie II i III dochodzą z kuźnią). */
export const techMax = (id: TechId, forge: number) =>
  TECH[id].max + (TECH[id].tiers ?? []).reduce((a, [f, n]) => a + (forge >= f ? n : 0), 0);
/** Wszystkie poziomy badania (ze wszystkimi stopniami). */
export const techMaxAll = (id: TechId) => TECH[id].max + (TECH[id].tiers ?? []).reduce((a, [, n]) => a + n, 0);
/** Stopień poziomu `l` (liczonego od 0): 0 = I, 1 = II, 2 = III — z poziomem kuźni stopnia i pierwszym poziomem w nim. */
export function techTier(id: TechId, l: number): { tier: number; forge: number; start: number } {
  const T = TECH[id];
  let start = T.max;
  if (l < start) return { tier: 0, forge: T.req, start: 0 };
  const tiers = T.tiers ?? [];
  for (let i = 0; i < tiers.length; i++) {
    if (l < start + tiers[i][1]) return { tier: i + 1, forge: tiers[i][0], start };
    start += tiers[i][1];
  }
  return { tier: tiers.length, forge: tiers[tiers.length - 1]?.[0] ?? T.req, start };
}
/** Następny stopień, który jeszcze się nie otworzył: [poziom kuźni, ile poziomów] albo null. */
export const nextTier = (id: TechId, forge: number) => (TECH[id].tiers ?? []).find(([f]) => f > forge) ?? null;
import { techLvl } from './mods';
import { invalidate } from './stats';
import { track } from './missions';
import type { GameState, TechId } from './types';
import { dec } from '../i18n/core';

export { allMods, techLvl, techMods } from './mods';

/** Najkrótszy czas ostatniego poziomu I stopnia badania (godziny) — patrz techCost. */
export const TECH_FLOOR_H = 6;

/** Koszt poziomu `l` (od 0) w dawnych jednostkach: `start` — pierwszy poziom stopnia, `forge` — jego poziom kuźni. */
function baseCost(id: TechId, l: number, tier: number, forge: number, start: number) {
  const T = TECH[id];
  // Późne poziomy: „poziom kuźni” badania rośnie o 1,2 na poziom od progu stopnia (albo od wymaganego poziomu kuźni).
  const fe = forge + Math.floor((l - start) * 1.2);
  if (tier > 0 || T.req >= TECH_CAP) {
    return { books: T.b0 * (l + 1), gold: Math.round(LATE_GOLD * upCost(Math.min(B.FORGE_MAX, fe))), ms: lateMs(fe) };
  }
  return {
    books: T.b0 * (l + 1),
    gold: Math.round(upCost(Math.min(TECH_CAP, T.req + Math.floor(l * 1.2)))),
    // Czas jak dawne ulepszenia kuźni (TECH_TIME_MIN, do 30. „poziomu”): 40% czasu na poziom (wymagany + 1,2 × poziom badania), co najmniej 10 min.
    ms: Math.max(10 * 60000, Math.round(0.4 * TECH_TIME_MIN[Math.max(2, Math.min(TECH_CAP, T.req + 1 + Math.floor(l * 1.2)))] * 60000)),
  };
}

/** Mistrzostwo: 20 Ksiąg więcej z każdym poziomem, ¼ ceny ulepszenia kuźni (od 30. poziomu, +2 na poziom), od 1 h do 12 h. */
function masteryCost(id: TechId, l: number) {
  return {
    books: TECH[id].b0 * (l + 1),
    gold: Math.round(0.25 * upCost(Math.min(B.FORGE_MAX, 30 + 2 * l))),
    ms: Math.round(Math.min(12, 1 + 0.25 * l) * 3600000),
  };
}

/**
 * Koszt kolejnego poziomu badania (poziom `l` liczony od 0). Badanie podzielone (`split`): poziom l to dawny poziom
 * ⌊l / split⌋, a jego Księgi, złoto i czas dzielą się przez `split` — razem tyle samo co dawniej.
 */
export function techCost(id: TechId, l: number) {
  const T = TECH[id];
  if (T.mastery) return masteryCost(id, l);
  const { tier, forge, start } = techTier(id, l);
  const k = T.split ?? 1;
  const c0 = baseCost(id, Math.floor(l / k), tier, forge, start / k);
  const c = k === 1 ? c0 : { books: Math.ceil(c0.books / k), gold: Math.round(c0.gold / k), ms: Math.max(5 * 60000, Math.round(c0.ms / k)) };
  // Grudzień 2026 (z kolejką badań): I stopień rośnie w czasie z poziomem — poziom l trwa co najmniej
  // TECH_FLOOR_H × ((l + 1) / max)², czyli pierwsze minuty, środek ~¼ progu, ostatni cały próg (6 h). Długich badań nie zmienia.
  if (tier === 0 && T.req < TECH_CAP) c.ms = Math.max(c.ms, Math.round(TECH_FLOOR_H * 3600000 * ((l + 1) / T.max) ** 2));
  const P = T.pricey;
  if (P && l >= P.from) {
    c.books *= P.k;
    c.gold *= P.k;
    c.ms = Math.max(c.ms, Math.round(P.floorH * 3600000 * ((l + 1) / T.max) ** 2));
  }
  return c;
}

/** Badania I stopnia gałęzi (bez późnych i bez Mistrzostwa) — ich komplet otwiera Mistrzostwo. */
export const branchBase = (br: TechBranch) => TECH_IDS.filter(id => TECH[id].branch === br && !TECH[id].mastery && TECH[id].req < TECH_CAP);
/** Mistrzostwo gałęzi. */
export const masteryOf = (br: TechBranch) => TECH_IDS.find(id => TECH[id].branch === br && TECH[id].mastery) as TechId;
/** Postęp I stopnia gałęzi: [zbadane poziomy, wszystkie]. */
export function branchBaseDone(s: GameState, br: TechBranch): [number, number] {
  const ids = branchBase(br);
  return [ids.reduce((a, id) => a + Math.min(techLvl(s, id), TECH[id].max), 0), ids.reduce((a, id) => a + TECH[id].max, 0)];
}
/** Ukończenie gałęzi w procentach (wszystkie stopnia i późne badania, bez Mistrzostwa). */
export function branchPct(s: GameState, br: TechBranch): number {
  const ids = TECH_IDS.filter(id => TECH[id].branch === br && !TECH[id].mastery);
  const all = ids.reduce((a, id) => a + techMaxAll(id), 0);
  return Math.floor((ids.reduce((a, id) => a + Math.min(techLvl(s, id), techMaxAll(id)), 0) / all) * 100);
}

/** Wykupione miejsca w kolejce badań (pierwsze darmowe, kolejne po kolei za Klejnoty). */
export function techSlots(s: GameState): number {
  const once = s.shop?.once ?? [];
  let n = 1;
  while (n < TECH_QUEUE && once.includes(TECH_SLOT_IDS[n])) n++;
  return n;
}
/** Kolejne miejsce w kolejce do kupienia: id zakupu i cena w Klejnotach (null — wszystkie kupione). */
export function techSlotNext(s: GameState): { id: string; gems: number } | null {
  const n = techSlots(s);
  return n < TECH_QUEUE ? { id: TECH_SLOT_IDS[n], gems: TECH_SLOT_GEMS[n] } : null;
}

/** Ile poziomów badania już czeka: trwające badanie i kolejka. */
export const techPending = (s: GameState, id: TechId) => (s.tech.cur?.id === id ? 1 : 0) + (s.tech.q ?? []).filter(e => e.id === id).length;
/** Poziom (od 0), który zbada się jako następny po trwającym badaniu i kolejce. */
export const techNext = (s: GameState, id: TechId) => techLvl(s, id) + techPending(s, id);

export type TechBlock = 'max' | 'forge' | 'branch' | 'tier' | 'busy' | 'books' | 'gold' | null;

/** Co blokuje zbadanie (albo dodanie do kolejki) kolejnego poziomu. Gdy trwa badanie, nowe trafia do kolejki. */
export function techBlock(s: GameState, id: TechId): TechBlock {
  const T = TECH[id];
  const l = techNext(s, id);
  if (l >= techMaxAll(id)) return 'max';
  if (s.forge.lvl < Math.max(T.req, TECH_UNLOCK_FORGE)) return 'forge';
  if (T.mastery) { const [d, a] = branchBaseDone(s, T.branch); if (d < a) return 'branch'; }
  if (l >= techMax(id, s.forge.lvl)) return 'tier';
  if (s.tech.cur && (s.tech.q ?? []).length >= techSlots(s)) return 'busy';
  const c = techCost(id, l);
  if (s.books < c.books) return 'books';
  if (s.gold < c.gold) return 'gold';
  return null;
}

/** Nauka stoi: nic się nie bada, a na któreś badanie już stać (kropka na przycisku Nauki). */
export const researchIdle = (s: GameState) => !s.tech.cur && TECH_IDS.some(id => !techBlock(s, id));

/** Bada kolejny poziom albo — gdy trwa inne badanie — dodaje go do kolejki. Księgi i złoto płaci się od razu. */
export function startResearch(ctx: Ctx, id: TechId): boolean {
  const s = ctx.s;
  if (techBlock(s, id)) return false;
  const c = techCost(id, techNext(s, id));
  s.books -= c.books;
  s.gold -= c.gold;
  if (s.tech.cur) s.tech.q = [...(s.tech.q ?? []), { id, books: c.books, gold: c.gold, ms: c.ms }];
  else s.tech.cur = { id, left: c.ms, total: c.ms };
  track(ctx, 'research');
  ctx.dirty = true;
  return true;
}

/**
 * Usuwa badanie z kolejki (miejsce `i`) razem z dalszymi poziomami tego samego badania (były wycenione za nim).
 * Księgi i złoto wracają.
 */
export function cancelQueued(ctx: Ctx, i: number): boolean {
  const q = ctx.s.tech.q ?? [];
  const e = q[i];
  if (!e) return false;
  const drop = q.filter((x, j) => j >= i && x.id === e.id);
  for (const x of drop) { ctx.s.books += x.books; ctx.s.gold += x.gold; }
  ctx.s.tech.q = q.filter((x, j) => !(j >= i && x.id === e.id));
  ctx.dirty = true;
  return true;
}

/** Odlicza badania o `ms` czasu gry: po skończonym badaniu reszta czasu przechodzi na kolejne z kolejki. Zwraca ukończone. */
export function tickResearch(ctx: Ctx, ms: number, quiet = false): TechId[] {
  const done: TechId[] = [];
  let left = ms;
  for (let guard = 0; ctx.s.tech.cur && guard <= TECH_QUEUE + 1; guard++) {
    const cur = ctx.s.tech.cur;
    cur.left -= left;
    if (cur.left > 0) break;
    left = -cur.left;
    const lvl = Math.min(techMaxAll(cur.id), techLvl(ctx.s, cur.id) + 1);
    ctx.s.tech.lv[cur.id] = lvl;
    done.push(cur.id);
    const [next, ...rest] = ctx.s.tech.q ?? [];
    ctx.s.tech.cur = next ? { id: next.id, left: next.ms, total: next.ms } : null;
    ctx.s.tech.q = rest;
    if (!quiet) toast(ctx, `Zbadano: ${TECH[cur.id].n} (poziom ${lvl})`, 'good');
  }
  if (!done.length) return done;
  ctx.dirty = true;
  invalidate(ctx);
  if (!quiet) ctx.emit({ t: 'sfx', k: 'levelup' });
  return done;
}

/** Łączna wartość efektu na danym poziomie, z przecinkiem dziesiętnym. */
export const techValue = (id: TechId, lvl: number) => {
  const v = Math.round(lvl * TECH[id].per * 100) / 100;
  if (TECH[id].eff === 'offlineMin') { const h = Math.floor(v / 60), m = Math.round(v % 60); return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; }
  return dec(String(v));
};
export function techText(id: TechId, lvl: number): string {
  return TECH[id].d.replace('{v}', techValue(id, lvl));
}
