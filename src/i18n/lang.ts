// Wybór języka gry: zapisany w Kodeksie albo według telefonu (polski telefon → polski, inny → angielski).
// Zmiana języka przeładowuje grę (słownik wczytuje się przy starcie).
import { getLang, setLang, trackMisses, type Dict, type Lang } from './core';
import { installTranslate } from './vnode';

const KEY = 'kl-lang';

/** Język z ustawień albo z telefonu. `?lang=en` w adresie wymusza język (testy). */
export function wantedLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'pl' || q === 'en') return q;
    const s = localStorage.getItem(KEY);
    if (s === 'pl' || s === 'en') return s;
  } catch { /* brak dostępu do pamięci: według telefonu */ }
  const n = (navigator.languages?.[0] ?? navigator.language ?? 'pl').toLowerCase();
  return n.startsWith('pl') ? 'pl' : 'en';
}

/** Czy gracz sam wybrał język (inaczej: według telefonu). */
export function langChosen(): Lang | null {
  try { const s = localStorage.getItem(KEY); return s === 'pl' || s === 'en' ? s : null; } catch { return null; }
}

/** Zapamiętuje wybór (null = według telefonu) i przeładowuje grę. */
export function chooseLang(l: Lang | null): void {
  try { if (l) localStorage.setItem(KEY, l); else localStorage.removeItem(KEY); } catch { /* trudno */ }
  location.reload();
}

const loaders: Record<Exclude<Lang, 'pl'>, () => Promise<{ default: Dict }>> = {
  en: () => import('./en'),
};

/** Start gry: ustawia język i wczytuje słownik. Wołane przed pierwszym rysowaniem. */
export async function initLang(): Promise<void> {
  const l = wantedLang();
  if (l !== 'pl') {
    try {
      const d = (await loaders[l]()).default;
      setLang(l, d);
      installTranslate();
      // Narzędzie do sprawdzania tłumaczeń: ?i18n=track zbiera teksty bez tłumaczenia (window.__i18nMiss).
      if (new URLSearchParams(location.search).get('i18n') === 'track') (window as unknown as { __i18nMiss: Set<string> }).__i18nMiss = trackMisses(true);
    } catch (e) {
      console.warn('Kuźnia Legend: słownik', l, e);
      setLang('pl');
    }
  }
  document.documentElement.lang = getLang();
  if (getLang() === 'en') document.title = 'Legend Forge';
}
