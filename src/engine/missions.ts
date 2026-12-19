// Zadania dzienne i tygodniowe (punkty aktywności i skrzynie na pasku) oraz kalendarz logowania.
import {
  B, COMPANION_MAX, DAILY_BOOKS, SLOT_ORDER, DAY_BOXES, DAY_PTS_MAX, DUNG_UNLOCK, LOGIN_DAYS, LOGIN_GOLD_WAVES, LOGIN_WEEK_GEMS, MISSION_GOLD_WAVES,
  MISSION_PARTS, MISSION_REROLLS, MISSIONS, NEW_BONUS, PART_PTS, SETS, SET_FORGE_LVL, SET_IDS, SKILLS, TECH_IDS, TECH_UNLOCK_FORGE, TUTORIAL,
  WEEK_BOXES, WEEKLY_BOOKS, WEEKLY_COUNT, WEEKLY_PTS, missionText, landDef, type MissionPart,
} from '../data';
import { drawSkill, mountsUnlocked, petsUnlocked, skillsUnlocked, upgradeCost, type DrawResult } from './companions';
import { toast, type Ctx } from './context';
import { dungKeys, dungUnlocked } from './dungeon';
import { refineRatio } from './forge';
import { runeBlock } from './runes';
import { goldWaveOf, todayStr } from './formulas';
import { grant } from './reward';
import { pick, shuffle } from './rng';
import { isUnlocked } from './unlocks';
import { bestOre } from './shop';
import { techBlock } from './tech';
import type { DungId, GameState, Mission, MissionKind, MountId, PetId, Reward, SetId, SkillId } from './types';

/** Numer tygodnia (od poniedziałku) w czasie lokalnym. */
export function weekStr(now: number): string {
  const d = new Date(now);
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return 'w' + Math.floor((day + 3) / 7); // 1970-01-01 to czwartek
}

type Scope = 'daily' | 'weekly';

/** Co dziś wiadomo o klanie (z serwera): czy trwa bitwa wojny i czy smok czeka na atak. Nie trafia do zapisu. */
export interface ClanDay { war: boolean; raid: boolean }
let clanDay: { s: GameState; d: ClanDay } | null = null;
export const setClanDay = (s: GameState, d: ClanDay) => { clanDay = { s, d }; };
const clanToday = (s: GameState): ClanDay | null => (clanDay?.s === s ? clanDay.d : null);

/** Leże Bossów otwarte: tam co dzień są klucze na bossa, więc boss jest zawsze pod ręką. */
const lezaOpen = (s: GameState) => !!s.cleared[(DUNG_UNLOCK.leza.boss ?? 1) - 1] || (s.dungeons.leza?.best ?? 0) > 0;
const featureOn = (ctx: Ctx, id: 'arena' | 'klan' | 'runy' | 'chowance') => isUnlocked(ctx.s, id) && (ctx.net || (id !== 'arena' && id !== 'klan'));
const inClan = (s: GameState) => (s.clanLvl ?? 0) > 0;
/** Lochy, w których można dziś zagrać (z kluczem albo bez kluczy, jak Wieża). */
const playableDungs = (ctx: Ctx): DungId[] =>
  (Object.keys(DUNG_UNLOCK) as DungId[]).filter(id => dungUnlocked(ctx, id) && (id === 'wieza' || dungKeys(ctx, id) > 0));

/** Zadanie, które gracz na pewno może dziś (w tym tygodniu) wykonać. */
function canDo(ctx: Ctx, kind: MissionKind, scope: Scope): boolean {
  const s = ctx.s;
  if (!MISSIONS[kind]?.[scope]) return false;
  switch (kind) {
    case 'smelt': case 'jump': return true;
    case 'refine': return s.forge.lvl >= B.REFINE_FORGE_LVL && Object.keys(s.ores).some(k => { const r = refineRatio(s, +k); return r > 0 && s.ores[+k] >= r; });
    case 'mix': return s.forge.lvl >= B.ELEM_FORGE_LVL && Object.values(s.els).some(n => (n ?? 0) > 0);
    case 'bossTry': return lezaOpen(s) || s.frontStage >= B.STAGES_PER_LAND - 3;
    case 'stage': return !s.cleared[s.maxLand] && s.frontStage <= B.STAGES_PER_LAND - 2 && !ctx.b.hold;
    case 'boss': return lezaOpen(s);
    case 'dung': return !!s.cleared[0];
    case 'dungEv': return dungUnlocked(ctx, 'sezon') && dungKeys(ctx, 'sezon') > 0;
    case 'dungMix': return playableDungs(ctx).length >= 2;
    case 'arena': case 'arenaWin': return featureOn(ctx, 'arena');
    case 'donate': case 'cboss': case 'clanPts': return featureOn(ctx, 'klan') && inClan(s);
    case 'dragon': return featureOn(ctx, 'klan') && inClan(s) && !!clanToday(s)?.raid;
    case 'war': return featureOn(ctx, 'klan') && inClan(s) && !!clanToday(s)?.war;
    case 'join': return featureOn(ctx, 'klan') && !inClan(s) && !s.missions.joined;
    // Dzienne: na którąś runę już stać (ruda i złoto); tygodniowe: same Runy wystarczą (rudę zbierze się w tydzień).
    case 'rune': return featureOn(ctx, 'runy') && (scope === 'weekly' || SLOT_ORDER.some(sl => !runeBlock(s, sl)));
    case 'scroll': return skillsUnlocked(s) && s.scrolls > 0;
    case 'pet': return petsUnlocked(s) && (
      Object.entries(s.pets).some(([id, c]) => c && c.lvl < COMPANION_MAX && s.stones >= upgradeCost('pet', id as PetId, c.lvl, s))
      || Object.entries(s.mounts).some(([id, c]) => c && c.lvl < COMPANION_MAX && s.stones >= upgradeCost('mount', id as MountId, c.lvl, s)));
    case 'saddle': return mountsUnlocked(s) && s.saddles > 0;
    case 'research': return s.forge.lvl >= TECH_UNLOCK_FORGE && TECH_IDS.some(id => !['max', 'tier', 'forge', 'branch', 'busy'].includes(techBlock(s, id) ?? ''));
    case 'evpts': return !!s.event && dungUnlocked(ctx, 'sezon');
  }
  return false;
}

const kindsOf = (part: MissionPart, scope: Scope) =>
  (Object.keys(MISSIONS) as MissionKind[]).filter(k => MISSIONS[k].part === part && MISSIONS[k][scope] > 0);

/** Nowe zadanie danego rodzaju (punkty wydarzenia liczy od stanu na start). */
function make(ctx: Ctx, kind: MissionKind, scope: Scope, pts: number, extra: Partial<Mission> = {}): Mission {
  const m: Mission = { kind, goal: MISSIONS[kind][scope], n: 0, claimed: false, part: MISSIONS[kind].part, pts, ...extra };
  if (kind === 'evpts') { m.base = ctx.s.event?.pts ?? 0; m.ids = [String(ctx.s.event?.ev ?? -1)]; }
  return m;
}

/**
 * Zadania dnia: po jednym z każdej części gry (Kuźnia, Krainy, Lochy, Arena, Klan, Rozwój), razem 100 punktów.
 * Część jeszcze zamknięta oddaje miejsce drugiemu zadaniu z Kuźni, Krain albo Rozwoju (z jej punktami, `fill`).
 * Gracz bez klanu raz dostaje „Dołącz do klanu”.
 */
function rollDaily(ctx: Ctx): Mission[] {
  const out: Mission[] = [];
  const used = new Set<MissionKind>();
  const holes: MissionPart[] = [];
  for (const part of MISSION_PARTS) {
    const ks = kindsOf(part, 'daily').filter(k => canDo(ctx, k, 'daily'));
    // „Dołącz do klanu” zamiast innych zadań klanu (gracz bez klanu innych i tak nie ma).
    const k = ks.includes('join') ? 'join' : ks.length ? pick(ctx.rng, ks) : null;
    if (!k) { holes.push(part); continue; }
    used.add(k);
    out.push(make(ctx, k, 'daily', PART_PTS[part]));
  }
  // Zastępstwa: najpierw Rozwój i Krainy (więcej różnych miejsc), potem Kuźnia.
  for (const hole of holes) {
    const pool = (['rozwoj', 'krainy', 'kuznia'] as MissionPart[]).flatMap(p => kindsOf(p, 'daily')).filter(k => !used.has(k) && k !== 'join' && canDo(ctx, k, 'daily'));
    const k = pool.length ? pick(ctx.rng, shuffle(ctx.rng, pool).slice(0, 3)) : null;
    if (k) { used.add(k); out.push(make(ctx, k, 'daily', PART_PTS[hole], { fill: hole })); continue; }
    // Brak zastępstwa (sam początek gry): punkty miejsca dostaje wytop, żeby dzień miał zawsze 100 punktów.
    const smelt = out.find(m => m.kind === 'smelt');
    if (smelt) smelt.pts = (smelt.pts ?? 0) + PART_PTS[hole];
    else out.unshift(make(ctx, 'smelt', 'daily', PART_PTS[hole]));
  }
  return out.sort((a, b) => MISSION_PARTS.indexOf(slotOf(a)) - MISSION_PARTS.indexOf(slotOf(b)));
}
/** Miejsce zadania na liście dnia: część gry albo ta, którą zastępuje. */
const slotOf = (m: Mission) => (m.fill ?? m.part ?? MISSIONS[m.kind]?.part ?? 'kuznia') as MissionPart;

/** Zadania tygodnia: 4 z różnych części gry, po 50 punktów. */
function rollWeekly(ctx: Ctx): Mission[] {
  const parts = shuffle(ctx.rng, MISSION_PARTS.slice());
  const out: Mission[] = [];
  for (const part of parts) {
    if (out.length >= WEEKLY_COUNT) break;
    const ks = kindsOf(part, 'weekly').filter(k => canDo(ctx, k, 'weekly'));
    if (ks.length) out.push(make(ctx, pick(ctx.rng, ks), 'weekly', WEEKLY_PTS));
  }
  return out.sort((a, b) => MISSION_PARTS.indexOf(slotOf(a)) - MISSION_PARTS.indexOf(slotOf(b)));
}

/** Funkcje, które w dniu odblokowania dostają zadanie „Nowość”, i część gry, w której się pojawia. */
const INTRO: { f: 'arena' | 'klan' | 'runy' | 'chowance'; part: MissionPart; kinds: MissionKind[] }[] = [
  { f: 'arena', part: 'arena', kinds: ['arena'] },
  { f: 'klan', part: 'klan', kinds: ['join', 'donate'] },
  { f: 'runy', part: 'rozwoj', kinds: ['rune'] },
  { f: 'chowance', part: 'rozwoj', kinds: ['pet'] },
];

/** Nowa funkcja: jej zadanie wchodzi od razu, na miejsce zastępstwa albo niewykonanego zadania z tej części. */
function introduce(ctx: Ctx): void {
  const ms = ctx.s.missions;
  ms.intro ??= [];
  for (const x of INTRO) {
    if (ms.intro.includes(x.f) || !featureOn(ctx, x.f)) continue;
    ms.intro.push(x.f);
    ctx.dirty = true;
    const kind = x.kinds.find(k => canDo(ctx, k, 'daily') && !ms.daily.some(m => m.kind === k));
    if (!kind) continue;
    const i = ms.daily.findIndex(m => !m.claimed && m.n < m.goal && (m.fill === x.part || (!m.fill && slotOf(m) === x.part)));
    if (i < 0) continue;
    const old = ms.daily[i];
    ms.daily[i] = make(ctx, kind, 'daily', (old.pts ?? PART_PTS[x.part]) + NEW_BONUS, { nw: true, ...(old.fill && old.fill !== x.part ? { fill: old.fill } : {}) });
  }
}

/** Nagroda za samo zadanie (od razu przy odbiorze): Księgi i złoto. */
export const missionReward = (s: GameState, scope: Scope): Reward =>
  ({ books: scope === 'daily' ? DAILY_BOOKS : WEEKLY_BOOKS, gold: goldWaveOf(s) * MISSION_GOLD_WAVES[scope] });

/** Skrzynie paska dnia (progi DAY_BOXES): razem z nagrodami zadań tyle, ile dawniej dawał dzień. */
export function dayBoxReward(s: GameState, j: number): Reward {
  const w = goldWaveOf(s);
  switch (j) {
    case 0: return { gold: w * 100 };
    case 1: return { books: 2, gold: w * 100 };
    case 2: { const r: Reward = { ores: { [bestOre(s)]: 15 } }; if (petsUnlocked(s)) r.stones = 15; return r; }
    default: { const r: Reward = { books: 2, gold: w * 120 }; if (skillsUnlocked(s)) r.scrolls = 1; return r; }
  }
}

/** Skrzynie paska tygodnia (progi WEEK_BOXES). Ostatnia losuje epicką umiejętność (przed umiejętnościami: 3 Zwoje). */
export function weekBoxReward(s: GameState, j: number): Reward {
  const w = goldWaveOf(s);
  switch (j) {
    case 0: return { books: 5, gold: w * 400 };
    case 1: { const r: Reward = { books: 5, ores: { [landDef(s.maxLand).rare]: 8 }, gold: w * 400 }; if (petsUnlocked(s)) r.stones = 20; return r; }
    default: { const r: Reward = { books: 3, seals: 1 }; if (!skillsUnlocked(s)) r.scrolls = 3; return r; }
  }
}
export const weekBoxEpic = (s: GameState, j: number) => j === WEEK_BOXES.length - 1 && skillsUnlocked(s);

const boxes = (scope: Scope) => (scope === 'daily' ? DAY_BOXES : WEEK_BOXES);
const ptsOf = (s: GameState, scope: Scope) => (scope === 'daily' ? s.missions.pts : s.missions.wpts) ?? 0;
const openedOf = (s: GameState, scope: Scope) => (scope === 'daily' ? s.missions.box : s.missions.wbox) ?? 0;
/** Punkty i progi paska (do interfejsu). */
export const missionBar = (s: GameState, scope: Scope) => ({
  pts: ptsOf(s, scope), max: scope === 'daily' ? DAY_PTS_MAX : 7 * DAY_PTS_MAX + WEEKLY_COUNT * WEEKLY_PTS, at: boxes(scope) as readonly number[],
  opened: (j: number) => (openedOf(s, scope) & (1 << j)) !== 0,
});
export const boxReady = (s: GameState, scope: Scope, j: number) =>
  j >= 0 && j < boxes(scope).length && ptsOf(s, scope) >= boxes(scope)[j] && (openedOf(s, scope) & (1 << j)) === 0;

/** Otwiera skrzynię paska. Ostatnia skrzynia tygodnia losuje też epicką umiejętność. */
export function claimBox(ctx: Ctx, scope: Scope, j: number, quiet = false): { reward: Reward; skill: { id: SkillId; dupe: boolean } | null } | null {
  const s = ctx.s;
  if (!boxReady(s, scope, j)) return null;
  if (scope === 'daily') s.missions.box = (s.missions.box ?? 0) | (1 << j);
  else s.missions.wbox = (s.missions.wbox ?? 0) | (1 << j);
  const reward = scope === 'daily' ? dayBoxReward(s, j) : weekBoxReward(s, j);
  grant(ctx, reward);
  const skill = scope === 'weekly' && weekBoxEpic(s, j) ? drawSkill(ctx, 3) : null;
  if (!quiet) ctx.emit({ t: 'sfx', k: 'rare', r: 3 });
  if (skill) toast(ctx, `Epicka umiejętność: ${SKILLS[skill.id].n}${skill.dupe ? ' (kopia)' : ''}`, 'good');
  ctx.dirty = true;
  return { reward, skill };
}

/** Odbiera zadanie: Księgi i złoto od razu, punkty na pasek dnia (dzienne) i tygodnia (wszystkie). */
export function claimMission(ctx: Ctx, scope: Scope, i: number, quiet = false): Reward | null {
  ensureMissions(ctx);
  return claimRaw(ctx, scope, i, quiet);
}
function claimRaw(ctx: Ctx, scope: Scope, i: number, quiet: boolean): Reward | null {
  const s = ctx.s;
  const m = s.missions[scope][i];
  if (!m || m.claimed || m.n < m.goal) return null;
  m.claimed = true;
  s.stats.missions = (s.stats.missions || 0) + 1;
  const pts = m.pts ?? (scope === 'daily' ? 0 : WEEKLY_PTS);
  if (scope === 'daily') s.missions.pts = (s.missions.pts ?? 0) + pts;
  s.missions.wpts = (s.missions.wpts ?? 0) + pts;
  const part = m.part ?? MISSIONS[m.kind]?.part;
  if (part) s.missions.hint = { ...s.missions.hint, [part]: (s.missions.hint?.[part] ?? 0) + 1 };
  const r = missionReward(s, scope);
  grant(ctx, r);
  if (!quiet) ctx.emit({ t: 'sfx', k: 'claim' });
  ctx.dirty = true;
  return r;
}

/** Odbiera wszystko, co czeka: zadania, potem skrzynie (dnia i tygodnia). Zwraca sumę nagród. */
export function claimAllMissions(ctx: Ctx): { reward: Reward; n: number; skill: { id: SkillId; dupe: boolean } | null } {
  ensureMissions(ctx);
  const s = ctx.s;
  const sum: Reward[] = [];
  let skill: { id: SkillId; dupe: boolean } | null = null;
  for (const scope of ['daily', 'weekly'] as Scope[]) s.missions[scope].forEach((_, i) => { const r = claimRaw(ctx, scope, i, true); if (r) sum.push(r); });
  for (const scope of ['daily', 'weekly'] as Scope[]) boxes(scope).forEach((_, j) => { const x = claimBox(ctx, scope, j, true); if (x) { sum.push(x.reward); skill ??= x.skill; } });
  if (sum.length) ctx.emit({ t: 'sfx', k: 'rare', r: 3 });
  return { reward: mergeRewards(sum), n: sum.length, skill };
}

/** Suma nagród (do jednego okna odbioru). */
export function mergeRewards(list: Reward[]): Reward {
  const out: Reward = {};
  const num = ['gold', 'books', 'scrolls', 'stones', 'seals', 'saddles', 'gems', 'coins'] as const;
  for (const r of list) {
    for (const k of num) if (r[k]) out[k] = (out[k] ?? 0) + (r[k] ?? 0);
    for (const k of ['ores', 'uniq', 'eggs', 'els'] as const) {
      const src = r[k] as Record<string, number> | undefined;
      if (!src) continue;
      const dst = ((out as Record<string, unknown>)[k] ??= {}) as Record<string, number>;
      for (const [id, n] of Object.entries(src)) dst[id] = (dst[id] ?? 0) + n;
    }
  }
  return out;
}

/** Po północy (i w poniedziałek) wykonane, a nieodebrane zadania i skrzynie trafiają do gracza same. */
function settle(ctx: Ctx, scope: Scope): number {
  let n = 0;
  ctx.s.missions[scope].forEach((_, i) => { if (claimRaw(ctx, scope, i, true)) n++; });
  if (scope === 'daily') boxes('daily').forEach((_, j) => { if (claimBox(ctx, 'daily', j, true)) n++; });
  else boxes('weekly').forEach((_, j) => { if (claimBox(ctx, 'weekly', j, true)) n++; });
  return n;
}

/**
 * Zapis sprzed zadań z punktami (`v` < 2): nieodebrane nagrody dawnych misji trafiają do gracza (Księgi i złoto jak dawniej,
 * skrzynia za komplet), a zadania losują się od nowa. Funkcje już odblokowane nie dostają „Nowości”.
 */
function upgrade(ctx: Ctx): void {
  const s = ctx.s;
  const old = s.missions;
  const pending: Reward[] = [];
  const oldReward = (scope: Scope): Reward => ({ books: scope === 'daily' ? 2 : 5, gold: goldWaveOf(s) * (scope === 'daily' ? 100 : 400) });
  for (const scope of ['daily', 'weekly'] as Scope[]) for (const m of old[scope] ?? []) if (m && !m.claimed && m.n >= m.goal) { m.claimed = true; pending.push(oldReward(scope)); }
  const r = mergeRewards(pending);
  if (pending.length) {
    grant(ctx, r);
    toast(ctx, 'Nowe zadania! Nieodebrane nagrody dawnych misji trafiły do ciebie.', 'good');
  }
  s.missions = {
    v: 2, day: '', daily: [], chest: false, week: '', weekly: [], wchest: false, pts: 0, wpts: 0, box: 0, wbox: 0, rr: '',
    intro: INTRO.filter(x => featureOn(ctx, x.f)).map(x => x.f), joined: inClan(s) || !!old.joined, hint: {},
  };
  ctx.dirty = true;
}

/** Nowy dzień i nowy tydzień: rozliczenie poprzednich, losowanie nowych zadań; nowa funkcja dostaje „Nowość”. */
export function ensureMissions(ctx: Ctx): void {
  const s = ctx.s;
  if (s.missions.v !== 2) upgrade(ctx);
  const now = ctx.now();
  const day = todayStr(now), week = weekStr(now);
  let late = 0;
  if (s.missions.day !== day) {
    if (s.missions.day) late += settle(ctx, 'daily');
    s.missions.day = day;
    s.missions.pts = 0;
    s.missions.box = 0;
    s.missions.daily = rollDaily(ctx);
    ctx.dirty = true;
  }
  if (s.missions.week !== week) {
    if (s.missions.week) late += settle(ctx, 'weekly');
    s.missions.week = week;
    s.missions.wpts = 0;
    s.missions.wbox = 0;
    s.missions.weekly = rollWeekly(ctx);
    ctx.dirty = true;
  }
  if (late && s.tut >= TUTORIAL.length) toast(ctx, `Nieodebrane nagrody zadań (${late}) trafiły do ciebie.`, 'good');
  introduce(ctx);
  syncDerived(ctx);
}

/** Zadania liczone z innych liczników: punkty wydarzenia. */
function syncDerived(ctx: Ctx): void {
  const e = ctx.s.event;
  if (!e) return;
  for (const m of [...ctx.s.missions.daily, ...ctx.s.missions.weekly]) {
    if (m.kind !== 'evpts' || m.claimed) continue;
    if (m.ids?.[0] !== String(e.ev)) { m.ids = [String(e.ev)]; m.base = 0; }
    setProgress(ctx, m, e.pts - (m.base ?? 0));
  }
}

function setProgress(ctx: Ctx, m: Mission, n: number): void {
  const was = m.n;
  m.n = Math.max(m.n, Math.min(m.goal, Math.floor(n)));
  if (m.n === was) return;
  ctx.dirty = true;
  // Komunikat dopiero, gdy Zadania są otwarte i po samouczku (wcześniej odsyłał do zamkniętej funkcji).
  if (was < m.goal && m.n >= m.goal && ctx.s.tut >= TUTORIAL.length && isUnlocked(ctx.s, 'zadania')) {
    toast(ctx, `Zadanie wykonane: ${missionText(m.kind, m.goal)}. Odbierz nagrodę w Zadaniach`, 'good');
  }
}

/** Liczy postęp zadań. Wołane przez silnik przy wytopie, walce, lochach itd. `id` — loch (zadanie „różne lochy”). */
export function track(ctx: Ctx, kind: MissionKind, n = 1, id?: string): void {
  ensureMissions(ctx);
  for (const m of [...ctx.s.missions.daily, ...ctx.s.missions.weekly]) {
    if (m.kind !== kind || m.claimed || m.n >= m.goal) continue;
    if (kind === 'dungMix') {
      if (!id || m.ids?.includes(id)) continue;
      m.ids = [...(m.ids ?? []), id];
      setProgress(ctx, m, m.ids.length);
      continue;
    }
    setProgress(ctx, m, m.n + n);
  }
}

/** Klan z serwera: dzisiejsze akcje (wojna, smok) i punkty gracza w Skrzyni tygodnia klanu. */
export function missionClanSync(ctx: Ctx, d: ClanDay & { weekPts?: number }): void {
  setClanDay(ctx.s, { war: d.war, raid: d.raid });
  if (inClan(ctx.s) && !ctx.s.missions.joined) { ctx.s.missions.joined = true; track(ctx, 'join'); }
  if (typeof d.weekPts === 'number') for (const m of ctx.s.missions.weekly) if (m.kind === 'clanPts' && !m.claimed) setProgress(ctx, m, d.weekPts);
}

/** Wymiana zadania na inne z tej samej części gry (raz dziennie za darmo). */
export function rerollLeft(s: GameState, now: number): number {
  return s.missions.rr === todayStr(now) ? 0 : MISSION_REROLLS;
}
export function rerollOptions(ctx: Ctx, i: number): MissionKind[] {
  const ms = ctx.s.missions;
  const m = ms.daily[i];
  if (!m || m.claimed || m.n >= m.goal) return [];
  const part = (m.part ?? MISSIONS[m.kind]?.part) as MissionPart;
  return kindsOf(part, 'daily').filter(k => k !== 'join' && !ms.daily.some(x => x.kind === k) && canDo(ctx, k, 'daily'));
}
export function rerollMission(ctx: Ctx, i: number): boolean {
  ensureMissions(ctx);
  const s = ctx.s;
  if (!rerollLeft(s, ctx.now())) return false;
  const opts = rerollOptions(ctx, i);
  if (!opts.length) return false;
  const m = s.missions.daily[i];
  s.missions.daily[i] = make(ctx, pick(ctx.rng, opts), 'daily', m.pts ?? PART_PTS.kuznia, { ...(m.fill ? { fill: m.fill } : {}), ...(m.nw ? { nw: true } : {}) });
  s.missions.rr = todayStr(ctx.now());
  ctx.dirty = true;
  return true;
}

/** Ile nagród czeka na odbiór (zadania, skrzynie, kalendarz). */
export function claimable(ctx: Ctx): number {
  ensureMissions(ctx);
  const s = ctx.s;
  const done = (m: Mission) => m.n >= m.goal && !m.claimed;
  const ready = (scope: Scope) => boxes(scope).filter((_, j) => boxReady(s, scope, j)).length;
  return s.missions.daily.filter(done).length + s.missions.weekly.filter(done).length + ready('daily') + ready('weekly') + (canClaimLogin(ctx) ? 1 : 0);
}

/* ---------- kalendarz logowania ---------- */

export const canClaimLogin = (ctx: Ctx) => ctx.s.login.last !== todayStr(ctx.now());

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

/** Rzecz dnia kalendarza (bez złota). Dzień 7 losuje Zwój od rzadkości Epicki wzwyż. */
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
