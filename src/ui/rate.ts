// Prośba o opinię w Google Play: własne okienko w stylu gry, które otwiera stronę gry w sklepie.
// Zgodnie z zasadami Google Play: bez nagrody, bez pytania o zadowolenie i bez sugerowania liczby gwiazdek;
// zawsze da się je zamknąć. Pojawia się tylko w aplikacji ze sklepu, po wejściu do kolejnego aktu
// (II, potem III i IV, jeśli gracz wybrał „Nie teraz”), najwyżej raz na 14 dni, gdy nie ma innych okien.
import { isNative } from './pwa';

const KEY = 'kl-ocena';
/** Kraina, od której pytamy po raz kolejny: akt II, III, IV. */
const MILESTONES = [4, 8, 12];
const GAP_MS = 14 * 24 * 3600 * 1000;
/** Ile gra musi być włączona w tej sesji, zanim zapytamy (nie przy samym starcie, między powitaniami). */
const SESSION_MS = 120_000;
const started = Date.now();

interface RateState { n: number; t: number; done: boolean }
const read = (): RateState => {
  try { return { n: 0, t: 0, done: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { n: 0, t: 0, done: false }; }
};
const write = (r: RateState) => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* bez pamięci: zapytamy znowu */ } };

/** Czy teraz jest dobry moment na prośbę o opinię. */
export function rateDue(maxLand: number, now = Date.now()): boolean {
  if (!isNative()) return false;
  const r = read();
  if (r.done || r.n >= MILESTONES.length) return false;
  if (maxLand < MILESTONES[r.n]) return false;
  if (now - started < SESSION_MS) return false;
  return now - r.t >= GAP_MS;
}
/** Okienko się pokazało (liczy się jako jedno pytanie). */
export const rateShown = () => { const r = read(); write({ ...r, n: r.n + 1, t: Date.now() }); };
/** Gracz poszedł ocenić albo nie chce więcej pytań: koniec. */
export const rateDone = () => write({ ...read(), done: true });

/** Strona gry w Google Play (w aplikacji przez wtyczkę aktualizacji, w przeglądarce zwykły link). */
export async function openStorePage(): Promise<void> {
  if (isNative()) {
    try { const m = await import('@capawesome/capacitor-app-update'); await m.AppUpdate.openAppStore(); return; } catch { /* link niżej */ }
  }
  window.open('https://play.google.com/store/apps/details?id=pl.kuznialegend.gra', '_blank', 'noopener');
}
