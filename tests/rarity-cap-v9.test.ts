// Wersja 9 (grudzień 2026): sufit rzadkości zależny od poziomu kuźni. Wcześniejsze rzadkości zostają z graczem dłużej:
// Heroiczny od 20. poziomu kuźni (dawniej przeskok o 2 dawał go przy 12.), Legendarny od 32. (dawniej 23.) itd.
import { describe, expect, it } from 'vitest';
import { FORGE_UNLOCKS, ORES, ORE_ORDER, RAR, RARITY_CAP, R, rAt, rRank } from '../src/data';
import { smelt } from '../src/engine/forge';
import { JUMP_V, dist, jumpTop, maxJump, nextRarityCap, oreNominal, rarityCap, rarityCapAt, smeltOdds } from '../src/engine/formulas';
import { verifySmelt } from '../src/engine/verify';
import { makeGame } from './helpers';

const seedFor = (n: number) => (Math.imul(n + 7, 2654435761) ^ 0x2545f491) >>> 0;

describe('sufit rzadkości (zasady v9)', () => {
  it('tabela: progi rosną, rangi rosną o 1, ostatnia to Boski', () => {
    expect(JUMP_V).toBe(9);
    for (let i = 1; i < RARITY_CAP.length; i++) {
      expect(RARITY_CAP[i][0]).toBeGreaterThan(RARITY_CAP[i - 1][0]);
      expect(RARITY_CAP[i][1]).toBe(RARITY_CAP[i - 1][1] + 1);
    }
    expect(rAt(RARITY_CAP[RARITY_CAP.length - 1][1])).toBe(R.BOSKI);
    expect(rAt(rarityCapAt(19))).toBe(R.EPICKI);
    expect(rAt(rarityCapAt(20))).toBe(R.HEROICZNY);
    expect(rAt(rarityCapAt(31))).toBe(R.HEROICZNY);
    expect(rAt(rarityCapAt(32))).toBe(R.LEGENDARNY);
    expect(nextRarityCap(25)).toEqual([32, 6]);
    expect(nextRarityCap(81)).toBeNull();
  });

  it('każda ruda, każdy poziom: sufit co najmniej o 1 nad wynikiem bez przeskoku (przeskok nigdy nie znika)', () => {
    for (const o of ORE_ORDER) {
      if (maxJump(o) === 0) continue;
      for (let l = ORES[o].lvl; l <= 200; l++) {
        // tabela sama to zapewnia — zabezpieczenie w rarityCap nie jest potrzebne przy obecnych rudach
        expect(oreNominal(o, l) + 1, `${ORES[o].n} ${l}`).toBeLessThanOrEqual(Math.max(rarityCapAt(l), 9));
        if (oreNominal(o, l) < 9) expect(jumpTop(o, l), `${ORES[o].n} ${l}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('szanse: nic ponad sufit, łączna szansa przeskoku taka jak w v8', () => {
    for (const o of ORE_ORDER) {
      for (let l = ORES[o].lvl; l <= 200; l += 3) {
        const top = rarityCap(o, l);
        for (const [r, p] of dist(o, l)) if (p > 0) expect(rRank(r), `${ORES[o].n} ${l}: ${RAR[r].n}`).toBeLessThanOrEqual(top);
        const a = smeltOdds(o, l, 0, 8), b = smeltOdds(o, l);
        expect(b.up1 + b.up2).toBeCloseTo(a.up1 + a.up2, 9);
        expect(b.down).toBeCloseTo(a.down, 9);
      }
    }
  });

  it('Mithril na 12. poziomie: najwyżej Epicki (dawniej przeskok o 2 dawał Heroiczny); od 20. — Heroiczny', () => {
    const at = (l: number) => dist(3, l).filter(([, p]) => p > 0).map(([r]) => r);
    expect(at(12)).not.toContain(R.HEROICZNY);
    expect(at(19)).not.toContain(R.HEROICZNY);
    expect(at(20)).toContain(R.HEROICZNY);
    // Adamantyt na 25. poziomie: bez Legendarnego, od 32. — jest
    expect(dist(4, 25).map(([r]) => r)).not.toContain(R.LEGENDARNY);
    expect(dist(4, 32).filter(([, p]) => p > 0).map(([r]) => r)).toContain(R.LEGENDARNY);
  });

  it('wytop z ziarna: przedmioty v9 nie przekraczają sufitu, serwer je odtwarza, podróbki ponad sufit odrzuca', () => {
    const { ctx, s } = makeGame(9);
    s.ores[3] = 99999; s.ores[4] = 99999; s.stats.smelted = 10;
    for (const [ore, lvl] of [[3, 12], [3, 19], [3, 20], [4, 25], [4, 31], [4, 32]] as const) {
      s.forge.lvl = lvl;
      let jumps = 0;
      for (let n = 0; n < 300; n++) {
        s.seeds = [seedFor(n + lvl * 1000)]; s.sx = n; s.pity = 0;
        const it = smelt(ctx, ore, null)!;
        expect(it.jv).toBe(9);
        expect(rRank(it.r), `${ORES[ore].n} ${lvl}`).toBeLessThanOrEqual(rarityCap(ore, lvl));
        expect(verifySmelt(it, seedFor(n + lvl * 1000), 0, lvl), `${lvl}: ${RAR[it.r].n}`).toBeNull();
        if (it.jump > 0) jumps++;
        // podróbka: przeskok o 2 ponad sufit (dawny wynik v8) — odrzucona
        if (it.jump === 1 && oreNominal(ore, lvl) + 2 > rarityCap(ore, lvl)) {
          const fake = { ...it, jump: 2, r: rAt(oreNominal(ore, lvl) + 2) };
          expect(verifySmelt(fake, seedFor(n + lvl * 1000), 0, lvl)).not.toBeNull();
        }
      }
      expect(jumps, `${ORES[ore].n} ${lvl}: przeskoki dalej wypadają`).toBeGreaterThan(10);
    }
  });

  it('auto-wytop: cele tylko do sufitu', () => {
    const { g, s } = makeGame(3);
    s.forge.lvl = 25; s.oreSel = 4;
    expect(g.autoTargets().map(r => rRank(r)).every(k => k <= rarityCap(4, 25))).toBe(true);
    expect(g.autoTargets()).toContain(R.HEROICZNY);
    expect(g.autoTargets()).not.toContain(R.LEGENDARNY);
  });

  it('każdy próg sufitu jest opisany w tym, co odblokowuje poziom kuźni', () => {
    for (const [l, k] of RARITY_CAP.slice(1)) {
      const n = RAR[rAt(k)].n; // np. „Legendarny” → „przedmioty Legendarne”
      expect(FORGE_UNLOCKS[l], `${l}. poziom`).toContain(n.slice(0, -2));
    }
  });
});
