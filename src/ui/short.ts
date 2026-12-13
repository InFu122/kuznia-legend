// Krótkie liczby na ikonki i liczniki.
import { kUnit, units } from '../engine/num';
import { dec, locale } from '../i18n/core';

/** Krótka liczba na ikonkę: 950, 12 tys., 1,2 mln. */
export function short(n: number): string {
  const v = Math.round(n);
  const d = (x: number) => dec(x >= 100 ? Math.round(x).toString() : (Math.round(x * 10) / 10).toString());
  for (const [u, nm] of units()) if (u <= 1e9 && v >= u) return d(v / u) + nm;
  if (v >= 1e4) return d(v / 1e3) + kUnit();
  return v.toLocaleString(locale());
}
