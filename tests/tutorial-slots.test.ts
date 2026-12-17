// Samouczek (grudzień 2026): kolejne wytopy trafiają w puste miejsca na sprzęt, żeby nowy gracz w kilku wytopach
// miał komplet. Tester kuł długo i nie mógł trafić jednego przedmiotu. Serwer przyjmuje takie miejsce (znacznik `ts`),
// ale tylko na niskim poziomie kuźni.
import { describe, expect, it } from 'vitest';
import { B, SLOT_ORDER, TUTORIAL } from '../src/data';
import { equip, smelt, tutSlots } from '../src/engine/forge';
import { verifySmelt } from '../src/engine/verify';
import { makeGame } from './helpers';

const seedFor = (n: number) => (Math.imul(n + 11, 2654435761) ^ 0x5bd1e995) >>> 0;

describe('samouczek: wytop w puste miejsca', () => {
  it('8 wytopów = komplet ekwipunku bez powtórek, każdy przedmiot przechodzi sprawdzenie serwera', () => {
    for (let run = 0; run < 40; run++) {
      const { ctx, s } = makeGame(run + 1, undefined, { tutorial: true });
      s.ores[0] = 50;
      const slots = new Set<string>();
      for (let n = 0; n < SLOT_ORDER.length; n++) {
        const seed = seedFor(run * 100 + n);
        s.seeds = [seed]; s.sx = n;
        const it = smelt(ctx, 0, null)!;
        expect(slots.has(it.slot), `powtórka ${it.slot} w wytopie ${n + 1}`).toBe(false);
        slots.add(it.slot);
        expect(it.ts).toBe(n === 0 ? undefined : 1); // pierwszy wytop to zawsze broń (bez znacznika)
        expect(verifySmelt(it, seed, 0, s.forge.lvl), `${it.slot}`).toBeNull();
        equip(ctx, it, true);
      }
      expect(slots.size).toBe(SLOT_ORDER.length);
      expect(tutSlots(s)).toEqual([]); // komplet: dalej zwykłe losowanie
    }
  });

  it('po samouczku i na wyższej kuźni zwykłe losowanie miejsca (bez znacznika)', () => {
    const { ctx, s } = makeGame(5, undefined, { tutorial: true });
    s.ores[0] = 50; s.stats.smelted = 3;
    s.forge.lvl = B.TUT_SLOT_FLVL + 1;
    expect(tutSlots(s)).toEqual([]);
    s.forge.lvl = 2; s.tut = TUTORIAL.length;
    expect(tutSlots(s)).toEqual([]);
    s.seeds = [seedFor(1)]; s.sx = 0;
    expect(smelt(ctx, 0, null)!.ts).toBeUndefined();
  });

  it('serwer: znacznik samouczka ponad dozwolonym poziomem kuźni albo z rudą unikalną jest odrzucany', () => {
    const { ctx, s } = makeGame(7, undefined, { tutorial: true });
    s.ores[0] = 50; s.stats.smelted = 1;
    const seed = seedFor(3);
    s.seeds = [seed]; s.sx = 0;
    const it = smelt(ctx, 0, null)!;
    expect(it.ts).toBe(1);
    expect(verifySmelt(it, seed, 0, 30)).toBeNull();
    expect(verifySmelt({ ...it, flvl: B.TUT_SLOT_FLVL + 1 }, seed, 0, 30)).not.toBeNull();
    expect(verifySmelt({ ...it, ts: 2 as unknown as 1 }, seed, 0, 30)).not.toBeNull();
  });
});
