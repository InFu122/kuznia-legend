import { describe, expect, it } from 'vitest';
import { B, DAILY_BOOKS, DAILY_COUNT, DAY_PTS_MAX, FREE_SPEEDUP, MISSION_PARTS, NEW_BONUS, PART_PTS, SKILLS, TUTORIAL, WEEKLY_COUNT, WEEKLY_PTS } from '../src/data';
import { upTime } from '../src/engine/formulas';
import { bestOre, speedupCost, speedupFree } from '../src/engine/shop';
import { boxReady, canClaimLogin, claimAllMissions, claimBox, claimLogin, claimMission, ensureMissions, loginReward, missionReward, rerollLeft, rerollMission, rerollOptions, track } from '../src/engine/missions';
import { goldWaveOf } from '../src/engine/formulas';
import type { EventTrack, Mission, MissionKind } from '../src/engine/types';
import { dungKeys } from '../src/engine/dungeon';
import { gearHint, tutView } from '../src/engine/tutorial';
import { makeGame, simulate } from './helpers';

describe('zadania', () => {
  /** Gracz w połowie gry: wszystkie części gry otwarte, w klanie, z serwerem. */
  const mid = () => {
    const G = makeGame(3);
    const { s } = G;
    s.cleared = s.cleared.map(() => true);
    s.maxLand = 8; s.bestG = 80; s.forge.lvl = 30; s.clanLvl = 3; s.scrolls = 5; s.saddles = 2; s.stones = 10_000;
    (G.ctx as { net: boolean }).net = true;
    return G;
  };

  it('codziennie 6 zadań, po jednym z każdej części gry, razem 100 punktów; nowy dzień losuje nowe', () => {
    const { ctx, s, advance } = mid();
    ensureMissions(ctx);
    expect(s.missions.daily.length).toBe(DAILY_COUNT);
    expect(s.missions.daily.map(m => m.part)).toEqual(MISSION_PARTS);
    expect(s.missions.daily.reduce((a, m) => a + (m.pts ?? 0), 0)).toBe(DAY_PTS_MAX);
    s.missions.daily[0].n = 1;
    const day = s.missions.day;
    advance(24 * 3600 * 1000);
    ensureMissions(ctx);
    expect(s.missions.day).not.toBe(day);
    expect(s.missions.daily.every(m => m.n === 0 && !m.claimed)).toBe(true);
  });

  it('nowy gracz: zamknięte części gry zastępują inne zadania, dzień i tak ma 100 punktów', () => {
    const { ctx, s } = makeGame(5);
    ensureMissions(ctx);
    expect(s.missions.daily.reduce((a, m) => a + (m.pts ?? 0), 0)).toBe(DAY_PTS_MAX);
    expect(s.missions.daily.some(m => ['arena', 'arenaWin', 'donate', 'cboss', 'join'].includes(m.kind))).toBe(false);
  });

  it('zadanie daje Księgę i złoto od razu, punkty idą na pasek dnia i tygodnia, skrzynie otwierają się przy progach', () => {
    const { ctx, s } = mid();
    ensureMissions(ctx);
    const m = s.missions.daily[0];
    expect(claimMission(ctx, 'daily', 0)).toBeNull();
    track(ctx, m.kind, m.goal, 'skarbiec');
    const books = s.books;
    expect(claimMission(ctx, 'daily', 0)).toMatchObject({ books: DAILY_BOOKS });
    expect(s.books).toBe(books + DAILY_BOOKS);
    expect(s.missions.pts).toBe(m.pts);
    expect(s.missions.wpts).toBe(m.pts);
    expect(claimMission(ctx, 'daily', 0)).toBeNull(); // drugi raz nie
    expect(boxReady(s, 'daily', 0)).toBe(false); // 10 punktów z Kuźni: jeszcze bez skrzyni
    for (const [i, x] of s.missions.daily.entries()) if (i < 4) { x.n = x.goal; claimMission(ctx, 'daily', i); }
    expect(s.missions.pts).toBe(70);
    expect([0, 1, 2, 3].map(j => boxReady(s, 'daily', j))).toEqual([true, true, true, false]);
    const best = bestOre(s), ore = s.ores[best];
    expect(claimBox(ctx, 'daily', 2)).not.toBeNull();
    expect(s.ores[best]).toBe(ore + 15); // 3. skrzynia: najlepsza ruda
    expect(claimBox(ctx, 'daily', 2)).toBeNull();
    expect(claimBox(ctx, 'daily', 3)).toBeNull(); // 80 punktów jeszcze nie ma
  });

  it('pełny dzień daje tyle co dawniej: 10 Ksiąg, złoto za 500 fal, 15 rudy, Zwój i 15 Kamieni', () => {
    const { ctx, s } = mid();
    ensureMissions(ctx);
    for (const m of s.missions.daily) m.n = m.goal;
    const b0 = s.books, g0 = s.gold, sc0 = s.scrolls, st0 = s.stones;
    s.missions.weekly = []; // bez skrzyń tygodnia w rachunku
    claimAllMissions(ctx);
    expect(s.books - b0).toBe(10);
    expect(s.gold - g0).toBe(goldWaveOf(s) * 500);
    expect(s.scrolls - sc0).toBe(1);
    expect(s.stones - st0).toBe(15);
  });

  it('jedna darmowa wymiana dziennie, na zadanie z tej samej części gry', () => {
    const { ctx, s, advance } = mid();
    ensureMissions(ctx);
    const i = s.missions.daily.findIndex(m => rerollOptions(ctx, i0(m)).length > 0);
    function i0(m: Mission) { return s.missions.daily.indexOf(m); }
    expect(i).toBeGreaterThanOrEqual(0);
    const before = s.missions.daily[i];
    expect(rerollMission(ctx, i)).toBe(true);
    const after = s.missions.daily[i];
    expect(after.kind).not.toBe(before.kind);
    expect(after.part).toBe(before.part);
    expect(after.pts).toBe(before.pts);
    expect(rerollLeft(s, ctx.now())).toBe(0);
    expect(rerollMission(ctx, i)).toBe(false);
    advance(24 * 3600 * 1000);
    ensureMissions(ctx);
    expect(rerollLeft(s, ctx.now())).toBe(1);
  });

  it('odblokowane Runy w ciągu dnia: zadanie „Nowość” z dodatkowymi punktami', () => {
    const { ctx, s } = makeGame(2);
    s.cleared[0] = true; s.maxLand = 1; s.bestG = 15; s.forge.lvl = 5;
    s.ores = s.ores.map(() => 10_000); s.gold = 1e9; // stać na runę
    ensureMissions(ctx);
    expect(s.missions.daily.some(m => m.kind === 'rune')).toBe(false);
    s.forge.lvl = B.RUNE_FORGE_LVL;
    ensureMissions(ctx);
    const r = s.missions.daily.find(m => m.kind === 'rune');
    expect(r?.nw).toBe(true);
    expect(r!.pts).toBe(PART_PTS.rozwoj + NEW_BONUS);
    ensureMissions(ctx);
    expect(s.missions.daily.filter(m => m.nw).length).toBe(1); // raz
  });

  it('co tydzień 4 zadania z różnych części gry po 50 punktów; ostatnia skrzynia: Pieczęć i epicka umiejętność', () => {
    const { ctx, s } = mid();
    ensureMissions(ctx);
    expect(s.missions.weekly.length).toBe(WEEKLY_COUNT);
    expect(new Set(s.missions.weekly.map(m => m.part)).size).toBe(WEEKLY_COUNT);
    expect(s.missions.weekly.every(m => m.pts === WEEKLY_PTS)).toBe(true);
    s.missions.wpts = 600;
    const seals = s.seals;
    const x = claimBox(ctx, 'weekly', 2)!;
    expect(s.seals).toBe(seals + 1);
    expect(SKILLS[x.skill!.id].r).toBeGreaterThanOrEqual(3);
    expect(claimBox(ctx, 'weekly', 2)).toBeNull();
  });

  it('po północy wykonane, a nieodebrane zadania i skrzynie trafiają do gracza same', () => {
    const { ctx, s, advance } = mid();
    ensureMissions(ctx);
    for (const m of s.missions.daily) m.n = m.goal;
    const b0 = s.books;
    advance(24 * 3600 * 1000);
    ensureMissions(ctx);
    expect(s.books - b0).toBe(10);
    expect(s.missions.pts).toBe(0);
  });

  it('stary zapis: nieodebrane misje dają dawne nagrody, zadania losują się od nowa', () => {
    const { ctx, s } = mid();
    s.missions = { day: 'x', daily: [{ kind: 'smelt', goal: 60, n: 60, claimed: false }, { kind: 'wave' as MissionKind, goal: 250, n: 3, claimed: false }], chest: false, week: 'y', weekly: [], wchest: false };
    const b0 = s.books;
    ensureMissions(ctx);
    expect(s.books - b0).toBe(2);
    expect(s.missions.v).toBe(2);
    expect(s.missions.daily.length).toBe(DAILY_COUNT);
  });

  it('„różne lochy” liczy różne lochy, punkty wydarzenia liczą się od startu zadania', () => {
    const { ctx, s } = mid();
    ensureMissions(ctx);
    const m: Mission = { kind: 'dungMix', goal: 2, n: 0, claimed: false, part: 'lochy', pts: 20 };
    s.missions.daily[2] = m;
    track(ctx, 'dungMix', 1, 'skarbiec');
    track(ctx, 'dungMix', 1, 'skarbiec');
    expect(m.n).toBe(1);
    track(ctx, 'dungMix', 1, 'wieza');
    expect(m.n).toBe(2);
    s.event = { ev: 1, pts: 100, d: '', base: {} as EventTrack['base'], dpts: 0, got: 0, best: 0 };
    const e: Mission = { kind: 'evpts', goal: 30, n: 0, claimed: false, part: 'rozwoj', pts: 10, base: 100, ids: ['1'] };
    s.missions.daily[5] = e;
    s.event.pts = 120;
    ensureMissions(ctx);
    expect(e.n).toBe(20);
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
    expect(ctx.b.enemy !== null || s.stats.kills > 0).toBe(true); // walka ruszyła (wróg na arenie albo już pokonany)
  });

  it('w samouczku nowe funkcje odblokowują się bez okien, a komunikaty misji czekają na Zadania', () => {
    const { g, s, events } = makeGame(1, undefined, { tutorial: true });
    s.forge.lvl = 3; s.bestG = 4;
    simulate(g, 1000);
    expect(s.unl).toEqual(expect.arrayContaining(['bohater', 'zadania', 'sklep', 'umiejetnosci']));
    expect(s.unlNew).toEqual(expect.arrayContaining(['zadania', 'sklep']));
    expect(events.some(e => e.t === 'modal' && e.m.kind === 'unlocked')).toBe(false);
    expect(events.some(e => e.t === 'toast' && /Misja wykonana|Zadanie wykonane|Odblokowano umiejętności/.test(e.msg))).toBe(false);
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
