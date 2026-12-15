// Potwierdzenie zakupu w sklepach za walutę z gry (Klejnoty, Żetony Areny, Monety klanowe), jak zakup miejsca
// w kolejce Akademii i w Sklepie za Kamienie: co dostajesz, limit, ile waluty zostanie, „Anuluj” albo „Kup za…”.
// Okno nad bieżącym ekranem (także nad oknem sklepu), bez zmiany okna gry, więc sklep zostaje otwarty pod spodem.
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Reward } from '../engine/types';
import { fmt } from './format';
import { tap } from './haptics';
import { Px } from './Px';
import { RewardTiles } from './RewardIcons';

export interface BuyAskProps {
  /** Ikona towaru (obrazek). */
  icon: string;
  /** Kolor poświaty (domyślnie złoty). */
  glow?: string;
  eyebrow: string;
  title: string;
  desc?: ComponentChildren;
  /** Co dokładnie trafi do gracza (kafelki nagród). */
  gets?: Reward;
  /** Dodatkowa treść pod opisem (np. tabela szans przy towarach losowych). */
  extra?: ComponentChildren;
  /** Krótkie punkty: limit, co daje kopia itd. */
  list?: ComponentChildren[];
  /** Waluta: ikona, ile gracz ma i cena. */
  pay: { ic: (size: number) => ComponentChildren; have: number; cost: number };
  onYes: () => void;
  onNo: () => void;
}

export function BuyAsk({ icon, glow = '#e7be62', eyebrow, title, desc, gets, extra, list, pay, onYes, onNo }: BuyAskProps) {
  useEffect(() => { void tap('light'); }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onNo(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onNo]);
  const yes = () => { void tap('medium'); onYes(); };
  return (
    <div class="buyask" role="dialog" aria-modal="true" aria-label={title} onClick={onNo}>
      <div class="ba-box tslot ssb" onClick={e => e.stopPropagation()}>
        <div class="ssb-art" style={{ '--rc': glow } as Record<string, string>} aria-hidden="true">
          <span class="ssb-rays" />
          <Px src={icon} size={64} />
        </div>
        <div class="eyebrow">{eyebrow}</div>
        <div class="h">{title}</div>
        {desc && <p class="sub">{desc}</p>}
        {gets && Object.keys(gets).length > 0 && <RewardTiles r={gets} />}
        {extra}
        {list && list.length > 0 && <ul class="tslot-list">{list.map((x, i) => <li key={i}><span>{x}</span></li>)}</ul>}
        <p class="tslot-have">Masz {pay.ic(16)} {fmt(pay.have)} · po zakupie {pay.ic(16)} {fmt(pay.have - pay.cost)}</p>
        <div class="result-actions">
          <button class="btn" onClick={onNo}>Anuluj</button>
          <button class="btn primary" onClick={yes}>Kup za {pay.ic(16)} {fmt(pay.cost)}</button>
        </div>
      </div>
    </div>
  );
}
