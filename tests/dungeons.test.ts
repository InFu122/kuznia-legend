import { describe, expect, it } from 'vitest';
import { SKILL_START_MS, B, DUNGEONS, DUNG_ORDER } from '../src/data';
import { equip, smelt } from '../src/engine/forge';
import type { DungId } from '../src/engine/types';
import { dungUnlockText, elemChoiceDay, elementOfDay, lezaStage, sztolniaOre } from '../src/engine/dungeon';
import { makeGame, simulate } from './helpers';

/** Bohater z bardzo mocnym ekwipunkiem (do testów nagród, nie balansu). */
function strongGame(seed = 2) {
  const h = makeGame(seed);
  const { ctx, s } = h;
  s.forge.lvl = 30; s.ores[4] = 200; s.stats.smelted = 10;
  for (let i = 0; i < 200 && Object.keys(s.eq).length < 8; i++) equip(ctx, smelt(ctx, 4, null)!, true); // wszystkie 8 slotów
  s.cleared = s.cleared.map((_, i) => i < 5); // lochy otwierają się po kolei (Sztolnia — 3. boss, Leża — 5. boss)
  s.maxLand = 2;
  return h;
}

describe('lochy', () => {
  it('na starcie żaden loch nie jest dostępny', () => {
    const { g } = makeGame();
    for (const id of DUNG_ORDER) {
      expect(g.dungUnlocked(id)).toBe(false);
      expect(g.startDung(id)).toBe(false);
    }
  });

  it('klucze zużywają się i wracają następnego dnia', () => {
    const { g, s, advance } = strongGame();
    for (let i = 0; i < DUNGEONS.skarbiec.keys; i++) {
      expect(g.startDung('skarbiec')).toBe(true);
      g.dungExit();
    }
    expect(g.startDung('skarbiec')).toBe(false);
    advance(24 * 3600 * 1000);
    expect(g.dungKeys('skarbiec')).toBe(DUNGEONS.skarbiec.keys);
    expect(s.dungeons.skarbiec.keys).toBe(DUNGEONS.skarbiec.keys);
  });

  it('Skarbiec trwa 30 sekund i daje złoto', () => {
    const { g, s, events } = strongGame();
    const gold = s.gold;
    g.startDung('skarbiec');
    simulate(g, B.SKARBIEC_MS + 2000);
    expect(g.b.mode).toBe('camp');
    expect(s.gold).toBeGreaterThan(gold);
    const end = events.find(e => e.t === 'modal' && e.m.kind === 'dungEnd');
    expect(end).toBeTruthy();
  });

  it('Sztolnia zatrzymuje się na wyborze co 5 pięter, a wyjście oddaje cały łup', () => {
    const { g, s, events } = strongGame();
    const tier = g.dungTier();
    const before = s.ores[tier];
    g.startDung('sztolnia');
    simulate(g, 60000);
    const choice = events.find(e => e.t === 'modal' && e.m.kind === 'dungChoice');
    expect(choice).toBeTruthy();
    expect(g.b.dung?.floor).toBe(B.DUNGEON_CHECKPOINT);
    const loot = g.b.dung!.loot.ores![tier]!;
    g.dungExit();
    expect(s.ores[tier]).toBe(before + loot);
  });

  it('Sztolnia: każde piętro daje rudę (1 + połowa numeru piętra w górę)', () => {
    const { g, s } = strongGame();
    const tier = g.dungTier();
    g.startDung('sztolnia');
    simulate(g, 60000);
    expect(g.b.dung?.floor).toBe(B.DUNGEON_CHECKPOINT);
    expect(g.b.dung!.loot.ores![tier]).toBe(2 + 2 + 3 + 3 + 4);
    g.dungExit();
    expect(s.ores[tier]).toBeGreaterThanOrEqual(14);
  });

  it('wejście do lochu i walka z bossem zaczynają umiejętności od zera', () => {
    const { g } = strongGame();
    g.b.fx.cd = g.b.fx.cd.map(() => 20000);
    g.b.fx.dmgT = 3000; g.b.fx.dmgV = 25;
    g.startDung('sztolnia');
    expect(g.b.fx.cd).toEqual(SKILL_START_MS); // po kolei: 1,5 s, 3 s, 4,5 s
    expect(g.b.fx.dmgT).toBe(0);
  });

  it('Leża: dawni bossowie najwyżej 3 etapy ponad swoją krainę, ostatni jak dotąd', () => {
    const { s } = strongGame();
    s.bestG = 80;
    expect(lezaStage(s, 1)).toBe(22); // Wilkołak Alfa: 1. kraina
    expect(lezaStage(s, 7)).toBe(79); // ostatni pokonany: koniec jego krainy
    s.bestG = 84;
    expect(lezaStage(s, 7)).toBe(82); // front minus 2, ale najwyżej 3 etapy ponad jego krainę
    s.bestG = 40;
    expect(lezaStage(s, 3)).toBe(39); // nie łatwiej niż koniec jego krainy
  });

  it('Ołtarze: w niedzielę żywioł do wyboru, w inne dni żywioł dnia', () => {
    const { g, s, ctx, advance } = strongGame();
    const toDay = (wd: number) => { // południe najbliższego dnia tygodnia `wd` (0 — niedziela)
      const d = new Date(ctx.now());
      const add = ((wd - d.getDay() + 7) % 7) || 7;
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + add, 12).getTime();
      advance(t - ctx.now());
    };
    toDay(0);
    expect(elemChoiceDay(ctx.now())).toBe(true);
    s.dungeons.oltarze.keys = 2;
    expect(g.startDung('oltarze', -1, 'cien')).toBe(true);
    expect(g.b.dung?.el).toBe('cien');
    g.dungExit();
    toDay(1);
    expect(elemChoiceDay(ctx.now())).toBe(false);
    s.dungeons.oltarze.keys = 2;
    g.startDung('oltarze', -1, 'cien');
    expect(g.b.dung?.el).toBe(elementOfDay(ctx.now()));
  });

  it('Sztolnia: ruda z piętra rośnie z głębokością', () => {
    expect([1, 5, 10, 20].map(sztolniaOre)).toEqual([2, 4, 6, 11]);
  });

  it('Wieża Wyzwań nie ma limitu kluczy i zapamiętuje najwyższe piętro', () => {
    const { g, s } = strongGame();
    s.forge.lvl = 30;
    expect(g.dungKeys('wieza')).toBe(Number.POSITIVE_INFINITY);
    g.startDung('wieza');
    simulate(g, 90000);
    expect(s.dungeons.wieza.best).toBeGreaterThan(5);
    g.dungExit();
    expect(s.books).toBeGreaterThan(0);
    g.startDung('wieza');
    expect(g.b.dung?.floor).toBe(s.dungeons.wieza.best + 1);
  });

  it('Leża Bossów dają rudę unikalną zestawu pokonanego bossa', () => {
    const { g, s } = strongGame();
    expect(g.startDung('leza', 0)).toBe(false); // boss 1. krainy nie ma rudy unikalnej
    expect(g.startDung('leza', 1)).toBe(true);
    simulate(g, 60000);
    expect(g.b.mode).toBe('camp');
    expect(s.uniq.lowca).toBeGreaterThanOrEqual(2);
  });

  it('porażka w Sztolni zabiera połowę łupu', () => {
    const { g, ctx, s } = makeGame();
    s.cleared[0] = s.cleared[1] = s.cleared[2] = true;
    s.maxLand = 2;
    s.bestG = 60; // słaby bohater w trudnej sztolni
    const tier = g.dungTier();
    const before = s.ores[tier];
    g.startDung('sztolnia');
    g.b.dung!.loot.ores = { [tier]: 9 };
    // Do końca wyprawy (bez dalszej walki w krainie, która też daje rudę).
    for (let i = 0; i < 600 && ctx.b.mode === 'dung'; i++) g.tick(50);
    expect(ctx.b.mode).toBe('camp');
    expect(s.ores[tier]).toBe(before + 4);
  });

  it('każdy loch ma opis', () => {
    for (const id of DUNG_ORDER as DungId[]) expect(DUNGEONS[id].how.length).toBeGreaterThan(10);
  });
});

describe('lochy otwierają się po kolei', () => {
  it('harmonogram: bossowie krain i poziom kuźni', () => {
    const { g, s } = makeGame();
    const open = () => DUNG_ORDER.filter(id => g.dungUnlocked(id));
    s.cleared[0] = true; s.maxLand = 1;
    expect(open()).toEqual(['skarbiec']);
    s.cleared[1] = true; s.maxLand = 2;
    expect(open()).toEqual(['skarbiec', 'sezon']);
    s.cleared[2] = true; s.maxLand = 3; s.forge.lvl = 6;
    expect(open()).toEqual(['skarbiec', 'sezon', 'sztolnia', 'wieza']);
    s.cleared[3] = true; s.cleared[4] = true; s.maxLand = 5; s.forge.lvl = 10;
    expect(open()).toEqual(['skarbiec', 'sezon', 'sztolnia', 'wieza', 'oltarze', 'leza']);
    for (let i = 5; i < 10; i++) s.cleared[i] = true;
    expect(open()).toContain('zbrojownia');
    expect(open()).not.toContain('krypta');
  });

  it('loch, w którym gracz już był, zostaje otwarty; opis warunku', () => {
    const { g, s } = makeGame();
    s.dungeons.labirynt.best = 4;
    expect(g.dungUnlocked('labirynt')).toBe(true);
    expect(dungUnlockText('sztolnia')).toContain('3. kraina');
    expect(dungUnlockText('wieza')).toBe('od 6. poziomu kuźni');
  });
});
