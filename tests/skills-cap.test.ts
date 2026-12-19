import { describe, expect, it } from 'vitest';
import { B, SKILL_START_MS } from '../src/data';
import { spawnBoss } from '../src/engine/combat';
import { duel, fighterStats, PVP_HP, type Fighter } from '../src/engine/duel';
import { equip, smelt } from '../src/engine/forge';
import { fullStats } from '../src/engine/stats';
import type { SkillId } from '../src/engine/types';
import { makeGame } from './helpers';

/** Bohater z kompletem przedmiotów i legendarnymi umiejętnościami na 10. poziomie. */
function legend(seed = 4) {
  const h = makeGame(seed);
  const { ctx, s } = h;
  s.forge.lvl = 40; s.ores[4] = 300; s.stats.smelted = 10;
  for (let i = 0; i < 300 && Object.keys(s.eq).length < 8; i++) equip(ctx, smelt(ctx, 4, null)!, true);
  s.skills.lv = { oddech: 10, meteor: 10, kula: 10 };
  s.skills.eq = ['oddech', 'meteor', 'kula'];
  ctx.cache = null;
  return h;
}

describe('limit trafienia umiejętności i pojedynek bez przewagi atakującego', () => {
  it('umiejętności ruszają po kolei: 1,5 s, 3 s, 4,5 s', () => {
    const { g } = makeGame();
    expect(g.b.fx.cd).toEqual(SKILL_START_MS);
  });

  it('jedno trafienie umiejętności zabiera bossowi najwyżej 20% zdrowia', () => {
    const { g, ctx, events } = legend();
    spawnBoss(ctx);
    const boss = g.b.enemy!;
    boss.max *= 0.5; boss.hp = boss.max; // słaby boss: bez limitu legendarna położyłaby go od razu
    expect(boss.cap).toBe(B.BOSS_SKILL_CAP);
    g.b.fx.cd = [0, 0, 0];
    const before = boss.hp;
    g.tick(16);
    const hits = events.filter(e => e.t === 'float' && /^(Oddech Smoka|Meteoryt|Ognista Kula)!/.test((e as { text: string }).text)).length;
    expect(hits).toBe(3);
    expect(before - boss.hp).toBeLessThanOrEqual(boss.max * B.BOSS_SKILL_CAP * 3 + fullStats(ctx).dmg * 3);
    expect(boss.hp).toBeGreaterThan(0);
  });

  it('pojedynek: legendarne nie kończą walki po 1,5 s, a z identycznym rywalem atakujący wygrywa ok. połowę walk', () => {
    const { ctx } = legend();
    const st = fighterStats(fullStats(ctx));
    const F = (skills: [SkillId, number][]): Fighter => ({ name: 'x', st, skills: skills.map(([id, lvl]) => ({ id, lvl })) });
    const leg = F([['oddech', 10], ['meteor', 10], ['kula', 10]]);
    let wins = 0, short = 0, maxHit = 0;
    const N = 200;
    for (let i = 0; i < N; i++) {
      const r = duel(leg, leg, 500 + i);
      if (r.win) wins++;
      if (r.ms <= 3000) short++;
      for (const e of r.ev) if (e[2] === 's') maxHit = Math.max(maxHit, e[3]);
    }
    expect(short).toBe(0);
    expect(wins / N).toBeGreaterThan(0.35);
    expect(wins / N).toBeLessThan(0.65);
    expect(maxHit).toBeLessThanOrEqual(Math.ceil(st.hp * PVP_HP * B.PVP_SKILL_CAP));
  });
});
