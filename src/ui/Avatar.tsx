// Awatar gracza: głowa bohatera w stroju w ramce (ramki i stroje: src/data/cosmetics.ts).
// Animowana ramka to arkusz klatek pixel artu na wierzchu: pierścień mieści się w polu awatara, ozdoby (ogień, korona,
// klejnoty) wystają poza nie najwyżej o 1/6 rozmiaru.
import { FRAMES } from '../data';
import { FRAME_SHEETS } from '../art/frames-data';
import { avatarUrl } from '../art/render';
import { frameOr, skinOr } from '../engine/cosmetics';

export function Avatar({ skin, frame, size = 36 }: { skin?: string; frame?: string; size?: number }) {
  const id = frameOr(frame);
  const F = FRAMES[id];
  const sheet = F.anim ? FRAME_SHEETS[id] : undefined;
  if (F.anim && sheet) {
    return (
      <span class="avatar anim" style={{ '--sz': size + 'px', '--fg': F.glow ?? 'transparent' } as Record<string, string>} aria-hidden="true">
        <img src={avatarUrl(skinOr(skin))} alt="" draggable={false} />
        <i class="afr" style={{ backgroundImage: `url(${sheet})`, '--n': String(F.anim.n), '--d': F.anim.ms + 'ms' } as Record<string, string>} />
      </span>
    );
  }
  return (
    <span class={`avatar${F.glow ? ' glow' : ''}`} style={{ '--f1': F.c1, '--f2': F.c2, '--fg': F.glow ?? 'transparent', '--sz': size + 'px' } as Record<string, string>} aria-hidden="true">
      <img src={avatarUrl(skinOr(skin))} alt="" draggable={false} />
    </span>
  );
}
