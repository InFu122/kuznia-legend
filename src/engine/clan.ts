// Życie klanu po stronie gry: nagrody od serwera (każda raz), pomoc klanu w ulepszeniu kuźni i sklep klanowy.
// Wspólną Kuźnię, bossa klanowego, prośby o pomoc i rudę prowadzi serwer (server/src/clanlife.ts).
import { CLAN, CLAN_SEASON_REWARDS, CLAN_SHOP, ELEM_KEYS, FRAMES, MOUNTS, SKINS, RAID_PHASES, SHOP_GOLD_WAVES, WAR_TROPHIES, landDef, type ClanShopId } from '../data';
import { drawMount, mountsUnlocked, petsUnlocked } from './companions';
import { toast, type Ctx } from './context';
import { upgradeTime } from './forge';
import { goldWave, goldWaveOf } from './formulas';
import { techKey } from './mods';
import { weekStr } from './missions';
import { grant } from './reward';
import type { GameState, Reward } from './types';

/** Nagroda od serwera z numerem — gra przyznaje ją raz, a serwer usuwa ją po zapisie z tym numerem. */
export interface ServerReward { id: string; why: string; r: Reward }

/** Ile pamiętamy numerów odebranych nagród. */
const GOT_MAX = 100;

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
function cleanMap(m: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (num(v)) out[k] = num(v);
  return out;
}
/** Nagroda od serwera bez dziwnych wartości. */
export function cleanReward(r: Reward): Reward {
  return {
    gold: num(r.gold), books: num(r.books), scrolls: num(r.scrolls), saddles: num(r.saddles), stones: num(r.stones), seals: num(r.seals), coins: num(r.coins),
    ores: cleanMap(r.ores), eggs: cleanMap(r.eggs),
    els: Object.fromEntries(Object.entries(cleanMap(r.els)).filter(([k]) => (ELEM_KEYS as string[]).includes(k))),
    skins: Array.isArray(r.skins) ? r.skins.filter(x => typeof x === 'string' && x in SKINS).slice(0, 8) : undefined,
    frames: Array.isArray(r.frames) ? r.frames.filter(x => typeof x === 'string' && x in FRAMES).slice(0, 8) : undefined,
  };
}

/** Przyznaje nagrody od serwera, których gra jeszcze nie wzięła. Zwraca przyznane. */
export function takeServerRewards(ctx: Ctx, list: ServerReward[]): ServerReward[] {
  const s = ctx.s;
  const got = new Set(s.clanGot);
  const out: ServerReward[] = [];
  for (const x of list) {
    if (!x || typeof x.id !== 'string' || got.has(x.id) || !x.r) continue;
    grant(ctx, cleanReward(x.r));
    s.clanGot.push(x.id);
    got.add(x.id);
    out.push(x);
  }
  if (s.clanGot.length > GOT_MAX) s.clanGot.splice(0, s.clanGot.length - GOT_MAX);
  return out;
}

/**
 * Pomoc klanu w ulepszeniu kuźni na poziom `lvl`: serwer liczy `n` pomocy łącznie.
 * Każda nowa pomoc skraca trwające ulepszenie o 3% jego pełnego czasu. Zwraca liczbę nowych pomocy.
 */
export function applyClanHelp(ctx: Ctx, lvl: number, n: number): number {
  const s = ctx.s;
  if (!(lvl > 1)) return 0;
  if (s.clanHelp.lvl !== lvl) s.clanHelp = { lvl, n: 0 };
  const add = Math.min(CLAN.HELP_MAX, Math.floor(n)) - s.clanHelp.n;
  if (add <= 0) return 0;
  s.clanHelp.n += add;
  if (s.forge.up === lvl) s.forge.left = Math.max(0, s.forge.left - (add * CLAN.HELP_PCT / 100) * upgradeTime(s, lvl));
  ctx.dirty = true;
  return add;
}

/**
 * Pomoc klanu w badaniu `tk` („id:poziom”): serwer liczy `n` pomocy łącznie. Każda nowa pomoc skraca trwające
 * badanie o 3% jego pełnego czasu. Zwraca liczbę nowych pomocy.
 */
export function applyClanHelpTech(ctx: Ctx, tk: string, n: number): number {
  const s = ctx.s;
  if (!tk) return 0;
  if (s.clanHelpT.tk !== tk) s.clanHelpT = { tk, n: 0 };
  const add = Math.min(CLAN.HELP_MAX, Math.floor(n)) - s.clanHelpT.n;
  if (add <= 0) return 0;
  s.clanHelpT = { tk, n: s.clanHelpT.n + add };
  if (s.tech.cur && techKey(s) === tk) s.tech.cur = { ...s.tech.cur, left: Math.max(0, s.tech.cur.left - (add * CLAN.HELP_PCT / 100) * s.tech.cur.total) };
  ctx.dirty = true;
  return add;
}

/** Datek do Wspólnej Kuźni kosztuje złoto z najdalszego etapu. */
export const donateCost = (s: GameState) => goldWaveOf(s) * CLAN.DONATE_GOLD_WAVES;

/** Ile sztuk towaru można jeszcze kupić w tym tygodniu. */
export function shopLeft(s: GameState, id: ClanShopId, now: number): number {
  const bought = s.clanShop.week === weekStr(now) ? s.clanShop.n[id] ?? 0 : 0;
  return Math.max(0, CLAN_SHOP[id].week - bought);
}

/** Co daje towar ze sklepu klanowego. */
export function shopReward(s: GameState, id: ClanShopId): Reward {
  switch (id) {
    case 'zloto': return { gold: goldWaveOf(s) * SHOP_GOLD_WAVES };
    case 'ksiega': return { books: 1 };
    case 'zwoj': return { scrolls: 1 };
    case 'kamienie': return { stones: 10 };
    case 'siodlo': return { saddles: 1 };
    case 'ruda': return { ores: { [landDef(s.maxLand).rare]: 10 } };
    case 'jajo': return { eggs: { 2: 1 } };
    case 'zsiodlo': return {}; // losowanie wierzchowca od razu (buyClanShop)
    case 'pieczec': return { seals: 1 };
    case 'ejajo': return { eggs: { 3: 1 } };
  }
}

/** Dlaczego nie da się kupić towaru (albo null). */
export function shopBlock(s: GameState, id: ClanShopId, now: number): string | null {
  const it = CLAN_SHOP[id];
  if (s.clanLvl < it.lvl) return `od ${it.lvl}. poziomu klanu`;
  if (it.need === 'mounts' && !mountsUnlocked(s)) return 'wierzchowce jeszcze zablokowane';
  if (it.need === 'pets' && !petsUnlocked(s)) return 'chowańce jeszcze zablokowane';
  if (shopLeft(s, id, now) <= 0) return 'wyprzedane do poniedziałku';
  if (s.clanCoins < it.cost) return 'za mało Monet';
  return null;
}

export function buyClanShop(ctx: Ctx, id: ClanShopId): boolean {
  const s = ctx.s;
  const now = ctx.now();
  if (!CLAN_SHOP[id] || shopBlock(s, id, now)) return false;
  const week = weekStr(now);
  if (s.clanShop.week !== week) s.clanShop = { week, n: {} };
  s.clanCoins -= CLAN_SHOP[id].cost;
  s.clanShop.n[id] = (s.clanShop.n[id] ?? 0) + 1;
  grant(ctx, shopReward(s, id));
  if (id === 'zsiodlo') {
    const m = drawMount(ctx, 3);
    toast(ctx, `Złote Siodło: ${MOUNTS[m.id].n}${m.dupe ? ' (kopia)' : ''}!`, 'good');
  } else toast(ctx, `Kupiono: ${CLAN_SHOP[id].n}.`, 'good');
  return true;
}

/** Nagroda za atak na bossa klanowego. */
export function clanAttackReward(bestG: number): Reward {
  return { coins: CLAN.BOSS_ATTACK_COINS, gold: goldWave(bestG) * CLAN.BOSS_ATTACK_GOLD_WAVES };
}

/**
 * Skrzynia za pokonanie bossa klanowego poziomu `lvl` dla gracza z miejscem `rank` (0 = najwięcej obrażeń).
 * Pierwsze miejsce dostaje +50% i jajo, drugie i trzecie +25%.
 */
/** Skrzynia tygodnia klanu nr `tier` (0–4): coraz cenniejsza; złoto według etapu gracza. */
export function clanWeekChest(tier: number, bestG: number): Reward {
  const w = goldWave(bestG);
  switch (Math.max(0, Math.min(4, Math.floor(tier)))) {
    case 0: return { coins: 10, gold: Math.round(w * 20) };
    case 1: return { coins: 15, books: 2, stones: 10 };
    case 2: return { coins: 20, scrolls: 1, gold: Math.round(w * 40) };
    case 3: return { coins: 30, eggs: { 2: 1 }, books: 3 };
    default: return { coins: 40, eggs: { 3: 1 }, saddles: 1 };
  }
}

export function clanBossChest(lvl: number, rank: number, bestG: number): Reward {
  const k = rank === 0 ? 1.5 : rank < 3 ? 1.25 : 1;
  const L = Math.max(0, Math.min(30, Math.floor(lvl)));
  const r: Reward = {
    coins: Math.round((20 + 4 * L) * k),
    gold: Math.round(goldWave(bestG) * (30 + 5 * L) * k),
    books: 1 + Math.floor(L / 3),
    stones: 5 + 2 * L,
  };
  if (L >= 2) r.scrolls = 1 + Math.floor(L / 6);
  if (rank === 0) r.eggs = { [Math.min(4, 1 + Math.floor(L / 4))]: 1 };
  return r;
}

/* ---------- wojna klanów i Smocze Leże ---------- */

export type WarResult = 'win' | 'draw' | 'loss';

/**
 * Skrzynia za wojnę klanów. Zwycięzcy dostają najwięcej, trzy osoby z największą liczbą punktów w klanie
 * dostają premię (+30% / +15%), a wielkość skrzyni rośnie z udziałem (pełna od 600 punktów).
 */
export function warChest(result: WarResult, rank: number, pts: number, bestG: number): Reward {
  const share = 0.5 + 0.5 * Math.min(1, Math.max(0, pts) / 600);
  const k = (result === 'win' ? 1 : result === 'draw' ? 0.7 : 0.45) * (rank === 0 ? 1.3 : rank < 3 ? 1.15 : 1) * share;
  const r: Reward = {
    coins: Math.round(60 * k),
    gold: Math.round(goldWave(bestG) * 60 * k),
    books: Math.max(1, Math.round(3 * k)),
    stones: Math.round(20 * k),
  };
  if (result === 'win') r.scrolls = 1;
  if (result === 'win' && rank === 0) r.eggs = { 2: 1 };
  return r;
}

/** Puchary sezonu za wojnę: za wynik i 1 za każde 1000 punktów klanu (najwyżej 20). Klan bez punktów nie dostaje nic. */
export function warTrophies(result: WarResult, pts: number): number {
  if (!(pts > 0)) return 0;
  return WAR_TROPHIES[result] + Math.min(WAR_TROPHIES.bonusMax, Math.floor(pts / WAR_TROPHIES.perPts));
}

/** Nagroda za sezon wojen według miejsca klanu (null — klan bez miejsca). */
export function clanSeasonReward(rank: number): { gems: number; coins: number } | null {
  if (!(rank >= 1)) return null;
  const t = CLAN_SEASON_REWARDS.find(x => x.top === 0 || rank <= x.top)!;
  return { gems: t.gems, coins: t.coins };
}

/** Nagroda za każdy atak na smoka. */
/**
 * Łup z ataku na bossa klanowego albo smoka: `a` (0–1) decyduje, czy wypada (szansa CLAN.LOOT_CHANCE),
 * `b` (0–1) — co wypada. Przy smoku zamiast Monet wypada ruda żywiołu słabości `el`.
 */
export function attackLoot(a: number, b: number, lvl: number, el?: string): Reward | null {
  if (!(a < CLAN.LOOT_CHANCE)) return null;
  const L = Math.max(0, Math.min(30, Math.floor(lvl)));
  if (b < 0.35) return { books: 2 + Math.floor(L / 5) };
  if (b < 0.65) return { stones: 10 + 2 * L };
  if (b < 0.80) return { scrolls: 1 };
  if (b < 0.92) return el && (ELEM_KEYS as readonly string[]).includes(el) ? { els: { [el]: 3 + Math.floor(L / 3) } } : { coins: 15 + 2 * L };
  return { eggs: { [Math.min(3, 1 + Math.floor(L / 5))]: 1 } };
}

/** Cios ostateczny: dodatkowa skrzynia dla tego, kto dobije bossa albo fazę smoka (`big` — dobicie całego smoka). */
export function lastHitChest(lvl: number, bestG: number, big = false): Reward {
  const L = Math.max(0, Math.min(30, Math.floor(lvl)));
  const k = big ? 2 : 1;
  return { coins: (15 + 3 * L) * k, gold: Math.round(goldWave(bestG) * (20 + 3 * L) * k), scrolls: k };
}

export function raidAttackReward(bestG: number): Reward {
  return { coins: 3, gold: goldWave(bestG) * 4 };
}

/** Skrzynia za fazę smoka (dla każdego, kto zadał obrażenia w tej fazie): ruda żywiołu słabości następnej fazy. */
export function raidPhaseChest(phase: number, lvl: number, bestG: number): Reward {
  const L = Math.max(0, Math.min(30, Math.floor(lvl)));
  const next = RAID_PHASES[(phase + 1) % RAID_PHASES.length].weak;
  return { coins: 10 + 2 * L, gold: goldWave(bestG) * (15 + 3 * L), books: 1, els: { [next]: 2 + Math.floor(L / 2) } };
}

/** Skrzynia za pokonanie smoka: Smocza Stal, księgi i zwoje; podium według obrażeń dostaje więcej, pierwsze miejsce także jajo. */
export function raidFinalChest(lvl: number, rank: number, bestG: number): Reward {
  const L = Math.max(0, Math.min(30, Math.floor(lvl)));
  const k = rank === 0 ? 1.5 : rank < 3 ? 1.25 : 1;
  const r: Reward = {
    coins: Math.round((40 + 6 * L) * k),
    gold: Math.round(goldWave(bestG) * (60 + 8 * L) * k),
    books: 2 + Math.floor(L / 2),
    scrolls: 1 + Math.floor(L / 4),
    ores: { 5: Math.round((6 + 2 * L) * k) },
  };
  if (rank === 0) r.eggs = { [Math.min(4, 2 + Math.floor(L / 3))]: 1 };
  return r;
}
