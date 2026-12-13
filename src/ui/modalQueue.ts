// Kolejka okien: każde zdarzenie „modal” z gry trafia na koniec kolejki — z jednym wyjątkiem.
import type { ModalData } from '../engine/types';

/**
 * Dodaje okno do kolejki. Raport „Witaj z powrotem” jest jeden: gdy gra policzy nieobecność od nowa
 * (np. przy starcie przyszedł nowszy zapis z serwera i zastąpił ten z telefonu), nowy raport zastępuje
 * poprzedni w tym samym miejscu kolejki — stary dotyczył zapisu, którego już nie ma. Gdy gracz zdążył już
 * zamknąć pierwszy raport (np. wolne połączenie z serwerem), tej samej nieobecności nie pokazujemy drugi raz.
 */
export function queueModal(q: ModalData[], m: ModalData): void {
  // Ta sama oferta raz w kolejce (np. przy starcie gry i zaraz potem z kamienia milowego); otwarta ze sklepu idzie na wierzch.
  if (m.kind === 'offer') {
    const i = q.findIndex(x => x.kind === 'offer' && x.id === m.id);
    if (i >= 0) { if (!m.top) return; q.splice(i, 1); }
  }
  // Wynik zakupu i potwierdzenie zakupu wyglądu od razu na wierzchu, nad otwartym sklepem; po zamknięciu gracz wraca do sklepu.
  // Tak samo nagroda 7. dnia (losowanie Zwoju) nad otwartym kalendarzem w Zadaniach i okno „Skąd wziąć złoto?” (otwiera je gracz).
  if (m.kind === 'purchase' || m.kind === 'lookBuy' || m.kind === 'gold' || (m.kind === 'offer' && m.top) || (m.kind === 'draw' && m.gift)) { q.unshift(m); return; }
  if (m.kind === 'offline') {
    const i = q.findIndex(x => x.kind === 'offline');
    if (i >= 0) { q[i] = m; return; }
    if (m.again) return;
  }
  q.push(m);
}
