// Misje dzienne i tygodniowe oraz kalendarz logowania.
import { DAILY_BOOKS, DAILY_COUNT, DUNG_UNLOCK, EQUIP_MISSION_MAX_FORGE, LOGIN_DAYS, LOGIN_GOLD_WAVES, LOGIN_WEEK_GEMS, MISSION_GOLD_WAVES, MISSIONS, SETS, SET_FORGE_LVL, SET_IDS, SKILLS, TECH_IDS, TECH_UNLOCK_FORGE, TUTORIAL, WEEKLY_BOOKS, WEEKLY_COUNT, missionText, landDef } from '../data';
import { drawSkill, petsUnlocked, skillsUnlocked, type DrawResult } from './companions';
import { toast, type Ctx } from './context';
import { goldWaveOf, todayStr } from './formulas';
import { grant } from './reward';
import { shuffle } from './rng';
import { isUnlocked } from './unlocks';
import { bestOre } from './shop';
import { techBlock } from './tech';
import type { GameState, Mission, MissionKind, Reward, SetId, SkillId } from './types';

/** Numer tygodnia (od poniedziałku) w czasie lokalnym. */
export function weekStr(now: number): string {
  const d = new Date(now);
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return 'w' + Math.floor((day + 3) / 7); // 1970-01-01 to czwartek
}

/** Leże Bossów otwarte: tam co dzień są 3 klucze na bossa, więc misja „Pokonaj bossów” jest zawsze wykonalna. */
const lezaOpen = (s: GameState) => !!s.cleared[(DUNG_UNLOCK.leza.boss ?? 1) - 1] || (s.dungeons.leza?.best ?? 0) > 0;

/** Misje, które gracz na pewno może dziś (w tym tygodniu) wykonać. */
function available(s: GameState, scope: 'daily' | 'weekly'): MissionKind[] {
  return (Object.keys(MISSIONS) as MissionKind[]).filter(k => {
    if (!MISSIONS[k][scope]) return false;
    switch (k) {
      case 'boss': return lezaOpen(s);
      case 'dung': return s.cleared[0];
      case 'equip': return s.forge.lvl < EQUIP_MISSION_MAX_FORGE;
      case 'research': return s.forge.lvl >= TECH_UNLOCK_FORGE && TECH_IDS.some(id => !['max', 'tier', 'forge', 'branch'].includes(techBlock(s, id) ?? ''));
      case 'scroll': return skillsUnlocked(s) && s.scrolls > 0;
      default: return true;
    }
  });
}

function roll(ctx: Ctx, scope: 'daily' | 'weekly', count: number): Mission[] {
  const pool = available(ctx.s, scope).filter(k => k !== 'smelt');
  const first: MissionKind[] = ['smelt']; // wytop zawsze jest w zestawie
  const kinds = [...first, ...shuffle(ctx.rng, pool)].slice(0, count);
  return kinds.map(kind => ({ kind, goal: MISSIONS[kind][scope], n: 0, claimed: false }));
}

/** Nowy dzień i nowy tydzień losują nowe misje. */
export function ensureMissions(ctx: Ctx): void {
  const s = ctx.s;
  const now = ctx.now();
  const day = todayStr(now), week = weekStr(now);
  if (s.missions.day !== day) {
    s.missions.day = day;
    s.missions.daily = roll(ctx, 'daily', DAILY_COUNT);
    s.missions.chest = false;
    ctx.dirty = true;
  }
  if (s.missions.week !== week) {
    s.missions.week = week;
    s.missions.weekly = roll(ctx, 'weekly', WEEKLY_COUNT);
    s.missions.wchest = false;
    ctx.dirty = true;
  }
}

/** Liczy postęp misji. Wołane przez silnik przy wytopie, walce, lochach itd. */
export function track(ctx: Ctx, kind: MissionKind, n = 1): void {
  ensureMissions(ctx);
  for (const m of [...ctx.s.missions.daily, ...ctx.s.missions.weekly]) {
    if (m.kind !== kind || m.n >= m.goal) continue;
    m.n = Math.min(m.goal, m.n + n);
    // Komunikat dopiero, gdy Zadania są otwarte i po samouczku (wcześniej odsyłał do zamkniętej funkcji).
    if (m.n >= m.goal && ctx.s.tut >= TUTORIAL.length && isUnlocked(ctx.s, 'zadania')) toast(ctx, `Misja wykonana: ${missionText(m.kind, m.goal)}. Odbierz nagrodę w Zadaniach`, 'good');
  }
}

/**
 * Nagrody (grudzień 2026): w misjach, skrzyniach i kalendarzu tylko to, co widać na tle zwykłej gry. Złota przybywa
 * z każdą falą, więc „złoto za 25 fal” znikało; Księgi, Zwoje, najlepsza ruda, Kamienie, jaja i Pieczęcie cieszą.
 */
export const missionReward = (s: GameState, scope: 'daily' | 'weekly'): Reward =>
  ({ books: scope === 'daily' ? DAILY_BOOKS : WEEKLY_BOOKS, gold: goldWaveOf(s) * MISSION_GOLD_WAVES[scope] });

/** Skrzynia za komplet misji dziennych. */
export function chestReward(s: GameState): Reward {
  const r: Reward = { ores: { [bestOre(s)]: 15 } };
  if (skillsUnlocked(s)) r.scrolls = 1;
  if (petsUnlocked(s)) r.stones = 15;
  return r;
}

export function claimMission(ctx: Ctx, scope: 'daily' | 'weekly', i: number): Reward | null {
  ensureMissions(ctx);
  const m = ctx.s.missions[scope][i];
  if (!m || m.claimed || m.n < m.goal) return null;
  m.claimed = true;
  ctx.s.stats.missions = (ctx.s.stats.missions || 0) + 1;
  const r = missionReward(ctx.s, scope);
  grant(ctx, r);
  ctx.emit({ t: 'sfx', k: 'claim' });
  return r;
}

/** Skrzynia za komplet misji tygodniowych: epicka umiejętność (losowanie jak 7. dnia kalendarza), rzadka ruda i Księgi. */
export function weekChestReward(s: GameState): Reward {
  const L = landDef(s.maxLand);
  const r: Reward = { ores: { [L.rare]: 8 }, books: 5, seals: 1 };
  if (!skillsUnlocked(s)) r.scrolls = 3;
  if (petsUnlocked(s)) r.stones = 20;
  return r;
}

export const weekChestReady = (s: GameState) => !s.missions.wchest && s.missions.weekly.length > 0 && s.missions.weekly.every(m => m.claimed);

export function claimWeekChest(ctx: Ctx): { reward: Reward; skill: { id: SkillId; dupe: boolean } | null } | null {
  const s = ctx.s;
  if (!weekChestReady(s)) return null;
  s.missions.wchest = true;
  const reward = weekChestReward(s);
  grant(ctx, reward);
  const skill = skillsUnlocked(s) ? drawSkill(ctx, 3) : null;
  ctx.emit({ t: 'sfx', k: 'rare', r: 3 });
  if (skill) toast(ctx, `Epicka umiejętność: ${SKILLS[skill.id].n}${skill.dupe ? ' (kopia)' : ''}`, 'good');
  ctx.dirty = true;
  return { reward, skill };
}

export const chestReady = (s: GameState) => !s.missions.chest && s.missions.daily.length > 0 && s.missions.daily.every(m => m.claimed);

export function claimChest(ctx: Ctx): Reward | null {
  if (!chestReady(ctx.s)) return null;
  ctx.s.missions.chest = true;
  const r = chestReward(ctx.s);
  grant(ctx, r);
  ctx.emit({ t: 'sfx', k: 'rare', r: 3 });
  return r;
}

/** Ile nagród czeka na odbiór (misje, skrzynia, kalendarz). */
export function claimable(ctx: Ctx): number {
  ensureMissions(ctx);
  const s = ctx.s;
  const done = (m: Mission) => m.n >= m.goal && !m.claimed;
  return s.missions.daily.filter(done).length + s.missions.weekly.filter(done).length + (chestReady(s) ? 1 : 0) + (weekChestReady(s) ? 1 : 0) + (canClaimLogin(ctx) ? 1 : 0);
}

/* ---------- kalendarz logowania ---------- */

export const canClaimLogin = (ctx: Ctx) => ctx.s.login.last !== todayStr(ctx.now());

/** Nagroda za dzień kalendarza (0–6). Dzień 7 losuje Zwój od rzadkości Epicki wzwyż. */
/** Ruda unikalna na 5. dzień kalendarza: z najdalszego pokonanego bossa z zestawem (gdy rudy unikalne już się wytapia). */
function loginUniq(s: GameState): SetId | null {
  if (s.forge.lvl < SET_FORGE_LVL) return null;
  const got = SET_IDS.filter(id => s.cleared[SETS[id].land]);
  return got.length ? got.reduce((a, b) => (SETS[b].land > SETS[a].land ? b : a)) : null;
}

/** Złoto dnia kalendarza: codziennie, z każdym dniem więcej. */
export const loginGold = (s: GameState, idx: number): number => goldWaveOf(s) * LOGIN_GOLD_WAVES[idx % LOGIN_GOLD_WAVES.length];

/** Nagroda dnia kalendarza: złoto dnia i rzecz dnia. */
export function loginReward(s: GameState, idx: number): Reward {
  return { ...loginItem(s, idx), gold: loginGold(s, idx) };
}

/** Rzecz dnia kalendarza (bez złota). */
export function loginItem(s: GameState, idx: number): Reward {
  const L = landDef(s.maxLand);
  switch (idx) {
    case 0: return { books: 2 };
    case 1: return { ores: { [bestOre(s)]: 30 } };
    case 2: return { books: 3 };
    case 3: return { scrolls: 2 };
    case 4: { const u = loginUniq(s); return u ? { uniq: { [u]: 1 } } : { ores: { [L.rare]: 10 } }; }
    case 5: return { stones: 20, eggs: { 2: 1 } };
    default: return skillsUnlocked(s) ? { gems: LOGIN_WEEK_GEMS } : { scrolls: 3, gems: LOGIN_WEEK_GEMS };
  }
}

export function claimLogin(ctx: Ctx): { idx: number; reward: Reward; skill: DrawResult<SkillId> | null } | null {
  const s = ctx.s;
  if (!canClaimLogin(ctx)) return null;
  const idx = s.login.idx % LOGIN_DAYS.length;
  const reward = loginReward(s, idx);
  grant(ctx, reward);
  const skill = idx === 6 && skillsUnlocked(s) ? drawSkill(ctx, 3) : null;
  s.login = { last: todayStr(ctx.now()), idx: (idx + 1) % LOGIN_DAYS.length };
  s.stats.days = (s.stats.days || 0) + 1;
  ctx.emit({ t: 'sfx', k: idx === 6 ? 'rare' : 'claim', r: 3 });
  // Epicką umiejętność 7. dnia pokazuje okno losowania Zwoju (Game.claimLogin), bez osobnego komunikatu.
  ctx.dirty = true;
  return { idx, reward, skill };
}
