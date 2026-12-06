/// <reference path="../server/types/nakama-runtime.d.ts" />
// Przedmioty Zbrojowni od serwera: dzienny limit i podpis przypisany do konta (atrapa Nakamy z prawdziwym SHA-256).
import { describe, expect, it } from 'vitest';
import { buildSync } from 'esbuild';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { newState } from '../src/engine/state';
import type { GameState, Item } from '../src/engine/types';

const code = buildSync({
  entryPoints: ['server/src/main.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2017', write: false, logLevel: 'silent',
}).outputFiles[0].text;
const ctxVm = vm.createContext({});
vm.runInContext('"use strict";\n' + code, ctxVm);
const g = ctxVm as unknown as Record<string, (...a: any[]) => any>;
const log = { warn: () => {}, info: () => {}, error: () => {}, debug: () => {} };

function makeNk() {
  const store = new Map<string, { value: unknown; version: string }>();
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
    uuidv4: () => 'uuid-' + (++ver) + '-' + Math.random(),
    sha256Hash: (s: string) => createHash('sha256').update(s).digest('hex'),
  };
  return { nk: nk as unknown as nkruntime.Nakama, store };
}

function player(store: Map<string, { value: unknown; version: string }>, uid: string) {
  const s: GameState = newState(Date.now());
  s.forge.lvl = 30; s.maxLand = 6;
  store.set(`save|state|${uid}`, { value: { state: s, savedAt: Date.now(), power: 1000 }, version: 'v1' });
  return s;
}
const ctxOf = (uid: string) => ({ userId: uid, username: uid, env: {} });

describe('Zbrojownia na serwerze', () => {
  it('wydaje najwyżej 18 przedmiotów dziennie na konto', () => {
    const { nk, store } = makeNk();
    player(store, 'p1');
    const sync = () => (JSON.parse(g.rpcObiegSync(ctxOf('p1'), log, nk, JSON.stringify({ want: 6 }))).items as Item[]).length;
    expect([sync(), sync(), sync(), sync()]).toEqual([6, 6, 6, 0]);
    store.set('obieg|day|p1', { value: { day: '2000-01-01', n: 18 }, version: 'x' }); // wczoraj: limit od nowa
    expect(sync()).toBe(6);
  });

  it('przedmiot od serwera liczy się tylko na koncie, dla którego go wydano', () => {
    const { nk, store } = makeNk();
    const s1 = player(store, 'p1');
    const s2 = player(store, 'p2');
    const it = (JSON.parse(g.rpcObiegSync(ctxOf('p1'), log, nk, JSON.stringify({ want: 1 }))).items as Item[])[0];
    const check = (uid: string, s: GameState) => g.verifiedEq(g.proofFor(nk, uid, s), { ...s, eq: { [it.slot]: it } }, []);
    expect(check('p1', s1).bad).toEqual([]);
    expect(check('p2', s2).bad).toEqual([it.slot]);
    // dawny podpis (bez konta) dalej działa
    const old = { ...it, sig: undefined } as Item;
    old.sig = g.signItem(nk, g.signSecret(nk), old);
    expect(g.verifiedEq(g.proofFor(nk, 'p2', s2), { ...s2, eq: { [old.slot]: old } }, []).bad).toEqual([]);
  });
});
