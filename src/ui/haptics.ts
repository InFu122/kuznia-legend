// Wibracja telefonu: przy rzadkich wytopach (od Rzadkiego wzwyż, tym mocniejsza, im wyższa rzadkość) i krótkie
// stuknięcia w rytm animacji otwierania (zwój, jajo, siodło, skrzynie, nagrody lecące do liczników, zakupy).
// W aplikacji przez wtyczkę Capacitora (Haptics), w przeglądarce przez navigator.vibrate (jeśli jest).
// Wyłącza ją ustawienie „Wibracje” w Kodeksie (App przekazuje je przez setHaptics).
import { rRank } from '../data';
import { isNative } from './pwa';

type HapticsMod = typeof import('@capacitor/haptics');
let mod: HapticsMod | null = null;
const load = async () => (mod ??= await import('@capacitor/haptics'));

let enabled = true;
/** Ustawienie „Wibracje” z Kodeksu: App przekazuje je przy każdym odświeżeniu. */
export function setHaptics(on: boolean): void { enabled = on; }

/** Stuknięcie: lekkie (krok animacji), średnie (naciśnięcie, pęknięcie), mocne (otwarcie) i „sukces” (nagroda). */
export type TapKind = 'light' | 'medium' | 'heavy' | 'success';
const WEB_TAP: Record<TapKind, number | number[]> = { light: 10, medium: 20, heavy: 38, success: [28, 60, 18] };

/** Krótkie stuknięcie w rytm animacji. */
let lastLight = 0;
export async function tap(k: TapKind = 'light'): Promise<void> {
  if (!enabled) return;
  // Seria lekkich stuknięć (monety lecące do licznika) najwyżej co 45 ms — inaczej zlewa się w brzęczenie.
  if (k === 'light') { const t = Date.now(); if (t - lastLight < 45) return; lastLight = t; }
  try {
    if (isNative()) {
      const { Haptics, ImpactStyle, NotificationType } = await load();
      if (k === 'success') await Haptics.notification({ type: NotificationType.Success });
      else await Haptics.impact({ style: k === 'light' ? ImpactStyle.Light : k === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy });
    } else navigator.vibrate?.(WEB_TAP[k]);
  } catch { /* bez wibracji */ }
}

/**
 * Wynik losowania rzadkości 0–4 (zwój, jajo, siodło): Zwykły i Niepospolity „sukces”, Rzadki trzy drgnięcia,
 * Epicki pięć, Legendarny siedem.
 */
export function tapDraw(r: number): void {
  if (r < 2) void tap('success');
  else void buzzRank(r === 2 ? 4 : r === 3 ? 6 : 8);
}

/** Wzór wibracji (ms: drganie, przerwa, drganie…) dla rangi rzadkości 0–9. */
export function buzzPattern(rank: number): number[] {
  if (rank < 2) return [];
  if (rank < 4) return [35];                       // Rzadki, Wyjątkowy
  if (rank < 6) return [60, 60, 60];               // Epicki, Heroiczny
  if (rank < 8) return [80, 60, 80, 60, 120];      // Legendarny, Pradawny
  return [100, 60, 100, 60, 100, 60, 220];         // Mityczny, Boski
}

/** Wibracja dla przedmiotu o rzadkości `r` (indeks RAR). `on` — ustawienie gracza. */
export async function buzz(r: number, on = true): Promise<void> {
  return buzzRank(rRank(r), on);
}

/** Wibracja według rangi 0–9 (np. jakość rzutu przy przekuwaniu, rzadkość umiejętności). */
export async function buzzRank(rank: number, on = true): Promise<void> {
  const p = buzzPattern(rank);
  if (!on || !enabled || !p.length) return;
  try {
    if (isNative()) {
      const { Haptics } = await load();
      // Drgania z wzoru po kolei (przerwy co drugi element).
      for (let i = 0; i < p.length; i += 2) {
        await Haptics.vibrate({ duration: p[i] });
        if (i + 1 < p.length) await new Promise(res => setTimeout(res, p[i] + p[i + 1]));
      }
    } else navigator.vibrate?.(p);
  } catch { /* bez wibracji */ }
}
