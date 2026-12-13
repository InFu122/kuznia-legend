// Wybór cechy przebudzenia (okno przebudzenia i okno założonego przedmiotu): dodatkowa statystyka (★).
// Pierwszy wybór darmowy, potem zmiana za złoto.
import { useState } from 'preact/hooks';
import { STAT_CAPS, SUBS } from '../data';
import type { Game } from '../engine/game';
import { AW_STATS, AW_V, awakeningOf, type AwStat } from '../engine/formulas';
import { awChangeCost } from '../engine/legend';
import { allMods } from '../engine/mods';
import { computeStats, extraOf } from '../engine/stats';
import type { SlotId } from '../engine/types';
import { fmt } from './format';
import { Px } from './Px';
import { resUrl } from '../art/render';
import { dec } from '../i18n/core';
import { GoldHowBtn } from './GoldHelp';

const num = (v: number) => dec(String(v));

export function AwakenChoice({ game, slot, onDone }: { game: Game; slot: SlotId; onDone?: () => void }) {
  const s = game.s;
  const it = s.eq[slot];
  const cur = it?.aw?.s ?? null;
  const [pick, setPick] = useState<AwStat | null>(cur);
  if (!it || !it.aw || !cur || !pick) return null;
  const first = (it.awc ?? 0) === 0;
  const later = awChangeCost(s, { ...it, awc: 1 });
  const cost = pick === cur ? 0 : awChangeCost(s, it);
  const lack = s.gold < cost;
  // Limit: statystyka i tak nic by nie dodała (porównanie wyników, bo suma ułamków bywa 2,9999…).
  // Celowo bez liczb Mocy i bez „najlepszego” wyboru: gracz sam decyduje.
  const mods = allMods(s), extra = extraOf(s);
  const base = computeStats({ ...s.eq, [slot]: { ...it, aw: null } }, mods, extra);
  const capped = (k: AwStat) => computeStats({ ...s.eq, [slot]: { ...it, aw: awakeningOf(k) } }, mods, extra)[k] - base[k] < 1e-6;
  const gold = (n: number) => <span class="awc-gold"><Px src={resUrl('zloto')} size={16} />{fmt(n)}</span>;
  const label = pick === cur
    ? (first ? `Zostawiam: ${SUBS[pick].n}` : 'To obecna cecha')
    : first ? `Wybieram: ${SUBS[pick].n}` : lack ? <>Za mało złota · {gold(cost)}</> : <>Zmień na: {SUBS[pick].n} · {gold(cost)}</>;
  return (
    <div class="awc">
      <p class="sub awc-note">
        {first
          ? <>Pierwszy wybór jest <b>darmowy</b>. Później każda zmiana kosztuje {gold(later)}.</>
          : <>Zmiana cechy kosztuje {gold(later)}.</>}
      </p>
      <div class="awc-list" role="radiogroup" aria-label="Cecha przebudzenia">
        {AW_STATS.map(k => (
          <button key={k} role="radio" aria-checked={pick === k} class={`awc-o${pick === k ? ' on' : ''}`} onClick={() => setPick(k)}>
            <span class="awc-n"><b><i class="awc-star" aria-hidden="true">★</i> {SUBS[k].n} +{num(AW_V[k])}{SUBS[k].u}</b>{capped(k) && <small>już masz limit {num(STAT_CAPS[k])}{SUBS[k].u}</small>}</span>
            <span class="awc-tags">
              {cur === k && <i class="cur">obecna</i>}
            </span>
          </button>
        ))}
      </div>
      {lack ? (
        <>
          <button class="btn wide" disabled>{label}</button>
          <div class="gold-lack-line"><span>Brakuje {fmt(cost - s.gold)} złota.</span><GoldHowBtn game={game} need={cost} what="cecha" /></div>
        </>
      ) : (
        <button class="btn primary wide" disabled={!first && pick === cur}
          onClick={() => { if (game.setAwakening(slot, pick) || pick === cur) onDone?.(); }}>{label}</button>
      )}
    </div>
  );
}

/** Okno założonego przedmiotu: zmiana cechy przebudzenia (sama cecha jest na karcie przedmiotu jako ★). */
export function AwakenBox({ game, slot }: { game: Game; slot: SlotId }) {
  const [open, setOpen] = useState(false);
  const it = game.s.eq[slot];
  if (!it?.aw) return null;
  const first = (it.awc ?? 0) === 0;
  return (
    <div class="awbox">
      <div class="row">
        <span><i class="awc-star" aria-hidden="true">★</i> Cecha przebudzenia{first ? <small> · wybór za darmo</small> : null}</span>
        {!open && <button class={`btn small${first ? ' primary' : ''}`} onClick={() => setOpen(true)}>{first ? 'Wybierz' : 'Zmień'}</button>}
      </div>
      {open && <AwakenChoice game={game} slot={slot} onDone={() => setOpen(false)} />}
    </div>
  );
}
