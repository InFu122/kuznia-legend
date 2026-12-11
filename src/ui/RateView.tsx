// Okienko z prośbą o opinię w Google Play (zasady i częstotliwość: rate.ts).
import { useEffect } from 'preact/hooks';
import { dungeonBgUrl } from '../art/render';
import { RATE_QUILL, RATE_SCROLL } from '../art/rate-data';
import type { Game } from '../engine/game';
import { openStorePage, rateDone, rateShown } from './rate';

export function RateView({ close }: { game: Game; close: () => void }) {
  useEffect(() => { rateShown(); }, []);
  const rate = () => { rateDone(); void openStorePage(); close(); };
  return (
    <div class="rate">
      {/* Zwój: pióro pisze linijkę po linijce na pergaminie z pieczęcią */}
      <div class="rate-art scroll" style={{ '--bg': `url(${dungeonBgUrl('akademia')})` } as Record<string, string>} aria-hidden="true">
        <span class="rate-glow" />
        <span class="ra-scroll">
          <img src={RATE_SCROLL} alt="" />
          {[0, 1, 2, 3].map(i => <i key={i} class="ra-line" style={{ '--i': i } as Record<string, number>} />)}
          <img class="ra-quill" src={RATE_QUILL} alt="" />
        </span>
        {Array.from({ length: 10 }, (_, i) => <i key={'e' + i} class="rate-ember blue" style={{ '--i': i } as Record<string, number>} />)}
      </div>
      <div class="eyebrow">Kuźnia Legend</div>
      <div class="h">Podziel się opinią</div>
      <p class="sub">Twoja opinia w Google Play pomaga rozwijać Kuźnię Legend i trafić do nowych graczy. Napisz, co ci się podoba, a co warto poprawić. Czytamy każdą opinię.</p>
      <div class="rate-btns">
        <button class="btn primary" onClick={rate}>Oceń w Google Play</button>
        <button class="btn" onClick={close}>Nie teraz</button>
      </div>
    </div>
  );
}
