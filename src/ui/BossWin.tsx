// Okno po pierwszym pokonaniu bossa krainy jako mała ceremonia: promienie, pokonany boss z pieczęcią „Pokonany!”,
// złoty napis „Zwycięstwo!”, iskry, nagrody wskakujące po kolei z odliczaniem i karta nowej krainy.
// „Odbierz” posyła nagrody do liczników na górze (same nagrody gra dodała już przy pokonaniu bossa).
import { useEffect, useRef } from 'preact/hooks';
import { ABYSS_FROM, ORES, SETS, SET_FORGE_LVL, actName, landDef, setOfLand } from '../data';
import { landBgUrl, oreUrl } from '../art/render';
import type { Enemy, Reward } from '../engine/types';
import { FoeSprite } from './Arena';
import { flyReward } from './Celebrate';
import { pctS } from './format';
import { sparks } from './fx';
import { tap } from './haptics';
import { Px } from './Px';
import { RewardTiles } from './RewardIcons';
import { play } from './sound';

export interface BossWinData { land: number; gold: number; n: number; books: number; uniq: number; extra: Reward }

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function BossWinView({ m, close }: { m: BossWinData; close: () => void }) {
  const L = landDef(m.land);
  const next = landDef(m.land + 1);
  const set = setOfLand(m.land);
  const reward: Reward = { ...m.extra, gold: m.gold, ores: { [L.rare]: m.n, ...m.extra?.ores }, books: m.books, uniq: set && m.uniq ? { [set]: m.uniq } : undefined };
  const foe: Enemy = { name: L.boss, count: 1, type: L.type, max: 1, hp: 0, atk: 0, boss: true, int: 0 };
  const sp = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (calm()) return;
    // Pieczęć spada na bossa: stuknięcie, iskry i krótki dźwięk zwycięstwa.
    const a = setTimeout(() => { sparks(sp.current, 6); void tap('heavy'); play('win'); }, 520);
    const b = setTimeout(() => sparks(sp.current, 6), 900);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  const claim = () => {
    play('claim');
    void flyReward(btn.current, reward);
    setTimeout(close, 450);
  };
  return (
    <div class="bw">
      <div class="bw-top" aria-hidden="true">
        <i class="bw-rays" />
        <div class="bw-boss"><FoeSprite e={foe} /></div>
        <span class="bw-stamp">Pokonany!</span>
        <div class="bw-sp" ref={sp} />
      </div>
      <div class="bw-ban">Zwycięstwo!</div>
      <div class="bw-sub">Boss krainy pokonany: <b>{L.boss}</b></div>
      <div class="bw-rew"><RewardTiles r={reward} count delay={650} /></div>
      {set && m.uniq > 0 && (
        <p class="sub">{SETS[set].ore} to ruda unikalna: od {SET_FORGE_LVL}. poziomu kuźni wytopisz z niej przedmiot o pewnej jakości IV albo V. Więcej dają Leża Bossów.</p>
      )}
      {m.land + 1 === ABYSS_FROM && <p class="sub"><b>Kampania ukończona!</b> Dalej Otchłań: kręgi bez dna z coraz silniejszymi wrogami i rudami z końca gry.</p>}
      <div class="bw-next" style={{ '--bg': `url(${landBgUrl(m.land + 1)})` } as Record<string, string>}>
        <small>Odblokowana kraina · {actName(next.act)}</small>
        <b>{next.n}</b>
        <span class="bw-ores">{next.drops.map(([o, p]) => <span key={o}><Px src={oreUrl(o)} size={16} />{ORES[o].n} {pctS(p)}</span>)}</span>
      </div>
      <button ref={btn} class="btn primary bw-go" onClick={claim}>Odbierz</button>
    </div>
  );
}
