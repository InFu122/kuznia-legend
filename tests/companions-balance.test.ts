// Grudzień 2026: poprawki rzadkości — Oddech Smoka, Feniks (Odrodzenie), Wilkor (podwójny cios), Gryfiątko,
// kopie umiejętności z kompletem poziomów zamieniane na Księgi.
import { describe, expect, it } from 'vitest';
import { MOUNTS, MOUNT_IDS, PETS, PET_IDS, SKILLS, SKILL_DUPE_BOOKS, SKILL_IDS, SKILL_MAX, petAwakened } from '../src/data';
import { drawSkill } from '../src/engine/companions';
import { duel, type Fighter } from '../src/engine/duel';
import { allMods } from '../src/engine/mods';
import { migrate } from '../src/engine/state';
import { fullStats } from '../src/engine/stats';
import { makeGame } from './helpers';

describe('poprawki rzadkości', () => {
  it('Oddech Smoka z podpaleniem bije mocniej na sekundę niż Ognista Kula, ale nie kilka razy', () => {
    const dps = (id: 'kula' | 'oddech') => (SKILLS[id].v + (SKILLS[id].burn ?? 0)) / (SKILLS[id].cd / 1000);
    expect(dps('oddech')).toBeGreaterThan(dps('kula') * 1.1);
    expect(dps('oddech')).toBeLessThan(dps('kula') * 1.6);
  });

  it('Feniks: Odrodzenie rośnie z poziomem, najwyżej 50%; Wilkor: kradzież życia i podwójny cios', () => {
    const { ctx, s } = makeGame(1);
    s.pets.feniks = { lvl: 1, stars: 0 }; s.petSel = 'feniks';
    expect(allMods(s).revive).toBe(10);
    s.pets.feniks = { lvl: 40, stars: 5 };
    expect(allMods(s).revive).toBe(50);
    expect(allMods(s).regen).toBeCloseTo(1, 1); // tylko z Przebudzenia przy 5★
    expect(fullStats(ctx).revive).toBe(50);
    s.pets.wilkor = { lvl: 40, stars: 5 }; s.petSel = 'wilkor';
    expect(allMods(s).ls).toBeCloseTo(12.9, 1);
    expect(allMods(s).dbl).toBeCloseTo(10.3, 1);
    expect(PETS.gryfiatko.tv).toBe(5);
  });

  it('kopia umiejętności z kompletem poziomów daje Księgi według rzadkości', () => {
    const { ctx, s } = makeGame(3);
    for (const id of SKILL_IDS) s.skills.lv[id] = SKILL_MAX;
    const books = s.books;
    const r = drawSkill(ctx, 0);
    expect(r.books).toBe(SKILL_DUPE_BOOKS[SKILLS[r.id].r]);
    expect(s.books).toBe(books + r.books!);
    expect(s.skills.cards[r.id] ?? 0).toBe(0);
  });

  it('stary zapis: zaległe kopie umiejętności z kompletem poziomów zamieniają się w Księgi', () => {
    const { s } = makeGame(4);
    const raw = JSON.parse(JSON.stringify({ ...s, v: 13 })) as typeof s & { v: number };
    raw.books = 5;
    raw.skills.lv = { deszcz: SKILL_MAX, kula: 4 };
    raw.skills.cards = { deszcz: 3, kula: 2 };
    const m = migrate(raw, Date.now());
    expect(m.books).toBe(5 + 3 * SKILL_DUPE_BOOKS[SKILLS.deszcz.r]);
    expect(m.skills.cards.deszcz).toBe(0);
    expect(m.skills.cards.kula).toBe(2);
  });

  it('arena: Odrodzenie (połowa) i podwójny cios przechylają wyrównany pojedynek', () => {
    const base = { dmg: 100, hp: 2000, crit: 0, critd: 0, spd: 0, ls: 0, dodge: 0, regen: 0, eldmg: 0, slow: 0, petAtk: 0, petInt: 0 };
    const f = (st: Partial<Fighter['st']>): Fighter => ({ name: 'x', skills: [], st: { ...base, ...st } });
    let wRev = 0, wDbl = 0;
    for (let seed = 1; seed <= 40; seed++) {
      if (duel(f({ revive: 50 }), f({}), seed).win) wRev++;
      if (duel(f({ dbl: 25 }), f({}), seed).win) wDbl++;
    }
    expect(wRev).toBeGreaterThan(30);
    expect(wDbl).toBeGreaterThan(30);
  });
});

describe('cechy wierzchowców', () => {
  it('każdy wierzchowiec ma cechę, która rośnie z poziomem i gwiazdkami i trafia do statystyk', () => {
    const { ctx, s } = makeGame(5);
    for (const id of MOUNT_IDS) expect(MOUNTS[id].tv).toBeGreaterThan(0);
    s.mounts.dzik = { lvl: 1, stars: 0 }; s.mountSel = 'dzik';
    const d0 = fullStats(ctx).dodge;
    s.mounts.dzik = { lvl: 40, stars: 5 };
    expect(allMods(s).dodge).toBeCloseTo(5.2, 1);
    expect(fullStats(ctx).dodge).toBeCloseTo(d0 + 5.2 - 1, 1);
    s.mounts.gryf = { lvl: 1, stars: 0 }; s.mountSel = 'gryf';
    expect(allMods(s).critd).toBe(3);
    s.mounts.smok = { lvl: 40, stars: 5 }; s.mountSel = 'smok';
    expect(allMods(s).bossPct).toBeCloseTo(20.7, 1); // 4 × 2,95 × 1,75
  });
});

describe('Przebudzenie chowańców', () => {
  it('epicki i legendarny chowaniec przy komplecie gwiazdek dostaje trzecią cechę', () => {
    const { ctx, s } = makeGame(5);
    for (const id of PET_IDS) expect(!!PETS[id].aw).toBe(PETS[id].r >= 3);
    s.pets.smoczek = { lvl: 40, stars: 4 }; s.petSel = 'smoczek';
    expect(petAwakened('smoczek', 4)).toBe(false);
    const c0 = fullStats(ctx).critd;
    expect(allMods(s).critd).toBe(0);
    s.pets.smoczek.stars = 5;
    expect(petAwakened('smoczek', 5)).toBe(true);
    expect(allMods(s).critd).toBeCloseTo(15.5, 1); // 3 × 2,95 × 1,75
    expect(fullStats(ctx).critd).toBeCloseTo(c0 + 15.5, 1);
    s.pets.feniks = { lvl: 40, stars: 5 }; s.petSel = 'feniks';
    expect(allMods(s).regen).toBeCloseTo(1, 1);
    s.pets.wilczek = { lvl: 40, stars: 5 }; s.petSel = 'wilczek';
    expect(allMods(s).dodge).toBe(0);
  });
});
