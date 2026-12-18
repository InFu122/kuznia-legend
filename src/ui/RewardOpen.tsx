// Otwarcie nagrody jako mała ceremonia (prezent dnia w sklepie, Skrzynia tygodnia klanu): skrzynia albo pudełko
// drży, wieko odskakuje w błysku z promieniami i iskrami, nagrody wyskakują po kolei z odliczaniem, a „Zbierz”
// posyła je do liczników na górze. Same nagrody gra dodała już wcześniej; to tylko efekt.
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Reward } from '../engine/types';
import { flyReward } from './Celebrate';
import { sparks } from './fx';
import { tap } from './haptics';
import { RewardTiles } from './RewardIcons';
import { play } from './sound';
import { ChestIcon } from './panels/ClanUi';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Drżenie przed otwarciem i chwila na nagrody (ms). */
const SHAKE_MS = 750;

/** Pudełko prezentu: korpus z kokardą i osobne wieko, które odskakuje. */
const GiftBox = ({ open }: { open: boolean }) => (
  <svg class={`ro-gift${open ? ' open' : ''}`} viewBox="0 0 64 64" width="120" height="120" aria-hidden="true">
    <rect x="10" y="28" width="44" height="30" rx="3" fill="#c8323a" />
    <rect x="10" y="28" width="44" height="5" fill="#9a1e28" />
    <rect x="28" y="28" width="8" height="30" fill="#f2c14e" />
    <rect x="28" y="28" width="8" height="30" fill="url(#roShine)" opacity=".5" />
    <g class="ro-lid">
      <rect x="6" y="18" width="52" height="11" rx="3" fill="#e0444c" />
      <rect x="27" y="18" width="10" height="11" fill="#ffd86a" />
      <path d="M32 18 C24 6 14 8 18 15 C20 18 28 18 32 18 Z M32 18 C40 6 50 8 46 15 C44 18 36 18 32 18 Z" fill="#ffd86a" stroke="#c8902a" stroke-width="1" />
    </g>
    <defs><linearGradient id="roShine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0" /><stop offset=".5" stop-color="#fff" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient></defs>
  </svg>
);

/**
 * `box` — skrzynia (kolor progu `tier`, jak skrzynie tygodnia) albo prezent; `title` i `sub` nad nagrodami;
 * `n` — ile skrzyń naraz (napis „×2”).
 */
export function RewardOpen({ box, tier = 2, n = 1, title, sub, r, onDone }: {
  box: 'chest' | 'gift'; tier?: number; n?: number; title: string; sub?: string; r: Reward; onDone: () => void;
}) {
  const [phase, setPhase] = useState(() => (calm() ? 2 : 0));
  const sp = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    document.body.classList.add('dxf-open');
    if (phase === 0) {
      const at = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
      play('skill');
      void tap('light');
      at(() => { setPhase(1); sparks(sp.current, 6); play('win'); void tap('heavy'); }, SHAKE_MS);
      at(() => sparks(sp.current, 5), SHAKE_MS + 300);
      at(() => setPhase(2), SHAKE_MS + 250);
    }
    return () => { timers.current.forEach(clearTimeout); document.body.classList.remove('dxf-open'); };
  }, []);
  const claim = () => {
    play('claim');
    void flyReward(btn.current, r);
    setTimeout(onDone, 450);
  };
  const open = phase >= 1;
  return createPortal(
    <div class={`ro ro-${box} ph${phase}`} role="dialog" aria-modal="true" aria-label={title}>
      <div class="ro-in">
        <div class="ro-stage" aria-hidden="true">
          <i class="ro-rays" />
          <i class="ro-flash" />
          <div class="ro-box">
            {box === 'chest' ? <ChestIcon tier={tier} state={open ? 'got' : 'open'} size={132} /> : <GiftBox open={open} />}
            {n > 1 && <b class="ro-n">×{n}</b>}
          </div>
          <div class="ro-sp" ref={sp} />
        </div>
        <div class="ro-title">{title}</div>
        {sub && <div class="ro-sub">{sub}</div>}
        {phase >= 2 && <div class="ro-rew"><RewardTiles r={r} count delay={150} /></div>}
        <button ref={btn} class={`btn primary ro-go${phase >= 2 ? '' : ' wait'}`} disabled={phase < 2} onClick={claim}>Zbierz</button>
      </div>
    </div>,
    document.body,
  );
}
