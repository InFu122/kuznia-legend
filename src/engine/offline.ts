import { B, TUTORIAL, oreShares, landDef, rCmp } from '../data';
import type { Ctx } from './context';
import { autoHandle, canSmelt, smelt, tickForge } from './forge';
import { curG, goldWaveOf } from './formulas';
import { checkLegend } from './legend';
import { allMods } from './mods';
import { bestOre, buffMultSpan } from './shop';
import { grant } from './reward';
import { skillsUnlocked } from './companions';
import { invalidate } from './stats';
import { tickResearch } from './tech';
import { tickHatch } from './companions';
import type { GameState, OfflineReport, Reward } from './types';

/** Limit łupów za nieobecność: 1 h plus Nocna zmiana (badanie) i premia klanu. */
export const offlineCapMs = (s: Parameters<typeof allMods>[0]) => B.OFFLINE_CAP_MS + allMods(s).offlineMin * 60000;

/** Prezent na powrót: po co najmniej 3 dniach poza grą (po samouczku), żeby powrót coś dawał od razu. */
export function comebackReward(s: GameState, away: number): Reward | null {
  if (away < B.COMEBACK_MS || s.tut < TUTORIAL.length) return null;
  return {
    gold: goldWaveOf(s) * B.COMEBACK_GOLD_WAVES,
    ores: { [bestOre(s)]: B.COMEBACK_ORE },
    books: B.COMEBACK_BOOKS,
    ...(skillsUnlocked(s) ? { scrolls: B.COMEBACK_SCROLLS } : {}),
  };
}

/**
 * Nagrody za czas poza grą: do limitu (offlineCapMs) walki w obecnej krainie z wydajnością 50%
 * oraz — przy włączonym auto-wytopie — „Skrzynia nocnej zmiany”. Ulepszenie kuźni, badanie i jajo biegną przez cały
 * czas nieobecności, bez limitu (limit dotyczy tylko łupów).
 */
export function applyOffline(ctx: Ctx, ms: number): OfflineReport | null {
  if (ms < 60000) return null;
  const s = ctx.s;
  const mods = allMods(s);
  const t = Math.min(ms, offlineCapMs(s));
  const waves = Math.floor((t / B.OFFLINE_WAVE_MS) * B.OFFLINE_EFFICIENCY);
  if (!waves) return null;
  const L = landDef(s.cur.land);
  // Wzmocnienia z reklam działają w tej części nieobecności, w której jeszcze trwały.
  const now = ctx.now();
  const gold = Math.round(waves * goldWaveOf(s, curG(s)) * (1 + mods.goldPct / 100) * buffMultSpan(s, 'zloto', now - t, now));
  const oreBuff = buffMultSpan(s, 'ruda', now - t, now);
  // Rudy według rozkładu krainy (główna średnio 1,5 sztuki na drop, rzadsze po 1), z tego tylko część za nieobecność
  // — inaczej po nocy zapas rudy rósłby o tysiące sztuk. Ułamki zaokrąglane losowo.
  const ores = s.ores.map(() => 0);
  for (const [o, p] of oreShares(L, mods.rarePct)) {
    const per = (o === L.main ? (1 + B.ORE_MAIN_MAX) / 2 : 1) + mods.extraOre / 100;
    ores[o] = Math.floor(waves * B.ORE_DROP * B.OFFLINE_ORE * (p / 100) * per * oreBuff + ctx.rng.next());
  }
  const el = L.el ? Math.floor(waves * B.ELEM_DROP) : 0;
  const books = Math.floor(waves * B.BOOK_DROP + ctx.rng.next());
  s.gold += gold;
  s.books += books;
  ores.forEach((n, o) => { s.ores[o] += n; });
  if (L.el && el) s.els[L.el] = (s.els[L.el] ?? 0) + el;
  const fame = Math.floor(waves * 4.5);
  s.stats.kills += fame; // średnio 4,5 wroga na falę
  for (const it of Object.values(s.eq)) {
    if (!it) continue;
    it.fame += fame;
    it.kills[L.type] = (it.kills[L.type] ?? 0) + fame;
    checkLegend(ctx, it, true);
  }
  // Kuźnia, badanie i jajo: cały czas nieobecności (limit dotyczy tylko łupów z walki).
  const before = s.forge.lvl;
  tickForge(ctx, ms, true);
  const done = tickResearch(ctx, ms, true);
  const researched = done[done.length - 1] ?? null;
  const hatched = tickHatch(ctx, ms, true);
  const chest: OfflineReport['chest'] = [];
  let chestCount = 0;
  // Auto-wytop pracuje dalej, aż wykuje przedmiot o wybranej rzadkości (ten czeka na decyzję gracza).
  if (s.auto && !s.pending && s.forge.lvl >= B.AUTO_FORGE_LVL) {
    while (chestCount < B.OFFLINE_CHEST_MAX && canSmelt(ctx, s.oreSel)) {
      const item = smelt(ctx, s.oreSel, null);
      if (!item) break;
      const res = autoHandle(ctx, item, true);
      chest.push({ item, equipped: res === 'equip', stop: res === 'stop' });
      chestCount++;
      if (res === 'stop') break;
    }
    chest.sort((a, b) => Number(!!b.stop) - Number(!!a.stop) || rCmp(b.item.r, a.item.r));
  }
  // Prezent na powrót po długiej przerwie: dodany od razu, okno podsumowania go pokazuje.
  const comeback = comebackReward(s, ms);
  if (comeback) grant(ctx, comeback);
  invalidate(ctx);
  ctx.dirty = true;
  return {
    ms: t, away: ms, capped: ms > t, land: s.cur.land, gold, ores, el, books, fame,
    forgeUp: s.forge.lvl > before ? s.forge.lvl : 0, tech: researched, hatched, chest: chest.slice(0, 3), chestCount,
    ...(comeback ? { comeback } : {}),
  };
}
