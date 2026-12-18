// Sklep, Klejnoty, reklamy z nagrodą i Przepustka Kowala na serwerze.
//
// Klejnoty żyją w portfelu Nakamy (wallet, klucz `gems`) — zapis gry ich nie zmienia (save_put wpisuje do zapisu stan portfela).
// Towary, prezent dnia i nagrody przepustki idą przez kolejkę nagród (clan/rewards), jak nagrody klanu;
// Klejnoty z nagród trafiają wprost do portfela.
//
// Magazyn gracza (tylko serwer): shop/daily — dzienne limity (UTC), shop/iap — jednorazowe pakiety, kupione oferty specjalne
// i wydane zakupy Google Play,
// shop/buffs — wzmocnienia z reklam, shop/boost — przyspieszenia ulepszeń kuźni (kontrola tempa kuźni je odejmuje),
// pass/state — Przepustka Kowala (punkty liczy save_put z różnicy liczników, jak punkty wojny klanów).
import { AD, AD_BUFFS, EVENT_MILESTONES, FREE_SPEEDUP, GEM_PACKS, GEM_SHOP, LOGIN_GEMS_GAP_MS, TUTORIAL, lookWare, LOGIN_WEEK_GEMS, OFFERS, OFFER_PRODUCTS, PASS, adMax, adUpCut, playId, speedupGems, type AdKind, type BuffId, type GemItemId, type OfferId } from '../../src/data';
import { offerBlock, offerDupReward, offerForProduct, offerReward } from '../../src/engine/offers';
import { syncShopLook } from '../../src/engine/cosmetics';
import { upgradeTime } from '../../src/engine/forge';
import { techKey } from '../../src/engine/mods';
import { techSlotNext } from '../../src/engine/tech';
import { TUT_REWARDS } from '../../src/engine/tutorial';
import { eventByIndex, eventDupGems } from '../../src/engine/events';
import {
  buffUntil, gemItemBlock, gemItemReward, giftReward, newShop, packReward, passUnclaimed, passUpdate, shopToday,
  type PassTrack, type ShopState,
} from '../../src/engine/shop';
import type { GameState, Reward } from '../../src/engine/types';
import { addArenaFight, readHero } from './arena';
import { pushRewards, readPending } from './clanlife';
import { INVALID, NOT_FOUND, PRECONDITION, UNAUTH, err, parse, readSave, testSpeed, updateObject, userOf } from './common';
import { playCredentials, playReceipt, purchaseVerdict } from './play';

const GEMS = 'gems';
const perm = { read: 0 as nkruntime.ReadPermissionValues, write: 0 as nkruntime.WritePermissionValues };
type Buffs = Partial<Record<BuffId, number>>;
type Boost = Record<string, number>;
/** Ostatnie ulepszenie kuźni (poziom) i badanie (id:poziom) przyspieszone reklamą — raz na każde. */
interface AdUp { forge?: number; tech?: string }
/**
 * `once` — kupione pakiety jednorazowe i oferty specjalne, `tx` — skróty tokenów zakupów Google Play, za które pakiet
 * albo ofertę już wydano (ostatnie 300).
 */
interface Iap { once: string[]; tx?: string[] }
const TX_KEEP = 300;

/* ---------- portfel ---------- */

/** Stan waluty w portfelu Nakamy (`gems` — Klejnoty, `tokens` — Żetony Areny). */
export function walletGet(nk: nkruntime.Nakama, userId: string, key: string): number {
  const w = (nk.accountGetId(userId).wallet || {}) as Record<string, number>;
  return Math.max(0, Math.floor(Number(w[key]) || 0));
}
export function walletAdd(nk: nkruntime.Nakama, userId: string, key: string, n: number, why: string): number {
  if (!n) return walletGet(nk, userId, key);
  const r = nk.walletUpdate(userId, { [key]: Math.round(n) }, { why }, true);
  return Math.max(0, Math.floor(Number((r.updated || {})[key]) || 0));
}
/** Płatność z portfela. Portfel Nakamy nie zejdzie poniżej zera — wtedy zakup jest odrzucony. */
export function walletSpend(nk: nkruntime.Nakama, userId: string, key: string, n: number, why: string, msg: string): number {
  if (walletGet(nk, userId, key) < n) throw err(msg, PRECONDITION);
  try { return walletAdd(nk, userId, key, -n, why); } catch { throw err(msg, PRECONDITION); }
}

export const walletGems = (nk: nkruntime.Nakama, userId: string) => walletGet(nk, userId, GEMS);
const addGems = (nk: nkruntime.Nakama, userId: string, n: number, why: string) => walletAdd(nk, userId, GEMS, n, why);
const spendGems = (nk: nkruntime.Nakama, userId: string, n: number, why: string) => walletSpend(nk, userId, GEMS, n, why, 'Za mało Klejnotów.');

/** Nagroda: Klejnoty do portfela, reszta do kolejki nagród gry. */
export function giveReward(nk: nkruntime.Nakama, userId: string, why: string, r: Reward): void {
  const { gems, ...rest } = r;
  if (gems) addGems(nk, userId, gems, why);
  if (Object.keys(rest).some(k => { const v = (rest as Record<string, unknown>)[k]; return typeof v === 'number' ? v > 0 : !!v && Object.keys(v as object).length > 0; })) {
    pushRewards(nk, userId, [{ why, r: rest }]);
  }
}

/* ---------- magazyn ---------- */

function readObj<T>(nk: nkruntime.Nakama, coll: string, key: string, userId: string): T | null {
  const o = nk.storageRead([{ collection: coll, key, userId }]);
  return o.length ? (o[0].value as unknown as T) : null;
}
const readIap = (nk: nkruntime.Nakama, userId: string): Iap => readObj<Iap>(nk, 'shop', 'iap', userId) || { once: [] };
const readBuffs = (nk: nkruntime.Nakama, userId: string): Buffs => readObj<Buffs>(nk, 'shop', 'buffs', userId) || {};
export const readBoost = (nk: nkruntime.Nakama, userId: string): Boost => readObj<Boost>(nk, 'shop', 'boost', userId) || {};
const readPass = (nk: nkruntime.Nakama, userId: string): PassTrack | null => readObj<PassTrack>(nk, 'pass', 'state', userId);
function readShop(nk: nkruntime.Nakama, userId: string, now: number): ShopState {
  const sh = shopToday(readObj<ShopState>(nk, 'shop', 'daily', userId) || newShop(''), now);
  return { ...sh, once: readIap(nk, userId).once };
}

/** Zmienia dzienne limity sklepu atomowo; `fn` zwraca false, gdy limit jest wyczerpany. */
function bumpShop(nk: nkruntime.Nakama, userId: string, now: number, fn: (sh: ShopState) => boolean, msg: string): ShopState {
  let ok = true;
  const out = updateObject<ShopState>(nk, 'shop', 'daily', userId, cur => {
    const sh = shopToday(cur || newShop(''), now);
    const next: ShopState = { ...sh, n: { ...sh.n }, ads: { ...sh.ads } };
    ok = fn(next);
    return ok ? next : null;
  }, perm);
  if (!ok) throw err(msg, PRECONDITION);
  return { ...(out as ShopState), once: readIap(nk, userId).once };
}

/** Jednorazowy wpis na liście `once` (shop/iap). Zwraca true, gdy wpis jest nowy (wcześniej go nie było). */
function takeOnce(nk: nkruntime.Nakama, userId: string, key: string): boolean {
  let fresh = false;
  updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
    const once = (cur && cur.once) || [];
    fresh = !once.includes(key);
    return fresh ? { ...(cur || {}), once: once.concat(key) } : null;
  }, perm);
  return fresh;
}

/* ---------- samouczek ---------- */

/**
 * Klejnoty za kroki samouczka (TUT_REWARDS z `gems`): przy zapisie, w którym gracz przeszedł taki krok, serwer dopisuje je
 * do portfela, raz na konto (klucz `samouczek:<krok>` na liście `once`). Gra pokazuje je od razu po kroku.
 */
export function tutGemsOnSave(nk: nkruntime.Nakama, userId: string, prev: GameState | null, s: GameState): number {
  const from = Math.max(0, Math.floor(Number(prev?.tut) || 0));
  const to = Math.min(TUTORIAL.length, Math.floor(Number(s.tut) || 0));
  let got = 0;
  for (let i = from; i < to; i++) {
    const id = TUTORIAL[i].id;
    const gems = TUT_REWARDS[id]?.gems ?? 0;
    if (gems > 0 && takeOnce(nk, userId, `samouczek:${id}`)) {
      addGems(nk, userId, gems, `samouczek: ${TUTORIAL[i].t}`);
      got += gems;
    }
  }
  return got;
}

/**
 * Wydarzenie: ostatni próg odebrany w tym zapisie, a gracz już miał pelerynę albo ramkę wydarzenia (wydarzenie wróciło).
 * Zamiast kosmetyku Klejnoty (peleryna 50, ramka 25), raz na wydarzenie. Nagrody wydane same po końcu wydarzenia tu nie trafiają.
 */
export function eventDupGemsOnSave(nk: nkruntime.Nakama, userId: string, prev: GameState | null, s: GameState): number {
  const e = s.event, last = EVENT_MILESTONES.length;
  if (!prev || !e || typeof e.ev !== 'number' || (Number(e.got) || 0) < last) return 0;
  const was = prev.event && prev.event.ev === e.ev ? Number(prev.event.got) || 0 : 0;
  if (was >= last) return 0;
  const gems = eventDupGems(eventByIndex(e.ev).def, prev);
  if (gems > 0 && takeOnce(nk, userId, `wydarzenie-duplikat:${e.ev}`)) {
    addGems(nk, userId, gems, `${eventByIndex(e.ev).def.n}: kosmetyk, który już masz`);
    return gems;
  }
  return 0;
}

/* ---------- kalendarz logowania ---------- */

/**
 * Klejnoty za 7. dzień kalendarza logowania: gdy od poprzedniego zapisu gracz odebrał tyle dni, że przeszedł przez 7. dzień
 * (poprzedni dzień kalendarza + liczba odbiorów ≥ 7), serwer dodaje LOGIN_WEEK_GEMS do portfela — najwyżej raz na
 * LOGIN_GEMS_GAP_MS (shop/login7). Gra pokazuje je od razu; bez zgody serwera i tak zniknęłyby przy zapisie (portfel).
 */
export function loginGemsOnSave(nk: nkruntime.Nakama, userId: string, prev: GameState | null, s: GameState, now: number): boolean {
  if (!prev || !prev.login || !s.login || !prev.stats || !s.stats) return false;
  const claims = Math.min(7, (Number(s.stats.days) || 0) - (Number(prev.stats.days) || 0));
  if (claims <= 0 || (Number(prev.login.idx) || 0) + claims < 7) return false;
  let given = false;
  updateObject<{ t: number }>(nk, 'shop', 'login7', userId, cur => {
    given = false;
    if (cur && now - cur.t < LOGIN_GEMS_GAP_MS) return null;
    given = true;
    return { t: now };
  }, perm);
  if (given) addGems(nk, userId, LOGIN_WEEK_GEMS, 'kalendarz: 7. dzień');
  return given;
}

/* ---------- przepustka ---------- */

/** Postęp przepustki po zapisie gry (punkty z różnicy liczników). Przy nowym sezonie wydaje nieodebrane nagrody poprzedniego. */
export function passOnSave(nk: nkruntime.Nakama, logger: nkruntime.Logger, userId: string, prev: GameState | null, s: GameState, now: number): PassTrack | null {
  try {
    let old: PassTrack | null = null;
    const p = updateObject<PassTrack>(nk, 'pass', 'state', userId, cur => {
      const r = passUpdate(cur, s, prev, now);
      old = r.old;
      return r.p;
    }, perm) as PassTrack;
    const o = old as PassTrack | null;
    if (o) {
      const u = passUnclaimed(o, s);
      if (u.free || u.prem) giveReward(nk, userId, `Przepustka Kowala (sezon ${o.season}): nieodebrane nagrody`, u.r);
    }
    return p;
  } catch (e) {
    logger.warn('Przepustka gracza %s: %s', userId, String(e));
    return readPass(nk, userId);
  }
}

/** Stan sklepu dla gry (także w odpowiedzi save_put). */
export function shopSync(nk: nkruntime.Nakama, userId: string, now: number, pass?: PassTrack | null) {
  return { gems: walletGems(nk, userId), shop: readShop(nk, userId, now), pass: pass === undefined ? readPass(nk, userId) : pass, buffs: readBuffs(nk, userId) };
}

/** Przed zapisem gry: Klejnoty, limity, przepustkę i wzmocnienia ustala serwer, nie gra. */
export function shopIntoSave(nk: nkruntime.Nakama, userId: string, s: GameState, now: number, pass: PassTrack | null): void {
  const x = shopSync(nk, userId, now, pass);
  s.gems = x.gems;
  s.shop = x.shop;
  s.pass = x.pass;
  s.buffs = x.buffs;
  syncShopLook(s); // ramki i style nicku ze sklepu tylko kupione (lista `once` od serwera)
}

function view(nk: nkruntime.Nakama, userId: string, now: number, extra: Record<string, unknown> = {}) {
  return { ...shopSync(nk, userId, now), rewards: readPending(nk, userId), serverTime: now, ...extra };
}

function saveOf(nk: nkruntime.Nakama, userId: string): GameState {
  const save = readSave(nk, userId);
  if (!save) throw err('Najpierw zapisz grę.', PRECONDITION);
  return save.value.state;
}

/* ---------- RPC ---------- */

export function rpcShopState(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  return JSON.stringify(view(nk, userId, Date.now()));
}

/** Towar za Klejnoty (dzienny limit). Komplet kluczy odnawia gra (`keys`). */
export function rpcShopBuy(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const id = String(parse(payload).id || '') as GemItemId;
  if (!GEM_SHOP[id]) throw err('Nie ma takiego towaru.', INVALID);
  const now = Date.now();
  const s = saveOf(nk, userId);
  const block = gemItemBlock(s, readShop(nk, userId, now), id, walletGems(nk, userId));
  if (block) throw err(`Nie da się kupić: ${block}.`, PRECONDITION);
  spendGems(nk, userId, GEM_SHOP[id].cost, `sklep: ${id}`);
  try {
    bumpShop(nk, userId, now, sh => ((sh.n[id] ?? 0) < GEM_SHOP[id].day ? (sh.n[id] = (sh.n[id] ?? 0) + 1, true) : false), 'Na dziś wyprzedane.');
  } catch (e) {
    addGems(nk, userId, GEM_SHOP[id].cost, `zwrot: ${id}`);
    throw e;
  }
  if (id !== 'klucze') giveReward(nk, userId, `Sklep: ${GEM_SHOP[id].n}`, gemItemReward(s, id));
  return JSON.stringify(view(nk, userId, now, { keys: id === 'klucze' }));
}

/** Darmowy prezent dnia. */
export function rpcShopGift(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  const now = Date.now();
  const s = saveOf(nk, userId);
  bumpShop(nk, userId, now, sh => (sh.gift === sh.day ? false : (sh.gift = sh.day, true)), 'Prezent na dziś już odebrany, wróć jutro.');
  giveReward(nk, userId, 'Prezent dnia', giftReward(s));
  return JSON.stringify(view(nk, userId, now));
}

/**
 * Nagroda za obejrzaną reklamę: wzmocnienie (×2 ruda / ×2 złoto przez godzinę) albo Klejnoty. Dzienne limity pilnuje serwer.
 * Gdy gra dostanie prawdziwe reklamy (AdMob), nagrodę potwierdzi weryfikacja po stronie serwera reklam.
 */
export function rpcAdReward(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const kind = String(parse(payload).kind || '') as AdKind;
  if (kind !== 'gems' && kind !== 'arena' && !AD_BUFFS[kind]) throw err('Nieznana nagroda.', INVALID);
  const now = Date.now();
  if (kind === 'arena' && !readHero(nk, userId)) throw err('Arena otwiera się po pokonaniu pierwszego bossa i zapisie gry.', PRECONDITION);
  const max = adMax(kind);
  bumpShop(nk, userId, now, sh => ((sh.ads[kind] ?? 0) < max ? (sh.ads[kind] = (sh.ads[kind] ?? 0) + 1, true) : false), 'Na dziś koniec tych reklam, wróć jutro.');
  let left: number | undefined;
  if (kind === 'gems') addGems(nk, userId, AD.GEMS, 'reklama');
  else if (kind === 'arena') left = addArenaFight(nk, userId, now);
  else updateObject<Buffs>(nk, 'shop', 'buffs', userId, cur => ({ ...(cur || {}), [kind]: buffUntil((cur || {})[kind], now, kind) }), perm);
  return JSON.stringify(view(nk, userId, now, { left }));
}

/** Złota ścieżka przepustki za Klejnoty. */
export function rpcPassBuy(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  const now = Date.now();
  const s = saveOf(nk, userId);
  const p = passOnSave(nk, logger, userId, null, s, now);
  if (p && p.prem) throw err('Złota ścieżka jest już twoja.', PRECONDITION);
  spendGems(nk, userId, PASS.PREM_COST, 'przepustka');
  updateObject<PassTrack>(nk, 'pass', 'state', userId, cur => (cur ? { ...cur, prem: true } : null), perm);
  return JSON.stringify(view(nk, userId, now));
}

/** Odbiór wszystkich nagród przepustki do obecnego poziomu. */
export function rpcPassClaim(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  const now = Date.now();
  const s = saveOf(nk, userId);
  passOnSave(nk, logger, userId, null, s, now);
  let got: { r: Reward; free: number; prem: number } | null = null;
  updateObject<PassTrack>(nk, 'pass', 'state', userId, cur => {
    got = null;
    if (!cur) return null;
    const u = passUnclaimed(cur, s);
    if (!u.free && !u.prem) return null;
    got = u;
    return u.next;
  }, perm);
  const g = got as { r: Reward; free: number; prem: number } | null;
  if (!g) throw err('Nie ma nagród do odebrania, zdobywaj punkty przepustki.', PRECONDITION);
  giveReward(nk, userId, `Przepustka Kowala: ${g.free + g.prem} ${g.free + g.prem === 1 ? 'nagroda' : 'nagród'}`, g.r);
  return JSON.stringify(view(nk, userId, now));
}

/** Pozostały czas ulepszenia kuźni albo badania według ostatniego zapisu (licznik biegnie z czasem, także w tempie testowym). */
function leftNow(save: { value: { state: GameState; savedAt: number } }, what: 'forge' | 'tech', now: number): number {
  const s = save.value.state;
  const run = Math.max(0, now - (save.value.savedAt || now)) * Math.max(1, s.speed || 1);
  const left = what === 'forge' ? (s.forge.up ? s.forge.left : 0) : (s.tech.cur ? s.tech.cur.left : 0);
  return Math.max(0, left - run);
}

/** Przyspieszenie Klejnotami: kończy ulepszenie kuźni (serwer zapamiętuje skrócony czas) albo badanie. */
export function rpcSpeedup(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const req = parse(payload);
  const what = req.what === 'tech' ? 'tech' : 'forge';
  const now = Date.now();
  const save = readSave(nk, userId);
  if (!save) throw err('Najpierw zapisz grę.', PRECONDITION);
  // Gra podaje, co przyspiesza; jeśli zapis na serwerze jest starszy (inne ulepszenie), nic nie pobieramy.
  const st = save.value.state;
  const known = what === 'forge' ? st.forge.up : st.tech.cur ? st.tech.cur.id : null;
  if (req.key !== undefined && req.key !== null && String(req.key) !== String(known)) {
    throw err('Serwer nie ma jeszcze zapisu tego ulepszenia, spróbuj ponownie za chwilę.', PRECONDITION);
  }
  const left = leftNow(save, what, now);
  if (left <= 0) throw err(what === 'forge' ? 'Kuźnia nie ma trwającego ulepszenia.' : 'Nie trwa żadne badanie.', PRECONDITION);
  // Pierwsze przyspieszenie ulepszenia kuźni (do FREE_SPEEDUP.maxLvl) za darmo, raz na konto.
  const free = what === 'forge' && st.forge.up > 0 && st.forge.up <= FREE_SPEEDUP.maxLvl && takeOnce(nk, userId, FREE_SPEEDUP.key);
  const cost = free ? 0 : speedupGems(left, what);
  if (!free) spendGems(nk, userId, cost, `przyspieszenie: ${what}`);
  let boost: { lvl: number; ms: number } | null = null;
  if (what === 'forge') {
    const lvl = save.value.state.forge.up;
    const b = updateObject<Boost>(nk, 'shop', 'boost', userId, cur => {
      const m: Boost = {};
      for (const [k, v] of Object.entries(cur || {})) if (Number(k) >= lvl - 5) m[k] = v; // starsze poziomy nie są potrzebne
      m[String(lvl)] = (m[String(lvl)] || 0) + Math.ceil(left) + 5000; // zapas na różnicę zegarów gry i serwera
      return m;
    }, perm) as Boost;
    boost = { lvl, ms: b[String(lvl)] };
  }
  return JSON.stringify(view(nk, userId, now, { boost, techDone: what === 'tech', cost }));
}

/**
 * Kolejne miejsce w kolejce badań za Klejnoty (na zawsze, po kolei: drugie 150, trzecie 500). Kupione miejsca są na liście
 * `once` (shop/iap), którą serwer wpisuje do każdego zapisu — save_put odrzuca kolejkę dłuższą niż wykupiona.
 */
export function rpcTechSlot(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  const now = Date.now();
  const next = techSlotNext({ shop: { once: readIap(nk, userId).once } } as GameState);
  if (!next) throw err('Wszystkie miejsca w kolejce są już kupione.', PRECONDITION);
  spendGems(nk, userId, next.gems, `kolejka badań: ${next.id}`);
  updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
    const once = (cur && cur.once) || [];
    return once.includes(next.id) ? null : { ...(cur || {}), once: once.concat(next.id) };
  }, perm);
  return JSON.stringify(view(nk, userId, now));
}

/**
 * Ramka albo styl nicku z zakładki Wygląd za Klejnoty (na zawsze). Kupione są na liście `once` (shop/iap), którą serwer
 * wpisuje do każdego zapisu; zapis bez zakupu traci takie ramki i style (syncShopLook w shopIntoSave).
 */
export function rpcLookBuy(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const now = Date.now();
  const w = lookWare(String(parse(payload).key || ''));
  if (!w) throw err('Nie ma takiego towaru.', INVALID);
  if (readIap(nk, userId).once.includes(w.key)) throw err('Już to masz.', PRECONDITION);
  spendGems(nk, userId, w.gems, `wygląd: ${w.key}`);
  let fresh = false;
  updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
    const once = (cur && cur.once) || [];
    fresh = !once.includes(w.key);
    return fresh ? { ...(cur || {}), once: once.concat(w.key) } : null;
  }, perm);
  if (!fresh) addGems(nk, userId, w.gems, `zwrot: ${w.key} (już kupione)`); // dwa zakupy naraz: drugi wraca
  return JSON.stringify(view(nk, userId, now, { look: w.key }));
}

/**
 * Przyspieszenie reklamą: raz na jedno ulepszenie kuźni i raz na jedno badanie, o 10% pełnego czasu (co najmniej 5 min).
 * Kuźnia: skrócony czas trafia do shop/boost (kontrola tempa kuźni go odejmuje). Badanie: gra odejmuje `cut` sama.
 */
export function rpcAdUp(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const req = parse(payload);
  const what = req.what === 'tech' ? 'tech' : 'forge';
  const now = Date.now();
  const save = readSave(nk, userId);
  if (!save) throw err('Najpierw zapisz grę.', PRECONDITION);
  const st = save.value.state;
  const key: number | string = what === 'forge' ? st.forge.up : techKey(st);
  if (!key) throw err(what === 'forge' ? 'Kuźnia nie ma trwającego ulepszenia.' : 'Nie trwa żadne badanie.', PRECONDITION);
  if (req.key !== undefined && req.key !== null && String(req.key) !== String(key)) {
    throw err('Serwer nie ma jeszcze zapisu tego ulepszenia, spróbuj ponownie za chwilę.', PRECONDITION);
  }
  const left = leftNow(save, what, now);
  if (left <= 0) throw err(what === 'forge' ? 'Ulepszenie kuźni już się kończy.' : 'Badanie już się kończy.', PRECONDITION);
  const full = what === 'forge' ? upgradeTime(st, st.forge.up) : st.tech.cur ? st.tech.cur.total : 0;
  const cut = adUpCut(full, left);
  let used = false;
  updateObject<AdUp>(nk, 'shop', 'adup', userId, cur => {
    used = !!cur && (what === 'forge' ? cur.forge === key : cur.tech === key);
    if (used) return null;
    return { ...(cur || {}), [what]: key };
  }, perm);
  if (used) throw err(what === 'forge' ? 'To ulepszenie było już przyspieszone reklamą.' : 'To badanie było już przyspieszone reklamą.', PRECONDITION);
  let boost: { lvl: number; ms: number } | null = null;
  if (what === 'forge') {
    const lvl = st.forge.up;
    const b = updateObject<Boost>(nk, 'shop', 'boost', userId, cur => {
      const m: Boost = {};
      for (const [k, v] of Object.entries(cur || {})) if (Number(k) >= lvl - 5) m[k] = v;
      m[String(lvl)] = (m[String(lvl)] || 0) + cut;
      return m;
    }, perm) as Boost;
    boost = { lvl, ms: b[String(lvl)] };
  }
  return JSON.stringify(view(nk, userId, now, { boost, adUp: { what, key, cut } }));
}

/**
 * Wydaje pakiet. Pakiet jednorazowy drugi raz: przy zakupie testowym — odmowa; przy prawdziwym zakupie (`paid`) gracz
 * już zapłacił, więc dostaje same Klejnoty z pakietu (bez dodatków).
 */
function grantPack(nk: nkruntime.Nakama, userId: string, id: string, how: string, paid = false): void {
  const p = GEM_PACKS.find(x => x.id === id);
  const r = packReward(id);
  if (!p || !r) throw err('Nie ma takiego pakietu.', NOT_FOUND);
  if (p.once) {
    let fresh = false;
    updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
      const once = (cur && cur.once) || [];
      fresh = !once.includes(p.id);
      return fresh ? { ...(cur || {}), once: once.concat(p.id) } : null;
    }, perm);
    if (!fresh) {
      if (!paid) throw err('Ten pakiet można kupić tylko raz.', PRECONDITION);
      giveReward(nk, userId, `${p.n}${how}, ponowny zakup: same Klejnoty`, { gems: p.gems + p.bonus });
      return;
    }
  }
  giveReward(nk, userId, `${p.n}${how}`, r);
}

/** Oferta z żądania: produkt Google Play i (opcjonalnie) oferta wskazana przez grę. null — żądanie dotyczy pakietu. */
function offerReq(req: Record<string, unknown>): { product: string; want?: OfferId } | null {
  const product = typeof req.product === 'string' ? req.product : '';
  if (!product) return null;
  if (!OFFER_PRODUCTS.includes(product)) throw err('Nie ma takiej oferty.', NOT_FOUND);
  const want = typeof req.offer === 'string' && req.offer ? req.offer : undefined;
  if (want !== undefined && (!(want in OFFERS) || OFFERS[want as OfferId].play !== product)) throw err('Nie ma takiej oferty.', NOT_FOUND);
  return { product, want: want as OfferId | undefined };
}

/**
 * Wydaje ofertę specjalną za zakup produktu (zawartość liczona z zapisu na serwerze). Oferta raz na konto (lista `once`,
 * jak pakiety jednorazowe); zapłacona drugi raz — same Klejnoty z oferty. Zakup testowy (`test`) — oferta musi być
 * aktywna w zapisie gry. Gdy zapis nie ma jeszcze etapu gry tej oferty, zakup czeka (gra ponowi go po zapisie).
 */
function grantOffer(nk: nkruntime.Nakama, userId: string, product: string, want: OfferId | undefined, how: string, test: boolean): { id: OfferId; got: Reward } {
  const s = saveOf(nk, userId);
  s.shop = { ...s.shop, once: readIap(nk, userId).once }; // kupione oferty według serwera
  const pick = offerForProduct(s, product, want);
  if (!pick) throw err('Serwer nie ma jeszcze zapisu tego etapu gry, zakup dokończy się sam za chwilę.', PRECONDITION);
  if (test) {
    const block = offerBlock(s, pick.id, Date.now(), 10 * 60000);
    if (block) throw err(block, PRECONDITION);
  }
  let fresh = false;
  updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
    const once = (cur && cur.once) || [];
    fresh = !once.includes(pick.id);
    return fresh ? { ...(cur || {}), once: once.concat(pick.id) } : null;
  }, perm);
  const d = OFFERS[pick.id];
  if (!fresh) {
    if (test) throw err('Ta oferta jest już kupiona.', PRECONDITION);
    const got = offerDupReward(pick.id);
    giveReward(nk, userId, `Oferta specjalna: ${d.n}${how}, ponowny zakup: same Klejnoty`, got);
    return { id: pick.id, got };
  }
  const got = offerReward(s, pick.id);
  giveReward(nk, userId, `Oferta specjalna: ${d.n}${how}`, got);
  return { id: pick.id, got };
}

/** Zapisuje zakup jako wydany. false — ten zakup już wydano (np. gra wysłała go drugi raz po zerwanym połączeniu). */
function claimTx(nk: nkruntime.Nakama, userId: string, tx: string, on: boolean): boolean {
  let changed = false;
  updateObject<Iap>(nk, 'shop', 'iap', userId, cur => {
    const list = (cur && cur.tx) || [];
    changed = list.includes(tx) !== on;
    if (!changed) return null;
    return { once: (cur && cur.once) || [], tx: on ? list.concat(tx).slice(-TX_KEEP) : list.filter(x => x !== tx) };
  }, perm);
  return changed;
}

/** Zakup testowy bez płatności — tylko w trybie testowym serwera (TEST_SPEED > 1). */
export function rpcIapTest(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  if (testSpeed(ctx) <= 1) throw err('Płatności testowe działają tylko w trybie testowym serwera.', UNAUTH);
  const req = parse(payload);
  const o = offerReq(req);
  if (o) {
    const g = grantOffer(nk, userId, o.product, o.want, ' (zakup testowy)', true);
    return JSON.stringify(view(nk, userId, Date.now(), { given: 1, offer: g.id, got: g.got }));
  }
  grantPack(nk, userId, String(req.id || ''), ' (zakup testowy)');
  return JSON.stringify(view(nk, userId, Date.now()));
}

/**
 * Zakup w Google Play. Gra podaje produkt i token zakupu; serwer sprawdza go u Google (konto usługi z pliku
 * sekrety/google-play.json, zob. play.ts), wydaje pakiet raz na zakup i odpowiada `done: true` — wtedy gra
 * „zużywa” zakup w Google Play (można kupić ten pakiet znowu). Bez `done` gra zostawia zakup i ponowi go później.
 */
export function rpcIapGoogle(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const req = parse(payload);
  const o = offerReq(req);
  const id = o ? `oferta ${o.want ?? o.product}` : String(req.id || ''); // w dzienniku serwera
  const token = typeof req.token === 'string' ? req.token : '';
  const pack = o ? undefined : GEM_PACKS.find(p => p.id === id);
  if (!o && !pack) throw err('Nie ma takiego pakietu.', NOT_FOUND);
  const pid = o ? o.product : pack ? playId(pack) : ''; // identyfikator produktu w Google Play (może być inny niż w grze)
  if (!token || token.length > 2000) throw err('Brak potwierdzenia zakupu.', INVALID);
  const cred = playCredentials(nk);
  if (!cred) {
    logger.error('Zakup Google gracza %s (%s) czeka: brak pliku sekrety/google-play.json z kluczem konta usługi (albo Nakama nie może go odczytać).', userId, id);
    throw err('Płatności nie są jeszcze włączone na serwerze gry. Zakup poczeka, Klejnoty dostaniesz po włączeniu (albo Google zwróci pieniądze po 3 dniach).', PRECONDITION);
  }
  let res: nkruntime.ValidatePurchaseResponse;
  try {
    res = nk.purchaseValidateGoogle(userId, playReceipt(pid, token), true, cred.email, cred.key);
  } catch (e) {
    logger.warn('Zakup Google gracza %s (%s): %s', userId, id, String(e));
    throw err('Nie udało się potwierdzić zakupu w Google Play, spróbuj za chwilę.', PRECONDITION);
  }
  const p = (res.validatedPurchases || [])[0];
  const v = purchaseVerdict(p, userId, pid);
  if (v === 'other') {
    logger.warn('Zakup Google %s zgłoszony przez %s należy do konta %s.', id, userId, p ? p.userId : '?');
    throw err('Ten zakup jest przypisany do innego konta gry.', PRECONDITION);
  }
  if (v === 'none') throw err('Google Play nie potwierdził tego zakupu.', PRECONDITION);
  if (v === 'pending') return JSON.stringify(view(nk, userId, Date.now(), { given: 0, pending: true }));
  if (v === 'void') return JSON.stringify(view(nk, userId, Date.now(), { given: 0, done: true })); // anulowany albo zwrócony
  let given = 0;
  let g: { id: OfferId; got: Reward } | null = null;
  const tx = nk.sha256Hash((p as nkruntime.ValidatedPurchase).transactionId || token).slice(0, 32);
  if (claimTx(nk, userId, tx, true)) {
    try {
      if (o) g = grantOffer(nk, userId, o.product, o.want, '', false);
      else grantPack(nk, userId, id, '', true);
      given = 1;
    } catch (e) {
      claimTx(nk, userId, tx, false);
      throw e;
    }
  }
  logger.info('Zakup Google gracza %s: %s — %s.', userId, g ? `oferta ${g.id}` : id, given ? 'wydany' : 'już wydany wcześniej');
  return JSON.stringify(view(nk, userId, Date.now(), { given, done: true, offer: g?.id, got: g?.got }));
}
