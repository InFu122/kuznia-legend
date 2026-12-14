// Sklep za Kamienie: jaja i siodła raz na dzień albo tydzień, odblokowanie od krainy, bez pętli z kopiami.
import { describe, expect, it } from 'vitest';
import { DUPE_STONES, MOUNTS, STONE_SHOP, STONE_SHOP_IDS } from '../src/data';
import { stoneShopBlock } from '../src/engine/companions';
import { makeGame } from './helpers';

const DAY = 86400000;

function rich(land = 12) {
  const x = makeGame(3);
  x.s.maxLand = land;
  while (x.s.cleared.length <= land) x.s.cleared.push(false);
  for (let i = 0; i < land; i++) x.s.cleared[i] = true;
  x.s.stones = 100000;
  return x;
}

describe('sklep za Kamienie', () => {
  it('jajo trafia do jaj, Kamienie schodzą, drugi zakup tego dnia zablokowany', () => {
    const { g, s } = rich();
    expect(g.buyStone('jajo2')).toEqual({});
    expect(s.eggs[2]).toBe(1);
    expect(s.stones).toBe(100000 - STONE_SHOP.jajo2.cost);
    expect(g.buyStone('jajo2')).toBeNull();
    expect(stoneShopBlock(s, 'jajo2', g.ctx.now())).toBe('dziś kupione');
  });

  it('towar dzienny wraca następnego dnia, tygodniowy dopiero w nowym tygodniu', () => {
    const { g, advance } = rich();
    g.buyStone('jajo2');
    g.buyStone('jajo3');
    advance(DAY);
    expect(g.buyStone('jajo2')).not.toBeNull();
    expect(g.buyStone('jajo3')).toBeNull();
    advance(7 * DAY);
    expect(g.buyStone('jajo3')).not.toBeNull();
  });

  it('zwykłe Siodło do zapasu, Legendarne siodło od razu losuje Legendarnego wierzchowca', () => {
    const { g, s } = rich();
    expect(g.buyStone('siodlo')).toEqual({});
    expect(s.saddles).toBe(1);
    const r = g.buyStone('siodlo4');
    expect(r?.draw).toBeTruthy();
    expect(MOUNTS[r!.draw!.id].r).toBe(4);
    const e = g.buyStone('siodlo3');
    expect(MOUNTS[e!.draw!.id].r).toBeGreaterThanOrEqual(3);
  });

  it('bez odblokowania i bez Kamieni nie da się kupić', () => {
    const { g, s } = rich(5);
    expect(stoneShopBlock(s, 'jajo4', g.ctx.now())).toBe('jeszcze niedostępne');
    expect(stoneShopBlock(s, 'siodlo', g.ctx.now())).toBe('jeszcze niedostępne');
    s.stones = 10;
    expect(g.buyStone('jajo2')).toBeNull();
    expect(s.eggs[2]).toBe(0);
  });

  it('każda cena wyraźnie wyżej niż Kamienie z kopii (kupowanie i odzyskiwanie się nie opłaca)', () => {
    for (const id of STONE_SHOP_IDS) {
      const it = STONE_SHOP[id];
      // jajo daje dokładnie swoją rzadkość, siodło może dać nawet Legendarnego
      const back = it.kind === 'pet' ? DUPE_STONES[it.r]! : DUPE_STONES[DUPE_STONES.length - 1]!;
      expect(it.cost).toBeGreaterThan(back);
    }
  });
});
