// Ściana: po kolejnych śmierciach na tym samym etapie bohater zbiera siły, zamiast ginąć w kółko.
import { describe, expect, it } from 'vitest';
import { B } from '../src/data';
import { makeGame } from './helpers';
import { stats } from '../src/engine/stats';
import { holdLoud } from '../src/engine/combat';
import type { Game } from '../src/engine/game';

function at(land: number, stage: number) {
  const x = makeGame(7);
  const { s } = x;
  s.maxLand = land;
  while (s.cleared.length <= land) s.cleared.push(false);
  for (let i = 0; i < land; i++) s.cleared[i] = true;
  s.cur = { land, stage, wave: 1 };
  s.frontStage = stage;
  return x;
}
/** Czeka na wroga (po pauzie) i zabija bohatera albo wroga. */
function fight(g: Game, heroDies: boolean) {
  for (let i = 0; i < 100 && !g.ctx.b.enemy; i++) g.tick(50);
  if (heroDies) g.ctx.b.heroHp = 0; else g.ctx.b.enemy!.hp = 0;
  g.tick(16);
}
function clearStage(g: Game) { for (let w = 0; w < B.WAVES_PER_STAGE; w++) fight(g, false); }

describe('ściana', () => {
  it('druga śmierć na tym samym etapie: bohater zostaje etap niżej i nie wchodzi wyżej', () => {
    const { g, s, ctx } = at(2, 5);
    fight(g, true);
    expect(s.cur.stage).toBe(4);
    expect(ctx.b.hold).toBeUndefined();
    clearStage(g);                       // wraca na 5. etap…
    expect(s.cur.stage).toBe(5);
    fight(g, true);                      // …i znowu ginie
    expect(s.cur.stage).toBe(4);
    expect(ctx.b.hold).toMatchObject({ g: 2 * 10 + 4 });
    ctx.b.hold!.pow = stats(ctx).power * 10; // daleko do wzrostu Mocy
    clearStage(g); clearStage(g);
    expect(s.cur.stage).toBe(4);         // zbiera siły na 4. etapie
    g.releaseHold();                     // „Spróbuj teraz”
    expect(ctx.b.hold).toBeUndefined();
    clearStage(g);
    expect(s.cur.stage).toBe(5);
  });

  it('na 1. etapie nowej krainy: powrót do poprzedniej, a po wzroście Mocy sam wraca', () => {
    const { g, s, ctx } = at(2, 1);
    fight(g, true);
    expect(ctx.b.stuck).toBe(2);
    fight(g, true);
    expect(ctx.b.hold?.back).toBe(2);
    expect(s.cur.land).toBe(1);
    ctx.b.hold!.pow = stats(ctx).power / 2; // „urósł” od chwili wycofania
    fight(g, false);
    expect(ctx.b.hold).toBeUndefined();
    expect(s.cur.land).toBe(2);
  });

  it('nowa ściana w poprzedniej krainie nie kasuje powrotu na front', () => {
    const { g, s, ctx } = at(3, 1);
    fight(g, true); fight(g, true);       // ściana na 1. etapie 3. krainy: powrót do 2. krainy (etap 9)
    expect(s.cur.land).toBe(2);
    fight(g, true); clearStage(g); fight(g, true); // i tam też ściana: etap niżej
    expect(ctx.b.hold).toMatchObject({ back: 3 });
    expect(s.holdBack).toBe(3);
    ctx.b.hold!.pow = stats(ctx).power / 2; // urósł
    fight(g, false);
    expect(ctx.b.hold).toBeUndefined();
    expect(s.holdBack).toBeUndefined();
    expect(s.cur.land).toBe(3);           // wraca na front, nie zostaje w starej krainie
  });

  it('powrót na front przetrwa restart gry', () => {
    const { g, s } = at(2, 1);
    fight(g, true); fight(g, true);
    expect(s.cur.land).toBe(1);
    expect(s.holdBack).toBe(2);
    const g2 = new (g.constructor as typeof Game)(JSON.parse(JSON.stringify(s)), { rng: g.ctx.rng, now: g.ctx.now });
    expect(g2.ctx.b.hold).toMatchObject({ back: 2 });
    g2.ctx.b.hold!.pow = stats(g2.ctx).power / 2;
    fight(g2, false);
    expect(g2.s.cur.land).toBe(2);
    expect(g2.s.holdBack).toBeUndefined();
  });

  it('wybór krainy przez gracza kasuje zapamiętany powrót', () => {
    const { g, s } = at(2, 1);
    fight(g, true); fight(g, true);
    expect(s.holdBack).toBe(2);
    g.goLand(0);
    expect(s.holdBack).toBeUndefined();
  });

  it('pasek „Bohater zbiera siły” tylko dla nowych graczy: pierwsze 3 ściany w I akcie, potem po cichu', () => {
    const { g, s, ctx } = at(2, 5);
    const toasts: string[] = [];
    g.on(e => { if (e.t === 'toast') toasts.push(e.msg); });
    for (let n = 1; n <= B.HOLD_LOUD_TIMES + 1; n++) {
      fight(g, true); clearStage(g); fight(g, true);  // dwie śmierci na 5. etapie = ściana
      expect(ctx.b.hold).toBeDefined();
      expect(s.opts.holdN).toBe(n);
      expect(holdLoud(s)).toBe(n <= B.HOLD_LOUD_TIMES);
      g.releaseHold(); ctx.b.wall = undefined; clearStage(g);
    }
    expect(toasts.filter(x => x.includes('zbiera siły'))).toHaveLength(B.HOLD_LOUD_TIMES);
    const late = at(B.HOLD_LOUD_LANDS, 5).s;          // po I akcie od razu po cichu
    expect(holdLoud(late)).toBe(false);
  });

  it('wybór krainy przez gracza kończy zbieranie sił', () => {
    const { g, ctx } = at(2, 5);
    fight(g, true); clearStage(g); fight(g, true);
    expect(ctx.b.hold).toBeDefined();
    g.goLand(0);
    expect(ctx.b.hold).toBeUndefined();
  });
});

describe('prezent na powrót', () => {
  it('po 3 dniach poza grą (po samouczku) okno podsumowania ma prezent, a zasoby są już dodane', () => {
    const { g, s, events } = makeGame(3);
    const gold = s.gold, books = s.books;
    g.offline(B.COMEBACK_MS + 60000);
    const m = events.find(e => e.t === 'modal' && e.m.kind === 'offline') as { m: { report: { comeback?: { gold: number; books: number } } } } | undefined;
    expect(m?.m.report.comeback).toBeDefined();
    expect(s.books).toBeGreaterThanOrEqual(books + B.COMEBACK_BOOKS);
    expect(s.gold).toBeGreaterThan(gold + m!.m.report.comeback!.gold - 1);
  });

  it('krócej niż 3 dni albo w samouczku: bez prezentu', () => {
    const a = makeGame(3);
    a.g.offline(2 * 24 * 3600000);
    expect(a.events.some(e => e.t === 'modal' && e.m.kind === 'offline' && !!e.m.report.comeback)).toBe(false);
    const b = makeGame(3, undefined, { tutorial: true });
    b.g.offline(B.COMEBACK_MS + 60000);
    expect(b.events.some(e => e.t === 'modal' && e.m.kind === 'offline' && !!e.m.report.comeback)).toBe(false);
  });
});
