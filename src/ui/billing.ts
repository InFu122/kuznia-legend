// Płatności Google Play (tylko aplikacja z Google Play na Androidzie; wtyczka @capgo/native-purchases).
//
// Zakup: Google Play pobiera płatność → gra wysyła token zakupu do serwera (iap_google) → serwer sprawdza go
// u Google i wydaje pakiet → dopiero wtedy gra „zużywa” zakup (można kupić ten pakiet znowu). Jeśli coś przerwie
// drogę (brak sieci, zamknięta aplikacja), zakup zostaje niezużyty: gra ponawia go przy starcie i przy otwarciu
// sklepu (`recoverPurchases`). Zakupu niepotwierdzonego przez 3 dni Google sam zwraca graczowi pieniądze.
import { GEM_PACKS, OFFERS, OFFER_PRODUCTS, packByPlayId, playId, type OfferId } from '../data';
import type { IapItem, ServerLink, ShopResp } from '../save/server';
import { isNative } from './pwa';
import { reportCaught } from './report';

type NP = typeof import('@capgo/native-purchases');

/** Błąd zakupu z opisem dla gracza (pokazywany wprost w sklepie). */
export class PlayError extends Error {}
let mod: Promise<NP | null> | null = null;

/**
 * Wywołania wtyczki po kolei. Wtyczka przy każdym wywołaniu otwiera nowe połączenie z Google Play i zamyka poprzednie,
 * więc dwa naraz (np. ceny i niedokończone zakupy przy otwarciu sklepu) przerywały pierwsze: cen nie było („Niedostępny”).
 */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** Czy ta wersja gry ma płatności Google Play (aplikacja z wtyczką). */
export const billingNative = () => isNative() && !!window.Capacitor?.isPluginAvailable?.('NativePurchases');

async function plugin(): Promise<NP | null> {
  if (!billingNative()) return null;
  mod ??= (async () => {
    const m = await import('@capgo/native-purchases');
    // Zakupy zamykamy sami — dopiero po potwierdzeniu przez serwer gry.
    await serial(() => m.NativePurchases.configure({ autoFinishTransactions: false }));
    const { isBillingSupported } = await serial(() => m.NativePurchases.isBillingSupported());
    return isBillingSupported ? m : null;
  })().catch(e => {
    console.warn('Kuźnia Legend: Google Play —', e);
    mod = null;
    return null;
  });
  return mod;
}

/** Ceny pakietów w walucie gracza z Google Play (np. „22,99 zł”). Pusto, gdy sklep niedostępny. */
/** Ceny z Google Play raz na sesję (sklep i okna ofert pytają wspólnie). */
let pricesCache: Promise<Record<string, string>> | null = null;
export function storePrices(): Promise<Record<string, string>> {
  if (!pricesCache) pricesCache = loadPrices().then(r => { if (!Object.keys(r).length) pricesCache = null; return r; });
  return pricesCache;
}

/** Ceny pakietów (klucz: id pakietu) i ofert specjalnych (klucz: produkt w Google Play). */
async function loadPrices(): Promise<Record<string, string>> {
  const m = await plugin();
  if (!m) return {};
  const ids = [...GEM_PACKS.map(playId), ...OFFER_PRODUCTS];
  const ask = () => serial(() => m.NativePurchases.getProducts({ productIdentifiers: ids, productType: m.PURCHASE_TYPE.INAPP }));
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, 1500 * attempt));
    try {
      const { products } = await ask();
      return Object.fromEntries(products.filter(p => p.priceString).map(p => [packByPlayId(p.identifier)?.id ?? p.identifier, p.priceString]));
    } catch (e) {
      last = e;
    }
  }
  console.warn('Kuźnia Legend: ceny z Google Play —', last);
  reportCaught('ceny Google Play', last);
  return {};
}

/** Serwer wydaje pakiet albo ofertę; gdy potwierdzi (`done`), zakup jest zużywany w Google Play. */
async function deliver(m: NP, link: ServerLink, item: IapItem, token: string): Promise<ShopResp> {
  const r = await link.iapGoogle(item, token);
  if (r.done) await serial(() => m.NativePurchases.consumePurchase({ purchaseToken: token })).catch(e => console.warn('Kuźnia Legend: zużycie zakupu —', e));
  return r;
}

export type BuyResult = { k: 'ok'; r: ShopResp } | { k: 'pending' } | { k: 'cancel' };
/** Która oferta gracza czeka na zakup tego produktu (oferta aktywna w grze); bez niej serwer wybierze sam. */
export type OfferOf = (product: string) => string | undefined;

/** Zakup pakietu Klejnotów. Błąd (np. brak sieci) — wyjątek z opisem dla gracza. */
export async function buyPack(link: ServerLink, id: string, offerOf?: OfferOf): Promise<BuyResult> {
  const pack = GEM_PACKS.find(p => p.id === id);
  if (!pack) throw new PlayError('Nie ma takiego pakietu.');
  return buyProduct(link, playId(pack), { id }, offerOf);
}

/** Zakup oferty specjalnej (produkt Google Play wspólny dla ofert w tej samej cenie, serwer dostaje też id oferty). */
export async function buyOffer(link: ServerLink, id: OfferId, offerOf?: OfferOf): Promise<BuyResult> {
  const d = OFFERS[id];
  if (!d) throw new PlayError('Nie ma takiej oferty.');
  return buyProduct(link, d.play, { product: d.play, offer: id }, offerOf);
}

async function buyProduct(link: ServerLink, pid: string, item: IapItem, offerOf?: OfferOf): Promise<BuyResult> {
  const m = await plugin();
  if (!m) throw new PlayError('Płatności Google Play nie działają na tym urządzeniu.');
  let t: Awaited<ReturnType<NP['NativePurchases']['purchaseProduct']>>;
  try {
    t = await serial(() => m.NativePurchases.purchaseProduct({
      productIdentifier: pid, productType: m.PURCHASE_TYPE.INAPP, isConsumable: false, autoAcknowledgePurchases: false,
    }));
  } catch (e) {
    const code = String((e as { code?: unknown }).code ?? '');
    const msg = String((e as Error).message ?? e);
    if (code === 'USER_CANCELED') return { k: 'cancel' };
    if (/pending/i.test(msg)) return { k: 'pending' };
    if (code === 'ITEM_ALREADY_OWNED') {
      // Poprzedni zakup tego produktu czeka na wydanie — dokończ go.
      const done = await recoverPurchases(link, offerOf);
      if (done.length) return { k: 'ok', r: done[done.length - 1] };
      throw new PlayError('Poprzedni zakup tego pakietu jeszcze czeka na serwer, spróbuj za chwilę.');
    }
    if (code === 'BILLING_UNAVAILABLE' || code === 'SERVICE_UNAVAILABLE' || code === 'SERVICE_DISCONNECTED' || code === 'NETWORK_ERROR') {
      throw new PlayError('Google Play jest teraz niedostępny, sprawdź internet i konto Google w Sklepie Play.');
    }
    if (code === 'ITEM_UNAVAILABLE' || /not found/i.test(msg)) throw new PlayError('Ten pakiet nie jest jeszcze dostępny w Google Play.');
    throw new PlayError('Zakup nie doszedł do skutku.');
  }
  if (t.purchaseState !== '1' || !t.purchaseToken) return { k: 'pending' };
  return { k: 'ok', r: await deliver(m, link, item, t.purchaseToken) };
}

/** Dokańcza zakupy, które zapłacono, ale gra nie zdążyła ich wydać. Zwraca odpowiedzi serwera dla wydanych. */
export async function recoverPurchases(link: ServerLink, offerOf?: OfferOf): Promise<ShopResp[]> {
  const m = await plugin();
  if (!m || !link.online) return [];
  let list: { productIdentifier: string; purchaseToken?: string; purchaseState?: string }[] = [];
  try {
    list = (await serial(() => m.NativePurchases.getUnfinishedTransactions())).transactions;
  } catch (e) {
    console.warn('Kuźnia Legend: niedokończone zakupy —', e);
    return [];
  }
  const out: ShopResp[] = [];
  for (const t of list) {
    const pid = t.productIdentifier;
    const pack = packByPlayId(pid);
    const item: IapItem | null = pack ? { id: pack.id } : OFFER_PRODUCTS.includes(pid) ? { product: pid, offer: offerOf?.(pid) } : null;
    if (!t.purchaseToken || !item) continue;
    try {
      const r = await deliver(m, link, item, t.purchaseToken);
      if (r.done) out.push(r);
    } catch (e) {
      console.warn('Kuźnia Legend: zakup czeka —', e);
    }
  }
  return out;
}
