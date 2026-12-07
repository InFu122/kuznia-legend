import { describe, expect, it } from 'vitest';
import { SET_FORGE_LVL, TECH, TECH_IDS } from '../src/data';
import { equip, smelt, startUpgrade } from '../src/engine/forge';
import { computeStats } from '../src/engine/stats';
import { techBlock, techCost, techMods, tickResearch, techMaxAll } from '../src/engine/tech';
import { upCost } from '../src/engine/formulas';
import { makeGame } from './helpers';

describe('technologie', () => {
  it('badanie pobiera Księgi i złoto, trwa określony czas i podnosi poziom', () => {
    const { g, ctx, s } = makeGame();
    s.forge.lvl = 3;
    expect(techBlock(s, 'w_ostrze')).toBe('books');
    const c = techCost('w_ostrze', 0);
    s.books = c.books; s.gold = c.gold;
    expect(g.research('w_ostrze')).toBe(true);
    expect(s.books).toBe(0);
    expect(s.gold).toBe(0);
    // Gdy trwa badanie, kolejne trafiają do kolejki — tu brakuje już Ksiąg.
    expect(techBlock(s, 'w_pancerz')).toBe('books');
    expect(tickResearch(ctx, c.ms - 1, true)).toEqual([]);
    expect(tickResearch(ctx, 1, true)).toEqual(['w_ostrze']);
    expect(s.tech.lv.w_ostrze).toBe(1);
    expect(techMods(s).dmgPct).toBe(TECH.w_ostrze.per);
  });

  it('technologie wymagają poziomu kuźni i mają limit poziomów', () => {
    const { s } = makeGame();
    s.books = 1e6; s.gold = 1e12;
    expect(techBlock(s, 'w_ostrze')).toBe('forge');
    s.forge.lvl = 30;
    s.tech.lv.w_ostrze = TECH.w_ostrze.max;
    expect(techBlock(s, 'w_ostrze')).toBe('tier'); // II stopień od 40. poziomu kuźni
    for (const id of TECH_IDS) if (id !== 'w_ostrze') expect(techBlock(s, id)).toBe(TECH[id].mastery ? 'branch' : TECH[id].req > 30 ? 'forge' : null);
    s.forge.lvl = 200;
    s.tech.lv.w_ostrze = techMaxAll('w_ostrze');
    expect(techBlock(s, 'w_ostrze')).toBe('max');
  });

  it('Ostrze i Pancerz podnoszą obrażenia i zdrowie', () => {
    const { ctx, s } = makeGame();
    equip(ctx, smelt(ctx, 1, null)!, true);
    const base = computeStats(s.eq, techMods(s));
    s.tech.lv.w_ostrze = 10; s.tech.lv.w_pancerz = 10;
    const up = computeStats(s.eq, techMods(s));
    expect(up.dmg / base.dmg).toBeCloseTo(1.3, 5);
    expect(up.hp / base.hp).toBeCloseTo(1.3, 5);
  });

  it('Cech kowali obniża koszt ulepszenia kuźni', () => {
    const { ctx, s } = makeGame();
    s.tech.lv.k_tanie = 10; // 10 × 2% (grudzień 2026: dawniej 5 × 4%)
    s.gold = 1000;
    startUpgrade(ctx);
    expect(s.gold).toBe(1000 - Math.round(upCost(2) * 0.8));
  });
});

describe('zestawy', () => {
  it('ruda unikalna daje część zestawu od 15. poziomu kuźni', () => {
    const { g, ctx, s } = makeGame();
    s.stats.smelted = 10;
    s.uniq.lowca = 1;
    s.uniqSel = 'lowca';
    s.ores[1] = 10;
    expect(smelt(ctx, 1, null)!.set).toBeNull();
    expect(s.uniq.lowca).toBe(1);
    s.forge.lvl = SET_FORGE_LVL;
    const it = smelt(ctx, 1, null)!;
    expect(it.set).toBe('lowca');
    expect(s.uniq.lowca).toBe(0);
    expect(smelt(ctx, 1, null)!.set).toBeNull();
    g.setUniq(null);
    expect(s.uniqSel).toBeNull();
  });

  it('przedmioty z rudy unikalnej trafiają w różne miejsca i nie dają już premii zestawu', () => {
    const { ctx, s } = makeGame(4);
    s.stats.smelted = 10;
    s.forge.lvl = SET_FORGE_LVL;
    s.ores[1] = 10;
    s.uniq.straz = 4;
    s.uniqSel = 'straz';
    const slots = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const it = smelt(ctx, 1, null)!;
      expect(it.set).toBe('straz');
      slots.add(it.slot);
      equip(ctx, it, true);
    }
    expect(slots.size).toBe(4);
    const st = computeStats(s.eq, techMods(s));
    const noSet = computeStats(Object.fromEntries(Object.entries(s.eq).map(([k, v]) => [k, { ...v!, set: null }])), techMods(s));
    expect(st.hp).toBeCloseTo(noSet.hp, 5);
    expect(st.dmg).toBeCloseTo(noSet.dmg, 5);
    expect(st.dodge).toBeCloseTo(noSet.dodge, 5);
  });
});

describe('gałąź Towarzysze', () => {
  it('Wylęgarnia skraca wykluwanie, Stajnia tanieje ulepszenia, Więź wzmacnia chowańca i wierzchowca', async () => {
    const { makeGame } = await import('./helpers');
    const { HATCH_MS, PETS_UNLOCK_LAND } = await import('../src/data');
    const { startHatch, upgradeCost } = await import('../src/engine/companions');
    const { allMods, mountBonus } = await import('../src/engine/mods');
    const { extraOf } = await import('../src/engine/stats');
    const { s, ctx } = makeGame(5);
    s.maxLand = PETS_UNLOCK_LAND; s.eggs[1] = 2;
    s.tech.lv.t_wylegarnia = 20; // grudzień 2026: 20 poziomów po 2,5% (dawniej 10 po 5%)
    expect(startHatch(ctx, 1)).toBe(true);
    expect(s.hatch!.total).toBe(HATCH_MS[1] * 0.5);
    const full = upgradeCost('pet', 'wilczek' as never, 10);
    s.tech.lv.t_stajnia = 10;
    expect(upgradeCost('pet', 'wilczek' as never, 10, s)).toBe(Math.round(full * 0.8));
    s.pets = { wilczek: { lvl: 5, stars: 1 } } as never; s.petSel = 'wilczek' as never;
    s.mounts = { kon: { lvl: 5, stars: 0 } } as never; s.mountSel = 'kon' as never;
    const atk0 = extraOf(s).pet!.atk, m0 = mountBonus(s).dmg;
    s.tech.lv.t_wiez = 20;
    expect(extraOf(s).pet!.atk).toBeCloseTo(atk0 * 1.2);
    expect(mountBonus(s).dmg).toBeGreaterThan(m0);
    expect(allMods(s).eggPct).toBe(0);
    s.tech.lv.t_hodowca = 20;
    expect(allMods(s).eggPct).toBe(100);
  });
});
