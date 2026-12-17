// Sprawdzanie przedmiotów po stronie serwera. Silnik losuje wytop z ziarna, które zna tylko serwer
// (numer wytopu `sx`), więc serwer może odtworzyć losowanie i sprawdzić, czy przedmiot jest prawdziwy.
import { B, KIND_POOL_SIZES, ORES, SET_FORGE_LVL, SLOTS, SLOT_ORDER } from '../data';
import { qualSubs, qualityOf, rollSubs, smeltDraws } from './forge';
import { JUMP_V, dropChance, itemLevelFor, maxJump, oreLvl, pityAllowed, smeltOdds, smeltRarity } from './formulas';
import { mulberry32 } from './rng';
import type { Item } from './types';

/**
 * Odtwarza wytop z ziarna i porównuje z przedmiotem. Zwraca opis niezgodności albo null, gdy przedmiot się zgadza.
 * `maxRel` to obecna premia do przeskoku z technologii — w chwili wytopu mogła być tylko mniejsza.
 * `forgeLvl` to obecny poziom kuźni — przedmiot nie mógł powstać na wyższym.
 * `minVer` — najstarsza wersja zasad przeskoku, według której mógł powstać ten wytop (serwer wyznacza ją z numeru
 * wytopu: przedmioty sprzed aktualizacji mogą mieć dawne zasady). Przedmiot bez numeru wersji (`jv`) to wersja 1
 * (albo 2, gdy wersja 1 już nie wchodzi w grę); od wersji 3 każdy przedmiot ma `jv`.
 */
export function verifySmelt(it: Item, seed: number, maxRel: number, forgeLvl: number, minVer = JUMP_V): string | null {
  const O = ORES[it.ore];
  if (!O || !SLOTS[it.slot]) return 'nieznana ruda lub miejsce';
  if (!(it.flvl >= 1 && it.flvl <= forgeLvl)) return 'poziom kuźni w chwili wytopu';
  if (it.set && it.flvl < SET_FORGE_LVL) return 'zestaw przed odblokowaniem';
  if (it.el && it.flvl < B.ELEM_FORGE_LVL) return 'domieszka przed odblokowaniem';
  let ver: number;
  if (it.jv === undefined) {
    if (minVer > 2) return 'wersja zasad przeskoku';
    ver = minVer <= 1 ? 1 : 2;
  } else if (Number.isInteger(it.jv) && it.jv >= Math.max(2, minVer) && it.jv <= JUMP_V) ver = it.jv;
  else return 'wersja zasad przeskoku';
  if (ver < 3 && it.ore > 6) return 'ruda z nowszej wersji gry';
  if (oreLvl(it.ore, ver) > it.flvl) return 'ruda niedostępna na tym poziomie kuźni';
  const mj = maxJump(it.ore, ver);
  const pd = dropChance(it.ore, it.flvl, ver);
  if (!(it.jump >= (pd > 0 ? -1 : 0) && it.jump <= mj) || it.r !== smeltRarity(it.ore, it.flvl, it.jump, ver)) return 'rzadkość';

  const rng = mulberry32(seed);
  const d = smeltDraws(rng);
  const o = smeltOdds(it.ore, it.flvl, maxRel, ver);
  switch (it.forced) {
    case '':
      if (it.jump === 2 && d.roll >= o.up2) return 'przeskok o 2 bez wylosowania';
      if (it.jump === 1 && d.roll >= o.up2 + o.up1) return 'przeskok bez wylosowania';
      // nowa ruda (od wersji 4; od wersji 6 — ułamek rangi bazowej): najwyższe wyniki losowania dają rzadkość niżej
      if (it.jump === -1 && d.roll < 100 - pd) return 'spadek bez wylosowania';
      if (it.jump === 0 && pd > 0 && d.roll >= 100 - pd) return 'brak spadku rzadkości';
      break;
    case 'tut':
      if (it.jump !== 1 || it.flvl > 2) return 'przeskok samouczka';
      break;
    case 'pity': {
      // Pewny przeskok przychodzi tylko po nieudanym losowaniu.
      const q = smeltOdds(it.ore, it.flvl, 0, ver);
      if (it.jump !== 1 || d.roll < q.up2 + q.up1 || !pityAllowed(it.ore, ver, it.flvl)) return 'pewny przeskok';
      break;
    }
    case 'set':
      // Do wersji 6 ruda unikalna dawała pewny przeskok; od wersji 7 daje jakość IV–V, a przeskok losuje się zwyczajnie.
      if (ver >= 7 || it.jump !== 1 || !it.set || (ver >= 3 && !pityAllowed(it.ore, ver, it.flvl))) return 'przeskok z rudy unikalnej';
      break;
    default:
      return 'rodzaj przeskoku';
  }

  // Pierwszy wytop w grze to zawsze podstawowa broń.
  const kinds = SLOTS[it.slot].kinds;
  const first = it.slot === 'bron' && it.kind === kinds[0][0] && it.flvl <= 2;
  // Samouczek: wytop trafia w puste miejsce na sprzęt. Serwer nie zna wtedy założonego sprzętu, więc przyjmuje każde miejsce,
  // ale tylko na niskim poziomie kuźni (rodzaj, poziom i statystyki dalej muszą się zgadzać z ziarnem).
  const tutSlot = it.ts === 1 && !it.set && it.flvl <= B.TUT_SLOT_FLVL;
  if (it.ts !== undefined && !tutSlot) return 'miejsce';
  if (!it.set && !first && !tutSlot && SLOT_ORDER[Math.floor(d.slot * SLOT_ORDER.length)] !== it.slot) return 'miejsce';
  // Rodzaj losowany z puli o długości z wersji gry, w której wykuto przedmiot (pule tylko rosną).
  const sizes = [...(KIND_POOL_SIZES[it.slot] ?? []), kinds.length].filter(n => n >= 1 && n <= kinds.length);
  const kindOk = sizes.some(n => { const k = kinds[Math.floor(d.kind * n)]; return k[0] === it.kind && k[1] === it.g; });
  if (!first && !kindOk) return 'rodzaj przedmiotu';
  if (it.lvl !== itemLevelFor(it.flvl, d.lvl)) return 'poziom przedmiotu';
  let subs = rollSubs(rng, it.r);
  if (ver >= 7) {
    // Jakość: ostatnie losowanie wytopu (z rudą unikalną — IV albo V); statystyki dodatkowe z jej premią.
    const q = qualityOf(rng.next(), !!it.set);
    if (it.q !== q) return 'jakość';
    subs = qualSubs(subs, q);
  } else if (it.q !== undefined) return 'jakość sprzed wersji 7';
  if (!Array.isArray(it.subs) || subs.length !== it.subs.length || subs.some((x, i) => x.id !== it.subs[i].id || x.v !== it.subs[i].v)) return 'statystyki dodatkowe';
  return null;
}

/** Część przedmiotu, którą podpisuje serwer. Sława, historia i przebudzenie zmieniają się w grze, więc ich nie obejmuje. */
export function itemCore(it: Item): string {
  const core: unknown[] = [it.slot, it.kind, it.g, it.ore, it.r, it.lvl, it.subs.map(x => [x.id, x.v]), it.el, it.set, it.smith, it.land, !!it.npc];
  if (it.q !== undefined) core.push(it.q); // jakość — tylko gdy jest (dawne podpisy przedmiotów bez jakości zostają ważne)
  return JSON.stringify(core);
}

/** Czy przedmiot ma dowód pochodzenia od serwera (ziarno wytopu albo podpis). */
export const hasProof = (it: Item) => typeof it.sx === 'number' || typeof it.sig === 'string';
