// Samouczek: łańcuch kroków z pierwszych 15 minut gry. Każdy krok sprawdza stan gry i daje małą nagrodę.
import { SLOT_ORDER, TUTORIAL, type TutStep } from '../data';
import type { Ctx } from './context';
import { grant } from './reward';
import { speedupFree } from './shop';
import type { GameState, Reward } from './types';

/** Czy krok samouczka jest już wykonany. */
export function stepDone(s: GameState, id: string): boolean {
  switch (id) {
    case 'smelt1': return s.stats.smelted >= 1;
    case 'equip1': return !!s.eq.bron;
    case 'smelt3': return s.stats.smelted >= 3;
    // Ulepszenie musi się skończyć: w trakcie krok pokazuje darmowe przyspieszenie (tutView).
    case 'upgrade': return s.forge.lvl >= 2;
    case 'stage5': return s.bestG >= 4;
    case 'skill': return Object.keys(s.skills.lv).length > 0;
    case 'boss1': return s.cleared[0];
    // Wejście do lochu zużywa klucz (Wieża jest bez kluczy — liczy się rekord). Samo obejrzenie zakładki
    // ustawia dzień lochu, więc nie może kończyć kroku.
    case 'dung1': return (s.stats.keys || 0) > 0 || Object.values(s.dungeons).some(d => d.best > 0);
    default: return true;
  }
}

/** Nagrody za kroki (1. ruda: Żelazo). Klejnoty dopisuje do portfela serwer przy zapisie (tutGemsOnSave), raz na konto. */
export const TUT_REWARDS: Record<string, Reward> = {
  smelt1: { ores: { 1: 3 } },
  equip1: { gold: 50 },
  smelt3: { ores: { 1: 3 }, gold: 100 }, // z 50 za „Załóż broń” = 150, czyli od razu na ulepszenie kuźni do 2. poziomu (bez czekania)
  upgrade: { gold: 100, gems: 10 },
  stage5: { ores: { 1: 5 } },
  skill: { scrolls: 1 },
  boss1: { books: 2 },
  dung1: { gold: 300 },
};

export const tutStep = (s: GameState) => (s.tut < TUTORIAL.length ? TUTORIAL[s.tut] : null);

/** Tekst podpowiedzi przy darmowym przyspieszeniu (krok „Ulepsz kuźnię” w trakcie ulepszenia). */
export const FREE_SPEEDUP_TIP = 'Ulepszenie możesz dokończyć od razu. Pierwsze przyspieszenie masz za darmo, potem kosztuje Klejnoty.';

/**
 * Krok samouczka tak, jak go widać teraz: „Ulepsz kuźnię” w trakcie ulepszenia wskazuje darmowe przyspieszenie,
 * a gdy go już nie ma, tylko pasek postępu (bez dłoni).
 */
export function tutView(s: GameState, step: TutStep): TutStep {
  if (step.id !== 'upgrade' || !s.forge.up) return step;
  return speedupFree(s, 'forge')
    ? { ...step, t: 'Dokończ od razu', d: FREE_SPEEDUP_TIP, target: '.speedup.gems .btn' }
    : { ...step, d: 'Kuźnia się ulepsza, w tym czasie możesz dalej kuć.', target: '.forgeup .fu-run', act: 'look' };
}

/**
 * Na starcie samouczka bohater czeka w kuźni na pierwszą broń: nie walczy, więc nie ginie, zanim gracz cokolwiek wykuje.
 * Walka rusza po założeniu broni (krok „Załóż broń”).
 */
export const heroWaits = (s: GameState) => s.tut < TUTORIAL.length && !s.eq.bron;

/** Przesuwa samouczek o wykonane kroki. Zwraca true, gdy coś się zmieniło. */
export function tutTick(ctx: Ctx): boolean {
  const s = ctx.s;
  let done = 0;
  while (s.tut < TUTORIAL.length && stepDone(s, TUTORIAL[s.tut].id)) {
    // Pierwszy loch kończy się po wyjściu z niego: okno końca samouczka nie zasłania walki w lochu.
    if (TUTORIAL[s.tut].id === 'dung1' && ctx.b.mode === 'dung') break;
    grant(ctx, TUT_REWARDS[TUTORIAL[s.tut].id] ?? {});
    s.tut++;
    done++;
  }
  if (!done) return false;
  // Wykonany krok i nagrodę pokazuje karta Ścieżki kowala nad areną (bez komunikatów, które zasłaniały ekran),
  // a koniec samouczka okno z podsumowaniem: nagroda i wszystko, co odblokowało się po drodze.
  ctx.emit({ t: 'sfx', k: 'claim' });
  if (s.tut >= TUTORIAL.length) ctx.emit({ t: 'modal', m: { kind: 'tutDone' } });
  ctx.dirty = true;
  return true;
}

/**
 * Podpowiedź w trakcie kroków „Naprzód” i „Boss”: bohater ma puste miejsca na sprzęt, a w kuźni leży ruda.
 * Nowy gracz po trzech wytopach zwykle czeka, aż bohater sam dojdzie do bossa — i pada na 10. etapie.
 * Zwraca liczbę założonych przedmiotów i rudy wybranej do wytopu albo null, gdy podpowiedź nie jest potrzebna.
 */
export function gearHint(s: GameState): { worn: number; ore: number } | null {
  const step = tutStep(s);
  if (!step || (step.id !== 'stage5' && step.id !== 'boss1') || s.pending) return null;
  const worn = SLOT_ORDER.filter(k => !!s.eq[k]).length;
  const ore = s.ores[s.oreSel] ?? 0;
  return worn < SLOT_ORDER.length && ore > 0 ? { worn, ore } : null;
}
