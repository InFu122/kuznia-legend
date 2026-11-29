import { describe, expect, it } from 'vitest';
import { equip, smelt } from '../src/engine/forge';
import { B, LEGEND } from '../src/data';
import { AW_STATS, AW_V, asEquipped, awakeningFor, goldWaveOf, itemName, baseName } from '../src/engine/formulas';
import { powerDelta } from '../src/engine/stats';
import { addFame, awChangeCost } from '../src/engine/legend';
import { migrate } from '../src/engine/state';
import { T0, makeGame } from './helpers';

describe('legendy przedmiotów', () => {
  it('przedmiot przechodzi przez trzy progi i budzi się z cechą ★ (na start według miejsca w ekwipunku)', () => {
    const { ctx, events } = makeGame();
    const it = smelt(ctx, 1, null)!;
    equip(ctx, it, true);
    addFame(ctx, 1000, 'Nieumarli', false);
    expect(it.ls).toBe(1);
    addFame(ctx, 4000, 'Nieumarli', false);
    expect(it.ls).toBe(2);
    addFame(ctx, 15000, 'Nieumarli', false);
    expect(it.ls).toBe(3);
    expect(it.aw).toEqual(awakeningFor(it));
    expect(events.some(e => e.t === 'modal' && e.m.kind === 'awaken')).toBe(true);
    // Przedmiot zachowuje swoją nazwę
    expect(itemName(it)).toBe(baseName(it));
  });

  it('progi legendy podnoszą Moc bohatera', () => {
    const { g, ctx } = makeGame();
    const it = smelt(ctx, 1, null)!;
    equip(ctx, it, true);
    const before = g.stats.power;
    addFame(ctx, 5000, 'Bestie', false);
    expect(g.stats.power).toBeGreaterThan(before);
  });
});

describe('cecha przebudzenia: dodatkowa statystyka do wyboru', () => {
  const awoken = () => {
    const h = makeGame();
    const it = smelt(h.ctx, 1, null)!;
    equip(h.ctx, it, true);
    addFame(h.ctx, 20000, 'Bestie', false);
    return { ...h, it: h.s.eq[it.slot]! };
  };

  it('sześć statystyk o stałej wartości; Przebudzony daje +15% (więcej niż Sławny)', () => {
    expect(AW_STATS).toEqual(['crit', 'critd', 'spd', 'ls', 'dodge', 'regen']);
    expect(AW_V).toEqual({ crit: 1, critd: 4, spd: 1.5, ls: 0.5, dodge: 0.5, regen: 0.1 });
    expect(LEGEND[3].b).toBeGreaterThan(LEGEND[2].b);
    const { it } = awoken();
    expect(it.awc ?? 0).toBe(0);
  });

  it('pierwszy wybór za darmo, kolejna zmiana za złoto; ta sama cecha nic nie zmienia', () => {
    const { g, s, it } = awoken();
    s.gold = 0;
    const other = it.aw!.s === 'crit' ? 'dodge' : 'crit';
    expect(g.setAwakening(it.slot, other)).toBe(true);
    expect(it.aw).toEqual({ s: other, v: AW_V[other] });
    expect(it.awc).toBe(1);
    const cost = awChangeCost(s, it);
    expect(cost).toBe(Math.round(goldWaveOf(s) * B.AW_CHANGE_WAVES));
    expect(g.setAwakening(it.slot, 'spd')).toBe(false); // brak złota
    s.gold = cost;
    expect(g.setAwakening(it.slot, 'spd')).toBe(true);
    expect(it.aw).toEqual({ s: 'spd', v: 1.5 });
    expect(s.gold).toBe(0);
    expect(g.setAwakening(it.slot, 'spd')).toBe(false);
  });

  it('cecha działa jak statystyka dodatkowa: wlicza się do statystyk i Mocy', () => {
    const { g, s, it } = awoken();
    s.gold = 1e15;
    g.setAwakening(it.slot, 'crit');
    const crit = g.stats.crit;
    g.setAwakening(it.slot, 'regen');
    expect(g.stats.crit).toBeCloseTo(crit - 1, 6);
    const power = g.stats.power; // regeneracja nie wchodzi do Mocy
    g.setAwakening(it.slot, 'spd');
    expect(g.stats.power).toBeGreaterThan(power);
  });

  it('wczytanie: wartość zawsze z tabeli; dawne cechy (Zguba, Pogromca) zamieniają się na ★ z darmowym wyborem', () => {
    const { s, it } = awoken();
    const raw = JSON.parse(JSON.stringify(s));
    raw.eq[it.slot].aw = { s: 'crit', v: 99 };
    raw.eq[it.slot].awc = 3;
    let m = migrate(raw, T0).eq[it.slot]!;
    expect(m.aw).toEqual({ s: 'crit', v: 1 });
    expect(m.awc).toBe(3);
    raw.eq[it.slot].aw = { kind: 'type', t: 'Bestie', v: 25, name: 'Zguba Bestii' };
    m = migrate(raw, T0).eq[it.slot]!;
    expect(m.aw).toEqual(awakeningFor(m));
    expect(m.awc).toBe(0);
    raw.eq[it.slot].aw = { kind: 'boss', v: 15, name: 'Pogromca' };
    expect(migrate(raw, T0).eq[it.slot]!.aw).toEqual(awakeningFor(m));
  });
});

describe('wymiana przebudzonego przedmiotu: porównanie z przejętą legendą', () => {
  const setup = (fame: number) => {
    const h = makeGame();
    const old = smelt(h.ctx, 1, null)!;
    equip(h.ctx, old, true);
    addFame(h.ctx, fame, 'Bestie', false);
    h.s.gold = 1e15;
    const worn = h.s.eq[old.slot]!;
    if (worn.aw) h.g.setAwakening(worn.slot, 'spd');
    // Ten sam przedmiot wykuty jeszcze raz, „goły”: bez Sławy, progu i cechy.
    const fresh = { ...worn, id: worn.id + 1000, fame: 0, ls: 0, aw: null, awc: 0, kills: {}, bosses: 0 };
    return { ...h, worn, fresh };
  };

  it('identyczny przedmiot po przejęciu Sławy jest tak samo mocny (wcześniej porównanie pokazywało stratę)', () => {
    const { ctx, worn, fresh } = setup(50000);
    const after = asEquipped(fresh, worn);
    expect(after.fame).toBe(Math.floor(worn.fame * B.LEGEND_TRANSFER));
    expect(after.ls).toBe(3);
    expect(after.aw).toEqual({ s: 'spd', v: AW_V.spd });
    expect(Math.abs(powerDelta(ctx, fresh))).toBeLessThanOrEqual(1);
  });

  it('za mało Sławy na Przebudzonego: nowy dostaje niższy próg, bez ★, i porównanie to widzi', () => {
    const { ctx, worn, fresh } = setup(25000);
    const after = asEquipped(fresh, worn);
    expect(after.ls).toBe(2);
    expect(after.aw).toBeNull();
    expect(powerDelta(ctx, fresh)).toBeLessThan(0);
  });

  it('założenie: nowy przedmiot od razu Przebudzony, z ★ wybraną w starym i bez nowego darmowego wyboru', () => {
    const { ctx, s, worn, fresh } = setup(50000);
    const awc = worn.awc;
    equip(ctx, fresh, false);
    const now = s.eq[fresh.slot]!;
    expect(now.id).toBe(fresh.id);
    expect(now.ls).toBe(3);
    expect(now.aw).toEqual({ s: 'spd', v: AW_V.spd });
    expect(now.awc).toBe(awc);
  });
});
