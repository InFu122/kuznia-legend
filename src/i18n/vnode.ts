// Tłumaczenie przy wyświetlaniu: każdy tekst trafiający do elementu (i atrybuty title/alt/placeholder/aria-label)
// przechodzi przez słownik. Sąsiednie kawałki tekstu i liczby łączą się w jeden tekst, żeby „Masz {n} przedmiotów”
// tłumaczyło się w całości. Elementy z translate={false} (imiona graczy, czat) zostają bez zmian.
import { Fragment, options, type VNode } from 'preact';
import { getLang, tr } from './core';

const ATTRS = ['title', 'alt', 'placeholder', 'aria-label'] as const;

type Kid = unknown;
const prim = (x: Kid): x is string | number => typeof x === 'string' || typeof x === 'number';
const empty = (x: Kid) => x == null || typeof x === 'boolean';

/** Tłumaczy dzieci elementu w miejscu. Długość tablicy zostaje (sklejone kawałki → null), żeby nie przestawiać elementów. */
function kids(a: Kid[]): Kid[] {
  let i = 0;
  while (i < a.length) {
    const x = a[i];
    if (Array.isArray(x)) { a[i] = kids(x); i++; continue; }
    if (!prim(x)) { i++; continue; }
    // ciąg tekstów i liczb (puste wartości po drodze nie przerywają ciągu)
    let j = i, text = '', strs = 0;
    const idx: number[] = [];
    while (j < a.length && (prim(a[j]) || empty(a[j]))) {
      if (prim(a[j])) { text += String(a[j]); idx.push(j); if (typeof a[j] === 'string') strs++; }
      j++;
    }
    if (strs) {
      const t = tr(text);
      if (t !== text || idx.length === 1) {
        a[idx[0]] = t;
        for (const k of idx.slice(1)) a[k] = null;
      } else {
        for (const k of idx) if (typeof a[k] === 'string') a[k] = tr(a[k] as string);
      }
    }
    i = j;
  }
  return a;
}

export function installTranslate(): void {
  if (getLang() === 'pl') return;
  const prev = options.vnode;
  options.vnode = (v: VNode) => {
    const t = v.type;
    const p = v.props as Record<string, unknown> | null;
    if (p && typeof p === 'object' && (typeof t === 'string' || t === Fragment) && p.translate !== false && p.translate !== 'no') {
      const c = p.children;
      if (typeof c === 'string') p.children = tr(c);
      else if (Array.isArray(c)) p.children = kids(c);
      if (typeof t === 'string') for (const k of ATTRS) if (typeof p[k] === 'string') p[k] = tr(p[k] as string);
    }
    prev?.(v);
  };
}
