// Grudzień 2026: kolejka badań, drobniejsze poziomy (split) i Mistrzostwo gałęzi.
import { describe, expect, it } from 'vitest';
import { TECH, TECH_IDS, TECH_QUEUE } from '../src/data';
import { migrate, SAVE_VERSION } from '../src/engine/state';
import { allMods } from '../src/engine/mods';
import { applyOffline } from '../src/engine/offline';
import { branchBase, branchBaseDone, masteryOf, techBlock, techCost, techMaxAll, techMods, techNext, techSlotNext, techSlots, tickResearch } from '../src/engine/tech';
import { staleApp } from '../server/src/save';
import { validateSave } from '../server/src/validate';
import { makeGame } from './helpers';
import { loginItem } from '../src/engine/missions';

const rich = (s: ReturnType<typeof makeGame>['s']) => { s.books = 1e7; s.gold = 1e15; s.forge.lvl = 30; s.shop.once = ['kolejka2', 'kolejka3']; };

describe('drobniejsze poziomy badań', () => {
  it('łączny efekt bez zmian, dwa razy więcej poziomów', () => {
    const old: Record<string, [number, number]> = { k_hart: [2.5, 10], e_kupiec: [2.5, 10], w_precyzja: [1, 10], t_wylegarnia: [5, 10], k_tanie: [4, 5], t_stajnia: [4, 5] };
    for (const [id, [per, max]] of Object.entries(old)) {
      const T = TECH[id as keyof typeof TECH];
      expect(T.split).toBe(2);
      expect(T.max).toBe(max * 2);
      expect(T.per * T.max).toBeCloseTo(per * max, 9);
    }
    // bez zmian: Ostrze, Pancerz, Nocna zmiana i badania późnej gry
    for (const id of ['w_ostrze', 'w_pancerz', 'e_noc', 'k_runy', 'w_otchlan', 'e_klucz', 'e_zyla', 't_gniazdo'] as const) expect(TECH[id].split).toBeUndefined();
  });

  it('koszt: dwa poziomy razem kosztują tyle co dawny jeden (Księgi zaokrąglone w górę)', () => {
    // dawne łączne Księgi wszystkich stopni: Hartowanie 272, Kupiec 55, Stajnia 135
    const sum = (id: 'k_hart' | 'e_kupiec' | 't_stajnia') => Array.from({ length: techMaxAll(id) }, (_, l) => techCost(id, l).books).reduce((a, b) => a + b, 0);
    expect(sum('k_hart')).toBe(272);
    expect(sum('e_kupiec')).toBeGreaterThanOrEqual(55);
    expect(sum('e_kupiec')).toBeLessThanOrEqual(60);
    expect(sum('t_stajnia')).toBeGreaterThanOrEqual(135);
    expect(sum('t_stajnia')).toBeLessThanOrEqual(142);
    // czas i złoto: połowa dawnego poziomu (dawny Kupiec 1: 10 min, 338 zł)
    expect(techCost('e_kupiec', 0)).toEqual({ books: 1, gold: 169, ms: 5 * 60000 });
    expect(techCost('e_kupiec', 1)).toEqual(techCost('e_kupiec', 0));
    // II stopień Hartowania od 40. poziomu kuźni: poziomy 21–26
    expect(techCost('k_hart', 20).ms).toBe(techCost('k_hart', 21).ms);
    expect(techCost('k_hart', 20).ms / 3600000).toBeCloseTo((24 + 0.12 * 40) / 2, 5);
  });

  it('czas I stopnia rośnie z poziomem: ostatni poziom co najmniej 6 h, długich badań nie zmienia', () => {
    const h = (id: 'e_kupiec' | 'k_hart' | 'w_ostrze', l: number) => techCost(id, l).ms / 3600000;
    expect(h('e_kupiec', 0)).toBeCloseTo(5 / 60, 9);          // pierwsze poziomy dalej minuty
    expect(h('e_kupiec', 19)).toBeCloseTo(6, 9);              // ostatni: 6 h (dawniej 84 min)
    expect(h('e_kupiec', 9)).toBeCloseTo(6 * 0.25, 9);        // połowa drogi: ¼ progu
    expect(h('k_hart', 19)).toBeCloseTo(6, 9);
    expect(h('w_ostrze', 19)).toBe(48);                      // Ostrze już dłuższe — bez zmian
    expect(h('k_hart', 20)).toBeCloseTo((24 + 0.12 * 40) / 2, 5); // II stopień bez progu
  });

  it('Nocna zmiana: poziomy 1–4 bez zmian, 5–12 ×3 Księgi i złoto, ostatni 24 h', () => {
    expect(techCost('e_noc', 3)).toEqual({ books: 4, gold: 1709, ms: 40 * 60000 });
    expect(techCost('e_noc', 11)).toEqual({ books: 36, gold: 3 * 268172, ms: 24 * 3600000 });
    let b = 0, g = 0, t = 0;
    for (let l = 0; l < 12; l++) { const c = techCost('e_noc', l); b += c.books; g += c.gold; t += c.ms; }
    expect(b).toBe(214);
    expect(g).toBe(1659234);
    expect(t / 3600000).toBeCloseTo(104.7, 0);
  });

  it('stary zapis: poziomy się podwajają, trwające badanie kończy dawny poziom', () => {
    const { s } = makeGame(3);
    s.forge.lvl = 20;
    s.tech.lv = { e_kupiec: 10, k_hart: 4, w_ostrze: 7 };
    s.tech.cur = { id: 'k_hart', left: 1000, total: 5000 };
    const before = techMods(s);
    const raw = JSON.parse(JSON.stringify({ ...s, v: 13 })) as Record<string, unknown>;
    delete (raw.tech as Record<string, unknown>).q;
    // dawne wartości: Kupiec 10 × 2,5%, Hartowanie 4 × 2,5% (+1 poziom w toku)
    (raw.tech as { lv: Record<string, number> }).lv = { e_kupiec: 10, k_hart: 4, w_ostrze: 7 };
    const m = migrate(raw, Date.now());
    expect(m.v).toBe(SAVE_VERSION);
    expect(m.tech.lv).toMatchObject({ e_kupiec: 20, k_hart: 9, w_ostrze: 7 });
    expect(m.tech.cur).toEqual({ id: 'k_hart', left: 1000, total: 5000 });
    expect(m.tech.q).toEqual([]);
    expect(allMods(m).goldPct).toBeCloseTo(25, 9);
    expect(techMods(m).jumpRel).toBeCloseTo(4 * 2.5 + 1.25, 9);
    expect(techMods(m).dmgPct).toBe(before.dmgPct);
    // nowy zapis nie podwaja się drugi raz
    const again = migrate(JSON.parse(JSON.stringify(m)), Date.now());
    expect(again.tech.lv).toMatchObject({ e_kupiec: 20, k_hart: 9 });
  });

  it('serwer: stara aplikacja nie zapisze, gdy na serwerze jest już nowy zapis', () => {
    expect(staleApp(13, 14)).toBe(true);
    expect(staleApp(undefined, 14)).toBe(true);
    expect(staleApp(13, 13)).toBe(false);   // pierwszy zapis po aktualizacji serwera: serwer sam podwoi poziomy
    expect(staleApp(14, 14)).toBe(false);
    expect(staleApp(14, undefined)).toBe(false);
  });
});

describe('kolejka badań', () => {
  it('gdy trwa badanie, kolejne trafiają do kolejki (opłacone od razu), najwyżej 3', () => {
    const { g, s } = makeGame(4);
    rich(s);
    expect(g.research('w_ostrze')).toBe(true);
    const books = s.books;
    const c = techCost('w_ostrze', 1);
    expect(g.research('w_ostrze')).toBe(true);      // ten sam badanie, kolejny poziom
    expect(s.books).toBe(books - c.books);
    expect(s.tech.q).toEqual([{ id: 'w_ostrze', books: c.books, gold: c.gold, ms: c.ms }]);
    expect(techNext(s, 'w_ostrze')).toBe(2);
    expect(g.research('e_kupiec')).toBe(true);
    expect(g.research('w_pancerz')).toBe(true);
    expect(s.tech.q).toHaveLength(TECH_QUEUE);
    expect(techBlock(s, 'k_hart')).toBe('busy');
    expect(g.research('k_hart')).toBe(false);
    expect(validateSave(s)).toEqual([]);
  });

  it('czas przechodzi na kolejne badania z kolejki (także offline)', () => {
    const { g, ctx, s } = makeGame(5);
    rich(s);
    g.research('e_kupiec'); g.research('e_kupiec'); g.research('e_gornik');
    const t = s.tech.cur!.left + s.tech.q[0].ms + 1000;
    expect(tickResearch(ctx, t, true)).toEqual(['e_kupiec', 'e_kupiec']);
    expect(s.tech.lv.e_kupiec).toBe(2);
    expect(s.tech.cur!.id).toBe('e_gornik');
    expect(s.tech.cur!.left).toBe(s.tech.cur!.total - 1000);
    expect(s.tech.q).toEqual([]);
    const r = applyOffline(ctx, 24 * 3600000)!;
    expect(r.tech).toBe('e_gornik');
    expect(s.tech.cur).toBeNull();
  });

  it('usunięcie z kolejki zwraca Księgi i złoto, razem z dalszymi poziomami tego samego badania', () => {
    const { g, s } = makeGame(6);
    rich(s);
    g.research('k_hart');
    const books = s.books, gold = s.gold;
    g.research('w_ostrze'); g.research('k_hart'); g.research('w_ostrze');
    expect(s.tech.q.map(e => e.id)).toEqual(['w_ostrze', 'k_hart', 'w_ostrze']);
    expect(g.cancelResearch(0)).toBe(true);
    expect(s.tech.q.map(e => e.id)).toEqual(['k_hart']);
    expect(g.cancelResearch(0)).toBe(true);
    expect(s.books).toBe(books);
    expect(s.gold).toBe(gold);
    expect(g.cancelResearch(0)).toBe(false);
  });

  it('serwer: kolejka za długa, bez trwającego badania albo z zawyżonym zwrotem — odrzucona', () => {
    const { g, s } = makeGame(7);
    rich(s);
    g.research('w_ostrze'); g.research('w_pancerz');
    expect(validateSave(s)).toEqual([]);
    s.tech.q[0].books *= 10;
    expect(validateSave(s).join()).toContain('kolejka badań');
    s.tech.q[0].books /= 10;
    s.tech.q.push({ ...s.tech.q[0] }, { ...s.tech.q[0] }, { ...s.tech.q[0] });
    expect(validateSave(s).join()).toContain('kolejka badań');
    s.tech.q = [s.tech.q[0]]; s.tech.cur = null;
    expect(validateSave(s).join()).toContain('kolejka badań');
  });
});

describe('miejsca w kolejce za Klejnoty', () => {
  it('pierwsze za darmo, drugie 150, trzecie 500 — po kolei', () => {
    const { g, s } = makeGame(10);
    s.books = 1e7; s.gold = 1e15; s.forge.lvl = 30;
    expect(techSlots(s)).toBe(1);
    expect(techSlotNext(s)).toEqual({ id: 'kolejka2', gems: 150 });
    g.research('w_ostrze'); g.research('w_ostrze');
    expect(techBlock(s, 'w_pancerz')).toBe('busy');
    s.shop.once = ['kolejka3'];             // trzecie bez drugiego się nie liczy
    expect(techSlots(s)).toBe(1);
    s.shop.once = [];
    s.gems = 149;
    expect(g.buyTechSlot()).toBe(false);
    s.gems = 700;
    expect(g.buyTechSlot()).toBe(true);
    expect(s.gems).toBe(550);
    expect(techSlots(s)).toBe(2);
    expect(g.research('w_pancerz')).toBe(true);
    expect(g.buyTechSlot()).toBe(true);
    expect(s.gems).toBe(50);
    expect(techSlots(s)).toBe(TECH_QUEUE);
    expect(techSlotNext(s)).toBeNull();
    expect(g.buyTechSlot()).toBe(false);
  });
});

describe('Mistrzostwo gałęzi', () => {
  it('otwiera się po I stopniu wszystkich badań gałęzi i dodaje premię bez końca', () => {
    const { g, ctx, s } = makeGame(8);
    rich(s);
    const m = masteryOf('ekonomia');
    expect(m).toBe('m_ekonomia');
    expect(techBlock(s, m)).toBe('branch');
    for (const id of branchBase('ekonomia')) s.tech.lv[id] = TECH[id].max;
    expect(branchBaseDone(s, 'ekonomia')).toEqual([72, 72]); // Kupiec 20, Górnik 20, Nocna zmiana 12, Poszukiwacz 20
    expect(techBlock(s, m)).toBeNull();
    const gold = allMods(s).goldPct;
    const c0 = techCost(m, 0), c1 = techCost(m, 1);
    expect(c1.books - c0.books).toBe(20);
    expect(c0.ms).toBe(3600000);
    expect(techCost(m, 100).ms).toBe(12 * 3600000);
    g.research(m);
    tickResearch(ctx, c0.ms, true);
    expect(allMods(s).goldPct).toBeCloseTo(gold + 0.5, 9);
    expect(validateSave(s)).toEqual([]);
  });

  it('Mistrzostwo Walki: obrażenia i zdrowie; nie liczy się do osiągnięcia „Uczony kowal”', () => {
    const { s } = makeGame(9);
    s.tech.lv.m_walka = 4;
    expect(techMods(s).dmgPct).toBe(2);
    expect(techMods(s).hpPct).toBe(2);
    expect(TECH_IDS.filter(id => TECH[id].mastery)).toHaveLength(4);
  });
});

describe('kalendarz logowania: 7. dzień', () => {
  it('daje też 10 Klejnotów', () => {
    const { s } = makeGame(11);
    expect(loginItem(s, 6).gems).toBe(10);
    expect(loginItem(s, 5).gems).toBeUndefined();
  });
});
