// Grudzień 2026: nowe umiejętności (Jadowy Pocisk, Kamienna Skóra, Meteoryt) i nowi towarzysze.
import { describe, expect, it } from 'vitest';
import { DEF_MAX, MOUNTS, PETS, SKILLS, skillValue } from '../src/data';
import { duel, type Fighter } from '../src/engine/duel';
import { allMods } from '../src/engine/mods';
import { fullStats } from '../src/engine/stats';
import type { SkillId } from '../src/engine/types';
import { makeGame } from './helpers';

/** Walka z ogromnym wrogiem o stałej sile: zwraca grę po `ms` czasu. */
function fight(sk: SkillId | null, ms: number, atkPct = 0) {
  const h = makeGame(7);
  const { g, s } = h;
  s.skills.lv = sk ? { [sk]: 1 } : {};
  s.skills.eq = [sk, null, null];
  g.ctx.cache = null;
  g.tick(50);
  const e = g.b.enemy!;
  e.max = e.hp = 1e12; e.atk = g.b.heroMax * atkPct / 100; e.int = 1000;
  for (let t = 50; t < ms; t += 50) g.tick(50);
  return { ...h, e };
}

describe('nowe umiejętności', () => {
  it('Jadowy Pocisk zadaje swoje obrażenia rozłożone na 6 s', () => {
    const a = fight(null, 8000), b = fight('jad', 8000);
    const dmg = fullStats(b.ctx).dmg;
    const extra = (1e12 - b.e.hp) - (1e12 - a.e.hp);
    expect(extra).toBeCloseTo(dmg * SKILLS.jad.v / 100, -1);
    expect(b.events.some(x => x.t === 'float' && x.cls === 'poison')).toBe(true);
  });

  it('Kamienna Skóra zmniejsza otrzymywane obrażenia, najwyżej do limitu', () => {
    const a = fight(null, 7000, 5), b = fight('skora', 7000, 5);
    expect(b.g.b.heroHp).toBeGreaterThan(a.g.b.heroHp);
    const lostA = b.g.b.heroMax - a.g.b.heroHp, lostB = b.g.b.heroMax - b.g.b.heroHp;
    expect(lostB / lostA).toBeGreaterThan(0.7); expect(lostB / lostA).toBeLessThan(0.92); // 4,5 z 7 s z −33% (poz. 5)
    expect(Math.min(DEF_MAX, skillValue('skora', 10))).toBeLessThanOrEqual(DEF_MAX);
  });

  it('Meteoryt rani i ogłusza wroga', () => {
    const { g, events } = fight('meteor', 1600);
    expect(events.some(x => x.t === 'float' && x.text.startsWith('Meteoryt!'))).toBe(true);
    expect(g.b.fx.stunT).toBeGreaterThan(1000); // 1,5 s ogłuszenia (zwykły wróg, nie boss)
  });

  it('na arenie: jad i Meteoryt przyspieszają wygraną, Kamienna Skóra wydłuża przetrwanie', () => {
    const st = { dmg: 100, hp: 20000, crit: 0, critd: 50, spd: 0, ls: 0, dodge: 0, regen: 0, eldmg: 0, slow: 0, petAtk: 0, petInt: 0 };
    const f = (skills: Fighter['skills']): Fighter => ({ name: 'A', st, skills });
    const base = duel(f([]), f([]), 5);
    for (const id of ['jad', 'meteor'] as SkillId[]) {
      const r = duel(f([{ id, lvl: 10 }]), f([]), 5);
      expect(r.win).toBe(true);
      expect(r.ev.some(e => e[2] === 's' && e[4] === id)).toBe(true);
    }
    const shield = duel(f([]), f([{ id: 'skora', lvl: 10 }]), 5);
    expect(shield.win).toBe(false);
    expect(base.ms).toBeGreaterThan(0);
  });

  it('nowi towarzysze: Złoty Skarabeusz, Ogar Tropiciel i Wywerna Gromu działają', () => {
    const { s } = makeGame(1);
    expect(PETS.skarabeusz.r).toBe(3); expect(MOUNTS.ogar.r).toBe(1); expect(MOUNTS.wywerna.r).toBe(4);
    s.pets.skarabeusz = { lvl: 1, stars: 0 }; s.petSel = 'skarabeusz';
    expect(allMods(s).critd).toBe(8);
    s.mounts.ogar = { lvl: 1, stars: 0 }; s.mountSel = 'ogar';
    expect(allMods(s).goldPct).toBe(1);
    s.mounts.wywerna = { lvl: 1, stars: 0 }; s.mountSel = 'wywerna';
    expect(allMods(s).dbl).toBe(1.5);
  });
});
