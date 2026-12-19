// Pojedynek na arenie: bohater przeciw kopii bohatera innego gracza. Liczy go serwer (z ziarnem),
// a gra tylko odtwarza przebieg. Zasady jak w zwykłej walce: ataki, krytyki, uniki, kradzież życia,
// regeneracja, chowaniec i umiejętności. Po 20 s narasta zmęczenie, więc walka zawsze się kończy.
// Zdrowie obu stron jest na arenie potrójne (PVP_HP): walka trwa ok. 10–15 s, a nie 3–4 s, więc umiejętności
// zdążą zadziałać dwa razy, a wynik zależy od statystyk bardziej niż od tego, kto pierwszy trafi.
import { B, DEF_MAX, SKILLS, SKILL_START_MS, skillSub, skillValue } from '../data';
import { mulberry32, rnd, type Rng } from './rng';
import type { SkillId, Stats } from './types';

export interface FighterStats {
  dmg: number; hp: number; crit: number; critd: number; spd: number; ls: number; dodge: number; regen: number;
  eldmg: number; slow: number; petAtk: number; petInt: number;
  /** Cechy chowańców (grudzień 2026; starsze kopie bohaterów ich nie mają): Odrodzenie (% zdrowia) i podwójny cios (%). */
  revive?: number; dbl?: number;
}
export interface Fighter { name: string; st: FighterStats; skills: { id: SkillId; lvl: number }[] }

/** Zdarzenie walki do odtworzenia: [czas ms, strona (0 atakujący, 1 obrońca), rodzaj, wartość, umiejętność].
 *  Rodzaje: 'h' cios, 'c' trafienie krytyczne, 'd' unik przeciwnika, 'p' cios chowańca,
 *  's' umiejętność (wartość: obrażenia, leczenie, tarcza albo czas zamrożenia w ms; 0 przy wzmocnieniach). */
export type DuelEv = [number, 0 | 1, 'h' | 'c' | 'd' | 'p' | 's', number] | [number, 0 | 1, 's', number, SkillId];

export interface DuelResult {
  win: boolean;                 // wygrał atakujący (a)
  ms: number;                   // czas walki
  frames: [number, number][];   // zdrowie obu stron w % co FRAME_MS
  crits: [number, number];
  skills: [number, number];
  ev: DuelEv[];                 // przebieg walki (najwyżej EV_MAX zdarzeń)
}

export const DUEL_STEP_MS = 50;
export const DUEL_FRAME_MS = 250;
export const DUEL_MAX_MS = 60000;
/** Najwięcej zapisanych zdarzeń (dalszy przebieg widać już tylko na paskach życia). */
export const EV_MAX = 700;
const FATIGUE_FROM = 20000;
const STUN_PVP = 0.5;           // na arenie zamrożenie trwa o połowę krócej
const REVIVE_PVP = 0.5;         // i Odrodzenie (Feniks) daje połowę zdrowia
/** Limit trafienia umiejętności (grudzień 2026, B.PVP_SKILL_CAP i B.PVP_DOT_CAP): część zdrowia rywala na trafienie
 *  i trucizna na sekundę. Wcześniej dwie legendarne kończyły pojedynek po 1,5 s. */
/** Mnożnik zdrowia w pojedynku (grudzień 2026: dawniej 1, walki trwały 3–4 s). */
export const PVP_HP = 3;

export function fighterStats(st: Stats): FighterStats {
  return {
    dmg: st.dmg, hp: st.hp, crit: st.crit, critd: st.critd, spd: st.spd, ls: st.ls, dodge: st.dodge, regen: st.regen,
    eldmg: st.eldmg, slow: st.slow, petAtk: st.petAtk, petInt: st.petInt, revive: st.revive, dbl: st.dbl,
  };
}

/** Kopia bohatera osłabiona albo wzmocniona (duchy areny). */
export function scaleFighter(f: Fighter, k: number, name: string): Fighter {
  return { name, skills: f.skills, st: { ...f.st, dmg: f.st.dmg * k, hp: f.st.hp * k, petAtk: f.st.petAtk * k } };
}

interface Side {
  i: 0 | 1; f: Fighter; hp: number; max: number; ht: number; pt: number; cd: number[];
  dmgT: number; dmgV: number; spdT: number; spdV: number; lsT: number; lsV: number;
  shield: number; shieldT: number; stunT: number; crits: number; casts: number; revived: boolean;
  defT: number; defV: number;         // Kamienna Skóra
  poisonT: number; poisonDps: number; // zatrucie od przeciwnika (Jadowy Pocisk, podpalenie Oddechu Smoka)
  critT: number; critV: number;       // Gniew Burzy: dodatkowa szansa na krytyk
  markT: number; markV: number;       // Znak Łowcy rywala: ta strona otrzymuje więcej obrażeń
  slowT: number; slowV: number;       // Rzut Sieci rywala: ta strona atakuje wolniej
}

const side = (f: Fighter, i: 0 | 1): Side => ({
  i, f, hp: f.st.hp * PVP_HP, max: f.st.hp * PVP_HP, ht: 0, pt: 0, cd: f.skills.map((_, k) => SKILL_START_MS[k] ?? 1500),
  dmgT: 0, dmgV: 0, spdT: 0, spdV: 0, lsT: 0, lsV: 0, shield: 0, shieldT: 0, stunT: 0, crits: 0, casts: 0, revived: false,
  defT: 0, defV: 0, poisonT: 0, poisonDps: 0, critT: 0, critV: 0, markT: 0, markV: 0, slowT: 0, slowV: 0,
});

function hurt(x: Side, d: number): void {
  if (x.markT > 0) d *= 1 + x.markV / 100; // Znak Łowcy
  if (x.defT > 0) d *= 1 - x.defV / 100; // Kamienna Skóra
  if (x.shield > 0) { const a = Math.min(x.shield, d); x.shield -= a; d -= a; }
  x.hp -= d;
  // Odrodzenie (Feniks): raz na pojedynek wstaje z częścią zdrowia.
  if (x.hp <= 0 && (x.f.st.revive ?? 0) > 0 && !x.revived) { x.revived = true; x.hp = x.max * (x.f.st.revive ?? 0) * REVIVE_PVP / 100; }
}

type Rec = (s: 0 | 1, k: DuelEv[2], v: number, id?: SkillId) => void;

/** Trucizna albo podpalenie (limit B.PVP_DOT_CAP na sekundę); mocniejsza zostaje, czas się wydłuża. Zwraca łączne obrażenia. */
function burn(foe: Side, total: number, dur: number): number {
  const dps = Math.min(total / (dur / 1000), foe.max * B.PVP_DOT_CAP);
  foe.poisonDps = foe.poisonT > 0 ? Math.max(foe.poisonDps, dps) : dps;
  foe.poisonT = Math.max(foe.poisonT, dur);
  return dps * dur / 1000;
}

/** Jeden krok strony. `last`: strona padła w tym kroku od ciosu rywala, ale jeszcze oddaje swoje ciosy. */
function act(rng: Rng, me: Side, foe: Side, ms: number, fatigue: number, rec: Rec, last = false): void {
  const st = me.f.st;
  for (let i = 0; i < me.cd.length; i++) me.cd[i] = Math.max(0, me.cd[i] - ms);
  me.dmgT -= ms; me.spdT -= ms; me.lsT -= ms; me.stunT -= ms; me.shieldT -= ms; me.defT -= ms;
  me.critT -= ms; me.markT -= ms; me.slowT -= ms;
  if (me.shieldT <= 0) me.shield = 0;
  if (me.poisonT > 0) { hurt(me, me.poisonDps * Math.min(ms, me.poisonT) / 1000); me.poisonT -= ms; if (me.hp <= 0 && !last) return; }
  const bonus = 1 + (st.eldmg + (me.dmgT > 0 ? me.dmgV : 0)) / 100;

  me.f.skills.forEach(({ id, lvl }, i) => {
    if (me.cd[i] > 0 || foe.hp <= 0) return;
    const S = SKILLS[id];
    const v = skillValue(id, lvl);
    let shown = 0;
    const capped = (d: number) => Math.min(d, foe.max * B.PVP_SKILL_CAP);
    switch (S.kind) {
      case 'dmg':
        shown = capped(st.dmg * (v / 100) * bonus * fatigue); hurt(foe, shown);
        if (S.burn && S.burnDur) burn(foe, st.dmg * (skillSub(S.burn, lvl) / 100) * bonus * fatigue, S.burnDur); // Oddech Smoka
        break;
      case 'multi':
        for (let k = 0; k < (S.hits ?? 2) && foe.hp > 0; k++) {
          let d = st.dmg * (v / 100) * bonus * fatigue;
          if (rng.next() < (st.crit + (me.critT > 0 ? me.critV : 0)) / 100) d *= 1 + st.critd / 100;
          d = capped(d); hurt(foe, d); shown += d;
        }
        break;
      case 'slow': foe.slowT = S.dur; foe.slowV = v; break;
      case 'mark': foe.markT = S.dur; foe.markV = v; break;
      case 'heal': { if (me.hp > (S.below ?? 0.6) * me.max) return; const was = me.hp; me.hp = Math.min(me.max, me.hp + me.max * v / 100); shown = me.hp - was; break; }
      case 'shield': me.shield = me.max * v / 100; me.shieldT = S.dur; shown = me.shield; break;
      case 'buffDmg': me.dmgT = S.dur; me.dmgV = v; break;
      case 'buffSpd': me.spdT = S.dur; me.spdV = v; if (S.xCrit) { me.critT = S.dur; me.critV = S.xCrit; } break;
      case 'buffLs':
        me.lsT = S.dur; me.lsV = v;
        if (S.xDmg) { me.dmgV = Math.max(me.dmgT > 0 ? me.dmgV : 0, skillSub(S.xDmg, lvl)); me.dmgT = Math.max(me.dmgT, S.dur); }
        break;
      case 'stun': shown = v * 1000 * STUN_PVP; foe.stunT = Math.max(foe.stunT, shown); break;
      case 'buffDef': me.defT = S.dur; me.defV = Math.min(DEF_MAX, v); break;
      case 'dot': shown = burn(foe, st.dmg * (v / 100) * bonus * fatigue, S.dur); break;
      case 'meteor':
        shown = capped(st.dmg * (v / 100) * bonus * fatigue); hurt(foe, shown);
        foe.stunT = Math.max(foe.stunT, (S.stun ?? 0) * 1000 * STUN_PVP);
        break;
    }
    me.cd[i] = S.cd;
    me.casts++;
    rec(me.i, 's', shown, id);
  });

  if (me.stunT <= 0) {
    const int = (1000 / (1 + (st.spd + (me.spdT > 0 ? me.spdV : 0)) / 100)) * (1 + foe.f.st.slow / 100) * (1 + (me.slowT > 0 ? me.slowV : 0) / 100);
    me.ht += ms;
    let guard = 0;
    while (me.ht >= int && foe.hp > 0 && guard++ < 50) {
      me.ht -= int;
      // Podwójny cios (Wilkor Cienia): czasem drugi cios zaraz po pierwszym.
      const hits = (st.dbl ?? 0) > 0 && rng.next() < (st.dbl ?? 0) / 100 ? 2 : 1;
      for (let h = 0; h < hits && foe.hp > 0; h++) {
        if (rng.next() < foe.f.st.dodge / 100) { rec(me.i, 'd', 0); continue; }
        let d = st.dmg * rnd(rng, 0.92, 1.08) * bonus * fatigue;
        let crit = false;
        if (rng.next() < (st.crit + (me.critT > 0 ? me.critV : 0)) / 100) { d *= 1 + st.critd / 100; me.crits++; crit = true; }
        hurt(foe, d);
        rec(me.i, crit ? 'c' : 'h', d);
        const ls = st.ls + (me.lsT > 0 ? me.lsV : 0);
        me.hp = Math.min(me.max, me.hp + d * ls / 100);
      }
    }
    if (st.petInt > 0) {
      me.pt += ms;
      guard = 0;
      while (me.pt >= st.petInt && foe.hp > 0 && guard++ < 20) {
        me.pt -= st.petInt;
        const d = st.petAtk * rnd(rng, 0.9, 1.1) * fatigue;
        hurt(foe, d);
        rec(me.i, 'p', d);
      }
    }
  }
  if (me.hp > 0) me.hp = Math.min(me.max, me.hp + (me.max * st.regen / 100) * ms / 1000);
}

const pct = (x: Side) => Math.max(0, Math.round((x.hp / x.max) * 100));

/** Rozgrywa pojedynek a (atakujący) przeciw b (obrońca). Wynik zależy tylko od bohaterów i ziarna. */
export function duel(a: Fighter, b: Fighter, seed: number): DuelResult {
  const rng = mulberry32(seed);
  const A = side(a, 0), Bs = side(b, 1);
  const frames: [number, number][] = [[100, 100]];
  const ev: DuelEv[] = [];
  let t = 0;
  const rec: Rec = (s, k, v, id) => {
    if (ev.length >= EV_MAX) return;
    const x = Math.round(v);
    ev.push(id ? [t, s, 's', x, id] : [t, s, k, x]);
  };
  while (t < DUEL_MAX_MS && A.hp > 0 && Bs.hp > 0) {
    t += DUEL_STEP_MS;
    const fatigue = t > FATIGUE_FROM ? 1 + (t - FATIGUE_FROM) / 5000 : 1;
    // Ciosy z tej samej chwili liczą się jednocześnie: kolejność stron w kroku losowa, a strona, która padła
    // w tym kroku, i tak oddaje swoje ciosy (bez leczenia). Wcześniej atakujący wygrywał 83% walk z identycznym rywalem.
    const [P, Q] = rng.next() < 0.5 ? [A, Bs] : [Bs, A];
    act(rng, P, Q, DUEL_STEP_MS, fatigue, rec);
    const q0 = Q.hp;
    if (q0 > 0 || P.hp > 0) {
      act(rng, Q, P, DUEL_STEP_MS, fatigue, rec, q0 <= 0);
      if (q0 <= 0) Q.hp = Math.min(Q.hp, q0);
    }
    if (t % DUEL_FRAME_MS === 0) frames.push([pct(A), pct(Bs)]);
  }
  const last: [number, number] = [pct(A), pct(Bs)];
  if (frames[frames.length - 1][0] !== last[0] || frames[frames.length - 1][1] !== last[1]) frames.push(last);
  // Koniec czasu albo obie strony padły w tym samym kroku: wygrywa ta, której zostało więcej zdrowia (przy równym obrońca).
  const win = Bs.hp <= 0 && A.hp > 0 ? true : A.hp <= 0 && Bs.hp > 0 ? false : A.hp / A.max > Bs.hp / Bs.max;
  return { win, ms: t, frames, crits: [A.crits, Bs.crits], skills: [A.casts, Bs.casts], ev };
}

/** Zmiana oceny (Elo). */
export function eloDelta(mine: number, theirs: number, win: boolean, k = 32): number {
  const exp = 1 / (1 + Math.pow(10, (theirs - mine) / 400));
  return Math.round(k * ((win ? 1 : 0) - exp));
}
