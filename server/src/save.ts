// Zapis gry, ziarna wytopu i sprawdzanie przedmiotów.
import { B, CLAN, R } from '../../src/data';
import { upgradeTime } from '../../src/engine/forge';
import { allMods, techMods } from '../../src/engine/mods';
import { SAVE_VERSION, TECH_SPLIT_VERSION, migrate } from '../../src/engine/state';
import { computeStats, extraOf } from '../../src/engine/stats';
import type { GameState, Item, SlotId } from '../../src/engine/types';
import { verifySmelt } from '../../src/engine/verify';
import { techSlots } from '../../src/engine/tech';
import { updateArenaHero } from './arena';
import { announceDivine } from './chat';
import {
  INVALID, PRECONDITION, SAVE_COLLECTION, SAVE_KEY, err, parse, readSave, seedOf, sigOk, signSecret, smeltSecret, testSpeed, userOf, isDev,
  type SaveMeta, type SaveValue,
} from './common';
import { clanOf } from './clan';
import { ackRewards, clanLevelFor, readHelped } from './clanlife';
import { ensureName } from './names';
import { submitBoards } from './ranking';
import { cleanName, validateSave } from './validate';
import { readLegacy } from './legacy';
import { googleOf } from './google';
import { eventDupGemsOnSave, loginGemsOnSave, passOnSave, readBoost, shopIntoSave, tutGemsOnSave } from './shop';
import { warOnSave } from './war';

const MAX_SAVE_BYTES = 300_000;
/** Ile ziaren wytopu naprzód (od ostatniego zapisu) serwer wydaje. */
export const SEEDS_AHEAD = B.SEEDS_RESERVE + 100;
/** Zapas czasu w kontroli tempa kuźni (opóźnienia, zegar). */
const PACE_SLACK_MS = 10 * 60000;

/**
 * Klucze, którymi serwer sprawdza przedmioty jednego gracza. `jvFrom` / `jv3From` / … / `jv7From` / `jv9From` — od którego numeru
 * wytopu obowiązują zasady przeskoku w wersji 2 / 3 / 4 / 5 / 6 / 7 / 9 (wcześniejsze wytopy mogą mieć poprzednią wersję).
 */
export interface Proof { nk: nkruntime.Nakama; uid: string; secret: string; sign: string; maxRel: number; forge: number; jvFrom: number; jv3From: number; jv4From: number; jv5From: number; jv6From: number; jv7From: number; jv9From?: number }

/**
 * Pierwszy numer wytopu, który musi spełniać zasady przeskoku w wersji 2. Wytopy wydane przed aktualizacją
 * (do zapisanego numeru plus zapas ziaren, które gra mogła już mieć) mogą mieć dawne, wyższe szanse.
 */
export const jvFromFor = (sx: number) => sx + SEEDS_AHEAD * 4;

export function proofFor(nk: nkruntime.Nakama, userId: string, s: GameState, meta?: SaveMeta): Proof {
  return {
    nk, uid: userId, secret: smeltSecret(nk, userId), sign: signSecret(nk), maxRel: techMods(s).jumpRel, forge: s.forge.lvl,
    jvFrom: meta?.jv2 ?? jvFromFor(s.sx || 0), jv3From: meta?.jv3 ?? jvFromFor(s.sx || 0), jv4From: meta?.jv4 ?? jvFromFor(s.sx || 0),
    jv5From: meta?.jv5 ?? jvFromFor(s.sx || 0), jv6From: meta?.jv6 ?? jvFromFor(s.sx || 0), jv7From: meta?.jv7 ?? jvFromFor(s.sx || 0),
    jv9From: meta?.jv9 ?? jvFromFor(s.sx || 0),
  };
}

/** Czy wytop przedmiotu zgadza się z ziarnem serwera. */
export function smeltOk(p: Proof, it: Item, sxNext: number): boolean {
  if (typeof it.sx !== 'number' || !Number.isInteger(it.sx) || it.sx < 0 || it.sx >= sxNext) return false;
  const minVer = it.sx < p.jvFrom ? 1 : it.sx < p.jv3From ? 2 : it.sx < p.jv4From ? 3 : it.sx < p.jv5From ? 4 : it.sx < p.jv6From ? 5 : it.sx < p.jv7From ? 6 : it.sx < (p.jv9From ?? Infinity) ? 7 : 9;
  return verifySmelt(it, seedOf(p.nk, p.secret, it.sx), p.maxRel, p.forge, minVer) === null;
}

/**
 * Przedmioty ekwipunku, które serwer uznaje: wytopione z ziarna albo podpisane przez serwer (Zbrojownia).
 * Pozostałe (sprzed aktualizacji, wytopione bez połączenia albo zmienione) działają w grze, ale nie liczą się do rankingu i areny.
 */
export function verifiedEq(p: Proof, s: GameState, pity: number[]): { eq: GameState['eq']; bad: SlotId[]; pity: number[] } {
  const eq: GameState['eq'] = {};
  const bad: SlotId[] = [];
  const seen = new Set<number>();
  const accepted = pity.slice();
  for (const [slot, it] of Object.entries(s.eq) as [SlotId, Item | undefined][]) {
    if (!it) continue;
    let ok = false;
    if (typeof it.sx === 'number') {
      ok = !seen.has(it.sx) && smeltOk(p, it, s.sx);
      // Pewny przeskok zdarza się najwyżej raz na PITY_MAX wytopów.
      if (ok && it.forced === 'pity' && !accepted.includes(it.sx)) {
        if (accepted.some(x => Math.abs(x - (it.sx as number)) < B.PITY_MAX)) ok = false;
        else accepted.push(it.sx);
      }
      seen.add(it.sx);
    } else if (typeof it.sig === 'string') {
      ok = sigOk(p.nk, p.sign, p.uid, it);
    }
    if (ok) eq[slot] = it; else bad.push(slot);
  }
  return { eq, bad, pity: accepted.sort((a, b) => a - b).slice(-30) };
}

/** Moc liczona przez serwer z tego samego silnika co w grze — z uznanych przedmiotów. */
export const powerOf = (s: GameState, eq: GameState['eq']) => computeStats(eq, allMods(s), extraOf(s)).power;

/**
 * Kuźnia nie może rosnąć szybciej, niż pozwalają czasy ulepszeń (liczone od pierwszego zapisu na serwerze).
 * Czasy uwzględniają najwyższy poziom klanu gracza (premia do czasu ulepszeń) i pomoc klanu przy każdym poziomie.
 */
export function paceProblem(s: GameState, meta: SaveMeta, now: number, helped: Record<string, number> = {}, boost: Record<string, number> = {}): string | null {
  const target = s.forge.up || s.forge.lvl;
  const sp: GameState = { ...s, clanLvl: Math.max(s.clanLvl || 0, meta.clMax || 0) };
  let need = 0;
  for (let n = meta.f0 + 1; n <= target; n++) {
    const help = Math.min(CLAN.HELP_MAX, Math.max(0, helped[String(n)] || 0));
    const t = upgradeTime(sp, n) * (1 - (help * CLAN.HELP_PCT) / 100);
    need += Math.max(0, t - Math.max(0, boost[String(n)] || 0)); // przyspieszenie Klejnotami
  }
  if (s.forge.up) need -= Math.max(0, s.forge.left);
  if (need > (now - meta.t0) * 1.02 + PACE_SLACK_MS) {
    return `kuźnia rośnie szybciej, niż pozwalają czasy ulepszeń (poziom ${s.forge.lvl})`;
  }
  return null;
}

/* ---------- RPC ---------- */

/** Zwraca zapis gracza i czas serwera. */
export function rpcSaveGet(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, _payload: string): string {
  const userId = userOf(ctx);
  const obj = readSave(nk, userId);
  const dev = isDev(nk, userId);
  return JSON.stringify({
    state: obj ? obj.value.state : null,
    version: obj ? obj.version : null,
    testSpeed: dev ? 100 : testSpeed(ctx),
    serverTime: Date.now(),
    dev, uid: userId,
    google: !!googleOf(nk, userId),
  });
}

function conflict(cur: ReturnType<typeof readSave>, now: number, force = false): string {
  return JSON.stringify({ conflict: true, force, state: cur ? cur.value.state : null, version: cur ? cur.version : null, serverTime: now });
}

/**
 * Zapisuje stan gry. `version` to wersja ostatnio wczytanego zapisu — jeśli na serwerze jest nowsza
 * (np. z drugiego urządzenia), serwer zwraca konflikt razem ze swoim zapisem i klient wybiera nowszy.
 * Zapis, w którym numer wytopu się cofnął, przegrywa zawsze (`force`): wytopu nie da się powtórzyć.
 */
/** Zapis ze starej aplikacji (wersja zapisu przed podziałem badań), gdy na serwerze jest już zapis nowej. */
export const staleApp = (v: unknown, stored: unknown) =>
  (typeof v === 'number' ? v : 1) < TECH_SPLIT_VERSION && (typeof stored === 'number' ? stored : 0) >= TECH_SPLIT_VERSION;

export function rpcSavePut(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  if (payload.length > MAX_SAVE_BYTES) throw err('Zapis jest za duży.', INVALID);
  const req = parse(payload);
  const raw = req.state as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== 'object') throw err('Brak stanu gry.', INVALID);
  if (typeof raw.v === 'number' && raw.v > SAVE_VERSION) throw err('Zapis z nowszej wersji gry, zaktualizuj serwer.', PRECONDITION);
  const now = Date.now();
  const s = migrate(raw, now);
  s.name = cleanName(s.name);
  // Konto dewelopera (sekrety/dev.txt): zapis bez sprawdzania, poza rankingami i wojną klanów.
  const dev = isDev(nk, userId);
  // Tempo testowe tylko na serwerze z włączonym trybem testowym (TEST_SPEED w .env) — i dla dewelopera.
  const maxSpeed = dev ? 100 : testSpeed(ctx);
  s.speed = Math.max(1, Math.min(maxSpeed, Math.floor(Number(s.speed)) || 1));
  const problems = validateSave(s);
  if (problems.length && dev) logger.info('Zapis dewelopera %s mimo uwag: %s', userId, problems.slice(0, 5).join('; '));
  else if (problems.length) {
    logger.warn('Odrzucony zapis gracza %s: %s', userId, problems.slice(0, 5).join('; '));
    throw err('Zapis odrzucony: ' + problems.slice(0, 3).join('; '), INVALID);
  }

  const cur = readSave(nk, userId);
  // Grudzień 2026: od wersji 14 poziomy badań są drobniejsze. Stara aplikacja po wczytaniu nowego zapisu źle by je odczytała
  // (i oddała Księgi za „nadmiarowe” poziomy), więc gdy na serwerze jest już nowy zapis, stara wersja musi się zaktualizować.
  if (cur && staleApp(raw.v, cur.value.state.v)) throw err('Zaktualizuj grę do najnowszej wersji, żeby zapisać postęp.', PRECONDITION);
  if (cur) {
    if (req.version === null || (typeof req.version === 'string' && req.version !== cur.version)) return conflict(cur, now);
    if (s.sx < (cur.value.state.sx || 0)) return conflict(cur, now, true);
  }
  // Poziom klanu (premie) ustala serwer.
  const clan = clanOf(nk, userId);
  s.clanLvl = clanLevelFor(nk, userId, clan);
  const target = s.forge.up || s.forge.lvl;
  let meta: SaveMeta = cur && cur.value.meta ? cur.value.meta : { t0: now, f0: target, pity: [] };
  if (target < meta.f0) meta = { t0: now, f0: target, pity: meta.pity, clMax: meta.clMax }; // nowa gra od zera
  // Zapis sprzed wersji 8 (dawne, krótsze czasy ulepszeń): tempo kuźni liczy się od teraz.
  if (cur && (Number(cur.value.state.v) || 0) < 8) meta = { t0: now, f0: target, pity: meta.pity, clMax: meta.clMax };
  meta.clMax = Math.max(meta.clMax || 0, s.clanLvl);
  // Nowe zasady przeskoku (wersja 2): wytopy wydane przed aktualizacją zachowują dawne szanse.
  if (meta.jv2 === undefined) meta.jv2 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 3 (nowe rudy, Boski tylko z przeskoku): wcześniejsze wytopy zachowują zasady wersji 2.
  if (meta.jv3 === undefined) meta.jv3 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 4 (nowa ruda wchodzi stopniowo): wcześniejsze wytopy zachowują zasady wersji 3.
  if (meta.jv4 === undefined) meta.jv4 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 5 (kuźnia do 200, rudy otwierają się później): wcześniejsze wytopy zachowują zasady wersji 4.
  if (meta.jv5 === undefined) meta.jv5 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 6 (10 rzadkości, płynne szanse rud): wcześniejsze wytopy zachowują zasady wersji 5.
  if (meta.jv6 === undefined) meta.jv6 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 7 (jakość I–V, ruda unikalna daje jakość zamiast przeskoku): wcześniejsze wytopy zachowują zasady wersji 6.
  if (meta.jv7 === undefined) meta.jv7 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // Zasady w wersji 9 (sufit rzadkości zależny od poziomu kuźni): wcześniejsze wytopy zachowują zasady wersji 7–8.
  if (meta.jv9 === undefined) meta.jv9 = cur ? jvFromFor(cur.value.state.sx || 0) : 0;
  // W trybie testowym serwer nie pilnuje tempa kuźni, tylko przesuwa punkt odniesienia — po wyłączeniu
  // trybu testowego tempo liczy się od ostatniego zapisu, a nie od początku testów.
  if (maxSpeed > 1) { meta.t0 = now; meta.f0 = target; }
  const pace = maxSpeed > 1 ? null : paceProblem(s, meta, now, readHelped(nk, userId), readBoost(nk, userId));
  if (pace) {
    logger.warn('Odrzucony zapis gracza %s: %s', userId, pace);
    throw err('Zapis odrzucony: ' + pace, INVALID);
  }

  // Nick nadaje i zmienia serwer (unikalny); zapis zawsze dostaje nick z rejestru.
  const nick = ensureName(nk, userId, s.name);
  s.name = nick.name;

  // Klejnoty, limity sklepu, wzmocnienia i przepustkę ustala serwer (punkty przepustki z różnicy liczników od poprzedniego zapisu).
  const pass = passOnSave(nk, logger, userId, cur ? cur.value.state : null, s, now);
  loginGemsOnSave(nk, userId, cur ? cur.value.state : null, s, now); // Klejnoty za 7. dzień kalendarza (przed wpisaniem portfela)
  tutGemsOnSave(nk, userId, cur ? cur.value.state : null, s); // Klejnoty za kroki samouczka (też przed portfelem)
  eventDupGemsOnSave(nk, userId, cur ? cur.value.state : null, s); // Klejnoty za kosmetyk wydarzenia, który gracz już ma
  shopIntoSave(nk, userId, s, now, pass);
  // Kolejka badań nie dłuższa niż wykupione miejsca (lista kupionych jest na serwerze i trafiła do zapisu wyżej).
  if ((s.tech.q ?? []).length > techSlots(s)) throw err('Zapis odrzucony: kolejka badań dłuższa niż wykupione miejsca.', INVALID);
  s.legacy = readLegacy(nk, userId); // Dziedzictwo prowadzi serwer

  const proof = proofFor(nk, userId, s, meta);
  const ver = verifiedEq(proof, s, meta.pity || []);
  meta.pity = ver.pity;
  const power = powerOf(s, ver.eq);
  const value: SaveValue = { state: s, power, savedAt: now, meta };
  const write: nkruntime.StorageWriteRequest = {
    collection: SAVE_COLLECTION, key: SAVE_KEY, userId,
    value: value as unknown as { [k: string]: unknown },
    permissionRead: 1, permissionWrite: 0,
  };
  if (cur) write.version = cur.version;
  else if (req.version === null) write.version = '*'; // pierwszy zapis: tylko jeśli na serwerze nic nie ma
  let version: string;
  try {
    version = nk.storageWrite([write])[0].version;
  } catch (_e) {
    return conflict(readSave(nk, userId), now);
  }
  // Deweloper nie trafia do rankingów, na arenę ani do ogłoszeń — testy nie psują gry innym.
  if (!dev) submitBoards(nk, logger, userId, ctx.username ?? '', s, power);
  if (!dev) updateArenaHero(nk, logger, userId, ctx.username ?? '', s, ver.eq, power);
  // Nowy Boski przedmiot (założony albo czekający na decyzję) — ogłoszenie na czacie globalnym.
  if (!dev) try {
    const divine = Object.values(ver.eq).filter((it): it is Item => !!it);
    if (s.pending && s.pending.r === R.BOSKI && smeltOk(proof, s.pending, s.sx || 0)) divine.push(s.pending);
    announceDivine(nk, userId, ctx.username ?? '', divine);
  } catch (e) { logger.warn('Ogłoszenie Boskiego przedmiotu gracza %s: %s', userId, String(e)); }
  // Nagrody klanu zapisane w grze (numery w clanGot) znikają z kolejki do odebrania.
  try { ackRewards(nk, userId, s.clanGot); } catch (e) { logger.warn('Kolejka nagród klanu gracza %s: %s', userId, String(e)); }
  // Wojna klanów: punkty za aktywność dnia (kucie, walka, lochy) z różnicy liczników.
  if (!dev) warOnSave(nk, logger, ctx, userId, clan, cur ? cur.value.state : null, s);
  return JSON.stringify({
    version, power, unverified: ver.bad, name: s.name, newName: nick.fresh, clanLvl: s.clanLvl, testSpeed: maxSpeed, serverTime: now, dev,
    gems: s.gems, shop: s.shop, pass: s.pass, buffs: s.buffs, legacy: s.legacy,
  });
}

/**
 * Ziarna wytopu od numeru `from`. Serwer wydaje je najwyżej SEEDS_AHEAD naprzód od ostatniego zapisu,
 * więc nie da się poznać wyników wielu przyszłych wytopów.
 */
export function rpcSeeds(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const userId = userOf(ctx);
  const req = parse(payload);
  const from = Math.floor(Number(req.from));
  const n = Math.max(0, Math.min(SEEDS_AHEAD, Math.floor(Number(req.n)) || 0));
  if (!Number.isFinite(from) || from < 0) throw err('Zły numer wytopu.', INVALID);
  const cur = readSave(nk, userId);
  const base = cur ? cur.value.state.sx || 0 : 0;
  // W trybie testowym gra wytapia szybciej, więc serwer wydaje ziarna dalej naprzód.
  const to = Math.min(from + n, base + SEEDS_AHEAD * (testSpeed(ctx) > 1 ? 4 : 1));
  const secret = smeltSecret(nk, userId);
  const seeds: number[] = [];
  for (let i = from; i < to; i++) seeds.push(seedOf(nk, secret, i));
  return JSON.stringify({ from, seeds, serverTime: Date.now() });
}

/** Czas serwera — gra liczy od niego dzienne resety. */
export function rpcTime(ctx: nkruntime.Context, _logger: nkruntime.Logger, _nk: nkruntime.Nakama, _payload: string): string {
  return JSON.stringify({ serverTime: Date.now(), testSpeed: testSpeed(ctx) });
}
