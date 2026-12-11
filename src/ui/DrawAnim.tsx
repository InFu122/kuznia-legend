// Animacje losowania towarzysza przed odsłonięciem: jajo, które się kołysze, pęka (z pęknięć bije światło w kolorze
// rzadkości) i rozpada na pół, a z niego wyskakuje chowaniec; brama stajni, w której szparze światło zmienia kolor
// z każdą rzadkością, a na końcu drzwi się otwierają i z ciemności wychodzi wierzchowiec.
import { companionUrl, resUrl } from '../art/render';
import { GATE, GATE_ARCH, GATE_DOOR_L, GATE_DOOR_R } from '../art/gate-data';
import { RAR } from '../data';

/** Etapy jaja: 0 ląduje, 1 kołysze się, 2–4 kolejne pęknięcia, 5 pęka na pół i wyskakuje chowaniec. */
export const EGG_STAGES = [0, 500, 1300, 1750, 2150, 2550];
export const EGG_REVEAL_MS = 3500;

// Pęknięcia na siatce jaja 16×16: kolejne etapy dokładają piksele; ostatnie biegnie zygzakiem przez całe jajo.
const CRACKS: [number, number][][] = [
  [[9, 4], [10, 5], [10, 6], [9, 7]],
  [[5, 6], [6, 7], [5, 8], [11, 8], [12, 7]],
  [[3, 9], [4, 8], [5, 9], [6, 8], [7, 9], [8, 8], [9, 9], [10, 8], [11, 9], [12, 8], [13, 9]],
];
const ZIG: [number, number][] = [[3, 9], [4, 8], [5, 9], [6, 8], [7, 9], [8, 8], [9, 9], [10, 8], [11, 9], [12, 8], [13, 9]];
const pc = (v: number) => `${(v / 16) * 100}%`;
const TOP = `polygon(0 0, 100% 0, 100% ${pc(9)}, ${[...ZIG].reverse().map(([x, y]) => `${pc(x)} ${pc(y)}`).join(', ')}, 0 ${pc(9)})`;
const BOT = `polygon(0 ${pc(9)}, ${ZIG.map(([x, y]) => `${pc(x)} ${pc(y)}`).join(', ')}, 100% ${pc(9)}, 100% 100%, 0 100%)`;

const sparks = (n: number) => Array.from({ length: n }, (_, i) => <i key={i} class="lk-spark" style={{ '--i': i, '--a': `${i * (360 / n) + (i % 2) * 9}deg` } as Record<string, string | number>} />);

export function EggOpen({ r, id, stage, onSkip }: { r: number; id: string; stage: number; onSkip: () => void }) {
  const egg = resUrl('jajo' + Math.min(4, r));
  return (
    <div class={`dec draw opening eggo st${stage}`} style={{ '--gc': `var(--r${Math.min(4, r)})`, '--rc': `var(--r${Math.min(4, r)})` } as Record<string, string>} onClick={onSkip}>
      <div class="eyebrow">Jajo się wykluwa</div>
      <div class="hatch" aria-hidden="true">
        <span class="do-rays" /><span class="do-glow" />
        <div class="egg">
          <img class="egg-whole" src={egg} alt="" draggable={false} />
          <svg class="egg-cracks" viewBox="0 0 16 16" shape-rendering="crispEdges">
            {CRACKS.slice(0, Math.max(0, stage - 1)).flat().map(([x, y], i) => <rect key={i} x={x} y={y} width="1" height="1" />)}
          </svg>
          <img class="egg-half top" src={egg} alt="" draggable={false} style={{ clipPath: TOP }} />
          <img class="egg-half bot" src={egg} alt="" draggable={false} style={{ clipPath: BOT }} />
        </div>
        {stage >= 5 && <span class="hatch-flash" />}
        {stage >= 5 && sparks(16)}
        <img class="hatch-pet" src={companionUrl(id)} alt="" draggable={false} />
      </div>
      <div class={`do-r rt${Math.min(4, r)}`}>{stage < 2 ? 'Coś się rusza…' : stage < 5 ? 'Pęka!' : `${RAR[r].n}!`}</div>
      <small class="do-hint">dotknij, aby odsłonić</small>
    </div>
  );
}

/** Brama: `step` — rzadkość, do której doszło losowanie (światło w szparze), `open` — drzwi się otwierają. */
export const GATE_OPEN_MS = 1500;
export function GateOpen({ step, r, id, open, onSkip }: { step: number; r: number; id: string; open: boolean; onSkip: () => void }) {
  const k = Math.min(4, step);
  const S = 5; // skala pikseli
  const box = { width: GATE.W * S + 'px', height: GATE.H * S + 'px' };
  const hole = { left: GATE.OX * S + 'px', top: GATE.OY * S + 'px', width: GATE.OW * S + 'px', height: GATE.OH * S + 'px' };
  return (
    <div class={`dec draw opening gateo${open ? ' open' : ''}`} style={{ '--gc': `var(--r${k})`, '--rc': `var(--r${Math.min(4, r)})` } as Record<string, string>} onClick={onSkip}>
      <div class="eyebrow">Siodło</div>
      <div class="gate" aria-hidden="true">
        <span class="do-rays" /><span class="do-glow" />
        <div class="gate-box" style={box} key={open ? 'o' : step}>
          <img class="g-arch" src={GATE_ARCH} alt="" draggable={false} />
          <span class="g-hole" style={hole}>
            <span class="g-light" />
            <img class="g-mount" src={companionUrl(id)} alt="" draggable={false} />
          </span>
          <span class="g-doors" style={hole}>
            <img class="g-door l" src={GATE_DOOR_L} alt="" draggable={false} />
            <img class="g-door r" src={GATE_DOOR_R} alt="" draggable={false} />
            <span class="g-gap" />
          </span>
          {open && Array.from({ length: 8 }, (_, i) => <i key={i} class="g-dust" style={{ '--i': i } as Record<string, number>} />)}
        </div>
        {open && sparks(14)}
      </div>
      <div class={`do-r rt${k}`}>{RAR[k].n}{open || step >= r ? '!' : '…'}</div>
      <small class="do-hint">dotknij, aby odsłonić</small>
    </div>
  );
}
