// Paski zakładek, które po wyborze zakładki jadą na górę ekranu (jak Krainy · Lochy · Arena w Przygodzie):
// widać od razu pasek i początek treści, bez przewijania palcem w dół. Gdy gracz w tym czasie dotknie ekranu
// albo sam przewinie, automatyczne przewijanie od razu się zatrzymuje (i nie wraca w poprawce).
import { useRef } from 'preact/hooks';

let cancelPending: (() => void) | null = null;
let enabled = true;
/** Ustawienie gracza (Kodeks → Ustawienia → Przewijanie do zakładek). */
export const setTabAutoScroll = (on: boolean) => { enabled = on; if (!on) cancelPending?.(); };
const USER_EVENTS = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;
const OPTS: AddEventListenerOptions = { passive: true, capture: true };

/** Przewija element na górę ekranu (z uwzględnieniem scroll-margin-top); dotyk lub przewinięcie przez gracza przerywa. */
export function scrollToTop(el: HTMLElement | null | undefined): void {
  cancelPending?.();
  if (!enabled || !el?.scrollIntoView) return;
  let alive = true;
  let timer = 0;
  const go = () => el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const stop = () => {
    if (!alive) return;
    alive = false;
    clearTimeout(timer);
    for (const e of USER_EVENTS) window.removeEventListener(e, onUser, OPTS);
    if (cancelPending === stop) cancelPending = null;
  };
  // Gracz rusza ekranem: koniec automatu, a trwające płynne przewijanie zatrzymuje się w miejscu.
  const onUser = () => {
    if (!alive) return;
    stop();
    window.scrollTo({ top: window.scrollY, behavior: 'instant' as ScrollBehavior });
  };
  requestAnimationFrame(() => {
    if (!alive) return;
    for (const e of USER_EVENTS) window.addEventListener(e, onUser, OPTS);
    go();
  });
  // Treść zakładki (np. z serwera) potrafi dojść chwilę później i przesunąć pasek: wtedy jedna poprawka.
  timer = window.setTimeout(() => {
    if (!alive) return;
    const want = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (Math.abs(el.getBoundingClientRect().top - want) > 40) go();
    timer = window.setTimeout(stop, 900);
  }, 700);
  cancelPending = stop;
}

export function useTabScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const toTop = () => scrollToTop(ref.current);
  return [ref, toTop] as const;
}
