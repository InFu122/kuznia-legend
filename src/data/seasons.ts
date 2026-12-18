// Kalendarz sezonów (Przepustka Kowala, liga Areny, sezon wojen: po 28 dni). Od sezonu 4 (18.01.2027) co roku
// te same motywy w tej samej porze roku: 13 sezonów, potem od początku. Plan: Claude Doc „Kuźnia Legend: plan przepustek i wydarzeń na rok”.
import type { FrameId, SkinId } from './cosmetics';

/** Sezon: nazwa, tło (scena lochu) i kosmetyki sezonu: ramka na 20. poziomie darmowej ścieżki, peleryna na 30. złotej. */
export interface SeasonDef { n: string; bg: string; frame?: FrameId; cape?: SkinId }

/** Pierwszy sezon kalendarza rocznego. */
export const SEASON_YEAR_FROM = 4;
/** Sezony 1–3 sprzed kalendarza rocznego. */
const SEASONS_OLD: SeasonDef[] = [{ n: 'Żar Kuźni', bg: 'kuznia' }, { n: 'Szron Gór', bg: 'ev_lowy' }, { n: 'Burza Przełęczy', bg: 'wieza' }];
/** Rok sezonów, od sezonu przypadającego w połowie stycznia. Sezon bez własnych kosmetyków daje dawne nagrody przepustki. */
export const SEASON_YEAR: SeasonDef[] = [
  { n: 'Szron Gór', bg: 'ev_lowy', frame: 'lodowiec', cape: 'mrozny' },
  { n: 'Burza Przełęczy', bg: 'ev_wieza', frame: 'grom', cape: 'burza' },
  { n: 'Wiosenne Przebudzenie', bg: 'ev_wiosna', frame: 'pierwiosnek', cape: 'wiosna' },
  { n: 'Rycerski Turniej', bg: 'turniej', frame: 'herbowa', cape: 'turniejowy' },
  { n: 'Smocze Ognie', bg: 'ev_smoki', frame: 'smoczy_zar', cape: 'skrzydlaty' },
  { n: 'Noc Kupały', bg: 'kupala', frame: 'kwiat_paproci', cape: 'kupalny' },
  { n: 'Żar Kuźni', bg: 'kuznia', frame: 'kowadlo', cape: 'kowalski' },
  { n: 'Gwiezdny Pył', bg: 'ev_gwiazdy', frame: 'konstelacja', cape: 'pylowy' },
  { n: 'Złota Jesień', bg: 'jesien', frame: 'liscie', cape: 'jesienny' },
  { n: 'Cień Krypt', bg: 'krypta', frame: 'kosciana', cape: 'cienisty' },
  { n: 'Mgły Zaduszek', bg: 'zaduszki', frame: 'znicze', cape: 'zaduszny' },
  { n: 'Pierwszy Śnieg', bg: 'snieg', frame: 'zasniezona', cape: 'sniezny' },
  { n: 'Zimowe Przesilenie', bg: 'przesilenie', frame: 'najdluzsza_noc', cape: 'przesilenia' },
];
/** Sezon o numerze `n` (1 = od 26.10.2026). */
export function seasonDef(n: number): SeasonDef {
  if (n < SEASON_YEAR_FROM) return SEASONS_OLD[Math.max(0, n - 1)] ?? SEASONS_OLD[0];
  const L = SEASON_YEAR.length;
  return SEASON_YEAR[(((n - SEASON_YEAR_FROM) % L) + L) % L];
}
