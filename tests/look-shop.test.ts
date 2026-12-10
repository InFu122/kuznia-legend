import { describe, expect, it } from 'vitest';
import { FRAMES, FRAME_IDS, LOOK_SHOP, NICKS, NICK_IDS, lookKey } from '../src/data';
import { FRAME_SHEETS } from '../src/art/frames-data';
import { lookBlock, lookOwned, nickOr, syncShopLook } from '../src/engine/cosmetics';
import { migrate, newState } from '../src/engine/state';
import { validateSave } from '../server/src/validate';
import { T0, makeGame } from './helpers';

describe('wygląd ze sklepu: animowane ramki i style nicku', () => {
  it('towary: unikalne klucze, ceny w Klejnotach, każda animowana ramka ma arkusz klatek', () => {
    expect(new Set(LOOK_SHOP.map(w => w.key)).size).toBe(LOOK_SHOP.length);
    expect(LOOK_SHOP.length).toBe(7);
    for (const w of LOOK_SHOP) expect(w.gems).toBeGreaterThan(0);
    for (const id of FRAME_IDS) if (FRAMES[id].anim) expect(FRAME_SHEETS[id]).toMatch(/^data:image\/png;base64,/);
    expect(NICK_IDS.filter(id => NICKS[id].gems)).toEqual(['zloty', 'zar', 'szron', 'zorza']);
  });

  it('nowa gra i stary zapis: zwykły styl nicku', () => {
    expect(newState(T0).look.nick).toBe('zwykly');
    const m = migrate({ v: 13, look: { skin: 'zwykly', frame: 'prosta', skins: ['zwykly'], frames: ['prosta'] } }, T0);
    expect(m.look.nick).toBe('zwykly');
    expect(m.look.nicks).toEqual(['zwykly']);
    expect(migrate({ v: 14, look: { nick: 'zly', nicks: ['zar', 'zly', 3] } }, T0).look).toMatchObject({ nick: 'zwykly', nicks: ['zwykly', 'zar'] });
    expect(nickOr('zorza')).toBe('zorza');
    expect(nickOr('cokolwiek')).toBe('zwykly');
  });

  it('zakup bez serwera: Klejnoty schodzą, towar trafia na listę kupionych i od razu się zakłada', () => {
    const { g, s } = makeGame();
    s.gems = 1000;
    const key = lookKey('frame', 'plomienna');
    expect(g.buyLook(key)).toBe(true);
    expect(s.gems).toBe(500);
    expect(s.shop.once).toContain(key);
    expect(s.look.frames).toContain('plomienna');
    expect(s.look.frame).toBe('plomienna');
    expect(lookBlock(s, key)).toBe('już kupione');
    expect(g.buyLook(key)).toBe(false);
    expect(s.gems).toBe(500);
    // styl nicku
    expect(g.buyLook(lookKey('nick', 'zloty'))).toBe(true);
    expect(s.look.nick).toBe('zloty');
    expect(s.gems).toBe(200);
    // za mało Klejnotów
    expect(lookBlock(s, lookKey('nick', 'zorza'))).toBe('za mało Klejnotów');
    expect(g.buyLook(lookKey('nick', 'zorza'))).toBe(false);
    expect(g.buyLook('nick:nieznany')).toBe(false);
  });

  it('niekupione ramki i style ze sklepu znikają z zapisu, kupione (lista serwera) się pojawiają', () => {
    const s = newState(T0);
    s.look = { ...s.look, frames: ['prosta', 'zloto', 'krolewska'], frame: 'krolewska', nicks: ['zwykly', 'zorza'], nick: 'zorza' };
    expect(syncShopLook(s)).toBe(true);
    expect(s.look.frames).toEqual(['prosta', 'zloto']);
    expect(s.look.frame).toBe('prosta');
    expect(s.look.nicks).toEqual(['zwykly']);
    expect(s.look.nick).toBe('zwykly');
    // serwer potwierdza zakupy: odblokowane, wybór gracza zostaje, gdy jest kupiony
    s.shop = { ...s.shop, once: ['tq2', lookKey('frame', 'runiczny'), lookKey('nick', 'szron')] };
    s.look = { ...s.look, nick: 'zwykly' };
    expect(syncShopLook(s)).toBe(true);
    expect(s.look.frames).toEqual(['prosta', 'zloto', 'runiczny']);
    expect(s.look.nicks).toEqual(['zwykly', 'szron']);
    expect(lookOwned(s, LOOK_SHOP.find(w => w.id === 'runiczny')!)).toBe(true);
    expect(syncShopLook(s)).toBe(false); // nic się już nie zmienia
  });

  it('zakup z serwera (applyShop) odblokowuje ramkę w grze', () => {
    const { g, s } = makeGame();
    g.applyShop({ gems: 300, shop: { ...s.shop, once: [lookKey('frame', 'krolewska')] } });
    expect(s.look.frames).toContain('krolewska');
    expect(g.setFrame('krolewska')).toBe(true);
    expect(s.look.frame).toBe('krolewska');
  });

  it('spóźniona odpowiedź serwera (zapis sprzed zakupu) nie zdejmuje świeżo kupionej, założonej ramki ani nicku', () => {
    const { g, s } = makeGame();
    const before = { ...s.shop, once: [] as string[] };
    g.applyShop({ gems: 300, shop: { ...s.shop, once: [lookKey('frame', 'krolewska'), lookKey('nick', 'zar')] } });
    expect(g.setFrame('krolewska')).toBe(true);
    expect(g.setNick('zar')).toBe(true);
    g.applyShop({ gems: 300, shop: before }); // odpowiedź na zapis wysłany przed zakupem
    expect(s.look.frame).toBe('krolewska');
    expect(s.look.nick).toBe('zar');
    expect(s.look.frames).toContain('krolewska');
  });

  it('kontrola zapisu na serwerze: znany styl nicku przechodzi, nieznany nie', () => {
    const s = newState(T0);
    s.look = { ...s.look, nicks: ['zwykly', 'zar'], nick: 'zar' };
    expect(validateSave(s).filter(x => x === 'wygląd')).toEqual([]);
    const bad = { ...s, look: { ...s.look, nick: 'zorza' as const } };
    expect(validateSave(bad)).toContain('wygląd');
  });
});
