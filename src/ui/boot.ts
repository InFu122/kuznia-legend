// Ekran ładowania (znaczniki w index.html): pasek postępu i podpis kolejnych kroków startu gry.
import { tr } from '../i18n/core';
const START = performance.now();
/** Najkrócej tyle widać ekran ładowania — żeby nie mignął. */
const MIN_MS = 900;
let finished = false;
let closing = false;
/** Na co ekran ładowania jeszcze czeka przed zniknięciem (np. odpowiedź Google Play o nowej wersji). */
let gate: Promise<unknown> = Promise.resolve();
let gateOpen = true;

/**
 * Ekran ładowania nie zniknie, dopóki `p` się nie rozstrzygnie — najdłużej do `capMs` od startu strony.
 * Dzięki temu gra na starej wersji od razu pokazuje ekran aktualizacji, zamiast dać chwilę pograć.
 */
export function bootWait(p: Promise<unknown>, capMs: number): void {
  const left = capMs - (performance.now() - START);
  if (left <= 0) return;
  gateOpen = false;
  gate = Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, left))]).finally(() => { gateOpen = true; });
}

/** Krok startu: `p` — postęp w % (rośnie tylko do przodu), `text` — podpis pod paskiem. */
export function bootStep(p: number, text?: string): void {
  if (finished) return;
  const fill = document.getElementById('boot-fill');
  if (fill) {
    fill.style.animation = 'none';
    const cur = parseFloat(fill.style.width) || 0;
    fill.style.width = Math.max(cur, Math.min(100, p)) + '%';
  }
  const t = document.getElementById('boot-txt');
  if (t && text) t.textContent = tr(text);
}

/** Koniec startu: pasek do pełna, ekran gaśnie i znika. Można wołać wiele razy. */
export function bootDone(): void {
  if (finished || closing) return;
  closing = true;
  if (!gateOpen) bootStep(96, 'Sprawdzanie wersji gry…');
  void gate.then(finish);
}

function finish(): void {
  bootStep(100, 'Gotowe!');
  finished = true;
  const el = document.getElementById('boot');
  if (!el) return;
  const wait = Math.max(250, MIN_MS - (performance.now() - START));
  setTimeout(() => {
    el.classList.add('done');
    setTimeout(() => el.remove(), 500);
  }, wait);
}
