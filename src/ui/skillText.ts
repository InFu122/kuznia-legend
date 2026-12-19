// Opisy umiejętności dla gracza: rodzaj (Atak, Obrona…), główna wartość dużą czcionką i jedno pełne zdanie.
import { DEF_MAX, SKILLS, skillSub, skillValue } from '../data';
import type { SkillId } from '../engine/types';
import { f1 } from './format';

export interface SkillFx { tag: string; kind: string; main: string; label: string; text: string }

/** Jak wygląda umiejętność `id` na poziomie `lvl`. */
/** Procenty od 10 w górę bez części dziesiętnych (197% zamiast 196,8%), mniejsze wartości z jedną cyfrą po przecinku. */
const rv = (x: number) => (x >= 10 ? String(Math.round(x)) : f1(x));

export function skillFx(id: SkillId, lvl: number): SkillFx {
  const S = SKILLS[id];
  const raw = skillValue(id, Math.max(1, lvl));
  const v = S.kind === 'stun' ? f1(raw) : rv(raw);
  const dur = `${f1(S.dur / 1000)} s`;
  const L = Math.max(1, lvl);
  switch (S.kind) {
    case 'dmg':
      if (S.burn && S.burnDur) {
        return { tag: 'Atak', kind: 'atk', main: `${v}%`, label: 'obrażeń i podpalenie', text: `Cios za ${v}% twoich obrażeń, a potem podpalenie: przez ${f1(S.burnDur / 1000)} s wróg traci jeszcze ${rv(skillSub(S.burn, L))}%.` };
      }
      return { tag: 'Atak', kind: 'atk', main: `${v}%`, label: 'obrażeń', text: `Potężny cios za ${v}% twoich obrażeń.` };
    case 'multi': return { tag: 'Atak', kind: 'atk', main: `${S.hits ?? 2}× ${v}%`, label: 'obrażeń', text: `${S.hits ?? 2} szybkie ciosy po ${v}% twoich obrażeń, każdy może być krytyczny.` };
    case 'slow': return { tag: 'Kontrola', kind: 'ctl', main: `−${v}%`, label: 'szybkości ataku wroga', text: `Przez ${dur} wróg atakuje o ${v}% wolniej.` };
    case 'mark': return { tag: 'Wsparcie', kind: 'buff', main: `+${v}%`, label: 'obrażeń zadawanych wrogowi', text: `Przez ${dur} wróg otrzymuje o ${v}% więcej obrażeń ze wszystkich źródeł: od ciebie, chowańca i umiejętności.` };
    case 'shield': return { tag: 'Obrona', kind: 'def', main: `${v}%`, label: 'zdrowia jako tarcza', text: `Tarcza pochłania obrażenia do ${v}% twojego zdrowia przez ${dur}.` };
    case 'heal': return { tag: 'Leczenie', kind: 'heal', main: `${v}%`, label: 'zdrowia', text: `Gdy zdrowie spadnie poniżej ${Math.round((S.below ?? 0.6) * 100)}%, leczy ${v}% zdrowia.` };
    case 'buffDmg': return { tag: 'Wsparcie', kind: 'buff', main: `+${v}%`, label: 'obrażeń', text: `Przez ${dur} zadajesz o ${v}% większe obrażenia.` };
    case 'buffSpd': return { tag: 'Wsparcie', kind: 'buff', main: `+${v}%`, label: 'szybkości ataku',
      text: S.xCrit ? `Przez ${dur} atakujesz o ${v}% szybciej i masz o ${S.xCrit}% większą szansę na krytyk.` : `Przez ${dur} atakujesz o ${v}% szybciej.` };
    case 'buffLs': return { tag: 'Wsparcie', kind: 'buff', main: `+${v}%`, label: 'kradzieży życia',
      text: S.xDmg ? `Przez ${dur} każdy cios leczy cię o dodatkowe ${v}% zadanych obrażeń, a obrażenia rosną o ${rv(skillSub(S.xDmg, L))}%.` : `Przez ${dur} każdy cios leczy cię o dodatkowe ${v}% zadanych obrażeń.` };
    case 'stun': return { tag: 'Kontrola', kind: 'ctl', main: `${v} s`, label: 'zamrożenia', text: `Zamraża wroga na ${v} s, w tym czasie nie atakuje. Bossa krócej, rywala na Arenie o połowę.` };
    case 'dot': return { tag: 'Atak', kind: 'atk', main: `${v}%`, label: 'obrażeń jadem', text: `Zatruwa wroga: przez ${dur} traci łącznie ${v}% twoich obrażeń. Ponowne trafienie odświeża jad.` };
    case 'buffDef': {
      const p = rv(Math.min(DEF_MAX, skillValue(id, Math.max(1, lvl))));
      return { tag: 'Obrona', kind: 'def', main: `−${p}%`, label: 'otrzymywanych obrażeń', text: `Przez ${dur} otrzymujesz o ${p}% mniej obrażeń (najwyżej ${DEF_MAX}%).` };
    }
    case 'meteor': return { tag: 'Atak', kind: 'atk', main: `${v}%`, label: 'obrażeń i ogłuszenie', text: `Spada na wroga za ${v}% twoich obrażeń i ogłusza go na ${f1(S.stun ?? 0)} s (bossa krócej, rywala na Arenie o połowę).` };
  }
}
