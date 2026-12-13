/// <reference path="../server/types/nakama-runtime.d.ts" />
// Oferty specjalne na serwerze: zakup testowy i zakup w Google Play (atrapa Nakamy i odpowiedzi Google), oferta raz na konto.
import { describe, expect, it } from 'vitest';
import { buildSync } from 'esbuild';
import vm from 'node:vm';
import { newState } from '../src/engine/state';
import type { GameState } from '../src/engine/types';

const code = buildSync({
  entryPoints: ['server/src/main.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2017', write: false, logLevel: 'silent',
}).outputFiles[0].text;
const ctxVm = vm.createContext({});
vm.runInContext('"use strict";\n' + code, ctxVm);
const g = ctxVm as unknown as Record<string, (...a: unknown[]) => string>;
const log = { warn: () => {}, info: () => {}, error: () => {}, debug: () => {} };
const HOUR = 3600000;

function makeNk() {
  const store = new Map<string, { value: unknown; version: string }>();
  const wallet: Record<string, number> = {};
  let ver = 0;
  const key = (c: string, k: string, u: string) => `${c}|${k}|${u}`;
  const nk = {
    storageRead: (reqs: { collection: string; key: string; userId: string }[]) => reqs.flatMap(r => {
      const o = store.get(key(r.collection, r.key, r.userId));
      return o ? [{ ...r, value: JSON.parse(JSON.stringify(o.value)), version: o.version }] : [];
    }),
    storageWrite: (ws: { collection: string; key: string; userId: string; value: unknown; version?: string }[]) => ws.map(w => {
      const id = key(w.collection, w.key, w.userId);
      const cur = store.get(id);
      if (w.version === '*' && cur) throw new Error('exists');
      if (w.version && w.version !== '*' && (!cur || cur.version !== w.version)) throw new Error('version');
      const v = String(++ver);
      store.set(id, { value: JSON.parse(JSON.stringify(w.value)), version: v });
      return { version: v };
    }),
    uuidv4: () => 'u' + (++ver),
    sha256Hash: (s: string) => 'h' + s.padEnd(40, '0'),
    accountGetId: () => ({ wallet: { ...wallet }, user: { username: 'x' } }),
    walletUpdate: (_u: string, ch: Record<string, number>) => {
      for (const [k, v] of Object.entries(ch)) wallet[k] = (wallet[k] ?? 0) + v;
      return { updated: { ...wallet } };
    },
    // Atrapa konta usługi i odpowiedzi Google: zapłacony zakup tego produktu.
    fileRead: () => JSON.stringify({ client_email: 'test@example.com', private_key: 'TEST PRIVATE KEY' }),
    purchaseValidateGoogle: (userId: string, receipt: string) => {
      const r = JSON.parse(receipt) as { productId: string; purchaseToken: string };
      return { validatedPurchases: [{ userId, productId: r.productId, transactionId: 'GPA.' + r.purchaseToken, refundTime: 0, providerResponse: JSON.stringify({ purchaseState: 0 }) }] };
    },
  };
  return { nk: nk as unknown as nkruntime.Nakama, store, wallet };
}

/** Gracz z kuźnią na poziomie `forge`; oferty: id → ile godzin temu się zaczęła. */
function player(store: Map<string, { value: unknown; version: string }>, forge: number, offers: Record<string, number>) {
  const now = Date.now();
  const s: GameState = newState(now);
  s.forge.lvl = forge;
  s.offers = Object.fromEntries(Object.entries(offers).map(([id, h]) => [id, { t: now - h * HOUR }]));
  store.set('save|state|p1', { value: { state: s, savedAt: now, power: 1000 }, version: 'v1' });
}
const pending = (store: Map<string, { value: unknown; version: string }>) =>
  ((store.get('clan|rewards|p1')?.value as { list?: { why: string; r: Record<string, unknown> }[] })?.list ?? []);

describe('oferty specjalne na serwerze', () => {
  const test = { userId: 'p1', username: 'p1', env: { TEST_SPEED: '10' } };
  const live = { userId: 'p1', username: 'p1', env: {} };

  it('zakup testowy: zawartość z zapisu, oferta raz na konto', () => {
    const { nk, store, wallet } = makeNk();
    player(store, 12, { r_mithril: 1 });
    const r = JSON.parse(g.rpcIapTest(test, log, nk, JSON.stringify({ product: 'oferta_399', offer: 'r_mithril' })));
    expect(r.offer).toBe('r_mithril');
    expect(r.got.gems).toBe(200);
    expect(r.got.ores).toEqual({ 3: 200 });
    expect(r.got.gold).toBeGreaterThan(0);
    expect(wallet.gems).toBe(200);
    expect(r.shop.once).toContain('r_mithril');
    expect(pending(store).map(x => x.r.ores)).toEqual([{ 3: 200 }]);
    expect(() => g.rpcIapTest(test, log, nk, JSON.stringify({ product: 'oferta_399', offer: 'r_mithril' }))).toThrow(/już kupiona/);
  });

  it('zakup testowy: oferta wygasła, nierozpoczęta albo z innej ceny — odmowa; bez trybu testowego — odmowa', () => {
    const { nk, store } = makeNk();
    player(store, 12, { r_srebro: 80, r_mithril: 1 });
    expect(() => g.rpcIapTest(test, log, nk, JSON.stringify({ product: 'oferta_399', offer: 'r_srebro' }))).toThrow(/wygasła/);
    expect(() => g.rpcIapTest(test, log, nk, JSON.stringify({ product: 'oferta_399', offer: 'r_adamantyt' }))).toThrow(/zapisu tego etapu/);
    expect(() => g.rpcIapTest(test, log, nk, JSON.stringify({ product: 'oferta_1999', offer: 'r_mithril' }))).toThrow(/Nie ma takiej oferty/);
    expect(() => g.rpcIapTest(live, log, nk, JSON.stringify({ product: 'oferta_399', offer: 'r_mithril' }))).toThrow(/trybie testowym/);
  });

  it('Google Play: oferta wydana raz na zakup, ponowna płatność za kupioną ofertę daje same Klejnoty', () => {
    const { nk, store, wallet } = makeNk();
    player(store, 12, { r_mithril: 1 });
    const buy = (token: string, offer?: string) => JSON.parse(g.rpcIapGoogle(live, log, nk, JSON.stringify({ product: 'oferta_399', offer, token })));
    const a = buy('t1', 'r_mithril');
    expect(a).toMatchObject({ given: 1, done: true, offer: 'r_mithril' });
    expect(wallet.gems).toBe(200);
    expect(buy('t1', 'r_mithril')).toMatchObject({ given: 0, done: true }); // ten sam zakup drugi raz
    expect(wallet.gems).toBe(200);
    const b = buy('t2', 'r_mithril');
    expect(b).toMatchObject({ given: 1, offer: 'r_mithril', got: { gems: 200 } });
    expect(wallet.gems).toBe(400);
    expect(pending(store)).toHaveLength(1); // rudy i złoto tylko z pierwszego zakupu
  });

  it('Google Play: zapis bez etapu oferty — zakup czeka i przechodzi po zapisie; bez wskazania serwer wybiera ofertę', () => {
    const { nk, store } = makeNk();
    player(store, 11, { r_srebro: 30 });
    const buy = (token: string, offer?: string) => JSON.parse(g.rpcIapGoogle(live, log, nk, JSON.stringify({ product: 'oferta_399', offer, token })));
    expect(() => buy('t1', 'r_mithril')).toThrow(/zapisu tego etapu/);
    player(store, 12, { r_srebro: 30, r_mithril: 0 });
    expect(buy('t1', 'r_mithril')).toMatchObject({ given: 1, offer: 'r_mithril' });
    expect(buy('t3')).toMatchObject({ given: 1, offer: 'r_srebro' }); // zakup dokańczany bez wskazania
  });
});

describe('miejsca w kolejce badań na serwerze', () => {
  const ctx = { userId: 'p1', username: 'p1', env: {} };
  it('kupuje po kolei za Klejnoty z portfela i zapisuje na liście jednorazowych zakupów', () => {
    const { nk, store, wallet } = makeNk();
    player(store, 20, {});
    wallet.gems = 640;
    const r1 = JSON.parse(g.rpcTechSlot(ctx, log, nk, '{}')) as { gems: number; shop: { once: string[] } };
    expect(wallet.gems).toBe(490);
    expect(r1.shop.once).toEqual(['kolejka2']);
    expect(() => g.rpcTechSlot(ctx, log, nk, '{}')).toThrow(/Klejnotów/);
    expect(wallet.gems).toBe(490);
    wallet.gems = 500;
    const r2 = JSON.parse(g.rpcTechSlot(ctx, log, nk, '{}')) as { shop: { once: string[] } };
    expect(r2.shop.once).toEqual(['kolejka2', 'kolejka3']);
    expect(wallet.gems).toBe(0);
    expect(() => g.rpcTechSlot(ctx, log, nk, '{}')).toThrow(/już kupione/);
  });
});

describe('Klejnoty za 7. dzień kalendarza logowania', () => {
  const st = (idx: number, days: number) => { const s = newState(Date.now()); s.login = { last: '2026-12-01', idx }; s.stats.days = days; return s; };
  it('przy zapisie po odebraniu 7. dnia: +10 do portfela, najwyżej raz na 5,5 dnia', () => {
    const { nk, wallet } = makeNk();
    const t0 = Date.UTC(2026, 11, 7);
    expect(g.loginGemsOnSave(nk, 'p1', st(6, 6), st(0, 7), t0)).toBe(true);
    expect(wallet.gems).toBe(10);
    expect(g.loginGemsOnSave(nk, 'p1', st(6, 13), st(0, 14), t0 + 3 * 86400000)).toBe(false); // za wcześnie
    expect(g.loginGemsOnSave(nk, 'p1', st(2, 2), st(3, 3), t0 + 7 * 86400000)).toBe(false);   // zwykły dzień
    expect(g.loginGemsOnSave(nk, 'p1', st(5, 12), st(1, 14), t0 + 7 * 86400000)).toBe(true);  // dwa dni naraz, przez 7.
    expect(wallet.gems).toBe(20);
    expect(g.loginGemsOnSave(nk, 'p1', null, st(0, 7), t0 + 30 * 86400000)).toBe(false);      // bez poprzedniego zapisu
    expect(g.loginGemsOnSave(nk, 'p1', st(6, 20), st(1, 0), t0 + 30 * 86400000)).toBe(false); // nowa gra po resecie
  });
});

describe('Samouczek na serwerze: darmowe przyspieszenie i Klejnoty za krok', () => {
  const ctx = { userId: 'p1', username: 'p1', env: {} };
  const saveWith = (store: Map<string, { value: unknown; version: string }>, lvl: number, up: number) => {
    const s = newState(Date.now());
    s.forge.lvl = lvl; s.forge.up = up; s.forge.left = 60000;
    store.set('save|state|p1', { value: { state: s, savedAt: Date.now(), power: 1000 }, version: 'v' + up });
  };
  it('pierwsze przyspieszenie ulepszenia do 3. poziomu za darmo, raz na konto; wyżej i drugi raz płatne', () => {
    const { nk, store, wallet } = makeNk();
    saveWith(store, 1, 2);
    const r = JSON.parse(g.rpcSpeedup(ctx, log, nk, JSON.stringify({ what: 'forge', key: 2 }))) as { cost: number; shop: { once: string[] }; boost: { lvl: number } };
    expect(r.cost).toBe(0);
    expect(r.shop.once).toContain('przyspieszenie-gratis');
    expect(r.boost.lvl).toBe(2);
    saveWith(store, 2, 3);
    expect(() => g.rpcSpeedup(ctx, log, nk, JSON.stringify({ what: 'forge', key: 3 }))).toThrow(/Za mało Klejnotów/);
    wallet.gems = 5;
    expect((JSON.parse(g.rpcSpeedup(ctx, log, nk, JSON.stringify({ what: 'forge', key: 3 }))) as { cost: number }).cost).toBe(1);
    expect(wallet.gems).toBe(4);
  });
  it('bez darmowego przy ulepszeniu powyżej 3. poziomu', () => {
    const { nk, store } = makeNk();
    saveWith(store, 3, 4);
    expect(() => g.rpcSpeedup(ctx, log, nk, JSON.stringify({ what: 'forge', key: 4 }))).toThrow(/Za mało Klejnotów/);
  });
  it('Klejnoty za „Ulepsz kuźnię” przy zapisie, raz na konto', () => {
    const { nk, wallet } = makeNk();
    const st = (tut: number) => { const s = newState(Date.now()); s.tut = tut; return s; };
    expect(g.tutGemsOnSave(nk, 'p1', st(3), st(4))).toBe(10);
    expect(wallet.gems).toBe(10);
    expect(g.tutGemsOnSave(nk, 'p1', st(0), st(8))).toBe(0);   // już dane
    expect(g.tutGemsOnSave(nk, 'p1', st(4), st(6))).toBe(0);   // inne kroki bez Klejnotów
    expect(wallet.gems).toBe(10);
    const b = makeNk();
    expect(g.tutGemsOnSave(b.nk, 'p2', null, st(2))).toBe(0);  // jeszcze przed krokiem
    expect(g.tutGemsOnSave(b.nk, 'p2', st(8), st(8))).toBe(0); // samouczek ukończony przed zmianą: bez Klejnotów
  });
});

describe('Polecany klan', () => {
  const ctx = { userId: 'p1', username: 'p1', env: {} };
  it('bez klanu: najlepszy otwarty klan z miejscem w języku gracza; bez otwartych: null', () => {
    const { nk } = makeNk();
    const groups = [
      { id: 'g1', name: 'Pełni', edgeCount: 30, maxCount: 30, langTag: 'pl', description: '', metadata: { tag: 'PEL', mode: 'open' } },
      { id: 'g2', name: 'Zamknięci', edgeCount: 10, maxCount: 30, langTag: 'pl', description: '', metadata: { tag: 'ZAM', mode: 'closed' } },
      { id: 'g3', name: 'Angole', edgeCount: 20, maxCount: 30, langTag: 'en', description: '', metadata: { tag: 'ENG', mode: 'open' } },
      { id: 'g4', name: 'Bractwo', edgeCount: 5, maxCount: 30, langTag: 'pl', description: 'Kujemy razem', metadata: { tag: 'BRA', mode: 'open' } },
    ];
    const n = nk as unknown as Record<string, unknown>;
    n.groupsList = () => ({ groups });
    n.userGroupsList = () => ({ userGroups: [] });
    const r = JSON.parse(g.rpcClanSuggest(ctx, log, nk, JSON.stringify({ lang: 'pl' }))) as { clan: { id: string; desc: string } | null };
    expect(r.clan?.id).toBe('g4');
    const r2 = JSON.parse(g.rpcClanSuggest(ctx, log, nk, JSON.stringify({ lang: 'en' }))) as { clan: { id: string } | null };
    expect(r2.clan?.id).toBe('g3');
    n.groupsList = () => ({ groups: groups.slice(0, 2) });
    expect(JSON.parse(g.rpcClanSuggest(ctx, log, nk, '{}')).clan).toBeNull();
  });
});
