// Paski zakładek, które po wyborze zakładki jadą na górę ekranu (jak Krainy · Lochy · Arena w Przygodzie):
// widać od razu pasek i początek treści, bez przewijania palcem w dół.
import { useRef } from 'preact/hooks';

export function useTabScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const go = () => ref.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  const toTop = () => {
    requestAnimationFrame(go);
    // Treść zakładki (np. z serwera) potrafi dojść chwilę później i przesunąć pasek: wtedy poprawka.
    setTimeout(() => { const t = ref.current?.getBoundingClientRect().top; if (t !== undefined && Math.abs(t) > 40) go(); }, 700);
  };
  return [ref, toTop] as const;
}
