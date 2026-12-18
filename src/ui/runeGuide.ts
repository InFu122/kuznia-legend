// Samouczek Run (grudzień 2026): nowy gracz nie odkrywał Run, choć odblokowują się na 10. poziomie kuźni.
// Po odblokowaniu (już po głównym samouczku) gra prowadzi palcem: Bohater → Runy → wzmocnij runę broni → krótko, jak działają.
// Raz na konto (`opts.rTut`); gracz, który już ma jakąś runę, go nie dostaje. „Ukryj podpowiedź” też go kończy.
import { B, SLOT_ORDER } from '../data';
import type { Game } from '../engine/game';
import { runeLvl } from '../engine/runes';
import type { GuideStep } from './goldSources';
import { reachTarget } from './nav';

/** Czy zacząć samouczek Run (bez głównego samouczka w toku). */
export const runeGuideWanted = (game: Game, tutorial: boolean) =>
  !tutorial && game.unlocked('runy') && !game.s.opts.rTut && !SLOT_ORDER.some(sl => runeLvl(game.s, sl) > 0);

const FIRST = '.runes .runelist li:first-child';
const FIRST_UP = '.runes .runelist li:first-child .rup.primary:not([disabled])';

export function runeGuideSteps(game: Game): GuideStep[] {
  const done = runeLvl(game.s, 'bron') > 0;
  const inRunes = (t: string) => t === 'bohater' && !!document.querySelector('.card.runes');
  return [
    done
      ? { target: '.runes .runelist', act: 'look', final: true, title: 'Runy na zawsze',
          text: `Każde miejsce ma własną runę, aż do ${B.RUNE_MAX}. poziomu. Wyższe poziomy kosztują kolejne rudy, także te z pierwszych krain, więc warto je zbierać. Na dole karty widać, gdzie je farmić.`,
          when: (t, m) => !m && inRunes(t) }
      : { target: FIRST_UP, title: 'Wzmocnij runę broni',
          text: `Runa siedzi w miejscu, nie w przedmiocie: każdy poziom to +${B.RUNE_PCT}% obrażeń dla każdej broni, którą założysz. Płacisz rudą i złotem.`,
          when: (t, m) => !m && inRunes(t) },
    { target: FIRST, act: 'look', final: true, title: 'Runa broni',
      text: `Każdy poziom runy to +${B.RUNE_PCT}% obrażeń dla każdej broni, którą założysz. Brakuje Ci rudy albo złota: zbierz je i wróć tutaj.`,
      when: (t, m) => !m && inRunes(t) && !done },
    { target: '[data-sub="runes"]', title: 'Runy', text: 'Dotknij „Runy”.', when: (t, m) => !m && t === 'bohater' },
    { target: reachTarget('bohater'), title: 'Nowość: Runy', text: 'Runy na zawsze wzmacniają bohatera. Wejdź w zakładkę Bohater.', when: (t, m) => !m && t !== 'bohater' },
  ];
}
