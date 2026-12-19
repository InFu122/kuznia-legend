// Lochy. Każdy loch to osobny tryb walki w arenie; nagrody zbierają się w `loot` i trafiają do gracza na końcu.
import { B, DIVINE_ORE, DUNGEONS, DUNGEON_FOES, DUNG_UNLOCK, EVENT, ELEM, ELEM_KEYS, FAKE_PLAYERS, KOPALNIA_WAVES, KRYPTA_FLOORS, KRYPTA_ORDER, LAB_BLESSINGS, LAB_DOORS, LAB_ROOMS, LANDS, ZBROJOWNIA_CHESTS, setOfLand, type LabDoor, landDef, R, rAt, rRank } from '../data';
import { newFx } from './state';
import { mountsUnlocked, petsUnlocked, skillsUnlocked } from './companions';
import { addEventPts, eventFloorPts, eventOf, evText, tickEvent } from './events';
import type { Ctx } from './context';
import { Dstar, Hstar, early, goldWaveOf, legStage, recPowerAt, todayStr } from './formulas';
import { addFound, rollSubs } from './forge';
import { goldUnit } from './goldunit';
import { addFame } from './legend';
import { allMods } from './mods';
import { ghostItem, takeGhost } from './armory';
import { pick, ri } from './rng';
import { fullStats, invalidate } from './stats';
import { grant } from './reward';
import { track } from './missions';

export { grant };
import type { DungId, ElemKey, FoeType, GameState, KryptaRuleId, LabDoorOpt, Reward } from './types';
import { locale } from '../i18n/core';

const { SKARBIEC_MS, OLTARZE_FLOORS } = B;

/** Czy loch jest dostępny dla gracza (harmonogram DUNG_UNLOCK; loch, w którym gracz już był, zostaje otwarty). */
export function dungUnlocked(ctx: Ctx, id: DungId): boolean {
  const s = ctx.s;
  const u = DUNG_UNLOCK[id];
  const been = (s.dungeons[id]?.best ?? 0) > 0;
  const step = (!u.boss || !!s.cleared[u.boss - 1]) && (!u.forge || s.forge.lvl >= u.forge);
  switch (id) {
    case 'leza': return (step || been) && lezaBosses(ctx).length > 0;
    case 'krypta': return been || (step && Object.values(s.eq).some(it => it && it.ls >= 1));
    default: return step || been;
  }
}

/** Warunek otwarcia lochu słowami, np. „po pokonaniu bossa Kamienny Golem (5. kraina)”. */
export function dungUnlockText(id: DungId): string {
  const u = DUNG_UNLOCK[id];
  const parts: string[] = [];
  if (u.boss) parts.push(`po pokonaniu bossa ${landDef(u.boss - 1).boss} (${u.boss}. kraina)`);
  if (u.forge) parts.push(`od ${u.forge}. poziomu kuźni`);
  if (id === 'krypta') parts.push('gdy pierwszy przedmiot zostanie Zahartowany');
  return parts.join(', ');
}

/** Klucze na dziś (odnawiają się o północy). Wieża Wyzwań nie ma limitu. */
export function dungKeys(ctx: Ctx, id: DungId): number {
  const d = ctx.s.dungeons[id];
  if (DUNGEONS[id].keys === 0) return Number.POSITIVE_INFINITY;
  const today = todayStr(ctx.now());
  if (d.day !== today) { d.day = today; d.keys = DUNGEONS[id].keys + allMods(ctx.s).keys; } // Klucznik: +1 klucz
  return d.keys;
}

/** Sztolnia daje rudę o poziom lepszą niż główna ruda najdalszej krainy. */
export const dungTier = (ctx: Ctx) => Math.min(6, landDef(ctx.s.maxLand).main + 1);
/** Żywioł dnia na Ołtarzach. */
export const elementOfDay = (now: number): ElemKey => ELEM_KEYS[new Date(now).getDay() % ELEM_KEYS.length];
/** Ruda z piętra Głębokiej Sztolni: im głębiej, tym bogatsze złoże (od 18.12.2026 o połowę mniej: rzadka ruda nie może przyćmić kampanii). */
export const sztolniaOre = (floor: number) => 1 + Math.ceil(floor / 2);
/** Niedziela: w Ołtarzach gracz sam wybiera żywioł (w inne dni jest żywioł dnia). */
export const elemChoiceDay = (now: number) => new Date(now).getDay() === 0;
/** Pokonane krainy, których bossowie dają rudy unikalne. */
export const lezaBosses = (ctx: Ctx) => LANDS.map((_, i) => i).filter(i => ctx.s.cleared[i] && setOfLand(i));
/**
 * Siła bossa w Leżu (etap kampanii): silniejsza wersja bossa, najwyżej 3 etapy ponad jego krainę,
 * więc dawni bossowie są łatwiejsi od ostatnio pokonanego.
 */
export const lezaStage = (s: GameState, land: number) => Math.min(159, land * 10 + 12, Math.max(land * 10 + 9, s.bestG - 2));
/** Zalecana Moc na bossa w Leżu (jak „Moc” bossa na liście krain). */
export const lezaPower = (s: GameState, land: number) => recPowerAt(lezaStage(s, land));
/** Zasada tygodnia w Krypcie Bohaterów (zmienia się w poniedziałek). */
export function kryptaRule(now: number): KryptaRuleId {
  const week = Math.floor((now / 86400000 + 3) / 7); // 1970-01-01 to czwartek, więc +3 dni daje tygodnie od poniedziałku
  return KRYPTA_ORDER[((week % 4) + 4) % 4];
}

/** Duch strzegący skrzyni w Zbrojowni: z serwerem to kowal przedmiotu, który leży w skrzyni. */
function ghostName(ctx: Ctx): string {
  return (ctx.net && ctx.s.obIn[0]?.smith) || pick(ctx.rng, FAKE_PLAYERS);
}

/** Wejście do lochu. `land` — boss w Leżach, `el` — żywioł wybrany w Ołtarzach (tylko w niedzielę). */
export function startDungeon(ctx: Ctx, id: DungId, land = -1, el?: ElemKey): boolean {
  const { s, b } = ctx;
  if (b.mode === 'dung' || !dungUnlocked(ctx, id) || dungKeys(ctx, id) < 1) return false;
  if (id === 'leza' && !lezaBosses(ctx).includes(land)) return false;
  if (DUNGEONS[id].keys > 0) { s.dungeons[id].keys--; s.stats.keys++; track(ctx, 'dung'); }
  track(ctx, 'dungMix', 1, id);
  if (id === 'sezon') track(ctx, 'dungEv');
  if (id === 'leza') track(ctx, 'bossTry');
  b.mode = 'dung';
  b.dung = {
    id, floor: id === 'wieza' ? s.dungeons.wieza.best + 1 : 1, loot: {}, tier: dungTier(ctx),
    timeLeft: id === 'skarbiec' ? SKARBIEC_MS : 0, kills: 0, el: id === 'oltarze' ? (el && elemChoiceDay(ctx.now()) && ELEM_KEYS.includes(el) ? el : elementOfDay(ctx.now())) : null, bossLand: land,
    bless: { dmg: 0, hp: 0, ls: 0 }, doors: null, elite: false, items: [], rule: id === 'krypta' ? kryptaRule(ctx.now()) : null,
    ghost: id === 'zbrojownia' ? ghostName(ctx) : undefined, evp: 0,
  };
  b.enemy = null;
  if (id === 'krypta') invalidate(ctx); // walczą tylko przedmioty z legendą
  b.heroHp = b.heroMax;
  b.fx = newFx(); // umiejętności od zera: każde wejście zaczyna się tak samo
  b.pause = 300;
  if (id === 'labirynt') offerDoors(ctx);
  ctx.dirty = true;
  return true;
}

/** Trudność wrogów w lochu jako indeks etapu kampanii (0–159) plus mnożnik ponad skalą. */
function dungDifficulty(ctx: Ctx): [number, number] {
  const { s, b } = ctx;
  const d = b.dung!;
  switch (d.id) {
    case 'sztolnia': return [Math.max(0, Math.min(159, s.bestG - 12 + d.floor)), 1]; // 12. piętro = front kampanii
    case 'wieza': return [Math.min(159, d.floor - 1), Math.pow(1.06, Math.max(0, d.floor - 160))];
    case 'leza': return [lezaStage(s, d.bossLand), 1];
    case 'kopalnia': return [Math.max(0, Math.min(159, s.bestG - 12 + d.floor)), 1];
    // komnaty od 9 etapów pod frontem do frontu (10.), Minotaur 2 etapy pod frontem
    case 'labirynt': return [Math.max(0, Math.min(159, d.floor >= LAB_ROOMS ? s.bestG - 2 : s.bestG - 10 + d.floor)), 1];
    case 'zbrojownia': return [Math.max(0, Math.min(159, s.bestG - 8 + 3 * (d.floor - 1))), 1]; // duchy: 8, 5 i 2 etapy pod frontem
    case 'oltarze': return [Math.max(0, Math.min(159, s.bestG - 12 + 2 * d.floor)), 1]; // strażnicy od 10 etapów pod frontem do 2 pod
    // piętro 1 = 11 etapów pod frontem, 9. piętro = 3 pod frontem, boss na 10. = 2 pod frontem (do 18.12.2026: od 5 pod frontem do 4 ponad)
    case 'sezon': return [Math.max(0, Math.min(159, s.bestG - EVENT.FRONT_GAP + d.floor)), 1 + EVENT.STRENGTH_STEP * (d.floor - 1)];
    default: return [s.bestG, 1];
  }
}

export function spawnDung(ctx: Ctx): void {
  const b = ctx.b;
  const d = b.dung;
  if (!d) return;
  const [g, extra] = dungDifficulty(ctx);
  const e = early(g) * extra;
  const wHp = B.WAVE_HP_MULT * Dstar(g) * e;
  const wAtk = (Hstar(g) / B.WAVE_ATK_DIV) * e;
  // `cap`: limit trafienia umiejętności (bossowie i strażnicy Wieży i Krypty, B.BOSS_SKILL_CAP).
  const foe = (name: string, type: 'Bestie' | 'Nieumarli' | 'Demony' | 'Smoki', hp: number, atk: number, boss = false, cap = boss) => {
    b.enemy = { name, count: 1, type, max: hp, hp, atk, boss, int: boss ? 1300 : 1200, ...(cap ? { cap: B.BOSS_SKILL_CAP } : {}) };
  };
  switch (d.id) {
    case 'sztolnia': foe(pick(ctx.rng, DUNGEON_FOES), 'Bestie', wHp, wAtk * 0.9); break;
    case 'skarbiec': foe('Goblin z workiem', 'Bestie', wHp * 0.6, wAtk * 0.5); break;
    case 'wieza': foe(`Strażnik ${d.floor}. piętra`, 'Demony', 5 * Dstar(g) * e, Hstar(g) * 0.12 * e, false, true); break;
    case 'leza': {
      const L = landDef(d.bossLand);
      foe(L.boss, L.type, B.BOSS_HP_MULT * Dstar(g) * e, Hstar(g) * B.BOSS_ATK_MULT * e, true);
      break;
    }
    case 'oltarze': foe(`Strażnik: ${ELEM[d.el ?? 'zar'].el}`, 'Demony', wHp, wAtk * 0.9); break;
    case 'kopalnia': foe('Kryształowy golem', 'Bestie', wHp * 1.2, wAtk); break;
    case 'labirynt':
      if (d.floor >= LAB_ROOMS) foe('Minotaur', 'Bestie', B.BOSS_HP_MULT * 0.8 * Dstar(g) * e, Hstar(g) * B.BOSS_ATK_MULT * e, true);
      else if (d.elite) foe('Elitarny strażnik', 'Bestie', wHp * 1.8, wAtk * 1.1);
      else foe('Strażnik Labiryntu', 'Bestie', wHp, wAtk * 0.9);
      break;
    case 'zbrojownia': foe(`Duch: ${d.ghost ?? pick(ctx.rng, FAKE_PLAYERS)}`, 'Nieumarli', wHp * 1.5, wAtk * 1.1); break;
    case 'sezon': {
      const ev = eventOf(ctx.now()).def;
      if (d.floor >= EVENT.FLOORS) foe(ev.boss, ev.type, B.BOSS_HP_MULT * EVENT.BOSS_HP * Dstar(g) * e, Hstar(g) * B.BOSS_ATK_MULT * e, true);
      else foe(ev.foes[(d.floor - 1) % ev.foes.length], ev.type, wHp * 1.3, wAtk * 1.1);
      break;
    }
    case 'krypta': {
      // Strażnicy skalują się z pełną siłą bohatera, a walczą z nim tylko przedmioty z legendą.
      const f = fullStats(ctx);
      const dps = f.dmg * (1 + (f.crit / 100) * (f.critd / 100)) * (1 + f.spd / 100);
      let hp = dps * (4 + 2 * d.floor), atk = f.hp * (0.02 + 0.01 * d.floor);
      if (d.rule === 'giganci') { hp *= 2; atk *= 0.6; }
      foe(`Strażnik Krypty ${d.floor}/${KRYPTA_FLOORS}`, 'Nieumarli', hp, atk, false, true);
      break;
    }
  }
  b.et = 0;
}

const add = (r: Reward, k: 'gold' | 'books' | 'scrolls' | 'stones' | 'saddles' | 'seals', n: number) => { r[k] = (r[k] ?? 0) + n; };
const addOre = (r: Reward, ore: number, n: number) => { r.ores = { ...r.ores, [ore]: (r.ores?.[ore] ?? 0) + n }; };
const addEgg = (r: Reward, rar: number) => { r.eggs = { ...r.eggs, [rar]: (r.eggs?.[rar] ?? 0) + 1 }; };
/** Księgi Wiedzy za piętro Wieży podzielne przez 5. */
export const towerBooks = (floor: number) => 1 + Math.floor(floor / 20);
/** Kamienie za falę Kopalni Kryształów. */
export const mineStones = (maxLand: number) => 2 + Math.floor(maxLand / 3);
/** Rzadkość jaj z lochów: rośnie z postępem. */
const dungEggRarity = (maxLand: number) => Math.max(0, Math.min(4, Math.floor((maxLand - 3) / 3)));

/**
 * Skarbiec Złota: złoto za goblina (×(3 + 0,5 × numer goblina)) — „fala złota”, ale nie mniej niż 1/VAULT_UPGRADE_DIV kosztu
 * następnego ulepszenia kuźni. Dzięki temu klucz jest wart mniej więcej 1/5–1/3 ulepszenia przez całą grę
 * (dawniej od 5. krainy dawał ok. 1% ulepszenia).
 */
export const vaultUnit = (s: GameState) => Math.max(goldWaveOf(s), goldUnit(s));

/** Wróg w lochu pokonany. */
export function dungFloor(ctx: Ctx): void {
  const { s, b } = ctx;
  const d = b.dung;
  if (!d) return;
  b.enemy = null;
  ctx.dirty = true;
  const gold = 1 + allMods(s).goldPct / 100;
  switch (d.id) {
    case 'sztolnia': {
      const n = sztolniaOre(d.floor);
      addOre(d.loot, d.tier, n);
      addFame(ctx, 3, 'Bestie', false);
      s.dungeons.sztolnia.best = Math.max(s.dungeons.sztolnia.best, d.floor);
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.35 * b.heroMax);
      ctx.emit({ t: 'float', side: 'foe', text: `Łup: ${d.loot.ores?.[d.tier]}`, cls: 'loot', force: true });
      if (d.floor % B.DUNGEON_CHECKPOINT === 0) {
        b.pause = Number.POSITIVE_INFINITY;
        ctx.emit({ t: 'modal', m: { kind: 'dungChoice', floor: d.floor, loot: d.loot } });
      } else { d.floor++; b.pause = 300; }
      return;
    }
    case 'skarbiec': {
      d.kills++;
      // Każdy goblin wart więcej od poprzedniego, ale od 20. już tyle samo — silny bohater nie zamienia Skarbca w kopalnię złota.
      const g = Math.round(vaultUnit(s) * (3 + Math.min(d.kills, B.VAULT_KILL_CAP) * 0.5) * B.VAULT_MULT * gold);
      add(d.loot, 'gold', g);
      ctx.emit({ t: 'float', side: 'foe', text: `+${g.toLocaleString(locale())} zł.`, cls: 'loot', force: true });
      s.dungeons.skarbiec.best = Math.max(s.dungeons.skarbiec.best, d.kills);
      b.pause = 120;
      return;
    }
    case 'wieza': {
      const [g] = dungDifficulty(ctx);
      add(d.loot, 'gold', Math.round((goldWaveOf(s, g) * 3 + B.TOWER_FLOOR_U * goldUnit(s)) * gold));
      let text = `Piętro ${d.floor} zdobyte`;
      if (d.floor % 5 === 0) { const bk = towerBooks(d.floor); add(d.loot, 'books', bk); text += ` · +${bk} Ks.`; }
      if (d.floor % 10 === 0 && skillsUnlocked(s)) { add(d.loot, 'scrolls', 1); text += ' · Zwój'; }
      s.dungeons.wieza.best = Math.max(s.dungeons.wieza.best, d.floor);
      addFame(ctx, 5, 'Demony', false);
      ctx.emit({ t: 'float', side: 'foe', text, cls: 'loot', force: true });
      d.floor++;
      b.heroHp = b.heroMax;
      b.pause = 500;
      return;
    }
    case 'leza': {
      const set = setOfLand(d.bossLand);
      if (set) d.loot.uniq = { [set]: ri(ctx.rng, 2, 3) };
      add(d.loot, 'books', 1);
      if (petsUnlocked(s) && ctx.rng.next() < 0.2 * (1 + allMods(s).eggPct / 100)) addEgg(d.loot, dungEggRarity(s.maxLand));
      if (mountsUnlocked(s) && ctx.rng.next() < 0.25) add(d.loot, 'saddles', 1);
      addFame(ctx, 0, landDef(d.bossLand).type, true);
      s.dungeons.leza.best++; // liczba zwycięstw
      track(ctx, 'boss');
      dungEnd(ctx, false);
      return;
    }
    case 'oltarze': {
      const el = d.el ?? 'zar';
      d.loot.els = { [el]: (d.loot.els?.[el] ?? 0) + 6 + Math.floor(s.maxLand / 2) };
      addFame(ctx, 3, 'Demony', false);
      s.dungeons.oltarze.best = Math.max(s.dungeons.oltarze.best, d.floor);
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.4 * b.heroMax);
      if (d.floor >= OLTARZE_FLOORS) { dungEnd(ctx, false); return; }
      d.floor++;
      b.pause = 300;
      return;
    }
    case 'kopalnia': {
      const n = mineStones(s.maxLand);
      add(d.loot, 'stones', n);
      s.dungeons.kopalnia.best = Math.max(s.dungeons.kopalnia.best, d.floor);
      ctx.emit({ t: 'float', side: 'foe', text: `+${n} Kamieni`, cls: 'loot', force: true });
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.25 * b.heroMax);
      if (d.floor >= KOPALNIA_WAVES) {
        if (mountsUnlocked(s)) add(d.loot, 'saddles', 1); else add(d.loot, 'stones', 5);
        dungEnd(ctx, false);
        return;
      }
      d.floor++;
      b.pause = 300;
      return;
    }
    case 'labirynt': {
      const rare = landDef(s.maxLand).rare;
      if (d.floor >= LAB_ROOMS) { // Minotaur
        add(d.loot, 'books', 3);
        add(d.loot, 'scrolls', 1);
        addOre(d.loot, rare, 15);
        if (petsUnlocked(s) && ctx.rng.next() < Math.min(1, 0.4 * (1 + allMods(s).eggPct / 100))) addEgg(d.loot, dungEggRarity(s.maxLand));
        addFame(ctx, 0, 'Bestie', true);
        s.dungeons.labirynt.best = LAB_ROOMS;
        dungEnd(ctx, false);
        return;
      }
      // im dalej, tym więcej rzadkiej rudy (elita: podwójnie i Księga)
      if (d.elite) { addOre(d.loot, rare, 2 * (3 + d.floor)); add(d.loot, 'books', 1); } else addOre(d.loot, rare, 3 + d.floor);
      d.elite = false;
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.2 * b.heroMax);
      s.dungeons.labirynt.best = Math.max(s.dungeons.labirynt.best, d.floor);
      nextRoom(ctx);
      return;
    }
    case 'zbrojownia': {
      // Z serwerem skrzynia kryje przedmiot dawnego kowala podpisany przez serwer (więc bez zmian w statystykach);
      // bez serwera albo przy pustym zapasie — przedmiot ducha tworzony na miejscu, z szansą na wyższą rzadkość.
      const real = ctx.net ? takeGhost(ctx) : null;
      const it = real ?? ghostItem(ctx);
      if (!real) {
        it.smith = d.ghost ?? it.smith;
        it.owners = [it.smith, ...it.owners.filter(o => o !== it.smith)].slice(0, 3);
        if (ctx.rng.next() < 0.5 && rRank(it.r) < rRank(R.MITYCZNY)) { it.r = rAt(rRank(it.r) + 1); it.subs = rollSubs(ctx.rng, it.r); }
      }
      const fame = ri(ctx.rng, 1000, 6000);
      if (fame > it.fame) {
        const t = (Object.keys(it.kills)[0] ?? 'Bestie') as FoeType;
        it.fame = fame;
        it.kills = { [t]: fame - B.FAME_BOSS };
      }
      it.ls = legStage(it.fame);
      d.items.push(it);
      s.dungeons.zbrojownia.best = Math.max(s.dungeons.zbrojownia.best, d.floor);
      ctx.emit({ t: 'float', side: 'foe', text: 'Skrzynia otwarta!', cls: 'loot', force: true });
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.3 * b.heroMax);
      if (d.floor >= ZBROJOWNIA_CHESTS) { dungEnd(ctx, false); return; }
      d.floor++;
      d.ghost = ghostName(ctx);
      b.pause = 400;
      return;
    }
    case 'sezon': {
      // Zwój tylko za pierwsze pokonanie bossa w wydarzeniu: łatwiejszy loch nie ma przyspieszać umiejętności.
      const firstBoss = d.floor >= EVENT.FLOORS && tickEvent(ctx).best < EVENT.FLOORS;
      const pts = eventFloorPts(d.floor);
      addEventPts(ctx, pts, d.floor);
      d.evp = (d.evp ?? 0) + pts;
      s.dungeons.sezon.best = Math.max(s.dungeons.sezon.best, d.floor);
      const ev = eventOf(ctx.now()).def;
      ctx.emit({ t: 'float', side: 'foe', text: `+${evText(pts, ev)}`, cls: 'loot', force: true });
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.3 * b.heroMax);
      if (d.floor >= EVENT.FLOORS) {
        // skrzynia za pokonanie bossa wydarzenia
        add(d.loot, 'books', 2);
        add(d.loot, 'stones', 10 + Math.floor(s.maxLand / 2));
        add(d.loot, 'gold', Math.round(goldWaveOf(s) * 20 * gold));
        if (firstBoss && skillsUnlocked(s)) add(d.loot, 'scrolls', 1);
        if (ctx.rng.next() < B.DIVINE_ORE_EVENT_BOSS) addOre(d.loot, DIVINE_ORE, 1);
        addFame(ctx, 0, ev.type, true);
        track(ctx, 'boss');
        dungEnd(ctx, false);
        return;
      }
      addFame(ctx, 3, ev.type, false);
      d.floor++;
      b.pause = 400;
      return;
    }
    case 'krypta': {
      add(d.loot, 'seals', d.floor >= KRYPTA_FLOORS ? 2 : 1);
      s.dungeons.krypta.best = Math.max(s.dungeons.krypta.best, d.floor);
      ctx.emit({ t: 'float', side: 'foe', text: 'Pieczęć Legendy', cls: 'loot', force: true });
      b.heroHp = Math.min(b.heroMax, b.heroHp + 0.3 * b.heroMax);
      if (d.floor >= KRYPTA_FLOORS) { dungEnd(ctx, false); return; }
      d.floor++;
      b.pause = 400;
      return;
    }
  }
}

/* ---------- Labirynt Minotaura ---------- */

function rollDoor(ctx: Ctx, not?: LabDoor): LabDoorOpt {
  const kinds = (Object.keys(LAB_DOORS) as LabDoor[]).filter(k => k !== not);
  let x = ctx.rng.next() * kinds.reduce((a, k) => a + LAB_DOORS[k].w, 0);
  let kind = kinds[0];
  for (const k of kinds) { x -= LAB_DOORS[k].w; if (x < 0) { kind = k; break; } }
  return kind === 'oltarz' ? { kind, bless: ri(ctx.rng, 0, LAB_BLESSINGS.length - 1) } : { kind };
}

/** Pokazuje dwoje drzwi i zatrzymuje walkę do wyboru. */
function offerDoors(ctx: Ctx): void {
  const d = ctx.b.dung!;
  const a = rollDoor(ctx);
  d.doors = [a, rollDoor(ctx, a.kind)];
  ctx.b.pause = Number.POSITIVE_INFINITY;
  ctx.emit({ t: 'modal', m: { kind: 'labChoice', room: d.floor, doors: d.doors, loot: d.loot } });
}

function nextRoom(ctx: Ctx): void {
  const d = ctx.b.dung!;
  d.floor++;
  if (d.floor >= LAB_ROOMS) { d.doors = null; ctx.b.pause = 500; return; } // Minotaur
  offerDoors(ctx);
}

/** Gracz wybiera drzwi w Labiryncie. */
export function labChoose(ctx: Ctx, i: number): boolean {
  const { s, b } = ctx;
  const d = b.dung;
  if (!d || d.id !== 'labirynt' || !d.doors?.[i]) return false;
  const door = d.doors[i];
  d.doors = null;
  ctx.dirty = true;
  switch (door.kind) {
    case 'walka': case 'elita':
      d.elite = door.kind === 'elita';
      b.enemy = null;
      b.pause = 300;
      return true;
    case 'skarb':
      add(d.loot, 'gold', Math.round(goldWaveOf(s) * 8 * (1 + allMods(s).goldPct / 100)));
      addOre(d.loot, landDef(s.maxLand).rare, 3 + d.floor);
      break;
    case 'zrodlo':
      b.heroHp = b.heroMax;
      break;
    case 'oltarz': {
      const bl = LAB_BLESSINGS[door.bless ?? 0];
      d.bless[bl.k] += bl.v;
      break;
    }
  }
  nextRoom(ctx);
  return true;
}

/* ---------- wspólne ---------- */

/** Upływ czasu w lochu (Skarbiec ma limit 30 sekund). */
export function dungTick(ctx: Ctx, ms: number): void {
  const d = ctx.b.dung;
  if (!d || d.id !== 'skarbiec') return;
  d.timeLeft -= ms;
  if (d.timeLeft <= 0) dungEnd(ctx, false);
}

export function dungContinue(ctx: Ctx): void {
  if (!ctx.b.dung) return;
  ctx.b.dung.floor++;
  ctx.b.pause = 300;
}

function halve(r: Reward): Reward {
  const h = (n?: number) => Math.floor((n ?? 0) / 2);
  const out: Reward = { gold: h(r.gold), books: h(r.books) };
  if (r.ores) out.ores = Object.fromEntries(Object.entries(r.ores).map(([k, v]) => [k, h(v)]));
  if (r.els) out.els = Object.fromEntries(Object.entries(r.els).map(([k, v]) => [k, h(v)]));
  if (r.uniq) out.uniq = Object.fromEntries(Object.entries(r.uniq).map(([k, v]) => [k, h(v)]));
  return out;
}

/** Koniec lochu. Porażka w Sztolni i na Ołtarzach zabiera połowę łupu. */
export function dungEnd(ctx: Ctx, lost: boolean): void {
  const { b } = ctx;
  const d = b.dung;
  if (!d) return;
  const reward = lost && (d.id === 'sztolnia' || d.id === 'oltarze') ? halve(d.loot) : d.loot;
  grant(ctx, reward);
  if (!lost && d.id === 'sztolnia') addFame(ctx, B.FAME_DUNGEON, 'Bestie', false);
  // W Wieży `floor` to piętro, na które dopiero wchodzisz; w pozostałych lochach porażka nie zalicza bieżącego piętra.
  const floor = d.id === 'wieza' ? d.floor - 1 : d.id === 'skarbiec' ? d.kills : lost ? d.floor - 1 : d.floor;
  b.mode = 'camp';
  b.dung = null;
  b.enemy = null;
  if (d.id === 'krypta') invalidate(ctx);
  b.heroHp = b.heroMax;
  b.pause = 400;
  if (d.items.length) addFound(ctx, d.items);
  ctx.emit({ t: 'sfx', k: lost ? 'lose' : 'win' });
  ctx.dirty = true;
  ctx.emit({ t: 'modal', m: { kind: 'dungEnd', id: d.id, lost, floor, reward, items: d.items.length, evp: d.evp } });
  if (d.items.length) ctx.emit({ t: 'modal', m: { kind: 'found' } });
}
