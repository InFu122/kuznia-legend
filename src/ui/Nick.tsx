// Imię gracza w wybranym stylu nicku (animowany kolor liter, src/data/cosmetics.ts: NICKS). Imion się nie tłumaczy.
import { nickOr } from '../engine/cosmetics';

export function Nick({ name, ns, class: cls = '' }: { name: string; ns?: string; class?: string }) {
  const id = nickOr(ns);
  return <span class={`nick${id === 'zwykly' ? '' : ` n-${id}`}${cls ? ' ' + cls : ''}`} translate={false}>{name}</span>;
}
