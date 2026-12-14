// Wspólne efekty okien z nagrodami: liczby, które odliczają w górę, i lot nagród do liczników na górze ekranu.
import { useEffect, useState } from 'preact/hooks';
import { oreUrl, resUrl } from '../art/render';
import type { Reward } from '../engine/types';
import { chipPop, flash, flyImg } from './fx';
import { tap } from './haptics';
import { short } from './short';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Liczba odliczana od zera do `to` (ease-out), po `delay` ms. Przy ograniczonym ruchu od razu wartość końcowa. */
export function CountUp({ to, ms = 900, delay = 0, f = short }: { to: number; ms?: number; delay?: number; f?: (n: number) => string }) {
  const [v, setV] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) { setV(to); return; }
    let raf = 0;
    let t0 = 0;
    const step = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms);
      setV(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    const id = setTimeout(() => { raf = requestAnimationFrame(step); }, delay);
    return () => { clearTimeout(id); cancelAnimationFrame(raf); };
  }, [to, ms, delay]);
  return <>{f(Math.round(v))}</>;
}

const rectOf = (el: Element | null) => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight ? r : null;
};

/**
 * Nagroda „wlatuje” do liczników: monety do złota, Klejnoty do Klejnotów, ruda do wyboru rudy przy Wytopie.
 * Same zasoby są już dodane; to tylko efekt. Zwraca obietnicę końca lotu (od razu, gdy nie ma czego pokazać).
 */
export function flyReward(from: Element | null, r: Reward): Promise<void> {
  const src = rectOf(from);
  if (!src || calm()) return Promise.resolve();
  const spot = () => new DOMRect(src.left + src.width / 2 - 30 + Math.random() * 60, src.top + src.height / 2 - 10 + Math.random() * 20, 1, 1);
  const legs: Promise<void>[] = [];
  const go = (sel: string, ic: string, n: number, text: string) => {
    const chip = document.querySelector(sel);
    const to = rectOf(chip);
    if (!to) return;
    // Każda moneta, która doleci, lekko stuka; licznik podskakuje z mocniejszym stuknięciem.
    const all = Array.from({ length: n }, (_, i) => flyImg(ic, spot(), to, 24, 560, i * 60).then(() => void tap('light')));
    legs.push(Promise.all(all).then(() => { flash(chip, 'fx-bump', 600); chipPop(chip, text, 'gold'); void tap('medium'); }));
  };
  if (r.gold) go('.hud-chip.gold', resUrl('zloto'), 7, `+${short(r.gold)}`);
  if (r.gems) go('.hud-chip.gems', resUrl('klejnot'), 4, `+${short(r.gems)}`);
  const ore = Object.entries(r.ores ?? {}).find(([, n]) => (n ?? 0) > 0);
  if (ore) go('.dock-ore', oreUrl(Number(ore[0])), 5, `+${short(ore[1] ?? 0)}`);
  return Promise.all(legs).then(() => undefined);
}
