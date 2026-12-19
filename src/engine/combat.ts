import { ABYSS_FROM, B, DEF_MAX, DIVINE_ORE, LANDS, MOUNTS_UNLOCK_LAND, ORES, PETS_UNLOCK_LAND, SETS, SKILLS, SKILLS_UNLOCK_G, SLOT_ORDER, TUTORIAL, isAbyss, isRareOre, oreShares, setOfLand, skillSub, skillValue, landDef } from '../data';
import { shortNum } from './num';
import { buffMult } from './shop';
import { toast, type Ctx } from './context';
import { dungFloor, dungEnd, spawnDung } from './dungeon';
import { allMods } from './mods';
import { Dstar, Hstar, curG, early, gOf, goldWaveOf, recPowerAt } from './formulas';
import { addFame } from './legend';
import { pick, ri, rnd } from './rng';
import { invalidate, stats } from './stats';
import { grant } from './reward';
import { goldUnit } from './goldunit';
import { track } from './missions';
import { newFx } from './state';
import type { Enemy, Fx, LootDrop, Reward, Stats } from './types';

/** Liczby nad walczącymi: krótko (np. „115 mld”), żeby duże obrażenia nie wychodziły poza pole walki. */
const fmtN = shortNum;

export function spawnNext(ctx: Ctx): void {
  const { s, b } = ctx;
  if (b.mode === 'dung') { spawnDung(ctx); return; }
  if (s.cur.stage === B.STAGES_PER_LAND && s.cleared[s.cur.land]) { spawnBoss(ctx); return; }
  const L = landDef(s.cur.land);
  let g = curG(s);
  if (s.cur.stage === B.STAGES_PER_LAND) g -= 1; // przed bossem farmisz poziom 9. etapu
  const e = early(g);
  const max = B.WAVE_HP_MULT * Dstar(g) * e * rnd(ctx.rng, 0.9, 1.1);
  b.enemy = { name: pick(ctx.rng, L.foes), count: ri(ctx.rng, 3, 6), type: L.type, max, hp: max, atk: (Hstar(g) / B.WAVE_ATK_DIV) * e, boss: false, int: 1200 };
  b.et = 0;
}

export function spawnBoss(ctx: Ctx): void {
  const L = landDef(ctx.s.cur.land);
  const g = gOf(ctx.s.cur.land, B.STAGES_PER_LAND);
  const e = early(g);
  const max = B.BOSS_HP_MULT * Dstar(g) * e;
  ctx.b.enemy = { name: L.boss, count: 1, type: L.type, max, hp: max, atk: Hstar(g) * B.BOSS_ATK_MULT * e, boss: true, int: 1300, cap: B.BOSS_SKILL_CAP };
  ctx.b.et = 0;
  ctx.b.ht = 0;
}

export const bossWaiting = (ctx: Ctx) =>
  ctx.b.mode === 'camp' && ctx.s.cur.stage === B.STAGES_PER_LAND && !ctx.s.cleared[ctx.s.cur.land];

/**
 * Samouczek, krok „Boss krainy”: z kompletem 8 przedmiotów nowy gracz wyzywa pierwszego bossa od razu, bez czekania
 * do 10. etapu. Symulacja (grudzień 2026): z kompletem wygrywa w każdej próbie, a czekanie to ok. minuty bez żadnej decyzji.
 */
export const bossEarly = (ctx: Ctx) => {
  const s = ctx.s;
  return ctx.b.mode === 'camp' && TUTORIAL[s.tut]?.id === 'boss1' && s.cur.land === 0 && !s.cleared[0]
    && s.cur.stage < B.STAGES_PER_LAND && SLOT_ORDER.every(sl => !!s.eq[sl]);
};

export function challengeBoss(ctx: Ctx): boolean {
  const early = bossEarly(ctx);
  if ((!bossWaiting(ctx) && !early) || ctx.b.enemy?.boss) return false;
  if (early) { // skok na 10. etap: po przegranej bohater zostaje przed bossem jak zwykle
    ctx.s.cur = { ...ctx.s.cur, stage: B.STAGES_PER_LAND, wave: 1 };
    ctx.s.frontStage = Math.max(ctx.s.frontStage, B.STAGES_PER_LAND);
  }
  ctx.b.heroHp = ctx.b.heroMax;
  ctx.b.fx = newFx(); // umiejętności od zera, jak w lochach
  spawnBoss(ctx);
  ctx.b.pause = 0;
  toast(ctx, landDef(ctx.s.cur.land).boss + ' wychodzi do walki!');
  track(ctx, 'bossTry');
  return true;
}

/** Modyfikatory walki z lochu: błogosławieństwa Labiryntu i zasada tygodnia w Krypcie. */
function arena(ctx: Ctx) {
  const d = ctx.b.dung;
  const rule = d?.rule ?? null;
  return {
    dmg: 1 + (d?.bless.dmg ?? 0) / 100,
    tough: 1 + (d?.bless.hp ?? 0) / 100,
    ls: d?.bless.ls ?? 0,
    lsMul: rule === 'krew' ? 2 : 1,
    regen: rule !== 'krew',
    pace: rule === 'szybkosc' ? 1.5 : 1,
    elem: rule !== 'zywioly',
  };
}

/** Jeden krok walki o `ms` czasu gry. */
export function stepCombat(ctx: Ctx, ms: number): void {
  const b = ctx.b;
  if (b.pause > 0) { b.pause -= ms; return; }
  if (!b.enemy) spawnNext(ctx);
  const e = b.enemy as Enemy;
  const st = stats(ctx);
  if (b.heroMax !== st.hp) invalidate(ctx);
  const a = arena(ctx);
  tickFx(b.fx, ms);
  castSkills(ctx, st, e);
  tickPoison(ctx, e, ms);
  const hInt = 1000 / (1 + (st.spd + (b.fx.spdT > 0 ? b.fx.spdV : 0)) / 100) / a.pace;
  b.ht += ms;
  let guard = 0;
  while (b.ht >= hInt && e.hp > 0 && b.heroHp > 0 && guard++ < 50) { b.ht -= hInt; heroHit(ctx, st, e); }
  if (st.petInt && e.hp > 0) {
    b.pt += ms;
    guard = 0;
    while (b.pt >= st.petInt && e.hp > 0 && guard++ < 20) { b.pt -= st.petInt; petHit(ctx, st, e); }
  }
  const eInt = (e.int * (1 + (a.elem ? st.slow : 0) / 100) * (1 + ((b.fx.slowT ?? 0) > 0 ? b.fx.slowV ?? 0 : 0) / 100)) / a.pace;
  if (b.fx.stunT <= 0) b.et += ms;
  guard = 0;
  while (b.et >= eInt && e.hp > 0 && b.heroHp > 0 && guard++ < 50) { b.et -= eInt; enemyHit(ctx, st, e); }
  if (e.hp > 0 && b.heroHp > 0 && a.regen) b.heroHp = Math.min(b.heroMax, b.heroHp + (b.heroMax * st.regen / 100) * ms / 1000);
  if (e.hp <= 0) onEnemyDown(ctx, e);
  else if (b.heroHp <= 0 && st.revive > 0 && !e.revived) {
    // Odrodzenie (Feniks): raz na przeciwnika bohater wstaje z częścią zdrowia.
    e.revived = true;
    b.heroHp = b.heroMax * st.revive / 100;
    ctx.emit({ t: 'float', side: 'hero', text: 'Odrodzenie!', cls: 'loot', force: true });
    ctx.emit({ t: 'sfx', k: 'skill' });
  } else if (b.heroHp <= 0) onHeroDown(ctx, e);
}

/** Jadowy Pocisk: zatrucie zadaje obrażenia co krok, liczby pokazuje raz na sekundę. */
function tickPoison(ctx: Ctx, e: Enemy, ms: number): void {
  if (!e.poisonT || e.poisonT <= 0 || e.hp <= 0) return;
  const t = Math.min(ms, e.poisonT);
  const dps = Math.min((e.poisonDps ?? 0) * markOf(ctx.b.fx), e.cap ? e.max * B.BOSS_DOT_CAP : Infinity);
  const d = dps * t / 1000;
  e.hp -= d; e.poisonT -= ms;
  e.poisonAcc = (e.poisonAcc ?? 0) + d; e.poisonTick = (e.poisonTick ?? 0) + t;
  if (e.poisonTick >= 1000 || e.poisonT <= 0) {
    if (e.poisonAcc > 0) ctx.emit({ t: 'float', side: 'foe', text: fmtN(e.poisonAcc), cls: 'poison', force: true }); // raz na sekundę, nie gubi się wśród ciosów
    e.poisonAcc = 0; e.poisonTick = 0;
  }
}

function tickFx(fx: Fx, ms: number): void {
  for (let i = 0; i < fx.cd.length; i++) fx.cd[i] = Math.max(0, fx.cd[i] - ms);
  fx.dmgT -= ms; fx.spdT -= ms; fx.lsT -= ms; fx.stunT -= ms; fx.defT -= ms;
  fx.critT = (fx.critT ?? 0) - ms; fx.markT = (fx.markT ?? 0) - ms; fx.slowT = (fx.slowT ?? 0) - ms;
  fx.shieldT -= ms;
  if (fx.shieldT <= 0) fx.shield = 0;
}

/** Premia procentowa do obrażeń wobec danego wroga (żywioły, typ, bossowie). */
function bonusVs(ctx: Ctx, st: Stats, e: Enemy): number {
  const a = arena(ctx);
  let bonus = a.elem ? st.eldmg : 0;
  if (e.boss) bonus += st.boss;
  if (ctx.b.mode === 'camp' && isAbyss(ctx.s.cur.land)) bonus += st.abyss; // Zew Otchłani
  if (a.elem && (e.type === 'Nieumarli' || e.type === 'Demony')) bonus += st.holy;
  if (ctx.b.fx.dmgT > 0) bonus += ctx.b.fx.dmgV;
  return bonus;
}

/** Limit trafienia umiejętności: boss albo strażnik traci najwyżej część zdrowia na jedno trafienie (`cap`). */
const capHit = (e: Enemy, d: number) => (e.cap ? Math.min(d, e.max * e.cap) : d);
/** Ogłuszenie bossa i strażnika trwa krócej (B.BOSS_STUN), zwykłych wrogów pełny czas. */
const stunOn = (e: Enemy) => (e.cap ? B.BOSS_STUN : 1);
/** Znak Łowcy: wróg otrzymuje więcej obrażeń ze wszystkich źródeł. */
const markOf = (fx: Fx) => ((fx.markT ?? 0) > 0 ? 1 + (fx.markV ?? 0) / 100 : 1);
/** Trucizna albo podpalenie: łącznie `total` przez `dur` ms; mocniejsza zostaje, czas się wydłuża (Jad i Oddech razem). */
function poison(e: Enemy, total: number, dur: number): void {
  const dps = total / (dur / 1000);
  const live = (e.poisonT ?? 0) > 0;
  e.poisonDps = live ? Math.max(e.poisonDps ?? 0, dps) : dps;
  e.poisonT = Math.max(live ? e.poisonT ?? 0 : 0, dur);
  if (!live) { e.poisonAcc = 0; e.poisonTick = 0; }
}

/** Umiejętności rzucają się same, gdy są gotowe i jest w kogo. */
function castSkills(ctx: Ctx, st: Stats, e: Enemy): void {
  const { b, s } = ctx;
  if (e.hp <= 0 || b.heroHp <= 0) return;
  const fx = b.fx;
  s.skills.eq.forEach((id, i) => {
    if (!id || fx.cd[i] > 0) return;
    const S = SKILLS[id];
    const lv = s.skills.lv[id] ?? 1;
    const v = skillValue(id, lv);
    switch (S.kind) {
      case 'dmg': {
        const d = capHit(e, st.dmg * (v / 100) * (1 + bonusVs(ctx, st, e) / 100) * arena(ctx).dmg * markOf(fx));
        e.hp -= d;
        // Oddech Smoka: do tego podpalenie (rośnie z poziomem).
        if (S.burn && S.burnDur) poison(e, st.dmg * (skillSub(S.burn, lv) / 100) * (1 + bonusVs(ctx, st, e) / 100) * arena(ctx).dmg, S.burnDur);
        ctx.emit({ t: 'float', side: 'foe', text: `${S.n}! ${fmtN(d)}`, cls: 'crit', force: true });
        ctx.emit({ t: 'bump', who: 'foe', cls: 'hit' });
        break;
      }
      case 'multi': {
        // Podwójne Cięcie: kilka ciosów, każdy może być krytyczny.
        let sum = 0;
        for (let k = 0; k < (S.hits ?? 2) && e.hp > 0; k++) {
          let d = st.dmg * (v / 100) * (1 + bonusVs(ctx, st, e) / 100) * arena(ctx).dmg * markOf(fx);
          if (ctx.rng.next() < (st.crit + ((fx.critT ?? 0) > 0 ? fx.critV ?? 0 : 0)) / 100) d *= 1 + st.critd / 100;
          d = capHit(e, d);
          e.hp -= d; sum += d;
        }
        ctx.emit({ t: 'float', side: 'foe', text: `${S.n}! ${fmtN(sum)}`, cls: 'crit', force: true });
        ctx.emit({ t: 'bump', who: 'foe', cls: 'hit' });
        break;
      }
      case 'slow': fx.slowT = S.dur; fx.slowV = v; ctx.emit({ t: 'float', side: 'foe', text: `${S.n}!`, cls: 'ctl', force: true }); break;
      case 'mark': fx.markT = S.dur; fx.markV = v; ctx.emit({ t: 'float', side: 'foe', text: `${S.n}!`, cls: 'ctl', force: true }); break;
      case 'heal':
        if (b.heroHp > (S.below ?? 0.6) * b.heroMax) return; // czeka, aż będzie potrzebny
        b.heroHp = Math.min(b.heroMax, b.heroHp + b.heroMax * v / 100);
        ctx.emit({ t: 'float', side: 'hero', text: `${S.n} +${fmtN(b.heroMax * v / 100)}`, cls: 'loot', force: true });
        break;
      case 'shield': fx.shield = b.heroMax * v / 100; fx.shieldT = S.dur; break;
      case 'buffDmg': fx.dmgT = S.dur; fx.dmgV = v; break;
      case 'buffSpd':
        fx.spdT = S.dur; fx.spdV = v;
        if (S.xCrit) { fx.critT = S.dur; fx.critV = S.xCrit; } // Gniew Burzy: też szansa na krytyk
        break;
      case 'buffLs':
        fx.lsT = S.dur; fx.lsV = v;
        if (S.xDmg) { fx.dmgV = Math.max(fx.dmgT > 0 ? fx.dmgV : 0, skillSub(S.xDmg, lv)); fx.dmgT = Math.max(fx.dmgT, S.dur); } // Krwawe Ostrze: też obrażenia
        break;
      case 'stun': fx.stunT = v * 1000 * stunOn(e); ctx.emit({ t: 'float', side: 'foe', text: `${S.n}!`, cls: 'ctl', force: true }); break;
      case 'buffDef': fx.defT = S.dur; fx.defV = Math.min(DEF_MAX, v); break;
      case 'dot': {
        // Jadowy Pocisk: obrażenia rozłożone na czas działania; ponowne trafienie odświeża zatrucie.
        poison(e, st.dmg * (v / 100) * (1 + bonusVs(ctx, st, e) / 100) * arena(ctx).dmg, S.dur);
        ctx.emit({ t: 'float', side: 'foe', text: `${S.n}!`, cls: 'poison', force: true });
        break;
      }
      case 'meteor': {
        const d = capHit(e, st.dmg * (v / 100) * (1 + bonusVs(ctx, st, e) / 100) * arena(ctx).dmg * markOf(fx));
        e.hp -= d;
        fx.stunT = Math.max(fx.stunT, (S.stun ?? 0) * 1000 * stunOn(e));
        ctx.emit({ t: 'float', side: 'foe', text: `${S.n}! ${fmtN(d)}`, cls: 'crit', force: true });
        ctx.emit({ t: 'bump', who: 'foe', cls: 'hit' });
        break;
      }
    }
    if (S.kind !== 'dmg' && S.kind !== 'heal' && S.kind !== 'dot' && S.kind !== 'meteor' && S.kind !== 'multi') ctx.emit({ t: 'float', side: 'hero', text: S.n, cls: 'loot', force: true });
    ctx.emit({ t: 'sfx', k: 'skill' });
    fx.cd[i] = S.cd;
  });
}

function heroHit(ctx: Ctx, st: Stats, e: Enemy, again = false): void {
  const a = arena(ctx);
  const fx = ctx.b.fx;
  let d = st.dmg * rnd(ctx.rng, 0.92, 1.08) * (1 + bonusVs(ctx, st, e) / 100) * a.dmg * markOf(fx);
  const crit = ctx.rng.next() < (st.crit + ((fx.critT ?? 0) > 0 ? fx.critV ?? 0 : 0)) / 100;
  if (crit) d *= 1 + st.critd / 100;
  e.hp -= d;
  const ls = (st.ls + a.ls + (ctx.b.fx.lsT > 0 ? ctx.b.fx.lsV : 0)) * a.lsMul;
  ctx.b.heroHp = Math.min(ctx.b.heroMax, ctx.b.heroHp + d * ls / 100);
  ctx.emit({ t: 'bump', who: 'hero', cls: 'lunge' });
  ctx.emit({ t: 'bump', who: 'foe', cls: 'hit' });
  ctx.emit({ t: 'float', side: 'foe', text: fmtN(d), cls: crit ? 'crit' : 'dmg', force: crit });
  ctx.emit({ t: 'sfx', k: crit ? 'crit' : 'hit' });
  // Podwójny cios (Wilkor Cienia): drugi cios zaraz po pierwszym (bez kolejnego podwojenia).
  if (!again && st.dbl > 0 && e.hp > 0 && ctx.rng.next() < st.dbl / 100) heroHit(ctx, st, e, true);
}

function petHit(ctx: Ctx, st: Stats, e: Enemy): void {
  const d = st.petAtk * rnd(ctx.rng, 0.9, 1.1) * arena(ctx).dmg * markOf(ctx.b.fx);
  e.hp -= d;
  ctx.emit({ t: 'float', side: 'foe', text: fmtN(d), cls: 'pet' });
}

function enemyHit(ctx: Ctx, st: Stats, e: Enemy): void {
  if (ctx.rng.next() < st.dodge / 100) { ctx.emit({ t: 'float', side: 'hero', text: 'unik', cls: 'miss' }); ctx.emit({ t: 'sfx', k: 'dodge' }); return; }
  let d = (e.atk * rnd(ctx.rng, 0.9, 1.1)) / arena(ctx).tough;
  const fx = ctx.b.fx;
  if (fx.defT > 0) d *= 1 - fx.defV / 100; // Kamienna Skóra
  if (fx.shield > 0) {
    const absorbed = Math.min(fx.shield, d);
    fx.shield -= absorbed;
    d -= absorbed;
  }
  ctx.b.heroHp -= d;
  ctx.emit({ t: 'bump', who: 'foe', cls: 'lunge' });
  ctx.emit({ t: 'bump', who: 'hero', cls: 'hit' });
  ctx.emit({ t: 'float', side: 'hero', text: d > 0 ? '−' + fmtN(d) : 'tarcza', cls: d > 0 ? 'hurt' : 'miss', force: e.boss });
  ctx.emit({ t: 'sfx', k: d > 0 ? 'hurt' : 'block' });
}

function onEnemyDown(ctx: Ctx, e: Enemy): void {
  const { s, b } = ctx;
  if (!e.boss) ctx.emit({ t: 'sfx', k: 'kill' });
  if (b.mode === 'dung') { dungFloor(ctx); return; }
  if (e.boss) { bossWon(ctx, e); return; }
  const L = landDef(s.cur.land);
  const mods = allMods(s);
  // Złoto wypada z każdej fali; ruda tylko czasem — wtedy interfejs pokazuje animację dropu.
  const gold = Math.round(goldWaveOf(s, curG(s)) * (1 + mods.goldPct / 100) * buffMult(s, 'zloto', ctx.now()));
  s.gold += gold;
  // Co wypadło — interfejs pokazuje to na chwilę nad pokonanym wrogiem.
  const drops: LootDrop[] = [{ k: 'gold', n: gold }];
  // Ruda: z części fal, według rozkładu krainy (główna 1–3 sztuki, rzadsze po 1).
  if (ctx.rng.next() < B.ORE_DROP) {
    const ore = pickOre(L, ctx.rng.next(), mods.rarePct);
    const nOre = ((ore === L.main ? ri(ctx.rng, 1, B.ORE_MAIN_MAX) : 1) + (ctx.rng.next() * 100 < mods.extraOre ? 1 : 0)) * buffMult(s, 'ruda', ctx.now());
    const rare = isRareOre(L, ore);
    s.ores[ore] += nOre;
    drops.push({ k: 'ore', ore, n: nOre, rare });
    ctx.emit({ t: 'drop', ore, n: nOre, rare });
    if (rare) toast(ctx, 'Rzadka ruda: ' + ORES[ore].n, 'good');
  }
  if (L.el && ctx.rng.next() < B.ELEM_DROP) {
    s.els[L.el] = (s.els[L.el] ?? 0) + 1;
    drops.push({ k: 'el', el: L.el });
  }
  if (ctx.rng.next() < B.BOOK_DROP) {
    s.books++;
    drops.push({ k: 'book', n: 1 });
  }
  if (s.bestG >= SKILLS_UNLOCK_G && ctx.rng.next() < B.SCROLL_DROP) {
    s.scrolls++;
    drops.push({ k: 'scroll', n: 1 });
  }
  ctx.emit({ t: 'loot', drops });
  addFame(ctx, e.count, e.type, false);
  s.stats.kills += e.count;
  b.heroHp = Math.min(b.heroMax, b.heroHp + B.WAVE_HEAL * b.heroMax);
  b.stuck = undefined; // fala pokonana — bohater daje sobie radę
  if (b.hold && stats(ctx).power >= b.hold.pow * B.HOLD_RELEASE) releaseHold(ctx, true);
  s.cur.wave++;
  if (s.cur.wave > B.WAVES_PER_STAGE) {
    s.cur.wave = 1;
    // Zbieranie sił: bez wejścia na etap, na którym bohater ginął (w poprzedniej krainie krąży jak zwykle).
    // Po wycofaniu do poprzedniej krainy `g` to 1. etap krainy frontu, więc w poprzedniej krainie bohater krąży jak zwykle.
    const held = !!b.hold && gOf(s.cur.land, s.cur.stage + 1) >= b.hold.g;
    if (s.cur.stage < B.STAGES_PER_LAND && !held) s.cur.stage++;
    if (b.wall && curG(s) > b.wall.g) b.wall = undefined;
  }
  if (s.cur.land === s.maxLand && !s.cleared[s.cur.land]) s.frontStage = Math.max(s.frontStage, s.cur.stage);
  const before = s.bestG;
  s.bestG = Math.max(s.bestG, curG(s));
  if (s.bestG > before) track(ctx, 'stage'); // zadanie „Zdobądź nowe etapy”
  if (before < SKILLS_UNLOCK_G && s.bestG >= SKILLS_UNLOCK_G) {
    s.scrolls += B.SCROLLS_START;
    if (s.tut >= TUTORIAL.length) toast(ctx, `Odblokowano umiejętności: masz ${B.SCROLLS_START} Zwoje zaklęć (zakładka Bohater)`, 'good');
  }
  b.enemy = null;
  b.pause = 320;
  ctx.dirty = true;
}

function bossWon(ctx: Ctx, e: Enemy): void {
  const { s, b } = ctx;
  const land = s.cur.land;
  const L = landDef(land);
  s.stats.bosses++;
  addFame(ctx, 0, e.type, true);
  track(ctx, 'boss');
  ctx.emit({ t: 'sfx', k: 'boss' });
  const first = !s.cleared[land];
  const mods = allMods(s);
  // Pierwsze pokonanie: do tego 15% kosztu następnego ulepszenia kuźni (jednostka ulepszenia).
  const gold = Math.round((goldWaveOf(s, gOf(land, B.STAGES_PER_LAND)) * 10 + (first ? B.BOSS_FIRST_U * goldUnit(s) : 0)) * (1 + mods.goldPct / 100));
  const n = Math.round(ri(ctx.rng, 2, 4) * (1 + mods.bossLoot / 100)); // Bogate złoża: więcej rzadkiej rudy
  const books = first ? B.BOOKS_BOSS_FIRST + land : ctx.rng.next() < B.BOOKS_BOSS_CHANCE ? 1 : 0;
  const set = setOfLand(land);
  const uniq = set ? (first ? B.UNIQ_BOSS_FIRST : ctx.rng.next() < B.UNIQ_BOSS_CHANCE ? 1 : 0) : 0;
  s.gold += gold;
  s.ores[L.rare] += n;
  s.books += books;
  if (set && uniq) s.uniq[set] = (s.uniq[set] ?? 0) + uniq;
  const extra = bossExtras(ctx, land, first);
  grant(ctx, extra);
  b.enemy = null;
  b.heroHp = b.heroMax;
  b.pause = 600;
  ctx.dirty = true;
  if (first) {
    s.cleared[land] = true;
    // Po ostatniej krainie kampanii — kolejne kręgi Otchłani (bez końca).
    while (s.cleared.length <= land + 1) s.cleared.push(false);
    s.maxLand = Math.max(s.maxLand, land + 1);
    s.cur = { land: land + 1, stage: 1, wave: 1 };
    s.frontStage = 1;
    s.bestG = Math.max(s.bestG, gOf(land + 1, 1));
    if (land + 1 === ABYSS_FROM) toast(ctx, 'Kampania ukończona! Przed bohaterem Otchłań: kręgi bez dna, coraz silniejsi wrogowie i lepsze łupy.', 'good');
    ctx.emit({ t: 'modal', m: { kind: 'boss', land, gold, n, books, uniq, extra } });
  } else {
    s.cur.stage = 1;
    s.cur.wave = 1;
    const drops: LootDrop[] = [{ k: 'gold', n: gold }, { k: 'ore', ore: L.rare, n, rare: true }];
    if (books) drops.push({ k: 'book', n: books });
    if (set && uniq) drops.push({ k: 'uniq', set, n: uniq });
    ctx.emit({ t: 'loot', drops, boss: true });
    toast(ctx, `Pokonano: ${L.boss} · +${fmtN(gold)} złota, ${n} × ${ORES[L.rare].n}` + (books ? ', Księga Wiedzy' : '') +
      (uniq && set ? ` · ${SETS[set].ore}!` : ''), 'good');
  }
  if (extra.ores?.[DIVINE_ORE]) {
    toast(ctx, `${ORES[DIVINE_ORE].n}! ${L.boss} zostawia bardzo rzadką rudę: największa szansa na Boski przedmiot.`, 'good');
    ctx.emit({ t: 'sfx', k: 'rare' });
  }
}

/** Która ruda wypadła (u ∈ [0, 1)) według rozkładu krainy. */
export function pickOre(L: (typeof LANDS)[number], u: number, rarePct = 0): number {
  const sh = oreShares(L, rarePct);
  let acc = 0;
  for (const [o, p] of sh) { acc += p / 100; if (u < acc) return o; }
  return sh[sh.length - 1][0];
}

/** Rzadkość jaja z bossa krainy (od 4. krainy). */
export const eggRarity = (land: number) => Math.max(0, Math.min(4, Math.floor((land - 3) / 3)));

/** Zwoje, Jaja, Siodła i Kamienie z bossa. Za pierwsze pokonanie pewne, potem z niewielką szansą. */
function bossExtras(ctx: Ctx, land: number, first: boolean): Reward {
  const r: Reward = {};
  const act = landDef(land).act;
  if (first) r.scrolls = B.SCROLLS_BOSS_FIRST + act;
  else if (ctx.rng.next() < B.SCROLL_BOSS_CHANCE) r.scrolls = 1;
  if (land >= PETS_UNLOCK_LAND - 1) {
    const mods = allMods(ctx.s);
    if (first || ctx.rng.next() < B.EGG_BOSS_CHANCE * (1 + mods.eggPct / 100)) {
      // Złote gniazdo: szansa na jajo o rzadkość lepsze
      const up = mods.eggUp > 0 && ctx.rng.next() * 100 < mods.eggUp ? 1 : 0;
      r.eggs = { [Math.min(4, eggRarity(land) + up)]: 1 };
    }
    if (first) r.stones = 10 + 2 * land;
  }
  if (land >= MOUNTS_UNLOCK_LAND - 1) {
    if (first) r.saddles = B.SADDLES_BOSS_FIRST;
    else if (ctx.rng.next() < B.SADDLE_BOSS_CHANCE) r.saddles = 1;
  }
  if (act >= 4 && ctx.rng.next() < B.DIVINE_ORE_BOSS) r.ores = { [DIVINE_ORE]: 1 };
  return r;
}

function onHeroDown(ctx: Ctx, e: Enemy): void {
  const { s, b } = ctx;
  if (b.mode === 'dung') { dungEnd(ctx, true); return; }
  if (e.boss) {
    toast(ctx, `${e.name} był za silny. Wzmocnij ekwipunek i spróbuj ponownie.`, 'bad');
    ctx.emit({ t: 'sfx', k: 'lose' });
    b.bossLost = s.cur.land;
    if (s.cleared[s.cur.land]) { s.cur.stage = 1; s.cur.wave = 1; }
  } else {
    // Ściana: kolejna śmierć na tym samym etapie — bohater zbiera siły (etap niżej albo poprzednia kraina)
    // zamiast ginąć w kółko co kilkadziesiąt sekund. Rusza sam, gdy będzie silniejszy (releaseHold).
    const g0 = curG(s);
    b.wall = b.wall?.g === g0 ? { g: g0, n: b.wall.n + 1 } : { g: g0, n: 1 };
    const wall = b.wall.n >= B.HOLD_AFTER_DEATHS;
    const pow = stats(ctx).power;
    s.cur.wave = 1;
    if (s.cur.stage > 1) {
      s.cur.stage--;
      if (wall) {
        // Nowa ściana w krainie, do której bohater się wycofał, nie kasuje powrotu na front.
        b.hold = { g: g0, pow, back: b.hold?.back };
        s.opts.holdN = (s.opts.holdN ?? 0) + 1;
        if (holdLoud(s)) toast(ctx, `Bohater zbiera siły na etapie ${s.cur.stage}. Ruszy dalej sam, gdy będzie silniejszy.`, 'bad');
        else toast(ctx, 'Bohater padł. Cofasz się o jeden etap.', 'bad');
      } else toast(ctx, 'Bohater padł. Cofasz się o jeden etap. Wykuj lepszy sprzęt.', 'bad');
    } else if (s.cur.land > 0) {
      if (wall) {
        // 1. etap nowej krainy: powrót do poprzedniej (pokonanej), tam zbiera łupy, póki nie urośnie.
        const back = s.cur.land;
        s.cur = { land: back - 1, stage: B.STAGES_PER_LAND - 1, wave: 1 };
        b.stuck = undefined;
        b.hold = { g: g0, pow, back: b.hold?.back ?? back };
        s.holdBack = b.hold.back;
        s.opts.holdN = (s.opts.holdN ?? 0) + 1;
        toast(ctx, holdLoud(s)
          ? `Kraina ${landDef(back).n} jest jeszcze za trudna. Bohater wraca do krainy ${landDef(back - 1).n} i zbiera siły.`
          : `Kraina ${landDef(back).n} jest jeszcze za trudna. Bohater wraca do krainy ${landDef(back - 1).n}.`, 'bad');
      } else {
        // 1. etap: nie ma gdzie się cofnąć — ekran walki pokaże przycisk powrotu do poprzedniej krainy.
        b.stuck = s.cur.land;
        toast(ctx, 'Bohater padł. Ta kraina jest jeszcze za trudna: wróć do łatwiejszej albo wykuj lepszy sprzęt.', 'bad');
      }
    } else {
      toast(ctx, 'Bohater padł. Wykuj lepszy sprzęt.', 'bad');
    }
  }
  b.enemy = null;
  b.heroHp = b.heroMax;
  b.pause = 800;
  ctx.dirty = true;
}

/**
 * Koniec zbierania sił: bohater rusza dalej (albo wraca do krainy, z której się wycofał).
 * `auto` — sam, bo urósł w Moc; inaczej gracz dotknął „Spróbuj teraz”.
 */
/**
 * Pasek „Bohater zbiera siły” na polu walki i dłuższy komunikat — tylko dla nowych graczy (I akt, pierwsze ściany),
 * żeby poznali mechanikę. Potem bohater zbiera siły po cichu: pasek zabierał miejsce i drażnił.
 */
export const holdLoud = (s: Ctx['s']): boolean => s.maxLand < B.HOLD_LOUD_LANDS && (s.opts.holdN ?? 0) <= B.HOLD_LOUD_TIMES;

export function releaseHold(ctx: Ctx, auto = false): void {
  const { s, b } = ctx;
  const h = b.hold;
  if (!h) return;
  b.hold = undefined;
  b.wall = undefined;
  delete s.holdBack;
  if (h.back !== undefined && b.mode === 'camp') {
    s.cur = { land: h.back, stage: h.back === s.maxLand && !s.cleared[h.back] ? s.frontStage : 1, wave: 1 };
    b.enemy = null;
    b.pause = 200;
  }
  ctx.dirty = true;
  toast(ctx, auto ? (h.back !== undefined ? `Bohater jest silniejszy i wraca do krainy ${landDef(h.back).n}.` : 'Bohater jest silniejszy i rusza dalej.')
    : h.back !== undefined ? `Bohater wraca do krainy ${landDef(h.back).n}.` : 'Bohater rusza dalej.', 'good');
}

/**
 * Po starcie gry (albo wczytaniu zapisu) bohater wycofany do poprzedniej krainy znów wie, dokąd wrócić.
 * Rusza, gdy urośnie o 10% albo gdy ma już Moc zalecaną na 1. etap krainy frontu.
 */
export function restoreHold(ctx: Ctx): void {
  const { s, b } = ctx;
  const back = s.holdBack;
  if (back === undefined || b.hold) return;
  if (back > s.maxLand || back <= s.cur.land) { delete s.holdBack; return; }
  const g = gOf(back, 1);
  b.hold = { g, pow: Math.min(stats(ctx).power, recPowerAt(g) / B.HOLD_RELEASE), back };
}

/** Przeniesienie bohatera do innej odblokowanej krainy. */
export function goLand(ctx: Ctx, i: number): boolean {
  const { s, b } = ctx;
  if (i < 0 || i > s.maxLand) return false;
  if (b.mode === 'dung') { toast(ctx, 'Najpierw wyjdź z lochu.', 'bad'); return false; }
  const front = i === s.maxLand && !s.cleared[i];
  s.cur = { land: i, stage: front ? s.frontStage : 1, wave: 1 };
  b.stuck = undefined;
  b.hold = undefined; // gracz sam wybrał krainę
  delete s.holdBack;
  b.wall = undefined;
  b.enemy = null;
  b.pause = 200;
  b.heroHp = b.heroMax;
  ctx.dirty = true;
  toast(ctx, 'Bohater rusza do krainy: ' + landDef(i).n);
  return true;
}
