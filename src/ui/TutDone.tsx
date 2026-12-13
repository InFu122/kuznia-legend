// Koniec Ścieżki kowala jako mała ceremonia: trzy uderzenia młota w kowadło, błysk, bohater w wykutym ekwipunku,
// tytuł, liczniki tego, co gracz zrobił, nagroda i powód, żeby wrócić jutro. Dotknięcie przewija do końca.
import { useEffect, useRef, useState } from 'preact/hooks';
import { FEATURES, LOGIN_DAYS, RAR, SLOT_ORDER, type FeatureId } from '../data';
import { dungeonBgUrl, itemUrl, resUrl } from '../art/render';
import type { Game } from '../engine/game';
import { loginItem, loginReward } from '../engine/missions';
import { TUT_REWARDS } from '../engine/tutorial';
import { tutUnlocks } from '../engine/unlocks';
import type { Item } from '../engine/types';
import { HeroSprite } from './Arena';
import { CountUp, flyReward } from './Celebrate';
import { featureIcon } from './featureIcon';
import { sparks } from './fx';
import { buzz } from './haptics';
import { Px } from './Px';
import { RewardIcons, RewardTiles, rewardChips } from './RewardIcons';
import { play } from './sound';

/** Kolejne chwile ceremonii (ms od otwarcia): uderzenia młota, błysk, bohater, tytuł, liczniki, reszta. */
const HITS = [250, 650, 1050];
const T = { flash: 1350, hero: 1450, title: 1750, stats: 2050, rest: 2700 };

/** Piksele młota (SVG): trzonek i obuch. */
const Hammer = () => (
  <svg class="tdc-hammer" viewBox="0 0 16 16" width="64" height="64" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="7" y="6" width="2" height="9" fill="#7a4a24" /><rect x="7" y="6" width="1" height="9" fill="#a8693a" />
    <rect x="3" y="2" width="10" height="5" fill="#8d96a3" /><rect x="3" y="2" width="10" height="1" fill="#d7dde5" />
    <rect x="3" y="6" width="10" height="1" fill="#565d68" /><rect x="2" y="3" width="1" height="3" fill="#565d68" /><rect x="13" y="3" width="1" height="3" fill="#565d68" />
  </svg>
);

export function TutDoneView({ game, close, onFeature }: { game: Game; close: () => void; onFeature?: (id: FeatureId) => void }) {
  const s = game.s;
  const [t, setT] = useState(0);            // ile ms ceremonii już minęło (skok do końca po dotknięciu)
  const anvil = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const skipped = useRef(false);
  const vibe = s.opts.vibe !== false;

  useEffect(() => {
    const ids: number[] = [];
    const at = (ms: number, fn: () => void) => ids.push(window.setTimeout(() => { if (!skipped.current) fn(); }, ms));
    HITS.forEach((ms, i) => at(ms, () => {
      sparks(anvil.current, i + 2);
      play('strike', i + 2);
      scene.current?.classList.remove('shake'); void scene.current?.offsetWidth; scene.current?.classList.add('shake');
      if (vibe) void buzz(1);
    }));
    at(T.flash, () => { setT(T.flash); play('levelup'); if (vibe) void buzz(4); });
    at(T.hero, () => setT(T.hero));
    at(T.title, () => { setT(T.title); play('win'); });
    at(T.stats, () => setT(T.stats));
    at(T.rest, () => { setT(T.rest); play('claim'); });
    return () => ids.forEach(id => clearTimeout(id));
  }, []);

  const skip = () => { if (t < T.rest) { skipped.current = true; setT(T.rest); } };

  const ids = tutUnlocks(s, game.net);
  const zad = ids.includes('zadania');
  const can = game.canClaimLogin();
  const today = s.login.idx % LOGIN_DAYS.length;          // dzień do odebrania (dziś, jeśli jeszcze nie odebrany)
  const next = (can ? today + 1 : today) % LOGIN_DAYS.length;
  const week = LOGIN_DAYS.length - 1;
  // Najrzadszy założony przedmiot: jego ikona w kolorze rzadkości.
  const best = SLOT_ORDER.map(k => s.eq[k]).filter((x): x is Item => !!x).sort((a, b) => b.r - a.r)[0];
  const reward = TUT_REWARDS.dung1;
  const claim = () => {
    void flyReward(btn.current, reward);
    setTimeout(() => { close(); if (zad) onFeature?.('zadania'); }, 450);
  };

  return (
    <div class={`tdc${t >= T.hero ? ' lit' : ''}`} onClick={skip}>
      <div class="tdc-scene" ref={scene} style={{ '--bg': `url(${dungeonBgUrl('kuznia')})` } as Record<string, string>}>
        <div class="tdc-rays" aria-hidden="true" />
        <div class="tdc-glow" aria-hidden="true" />
        {t < T.hero ? (
          <div class="tdc-anvil" ref={anvil} aria-hidden="true">
            <Hammer />
            <Px src={resUrl('kowadlo')} size={88} />
          </div>
        ) : (
          <div class="tdc-hero" aria-hidden="true">
            <HeroSprite eq={s.eq} skin={s.look.skin} />
            {Array.from({ length: 22 }, (_, i) => <i key={i} class="lk-spark" style={{ '--a': `${i * (360 / 22)}deg`, animationDelay: `${(i % 4) * 40}ms` } as Record<string, string>} />)}
          </div>
        )}
        {t >= T.hero && Array.from({ length: 10 }, (_, i) => <i key={'m' + i} class="lk-mote" style={{ '--i': i, animationDelay: `${i * 160}ms` } as Record<string, string | number>} />)}
        {t >= T.flash && t < T.title && <div class="tdc-flash" aria-hidden="true" />}
      </div>

      <div class={`tdc-head${t >= T.title ? ' on' : ''}`}>
        <div class="eyebrow">Ścieżka kowala ukończona</div>
        <div class="tdc-t">Jesteś kowalem!</div>
        <p class="sub">Bohater nosi twój ekwipunek. Teraz kuj legendę.</p>
      </div>

      {t >= T.stats && (
        <ul class="tdc-stats">
          <li style={{ '--i': 0 } as Record<string, number>}><Px src={resUrl('kowadlo')} size={26} /><b><CountUp to={s.stats.smelted} ms={700} /></b><small>wykutych przedmiotów</small></li>
          <li style={{ '--i': 1 } as Record<string, number>} class={best ? `rt${best.r}` : ''}>
            {best ? <Px src={itemUrl(best.kind, best.ore, best.r)} size={26} /> : <Px src={resUrl('iskra')} size={26} />}
            <b>{RAR[s.stats.bestR]?.n ?? RAR[0].n}</b><small>najrzadszy wytop</small>
          </li>
          <li style={{ '--i': 2 } as Record<string, number>}><Px src={resUrl('moc')} size={26} /><b><CountUp to={game.stats.power} ms={1100} delay={150} /></b><small>Mocy bohatera</small></li>
        </ul>
      )}

      {t >= T.rest && (
        <div class="tdc-rest">
          <div class="tdc-rew"><RewardTiles r={reward} /></div>
          {zad && (
            <>
              <div class="eyebrow tdb-sub">Wróć jutro</div>
              {/* Kalendarz logowania w skrócie: nagroda za każdy dzień, jutrzejszy wyróżniony, 7. dzień epicki. */}
              <ol class="tdb-cal" aria-label="Kalendarz logowania: nagroda za każdy dzień">
                {LOGIN_DAYS.map((_, i) => {
                  const st = i === next ? 'tom' : i === today && can ? 'today' : i < today || (!can && i === today) ? 'got' : '';
                  const ic = i === week ? resUrl('zwoj') : rewardChips(loginItem(s, i))[0]?.ic ?? resUrl('zloto');
                  return (
                    <li key={i} class={`${st}${i === week ? ' epic' : ''}`} style={{ '--i': i } as Record<string, number>}>
                      <small>{i + 1}</small>
                      <Px src={ic} size={22} />
                      {st === 'tom' && <em>jutro</em>}
                      {st === 'today' && <em class="now">dziś</em>}
                      {st === 'got' && <span class="ok" aria-label="odebrane">✓</span>}
                    </li>
                  );
                })}
              </ol>
              <div class="tdb-tom">
                <small>Jutro, dzień {next + 1}:</small>
                <RewardIcons r={loginReward(s, next)} size={16} />
              </div>
              <p class="tdb-hint">Nagroda za każdy dzień, a 7. dzień to epicka umiejętność. {can ? `Dzisiejszą (dzień ${today + 1}) odbierzesz w Zadaniach.` : ''}</p>
            </>
          )}
          {ids.length > 0 && (
            <>
              <div class="eyebrow tdb-sub">Odblokowane po drodze</div>
              <ul class="unl-chips">
                {ids.map((id, i) => (
                  <li key={id} style={{ '--i': i } as Record<string, number>}>
                    <Px src={featureIcon(id)} size={24} /><b>{FEATURES[id].n}</b><em>nowe</em>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button ref={btn} class="btn primary tdc-go" onClick={e => { e.stopPropagation(); claim(); }}>
            {zad ? 'Odbierz i pokaż Zadania' : 'Odbierz'}
          </button>
        </div>
      )}
    </div>
  );
}
