// Oferty specjalne (dane: src/data/offers.ts): start przy kamieniu milowym, kilka dni na zakup, każda tylko raz.
// Kupione oferty są w `shop.once` (jak pakiety jednorazowe): z serwerem tę listę ustala serwer, więc gra nie odkupi oferty drugi raz.
import { OFFERS, OFFER_IDS, SETS, SET_FORGE_LVL, SET_IDS, landDef, type OfferDef, type OfferId } from '../data';
import { goldWaveOf } from './formulas';
import type { Ctx } from './context';
import { grant } from './reward';
import { shopToday } from './shop';
import type { GameState, Reward, SetId } from './types';

const DAY = 86400000;

/** Czy gracz osiągnął kamień milowy oferty. */
export const offerMet = (s: GameState, d: OfferDef) =>
  (d.forge === undefined || s.forge.lvl >= d.forge) && (d.land === undefined || s.maxLand >= d.land);

/** Koniec oferty (ms) albo 0, gdy się nie zaczęła. */
export const offerEnds = (s: GameState, id: OfferId) => {
  const o = s.offers?.[id];
  return o && !o.skip ? o.t + OFFERS[id].days * DAY : 0;
};

/** Czy oferta jest już kupiona. */
export const offerBought = (s: GameState, id: OfferId) => !!s.shop?.once?.includes(id);

/** Oferty do kupienia teraz, od najbliższego końca. */
export function activeOffers(s: GameState, now: number): OfferId[] {
  return OFFER_IDS.filter(id => { const o = s.offers?.[id]; return o && !o.skip && !offerBought(s, id) && offerEnds(s, id) > now; })
    .sort((a, b) => offerEnds(s, a) - offerEnds(s, b));
}

/** Dlaczego oferty nie da się teraz kupić (albo null). `slack` — zapas na różnicę zegarów gry i serwera. */
export function offerBlock(s: GameState, id: OfferId, now: number, slack = 0): string | null {
  const d = OFFERS[id];
  if (!d) return 'Nie ma takiej oferty.';
  if (offerBought(s, id)) return 'Ta oferta jest już kupiona.';
  if (!offerMet(s, d)) return 'Ta oferta jeszcze się nie zaczęła.';
  const o = s.offers?.[id];
  if (!o || o.skip) return 'Ta oferta jeszcze się nie zaczęła.';
  if (offerEnds(s, id) + slack <= now) return 'Ta oferta już wygasła.';
  return null;
}

/**
 * Która oferta dostaje zapłacony produkt Google Play (jeden produkt, np. „oferta_399”, mają wszystkie oferty nowej rudy).
 * `want` — oferta wskazana przez grę: musi pasować do produktu i do zapisu (kamień milowy osiągnięty). Bez wskazania
 * (zakup dokańczany później) — rozpoczęta oferta tego produktu, która najszybciej znika. `dup` — oferta była już kupiona:
 * gracz zapłacił drugi raz, więc dostaje same Klejnoty z oferty. null — zapis nie ma jeszcze tego etapu gry (zakup poczeka).
 */
export function offerForProduct(s: GameState, product: string, want?: string): { id: OfferId; dup: boolean } | null {
  const ids = OFFER_IDS.filter(id => OFFERS[id].play === product && offerMet(s, OFFERS[id]));
  if (want) {
    const w = ids.find(id => id === want);
    return w ? { id: w, dup: offerBought(s, w) } : null;
  }
  const open = ids.filter(id => !offerBought(s, id));
  const started = open.filter(id => { const o = s.offers?.[id]; return o && !o.skip; }).sort((a, b) => offerEnds(s, a) - offerEnds(s, b));
  if (started.length) return { id: started[0], dup: false };
  if (open.length) return { id: open[open.length - 1], dup: false };
  return ids.length ? { id: ids[ids.length - 1], dup: true } : null;
}

/** Zawartość ponownie zapłaconej oferty: same Klejnoty. */
export const offerDupReward = (id: OfferId): Reward => ({ gems: OFFERS[id].gems });

/** Oferta kupiona: trafia do `shop.once`. */
export function markOfferBought(s: GameState, id: OfferId, now: number): void {
  s.shop = shopToday(s.shop, now);
  if (!s.shop.once.includes(id)) s.shop.once = [...s.shop.once, id];
}

/** Zakup oferty bez serwera (wersja testowa gry): zawartość od razu. */
export function buyOfferLocal(ctx: Ctx, id: OfferId): Reward | null {
  const s = ctx.s;
  if (offerBlock(s, id, ctx.now())) return null;
  const r = offerReward(s, id);
  markOfferBought(s, id, ctx.now());
  grant(ctx, r);
  return r;
}

/** Ruda unikalna z najdalszego ukończonego kompletu (jak w kalendarzu). */
function bestUniq(s: GameState): SetId | null {
  if (s.forge.lvl < SET_FORGE_LVL) return null;
  const got = SET_IDS.filter(id => s.cleared[SETS[id].land]);
  return got.length ? got.reduce((a, b) => (SETS[b].land > SETS[a].land ? b : a)) : null;
}

/** Zawartość oferty dla gracza (złoto z najdalszego etapu, ruda unikalna z kompletów). */
export function offerReward(s: GameState, id: OfferId): Reward {
  const d = OFFERS[id];
  const r: Reward = { gems: d.gems, gold: goldWaveOf(s) * d.goldWaves };
  if (d.ores) r.ores = { ...d.ores };
  if (d.eggs) r.eggs = { ...d.eggs };
  if (d.stones) r.stones = d.stones;
  if (d.saddles) r.saddles = d.saddles;
  if (d.seals) r.seals = d.seals;
  if (d.uniq) {
    const u = bestUniq(s);
    if (u) r.uniq = { [u]: d.uniq };
    else r.ores = { ...r.ores, [landDef(s.maxLand).rare]: (r.ores?.[landDef(s.maxLand).rare] ?? 0) + 30 * d.uniq };
  }
  return r;
}

/** Zapis sprzed ofert: kamienie milowe już osiągnięte nie uruchamiają ofert wstecz (pierwsza przy następnym). */
export function skipReachedOffers(s: GameState): void {
  s.offers = {};
  for (const id of OFFER_IDS) if (offerMet(s, OFFERS[id])) s.offers[id] = { t: 0, skip: true };
}

/** Nowe kamienie milowe: oferta startuje i raz pokazuje się w oknie. Zwraca nowe oferty. */
export function checkOffers(ctx: Ctx): OfferId[] {
  const s = ctx.s;
  if (!s.offers) skipReachedOffers(s);
  const now = ctx.now();
  const fresh = OFFER_IDS.filter(id => !s.offers![id] && offerMet(s, OFFERS[id]));
  for (const id of fresh) {
    s.offers![id] = { t: now };
    ctx.emit({ t: 'modal', m: { kind: 'offer', id } });
  }
  if (fresh.length) ctx.dirty = true;
  return fresh;
}
