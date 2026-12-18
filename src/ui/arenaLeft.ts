// Ile walk na Arenie zostało dziś: z ostatniej odpowiedzi serwera, zapamiętane na tym urządzeniu.
// Nowy dzień (albo jeszcze nic nie wiadomo) = pełna pula. Czerwona kropka przy Arenie, dopóki zostały walki.
import { B } from '../data';
import { todayStr } from '../engine/formulas';

const KEY = 'kl-arena-left';

export function arenaLeftSet(left: number, now = Date.now()): void {
  try { localStorage.setItem(KEY, JSON.stringify({ d: todayStr(now), left })); } catch { /* brak pamięci: kropka jak dla nowego dnia */ }
}

export function arenaLeft(now = Date.now()): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { d?: string; left?: number } | null;
    if (v && v.d === todayStr(now) && typeof v.left === 'number') return v.left;
  } catch { /* uszkodzony wpis: jak nowy dzień */ }
  return B.ARENA_FIGHTS;
}
