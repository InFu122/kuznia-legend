// Oferty specjalne: start przy kamieniu milowym, czas trwania, zakup raz na konto i wybór oferty dla produktu Google Play.
import { describe, expect, it } from 'vitest';
import { OFFERS, OFFER_IDS, OFFER_PRODUCTS } from '../src/data';
import { goldWaveOf } from '../src/engine/formulas';
import {
  activeOffers, buyOfferLocal, checkOffers, markOfferBought, offerBlock, offerBought, offerEnds, offerForProduct, offerReward,
} from '../src/engine/offers';
import { makeGame } from './helpers';

const DAY = 86400000;

describe('oferty specjalne', () => {
  it('każdy produkt Google Play ma swoją cenę i oferty mają 3, 5 albo 7 dni', () => {
    expect(OFFER_PRODUCTS.sort()).toEqual(['oferta_1799', 'oferta_1999', 'oferta_399', 'oferta_799', 'oferta_999']);
    for (const id of OFFER_IDS) expect([3, 5, 7]).toContain(OFFERS[id].days);
  });

  it('nowa ruda w kuźni uruchamia ofertę raz i pokazuje ją w oknie', () => {
    const { ctx, s, events, advance } = makeGame();
    s.offers = {};
    expect(checkOffers(ctx)).toEqual([]);
    s.forge.lvl = 5;
    expect(checkOffers(ctx)).toEqual(['r_srebro']);
    expect(events.filter(e => e.t === 'modal').map(e => e.t === 'modal' && e.m)).toEqual([{ kind: 'offer', id: 'r_srebro' }]);
    expect(checkOffers(ctx)).toEqual([]);
    expect(activeOffers(s, ctx.now())).toEqual(['r_srebro']);
    advance(3 * DAY - 1000);
    expect(activeOffers(s, ctx.now())).toEqual(['r_srebro']);
    advance(2000);
    expect(activeOffers(s, ctx.now())).toEqual([]);
    expect(offerBlock(s, 'r_srebro', ctx.now())).toBe('Ta oferta już wygasła.');
  });

  it('stary zapis: osiągnięte kamienie milowe nie uruchamiają ofert wstecz', () => {
    const { ctx, s } = makeGame();
    delete s.offers;
    s.forge.lvl = 30; s.maxLand = 5;
    expect(checkOffers(ctx)).toEqual([]);
    const o = ctx.s.offers ?? {};
    expect(o.r_adamantyt).toEqual({ t: 0, skip: true });
    expect(o.akt2).toEqual({ t: 0, skip: true });
    s.forge.lvl = 40;
    expect(checkOffers(ctx)).toEqual(['r_obsydian']);
  });

  it('aktywne oferty od tej, która najszybciej znika', () => {
    const { ctx, s, advance } = makeGame();
    s.offers = {};
    s.maxLand = 4;
    checkOffers(ctx); // kuźnia na 1. poziomie: tylko akt2
    advance(DAY);
    s.forge.lvl = 5;
    checkOffers(ctx);
    // akt2: 5 dni od T0, r_srebro: 3 dni od T0 + 1 dzień
    expect(offerEnds(s, 'akt2')).toBeGreaterThan(offerEnds(s, 'r_srebro'));
    expect(activeOffers(s, ctx.now())).toEqual(['r_srebro', 'akt2']);
  });

  it('zakup bez serwera: zawartość od razu, oferta znika i drugi raz się nie da', () => {
    const { ctx, s } = makeGame();
    s.offers = {};
    s.forge.lvl = 12;
    checkOffers(ctx);
    const gems = s.gems, gold = s.gold, ore = s.ores[3];
    const r = buyOfferLocal(ctx, 'r_mithril');
    expect(r).toEqual({ gems: 200, gold: goldWaveOf(s) * 1000, ores: { 3: 200 } });
    expect(s.gems - gems).toBe(200);
    expect(s.gold - gold).toBe(goldWaveOf(s) * 1000);
    expect(s.ores[3] - ore).toBe(200);
    expect(offerBought(s, 'r_mithril')).toBe(true);
    expect(activeOffers(s, ctx.now())).not.toContain('r_mithril');
    expect(buyOfferLocal(ctx, 'r_mithril')).toBeNull();
    expect(offerBlock(s, 'r_mithril', ctx.now())).toBe('Ta oferta jest już kupiona.');
  });

  it('oferty nierozpoczętej nie da się kupić', () => {
    const { ctx, s } = makeGame();
    s.offers = {};
    expect(buyOfferLocal(ctx, 'akt4')).toBeNull();
    expect(offerBlock(s, 'akt4', ctx.now())).toBe('Ta oferta jeszcze się nie zaczęła.');
  });

  it('ruda unikalna bez ukończonego kompletu zamienia się w rzadką rudę krainy', () => {
    const { s } = makeGame();
    s.maxLand = 12;
    const r = offerReward(s, 'akt4');
    expect(r.uniq).toBeUndefined();
    expect(Object.values(r.ores ?? {}).reduce((a: number, b) => a + (b ?? 0), 0)).toBe(90);
    expect(r.seals).toBe(4);
  });

  describe('zakup z Google Play: która oferta dostaje produkt', () => {
    function started() {
      const h = makeGame();
      h.s.offers = {};
      h.s.forge.lvl = 5;
      checkOffers(h.ctx); // r_srebro
      h.advance(DAY);
      h.s.forge.lvl = 12;
      checkOffers(h.ctx); // r_mithril
      return h;
    }

    it('oferta wskazana przez grę, jeśli pasuje do produktu i zapisu', () => {
      const { s } = started();
      expect(offerForProduct(s, 'oferta_399', 'r_mithril')).toEqual({ id: 'r_mithril', dup: false });
      expect(offerForProduct(s, 'oferta_799', 'r_mithril')).toBeNull(); // inny produkt
    });

    it('zapis bez etapu gry wskazanej oferty: zakup czeka (bez podmiany na inną ofertę)', () => {
      const { s } = started();
      s.forge.lvl = 11;
      expect(offerForProduct(s, 'oferta_399', 'r_mithril')).toBeNull();
      expect(offerForProduct(s, 'oferta_399', 'r_boska')).toBeNull();
    });

    it('bez wskazania: rozpoczęta oferta, która najszybciej znika', () => {
      const { s } = started();
      expect(offerForProduct(s, 'oferta_399')).toEqual({ id: 'r_srebro', dup: false });
      markOfferBought(s, 'r_srebro', 0);
      expect(offerForProduct(s, 'oferta_399')).toEqual({ id: 'r_mithril', dup: false });
    });

    it('oferta już kupiona: ponowna płatność daje same Klejnoty', () => {
      const { s } = started();
      markOfferBought(s, 'r_srebro', 0);
      markOfferBought(s, 'r_mithril', 0);
      expect(offerForProduct(s, 'oferta_399', 'r_mithril')).toEqual({ id: 'r_mithril', dup: true });
      expect(offerForProduct(s, 'oferta_399')).toEqual({ id: 'r_mithril', dup: true });
    });
  });
});
