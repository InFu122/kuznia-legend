// Krótkie liczby (wspólne dla gry i interfejsu): do 99 999 w całości, wyżej trzy cyfry znaczące z jednostką.
// 123 tys. · 1,23 mln · 12,3 mln · 123 mln · 1,23 mld · 1,54 bln · 2,10 bld

import { dec, isPl, locale } from '../i18n/core';

/** Jednostki od największej: biliard, bilion, miliard, milion. */
export const UNITS: [number, string][] = [[1e15, 'bld'], [1e12, 'bln'], [1e9, 'mld'], [1e6, 'mln']];
/** To samo po angielsku (krótka skala): 1.54T, 421B, 50.0M, 123K. */
const UNITS_EN: [number, string][] = [[1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']];
/** Jednostka „tysiąc” w bieżącym języku (ze spacją po polsku). */
export const kUnit = (): string => (isPl() ? ' tys.' : 'K');
/** Jednostki w bieżącym języku: po polsku ze spacją („1,2 mln”), po angielsku bez („1.2M”). */
export const units = (): [number, string][] => (isPl() ? UNITS.map(([u, n]) => [u, ' ' + n] as [number, string]) : UNITS_EN);

/** Trzy cyfry znaczące: „1,23”, „12,3”, „123”. */
const sig3 = (x: number) => dec(x >= 100 ? String(Math.round(x)) : x >= 10 ? x.toFixed(1) : x.toFixed(2));

export function shortNum(n: number): string {
  const v = Math.round(n);
  const a = Math.abs(v);
  if (a < 1e5) return v.toLocaleString(locale());
  for (const [u, nm] of units()) {
    // 999,6 mln zaokrągla się do „1000 mln” — wtedy już następna jednostka.
    if (a >= u * 0.9995) return (v < 0 ? '−' : '') + sig3(a / u) + nm;
  }
  return (v < 0 ? '−' : '') + Math.round(a / 1000) + kUnit();
}
