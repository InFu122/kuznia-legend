import { describe, expect, it } from 'vitest';
import { DAILY_BOOKS, DAILY_COUNT, EQUIP_MISSION_MAX_FORGE, FREE_SPEEDUP, SKILLS, TECH_UNLOCK_FORGE, TUTORIAL, WEEKLY_BOOKS, WEEKLY_COUNT } from '../src/data';
import { smelt } from '../src/engine/forge';
import { upTime } from '../src/engine/formulas';
import { bestOre, speedupCost, speedupFree } from '../src/engine/shop';
import { canClaimLogin, chestReady, claimChest, claimLogin, claimMission, claimWeekChest, ensureMissions, loginReward, missionReward, track, weekChestReady } from '../src/engine/missions';
import { dungKeys } from '../src/engine/dungeon';
import { gearHint, tutView } from '../src/engine/tutorial';
import { makeGame, simulate } from './helpers';

describe('misje', () => {
  it('codziennie 5 misji (zawsze z wytopem), co tydzień 4; nowy dzień losuje nowe', () => {
    const { ctx, s, advance } = makeGame();
    ensureMissions(ctx);
    expect(s.missions.daily.length).toBe(DAILY_COUNT);
    expect(s.missions.daily[0].kind).toBe('smelt');
    expect(s.missions.weekly.length).toBeLessThanOrEqual(WEEKLY_COUNT);
    s.missions.daily[0].n = 7;
    const day = s.missions.day;
    advance(24 * 3600 * 1000);
    ensureMissions(ctx);
    expect(s.missions.day).not.toBe(day);
    expect(s.missions.daily[0].n).toBe(0);
  });

  it('wytop liczy się do misji, nagrodę odbiera się po wykonaniu, a komplet otwiera skrzynię', () => {
    const { ctx, s } = makeGame();
    s.ores[1] = 100;
    ensureMissions(ctx);
    const m = s.missions.daily[0];
    expect(claimMission(ctx, 'daily', 0)).toBeNull();
    for (let i = 0; i < m.goal; i++) smelt(ctx, 1, null);
    expect(m.n).toBe(m.goal);
    const books0 = s.books;
    expect(claimMission(ctx, 'daily', 0)).not.toBeNull();
    expect(s.books).toBe(books0 + DAILY_BOOKS); // misja dzienna: Księgi Wiedzy
    expect(claimMission(ctx, 'daily', 0)).toBeNull(); // drugi raz nie
    for (const x of s.missions.daily) { x.n = x.goal; }
    s.missions.daily.forEach((_, i) => claimMission(ctx, 'daily', i));
    expect(chestReady(s)).toBe(true);
    const best = bestOre(s), ore = s.ores[best];
    expect(claimChest(ctx)).not.toBeNull();
    expect(s.ores[best]).toBe(ore + 15); // skrzynia: najlepsza ruda, którą kuźnia wytapia
    expect(claimChest(ctx)).toBeNull();
  });

  it('w puli są tylko misje wykonalne: badania tylko tygodniowe, bossowie z Leżem, zakładanie do 25. poziomu kuźni', () => {
    const { ctx, s, advance } = makeGame();
    const seen = (scope: 'daily' | 'weekly', days = 60) => {
      const k = new Set<string>();
      for (let d = 0; d < days; d++) { advance((scope === 'daily' ? 1 : 7) * 24 * 3600 * 1000); ensureMissions(ctx); s.missions[scope].forEach(m => k.add(m.kind)); }
      return k;
    };
    let d = seen('daily');
    expect(d.has('boss')).toBe(false); // jeszcze bez Leża Bossów
    expect(d.has('research')).toBe(false);
    expect(d.has('equip')).toBe(true);
    s.cleared = s.cleared.map(() => true);
    s.forge.lvl = EQUIP_MISSION_MAX_FORGE;
    d = seen('daily');
    expect(d.has('boss')).toBe(true);
    expect(d.has('equip')).toBe(false);
    expect(d.has('research')).toBe(false);
    s.forge.lvl = Math.max(TECH_UNLOCK_FORGE, EQUIP_MISSION_MAX_FORGE);
    expect(seen('weekly', 40).has('research')).toBe(true);
  });

  it('komplet misji tygodniowych otwiera Skrzynię tygodnia (raz na tydzień)', () => {
    const { ctx, s, advance } = makeGame();
    ensureMissions(ctx);
    expect(weekChestReady(s)).toBe(false);
    s.missions.weekly.forEach((m, i) => { m.n = m.goal; claimMission(ctx, 'weekly', i); });
    expect(weekChestReady(s)).toBe(true);
    const books = s.books, seals = s.seals;
    expect(claimWeekChest(ctx)).not.toBeNull();
    expect(s.books).toBe(books + 5);
    expect(s.seals).toBe(seals + 1); // Pieczęć Legendy w Skrzyni tygodnia
    expect(claimWeekChest(ctx)).toBeNull();
    advance(7 * 24 * 3600 * 1000);
    ensureMissions(ctx);
    expect(s.missions.wchest).toBe(false);
    expect(weekChestReady(s)).toBe(false);
  });

  it('misja tygodniowa daje Księgi Wiedzy', () => {
    const { ctx, s } = makeGame();
    ensureMissions(ctx);
    const m = s.missions.weekly[0];
    track(ctx, m.kind, m.goal);
    const books = s.books;
    claimMission(ctx, 'weekly', 0);
    expect(s.books).toBe(books + WEEKLY_BOOKS);
  });
});

describe('kalendarz logowania', () => {
  it('jedna nagroda dziennie, 7. dnia epicka umiejętność', () => {
    const { ctx, s, advance } = makeGame();
    s.bestG = 10; // umiejętności odblokowane
    for (let d = 0; d < 6; d++) {
      expect(claimLogin(ctx)!.idx).toBe(d);
      expect(canClaimLogin(ctx)).toBe(false);
      expect(claimLogin(ctx)).toBeNull();
      advance(24 * 3600 * 1000);
    }
    const r = claimLogin(ctx)!;
    expect(r.idx).toBe(6);
    expect(SKILLS[r.skill!.id].r).toBeGreaterThanOrEqual(3);
    expect(s.login.idx).toBe(0); // kalendarz zaczyna się od nowa
  });

  it('złoto codziennie, z każdym dniem więcej; misje dają Księgi i złoto', () => {
    const { s } = makeGame();
    s.bestG = 10;
    const gold = Array.from({ length: 7 }, (_, i) => loginReward(s, i).gold ?? 0);
    for (let i = 1; i < 7; i++) expect(gold[i]).toBeGreaterThan(gold[i - 1]);
    expect(gold[0]).toBeGreaterThan(0);
    expect(missionReward(s, 'daily')).toMatchObject({ books: DAILY_BOOKS });
    expect(missionReward(s, 'daily').gold).toBeGreaterThan(0);
    expect(missionReward(s, 'weekly').gold).toBeGreaterThan(missionReward(s, 'daily').gold!);
  });
});

describe('samouczek', () => {
  it('prowadzi przez pierwsze kroki i daje nagrody', () => {
    const { g, s } = makeGame(1, undefined, { tutorial: true });
    expect(s.tut).toBe(0);
    g.smeltManual();
    g.tick(16);
    expect(s.tut).toBe(1);           // pierwszy wytop
    g.equipPending();
    g.tick(16);
    expect(s.tut).toBe(2);           // broń założona
    expect(s.ores[1]).toBeGreaterThan(0);
    s.gold = 1000;
    g.smeltManual(); g.sellPending(); g.smeltManual(); g.sellPending();
    g.upgrade();
    g.tick(16);
    expect(s.tut).toBe(3);           // trzeci wytop; „Ulepsz kuźnię” czeka na koniec ulepszenia
    const gems = s.gems;
    simulate(g, upTime(2) + 100);
    expect(s.forge.lvl).toBe(2);
    expect(s.tut).toBeGreaterThanOrEqual(4);
    expect(s.gems).toBe(gems + 10);  // Klejnoty za ulepszenie kuźni
  });

  it('w trakcie ulepszenia „Ulepsz kuźnię” wskazuje darmowe przyspieszenie, które kończy krok', () => {
    const { g, s } = makeGame(1, undefined, { tutorial: true });
    s.stats.smelted = 3;
    s.tut = TUTORIAL.findIndex(t => t.id === 'upgrade');
    s.gold = 1000;
    expect(tutView(s, TUTORIAL[s.tut]).target).toBe('.upgrade-btn');
    g.upgrade();
    expect(speedupFree(s, 'forge')).toBe(true);
    expect(speedupCost(s, 'forge')).toBe(1);
    expect(tutView(s, TUTORIAL[s.tut]).t).toBe('Dokończ od razu');
    expect(g.speedup('forge')).toBe(true);   // bez Klejnotów
    expect(s.shop.once).toContain(FREE_SPEEDUP.key);
    g.tick(16);
    expect(s.forge.lvl).toBe(2);
    expect(s.tut).toBe(TUTORIAL.findIndex(t => t.id === 'upgrade') + 1);
    expect(s.gems).toBe(10);                 // nic nie pobrane, 10 to nagroda za krok
    // Drugie przyspieszenie już kosztuje.
    s.gems = 0; s.gold = 1000; g.upgrade();
    expect(speedupFree(s, 'forge')).toBe(false);
    expect(g.speedup('forge')).toBe(false);  // 0 Klejnotów
  });

  it('darmowe przyspieszenie tylko przy pierwszych poziomach kuźni', () => {
    const { s } = makeGame(1);
    s.forge.lvl = 3; s.forge.up = 4; s.forge.left = 60000;
    expect(speedupFree(s, 'forge')).toBe(false);
    s.forge.lvl = 2; s.forge.up = 3;
    expect(speedupFree(s, 'forge')).toBe(true);
    expect(speedupFree(s, 'tech')).toBe(false);
  });

  it('krok „Pierwszy loch” kończy wejście do lochu (nie obejrzenie zakładki), a okno końca czeka na wyjście z lochu', () => {
    const { g, s, ctx, events } = makeGame(1, undefined, { tutorial: true });
    s.tut = TUTORIAL.findIndex(t => t.id === 'dung1');
    s.cleared[0] = true; s.maxLand = 1;
    dungKeys(ctx, 'skarbiec');        // zakładka Lochy odświeża klucze i dzień lochu
    g.tick(16);
    expect(s.tut).toBe(TUTORIAL.length - 1);
    expect(g.startDung('skarbiec')).toBe(true);
    g.tick(16);
    expect(s.tut).toBe(TUTORIAL.length - 1); // w lochu: okno nie zasłania walki
    simulate(g, 60000);                       // Skarbiec trwa 30 s
    expect(ctx.b.mode).toBe('camp');
    expect(s.tut).toBe(TUTORIAL.length);
    expect(events.some(e => e.t === 'modal' && e.m.kind === 'tutDone')).toBe(true);
  });

  it('kilka kroków naraz: nagrody bez komunikatów (pokazuje je karta Ścieżki kowala)', () => {
    const { g, s, events } = makeGame(1, undefined, { tutorial: true });
    s.stats.smelted = 3;
    s.forge.lvl = 2; s.bestG = 4;
    s.tut = TUTORIAL.findIndex(t => t.id === 'smelt3');
    const gems = s.gems;
    g.tick(16);
    expect(s.tut).toBe(TUTORIAL.findIndex(t => t.id === 'stage5') + 1);
    expect(s.gems).toBe(gems + 10);
    expect(events.some(e => e.t === 'toast' && e.msg.startsWith('Zrobione'))).toBe(false);
    expect(events.some(e => e.t === 'modal')).toBe(false);
  });

  it('koniec samouczka: okno z podsumowaniem', () => {
    const { g, s, events } = makeGame(1, undefined, { tutorial: true });
    s.tut = TUTORIAL.length - 1;
    s.stats.keys = 1;
    g.tick(16);
    expect(s.tut).toBe(TUTORIAL.length);
    expect(events.some(e => e.t === 'modal' && e.m.kind === 'tutDone')).toBe(true);
  });

  it('bohater czeka na pierwszą broń: bez walki (i bez śmierci), dopóki jej nie założy', () => {
    const { g, s, ctx } = makeGame(1, undefined, { tutorial: true });
    simulate(g, 60000);
    expect(ctx.b.enemy).toBeNull();
    expect(s.stats.kills).toBe(0);
    g.smeltManual(); g.tick(16); g.equipPending(); g.tick(16);
    expect(s.eq.bron).toBeTruthy();
    simulate(g, 2000);
    expect(ctx.b.enemy).not.toBeNull();
  });

  it('w samouczku nowe funkcje odblokowują się bez okien, a komunikaty misji czekają na Zadania', () => {
    const { g, s, events } = makeGame(1, undefined, { tutorial: true });
    s.forge.lvl = 3; s.bestG = 4;
    simulate(g, 1000);
    expect(s.unl).toEqual(expect.arrayContaining(['bohater', 'zadania', 'sklep', 'umiejetnosci']));
    expect(s.unlNew).toEqual(expect.arrayContaining(['zadania', 'sklep']));
    expect(events.some(e => e.t === 'modal' && e.m.kind === 'unlocked')).toBe(false);
    expect(events.some(e => e.t === 'toast' && /Misja wykonana|Odblokowano umiejętności/.test(e.msg))).toBe(false);
  });

  it('podpowiada wypełnienie ekwipunku, gdy bohater ma puste miejsca, a w kuźni jest ruda', () => {
    const { s } = makeGame(1, undefined, { tutorial: true });
    s.tut = TUTORIAL.findIndex(t => t.id === 'boss1');
    s.oreSel = 1; s.ores[1] = 7;
    expect(gearHint(s)).toEqual({ worn: 0, ore: 7 });
    s.ores[1] = 0;
    expect(gearHint(s)).toBeNull();
    s.tut = TUTORIAL.length;
    s.ores[1] = 7;
    expect(gearHint(s)).toBeNull();
  });

  it('pierwsze ulepszenie kuźni trwa 30 sekund', () => {
    expect(upTime(2)).toBe(30000);
    expect(TUTORIAL.length).toBeGreaterThan(5);
  });
});
