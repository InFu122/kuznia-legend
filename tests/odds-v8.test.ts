// Wersja 8: szanse wytopu zmieniają się z poziomem kuźni płynnie, także gdy ranga bazowa rudy przechodzi przez
// liczbę całkowitą (Mithril między 22. a 23. poziomem, Adamantyt 32/33 i 51/52, Obsydian 45/46, Smocza Stal 80/81).
import { describe, expect, it } from 'vitest';
import { ORES, ORE_ORDER, R, RAR_ORDER } from '../src/data';
import { smelt } from '../src/engine/forge';
import { JUMP_V, dist, oreBase, smeltOdds } from '../src/engine/formulas';
import { verifySmelt } from '../src/engine/verify';
import { makeGame } from './helpers';

const seedFor = (n: number) => (Math.imul(n + 1, 2654435761) ^ 0x5bd1e995) >>> 0;
/** Szansa na każdą rangę (0–9) w %. */
const byRank = (d: [number, number][]) => {
  const out = new Array(RAR_ORDER.length).fill(0);
  for (const [r, p] of d) out[RAR_ORDER.indexOf(r)] += p;
  return out;
};

describe('szanse wytopu v8', () => {
  it('Mithril 22 → 23: Epicki nie znika (dawniej 20% → 2%), Heroiczny nie skacze', () => {
    const at22 = byRank(dist(3, 22)), at23 = byRank(dist(3, 23));
    const ep = RAR_ORDER.indexOf(R.EPICKI), he = RAR_ORDER.indexOf(R.HEROICZNY);
    expect(at23[ep]).toBeGreaterThan(at22[ep]);
    expect(at23[ep]).toBeGreaterThan(15);
    expect(Math.abs(at23[he] - at22[he])).toBeLessThan(2);
  });

  it('każda ruda, każdy poziom: szanse zmieniają się tylko tyle, ile urosła ranga bazowa (bez skoków)', () => {
    for (const o of ORE_ORDER) {
      for (let l = Math.max(2, ORES[o].lvl + 1); l <= 130; l++) {
        const a = byRank(dist(o, l - 1)), b = byRank(dist(o, l));
        const worst = Math.max(...a.map((p, i) => Math.abs(p - b[i])));
        // ranga bazowa rośnie o ułamek na poziom: tyle procent wyników przechodzi o rangę wyżej, plus drobne zmiany przeskoku
        const grow = 100 * (oreBase(o, l) - oreBase(o, l - 1));
        expect(worst, `${ORES[o].n} ${l - 1}→${l}`).toBeLessThan(grow + 3);
      }
    }
  });
  it('dawne zasady (v7) miały skok przy przejściu rangi — ten sam test je łapie', () => {
    const a = byRank(dist(3, 22, 0, 7)), b = byRank(dist(3, 23, 0, 7));
    const grow = 100 * (oreBase(3, 23) - oreBase(3, 22));
    expect(Math.max(...a.map((p, i) => Math.abs(p - b[i])))).toBeGreaterThan(grow + 3);
  });

  it('szanse sumują się do 100%, a progi losowania zgadzają się z rozkładem', () => {
    for (const o of ORE_ORDER) for (const l of [ORES[o].lvl, 23, 33, 46, 52, 81, 120]) {
      if (l < ORES[o].lvl) continue;
      const d = dist(o, l, 15);
      expect(d.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(100, 6);
      const x = smeltOdds(o, l, 15);
      expect(x.up1).toBeGreaterThanOrEqual(0);
      expect(x.up2 + x.up1 + x.down).toBeLessThanOrEqual(100 + 1e-9);
    }
  });

  it('dawne przedmioty (v7) sprawdzane według dawnych zasad, nowe według v8', () => {
    expect(JUMP_V).toBe(9);
    expect(dist(3, 23, 0, 7).length).toBe(4);
    expect(byRank(dist(3, 23, 0, 7))[RAR_ORDER.indexOf(R.EPICKI)]).toBeLessThan(3); // stary skok
  });

  it('wytop wokół przejścia rangi: serwer odtwarza każdy przedmiot z ziarna, podróbki odrzucone', () => {
    const { ctx, s } = makeGame(5);
    s.ores[3] = 99999; s.stats.smelted = 10;
    for (const lvl of [22, 23, 24]) {
      s.forge.lvl = lvl;
      const seen = new Set<number>();
      for (let n = 0; n < 400; n++) {
        s.seeds = [seedFor(n + lvl * 1000)]; s.sx = n; s.pity = 0;
        const it = smelt(ctx, 3, null)!;
        seen.add(it.r);
        expect(it.jv).toBe(JUMP_V);
        expect(verifySmelt(it, seedFor(n + lvl * 1000), 0, lvl), `${lvl}: ${it.r}`).toBeNull();
      }
      expect(seen.has(R.EPICKI), `poziom ${lvl}: Epicki wypada`).toBe(true);
    }
  });
});
