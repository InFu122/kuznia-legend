import { describe, expect, it } from 'vitest';
import { EVENT, EVENT_MILESTONES, EVENTS, LOOK_DUP, PASS_LEVELS, SEASON_YEAR, SKIN_IDS, passLevelsFor, seasonDef } from '../src/data';
import { heroKey, heroPixels, avatarPixels } from '../src/art/actors';
import { cleanReward } from '../src/engine/clan';
import { unlockLook } from '../src/engine/cosmetics';
import { milestoneReward } from '../src/engine/events';
import { grant } from '../src/engine/reward';
import { tickForge } from '../src/engine/forge';
import { GOLD_SKIN_FORGE } from '../src/data';
import { passItemsReward } from '../src/engine/shop';
import { migrate, newState } from '../src/engine/state';
import { T0, makeGame } from './helpers';

describe('wygląd: stroje i ramki', () => {
  it('nowa gra: strój kowala i prosta ramka', () => {
    const s = newState(T0);
    expect(s.look).toEqual({ skin: 'zwykly', frame: 'prosta', nick: 'zwykly', skins: ['zwykly'], frames: ['prosta'], nicks: ['zwykly'] });
  });

  it('odblokowanie i wybór; nieznane i zablokowane odrzucone', () => {
    const { g, s } = makeGame();
    expect(g.setSkin('szkarlat')).toBe(false);
    expect(unlockLook(s, ['szkarlat', 'nieznany', 'szkarlat'], ['iskra'])).toBe(true);
    expect(s.look.skins).toEqual(['zwykly', 'szkarlat']);
    expect(unlockLook(s, ['szkarlat'], [])).toBe(false);
    expect(g.setSkin('szkarlat')).toBe(true);
    expect(g.setFrame('iskra')).toBe(true);
    expect(s.look.skin).toBe('szkarlat');
    expect(s.look.frame).toBe('iskra');
  });

  it('sezony kalendarza rocznego: kosmetyki sezonu, dawne jednorazowe, duplikat za Klejnoty', () => {
    const { s } = makeGame();
    expect(seasonDef(3).n).toBe('Burza Przełęczy');
    expect(seasonDef(4)).toMatchObject({ n: 'Szron Gór', frame: 'lodowiec', cape: 'mrozny' });
    expect(seasonDef(4 + SEASON_YEAR.length).n).toBe('Szron Gór');
    const L = passLevelsFor(4);
    expect(passItemsReward(L[19].free, s).frames).toEqual(['lodowiec']);
    expect(passItemsReward(L[29].prem, s).skins).toEqual(['mrozny']);
    expect(passItemsReward(L[24].free, s).skins).toEqual(['nocny']);
    expect(passItemsReward(L[24].prem, s).skins).toEqual(['szkarlat']);
    unlockLook(s, ['mrozny', 'nocny', 'szkarlat'], ['lodowiec', 'przepustka']);
    expect(passItemsReward(L[29].prem, s)).toMatchObject({ gems: 100 + LOOK_DUP.cape });
    expect(passItemsReward(L[29].prem, s).skins).toBeUndefined();
    expect(passItemsReward(L[19].free, s)).toMatchObject({ gems: 15 + LOOK_DUP.frame });
    expect(passItemsReward(L[24].free, s)).toEqual({ gems: 15 });
    expect(passItemsReward(L[9].prem, s).frames).toBeUndefined();
    // sezon bez własnych kosmetyków: dawne nagrody jak dotąd
    expect(passItemsReward(passLevelsFor(5)[19].free, s).skins).toBeUndefined();
  });

  it('nagrody: przepustka, wydarzenie, kuźnia 100, serwer', () => {
    const { g, ctx, s } = makeGame();
    const r30 = passItemsReward(PASS_LEVELS[29].prem, s);
    expect(r30.skins).toEqual(['szkarlat']);
    expect(passItemsReward(PASS_LEVELS[9].prem, s).frames).toEqual(['przepustka']);
    expect(passItemsReward(PASS_LEVELS[19].free, s).skins).toEqual(['nocny']);
    const last = milestoneReward(0, EVENT_MILESTONES.length - 1, s);
    expect(last.skins).toEqual([EVENTS.kuznia.skin]);
    expect(last.frames).toEqual([EVENTS.kuznia.frame]);
    expect(milestoneReward(0, 0, s).skins).toBeUndefined();
    grant(ctx, last);
    expect(s.look.skins).toContain('ognisty');
    expect(s.look.frames).toContain('iskra');
    // strój „Złoty Kowal” za 100. poziom kuźni (dawniej za Dziedzictwo)
    const skin = s.look.skin;
    expect(s.look.skins).not.toContain('zloty');
    s.forge = { lvl: GOLD_SKIN_FORGE - 1, up: GOLD_SKIN_FORGE, left: 1000 };
    tickForge(g.ctx, 2000);
    expect(s.forge.lvl).toBe(GOLD_SKIN_FORGE);
    expect(s.look.skins).toContain('zloty');
    expect(s.look.skin).toBe(skin);
    const c = cleanReward({ skins: ['mistrz', 'zly' as never], frames: ['diament', 'x' as never] });
    expect(c.skins).toEqual(['mistrz']);
    expect(c.frames).toEqual(['diament']);
    expect(EVENT.FLOORS).toBe(10);
  });

  it('migracja: śmieci w wyglądzie naprawione', () => {
    const m = migrate({ v: 13, look: { skin: 'mistrz', frame: 'zly', skins: ['lowca', 7, 'zly'], frames: 'x' } }, T0);
    expect(m.look.skins).toEqual(['zwykly', 'lowca']);
    expect(m.look.skin).toBe('zwykly');
    expect(m.look.frame).toBe('prosta');
    expect(migrate({ v: 13, look: { skin: 'lowca', frame: 'prosta', skins: ['lowca'], frames: [] } }, T0).look.skin).toBe('lowca');
  });

  it('każdy strój rysuje innego bohatera i awatar', () => {
    const keys = new Set(SKIN_IDS.map(k => heroKey({}, k)));
    expect(keys.size).toBe(SKIN_IDS.length);
    const sig = (a: Uint8ClampedArray) => Array.from(a).join(',');
    expect(new Set(SKIN_IDS.map(k => sig(heroPixels({}, k)))).size).toBe(SKIN_IDS.length);
    expect(avatarPixels('zwykly').length).toBe(22 * 22 * 4);
  });
});
