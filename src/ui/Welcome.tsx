// Okno powrotu do gry („Witaj z powrotem!”): łup z nocnej zmiany w ozdobnej skrzyni, liczby odliczają w górę,
// wydarzenia z nieobecności jako wyróżnione karty, limit łupów jako pasek z drogą do Nocnej zmiany,
// a „Odbierz” wysyła złoto i rudę do liczników na górze ekranu.
import { useRef } from 'preact/hooks';
import { B, RAR, TECH, landDef } from '../data';
import { itemUrl, landBgUrl, resUrl, techUrl } from '../art/render';
import type { Game } from '../engine/game';
import { itemName } from '../engine/formulas';
import { techLvl } from '../engine/mods';
import type { OfflineReport, Reward } from '../engine/types';
import { HeroSprite } from './Arena';
import { CountUp, flyReward } from './Celebrate';
import { fmt, tfmt } from './format';
import type { Tab } from './icons';
import { Px } from './Px';
import { RewardTiles } from './RewardIcons';

/** Ile godzin łupu daje dany poziom Nocnej zmiany (do paska limitu). */
const capAt = (lv: number) => B.OFFLINE_CAP_MS + TECH.e_noc.per * lv * 60000;

export function WelcomeView({ game, r, close, goTab }: { game: Game; r: OfflineReport; close: () => void; goTab?: (t: Tab) => void }) {
  const s = game.s;
  const btn = useRef<HTMLButtonElement>(null);
  const L = landDef(r.land);
  const ores: Record<number, number> = {};
  (r.ores ?? []).forEach((n, o) => { if (n > 0) ores[o] = n; });
  const got: Reward = { gold: r.gold, ores, books: r.books, els: r.el && L.el ? { [L.el]: r.el } : undefined };
  const lv = techLvl(s, 'e_noc');
  const max = TECH.e_noc.max;
  const events = [
    r.forgeUp > 0 && { ic: resUrl('kowadlo'), t: <>Kuźnia osiągnęła <b>poziom {r.forgeUp}</b>!</> },
    r.tech && { ic: techUrl(r.tech), t: <>Zbadano: <b>{TECH[r.tech].n}</b> (poziom {s.tech.lv[r.tech] ?? 1})</> },
    r.hatched && { ic: resUrl('jajo2'), t: <>Jajo się wykluło: <b>odbierz chowańca</b> w zakładce Bohater</> },
  ].filter(Boolean) as { ic: string; t: preact.ComponentChildren }[];
  const claim = () => {
    const all: Reward = { ...got, gold: (got.gold ?? 0) + (r.comeback?.gold ?? 0), gems: r.comeback?.gems };
    void flyReward(btn.current, all);
    setTimeout(close, 450);
  };

  return (
    <div class="wb">
      <div class="wb-head" style={{ '--bg': `url(${landBgUrl(r.land)})` } as Record<string, string>}>
        <div class="wb-hero" aria-hidden="true"><HeroSprite eq={s.eq} skin={s.look.skin} /></div>
        <div class="wb-txt">
          <div class="eyebrow"><Px src={resUrl('czas')} size={14} /> Poza grą: {tfmt(r.away ?? r.ms)}</div>
          <div class="h">Witaj z powrotem!</div>
          <p class="sub">Bohater walczył w krainie <b>{L.n}</b> i zbierał łupy.</p>
        </div>
        {Array.from({ length: 7 }, (_, i) => <i key={i} class="lk-mote" style={{ '--i': i + 1, animationDelay: `${i * 300}ms` } as Record<string, string | number>} />)}
      </div>

      {r.comeback && (
        <div class="wb-gift">
          <div class="eyebrow"><Px src={resUrl('puchar')} size={14} /> Prezent na powrót · {Math.floor((r.away ?? 0) / 86400000)} dni poza grą</div>
          <RewardTiles r={r.comeback} count />
        </div>
      )}

      <div class="wb-loot">
        <div class="wbl-head">
          <span class="eyebrow"><Px src={resUrl('zloto')} size={14} /> Łup z nocnej zmiany</span>
          <small>za {tfmt(r.ms)}</small>
        </div>
        <RewardTiles r={got} count delay={r.comeback ? 300 : 0} />
        <div class="wbl-fame"><Px src={resUrl('moc')} size={18} /><span><b>+<CountUp to={r.fame} ms={900} delay={500} f={fmt} /></b> Sławy Czynów dla każdego założonego przedmiotu</span></div>
      </div>

      {events.length > 0 && (
        <ul class="wb-ev">
          {events.map((e, i) => <li key={i} style={{ '--i': i } as Record<string, number>}><span class="wbe-ic"><Px src={e.ic} size={26} /></span><span>{e.t}</span></li>)}
        </ul>
      )}

      {r.chestCount > 0 && (
        <div class="wb-box">
          <div class="eyebrow">Skrzynia nocnej zmiany · {r.chestCount} wytopów</div>
          <ul class="wb-chest">
            {r.chest.map(x => (
              <li key={x.item.id} class={`rt${x.item.r}`}>
                <span class={`gi r${x.item.r}`}><Px src={itemUrl(x.item.kind, x.item.ore, x.item.r)} size={22} /></span>
                <span>{itemName(x.item)} · {RAR[x.item.r].n}</span>
                <small>{x.stop ? 'czeka na decyzję' : x.equipped ? 'założony' : 'sprzedany'}</small>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.capped && (
        <div class="wb-cap">
          <div class="wbc-row">
            <Px src={resUrl('czas')} size={20} />
            <span>Łupy liczą się za <b>{tfmt(r.ms)}</b> nieobecności. Kuźnia i badania biegną cały czas.</span>
          </div>
          {lv < max && (
            <>
              <div class="wbc-bar" aria-hidden="true">
                {Array.from({ length: max + 1 }, (_, i) => <i key={i} class={i <= lv ? 'on' : ''} />)}
              </div>
              <div class="wbc-ends"><span>Limit teraz: <b>{tfmt(capAt(lv))}</b></span><span>Najwyżej: {tfmt(capAt(max))}</span></div>
              <div class="wbc-row wbc-go">
                <span>Wydłużysz go badaniem <b>{TECH.e_noc.n}</b> w Akademii.</span>
                {game.unlocked('nauka') && goTab && <button class="btn small" onClick={() => { close(); goTab('nauka'); }}>Akademia ›</button>}
              </div>
            </>
          )}
        </div>
      )}

      <button ref={btn} class="btn primary tdc-go" onClick={claim}>Odbierz</button>
    </div>
  );
}
