// Grudzień 2026, etap 2: nowe umiejętności (Rzut Sieci, Podwójne Cięcie, Znak Łowcy), połączenia efektów i prezent Zwojów.
import { describe, expect, it } from 'vitest';
import { SKILLS, SKILL_GIFT, SKILLS_UNLOCK_G, skillSub, skillValue } from '../src/data';
import { duel, type Fighter } from '../src/engine/duel';
import { newState, migrate } from '../src/engine/state';
import { oneTimeGifts } from '../src/engine/companions';
import { fullStats } from '../src/engine/stats';
import type { SkillId } from '../src/engine/types';
import { makeGame } from './helpers';

/** Walka z ogromnym wrogiem o stałej sile: zwraca grę po `ms` czasu. */
function fight(sk: SkillId[], ms: number, atkPct = 0) {
  const h = makeGame(7);
  const { g, s } = h;
  s.skills.lv = Object.fromEntries(sk.map(id => [id, 1]));
  s.skills.eq = [...sk, null, null, null].slice(0, 3);
  g.ctx.cache = null;
  g.tick(50);
  const e = g.b.enemy!;
  e.max = e.hp = 1e12; e.atk = g.b.heroMax * atkPct / 100; e.int = 1000;
  for (let t = 50; t < ms; t += 50) g.tick(50);
  return { ...h, e };
}
const lost = (r: ReturnType<typeof fight>) => 1e12 - r.e.hp;

const st = { dmg: 100, hp: 20000, crit: 0, critd: 50, spd: 0, ls: 0, dodge: 0, regen: 0, eldmg: 0, slow: 0, petAtk: 0, petInt: 0 };
const F = (skills: Fighter['skills']): Fighter => ({ name: 'A', st, skills });

describe('umiejętności, etap 2', () => {
  it('każda rzadkość ma po trzy umiejętności, a legendarne nie biją kilka razy mocniej od zwykłych', () => {
    for (let r = 0; r <= 4; r++) expect(Object.values(SKILLS).filter(S => S.r === r).length).toBe(3);
    const perSec = (id: SkillId) => (SKILLS[id].v + (SKILLS[id].burn ?? 0)) / (SKILLS[id].cd / 1000);
    expect(perSec('oddech') / perSec('deszcz')).toBeLessThan(2);
    for (const S of Object.values(SKILLS)) expect(S.cd).toBeLessThanOrEqual(10000); // każda wchodzi kilka razy w walce
  });

  it('Podwójne Cięcie zadaje dwa ciosy', () => {
    const a = fight([], 2000), b = fight(['ciecie'], 2000);
    const dmg = fullStats(b.ctx).dmg;
    expect(lost(b) - lost(a)).toBeGreaterThanOrEqual(dmg * 2 * SKILLS.ciecie.v / 100 * 0.99);
  });

  it('Znak Łowcy zwiększa obrażenia od bohatera i innych umiejętności', () => {
    const a = fight(['deszcz'], 6000), b = fight(['znak', 'deszcz'], 6000);
    expect(lost(b)).toBeGreaterThan(lost(a) * 1.15);
  });

  it('Rzut Sieci spowalnia ataki wroga', () => {
    const a = fight([], 6000, 2), b = fight(['siec'], 6000, 2);
    expect(b.g.b.heroHp).toBeGreaterThan(a.g.b.heroHp);
  });

  it('Oddech Smoka podpala, a podpalenie rośnie z poziomem', () => {
    const b = fight(['oddech'], 6000);
    expect(b.events.some(x => x.t === 'float' && x.cls === 'poison')).toBe(true);
    expect(skillSub(SKILLS.oddech.burn!, 10)).toBeGreaterThan(SKILLS.oddech.burn!);
    expect(skillValue('oddech', 10)).toBeCloseTo(SKILLS.oddech.v * 1.72, 0);
  });

  it('na Arenie każda nowa umiejętność pomaga, a Znak i Sieć działają na rywala', () => {
    const base = duel(F([{ id: 'deszcz', lvl: 5 }]), F([{ id: 'deszcz', lvl: 5 }]), 3);
    expect(base.ms).toBeGreaterThan(3000);
    for (const id of ['siec', 'ciecie', 'znak'] as SkillId[]) {
      let w = 0;
      for (let i = 0; i < 20; i++) {
        const sw = i % 2 === 1;
        const r = sw ? duel(F([]), F([{ id, lvl: 5 }]), 50 + i) : duel(F([{ id, lvl: 5 }]), F([]), 50 + i);
        if (r.win !== sw) w++;
      }
      expect(w).toBeGreaterThan(14);
    }
  });

  it('prezent: 3 Zwoje raz, tylko dla gracza z odblokowanymi umiejętnościami', () => {
    const now = Date.parse('2026-12-20T12:00:00Z');
    const fresh = newState(now);
    expect(oneTimeGifts(fresh)).toBe(0); // nowa gra: prezent już „odebrany”
    const old = JSON.parse(JSON.stringify(fresh)); delete old.gifts; old.bestG = SKILLS_UNLOCK_G + 3; old.scrolls = 2;
    const s = migrate(old, now);
    expect(oneTimeGifts(s)).toBe(SKILL_GIFT.scrolls);
    expect(s.scrolls).toBe(2 + SKILL_GIFT.scrolls);
    expect(oneTimeGifts(migrate(JSON.parse(JSON.stringify(s)), now))).toBe(0); // drugi raz nic
    const early = JSON.parse(JSON.stringify(fresh)); delete early.gifts; early.bestG = 0;
    const e = migrate(early, now);
    expect(oneTimeGifts(e)).toBe(0);
    expect(e.gifts).toContain(SKILL_GIFT.id);
  });
});
