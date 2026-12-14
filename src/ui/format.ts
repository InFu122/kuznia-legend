import { RAR } from '../data';
import { kUnit, units } from '../engine/num';
import { dec, isPl, locale } from '../i18n/core';

export function fmt(n: number): string {
  const v = Math.round(n);
  for (const [u, nm] of units()) if (v >= u) return dec((v / u).toFixed(2)) + nm;
  if (v >= 1e5) return Math.round(v / 1000) + kUnit();
  return v.toLocaleString(locale());
}
/** Krótka liczba do ciasnych miejsc (górny pasek): trzy cyfry znaczące, np. „1,54 bln”, „421 mld”, „50,0 mln”. */
export { shortNum as fmtShort } from '../engine/num';
export const f1 = (v: number) => dec((Math.round(v * 10) / 10).toString());
export const pct = (v: number) => f1(v) + '%';
/** Procent z dwoma miejscami po przecinku dla bardzo małych szans (np. 0,03%). */
export const pctS = (v: number) => (v < 0.1 ? dec(v.toFixed(2)) + '%' : pct(v));

export function tfmt(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  if (!isPl()) {
    if (h >= 48) return `${Math.floor(h / 24)}d${h % 24 ? ` ${h % 24}h` : ''}`;
    if (h) return m ? `${h}h ${m}m` : `${h}h`;
    if (m) return x ? `${m}m ${x}s` : `${m}m`;
    return `${x}s`;
  }
  if (h >= 48) return `${Math.floor(h / 24)} dni${h % 24 ? ` ${h % 24} h` : ''}`;
  if (h) return m ? `${h} h ${m} min` : `${h} h`;
  if (m) return x ? `${m} min ${x} s` : `${m} min`;
  return `${x} s`;
}

export const rarName = (r: number) => RAR[r].n;

/** Do północy (dzienne) albo do poniedziałku (tygodniowe), czas lokalny. */
export function untilReset(now: number, weekly: boolean): number {
  const d = new Date(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  if (weekly) next.setDate(next.getDate() + ((8 - next.getDay()) % 7));
  return next.getTime() - now;
}
