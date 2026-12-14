// Krainy: karty z pixel-artowym tłem krainy, rudami (ikony i szanse), bossem i zalecaną Mocą.
// Rozwinięty jest tylko akt z frontem; pokonane akty i te jeszcze zamknięte to krótkie paski (rozwija się dotknięciem),
// żeby po wejściu w Przygodę od razu było widać krainy, o które teraz chodzi.
import { useState } from 'preact/hooks';
import { ABYSS_FROM, ELEM, LANDS, ORES, actName, isAbyss, isRareOre, landDef } from '../../data';
import { elemUrl, landBgUrl, oreUrl } from '../../art/render';
import { recPower } from '../../engine/formulas';
import { abyssCleared } from '../../engine/achievements';
import type { Game } from '../../engine/game';
import { fmt, pctS } from '../format';
import { LockIcon } from '../icons';
import { Px } from '../Px';

/** Ile ostatnich kręgów Otchłani pokazać (starsze są pokonane — wraca się do nich rzadko). */
const ABYSS_SHOWN = 6;

export function LandsPanel({ game, onInfo }: { game: Game; onInfo: (land: number) => void }) {
  const s = game.s;
  const pw = game.stats.power;
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const card = (i: number) => {
    const L = landDef(i);
    const locked = i > s.maxLand;
    const cur = i === s.cur.land && game.b.mode === 'camp';
    const rec = recPower(i);
    const cls = pw >= rec ? 'pw-ok' : pw >= rec * 0.7 ? 'pw-mid' : 'pw-low';
    return (
      <div key={i} class={`landcard${cur ? ' cur' : ''}${locked ? ' locked' : ''}${isAbyss(i) ? ' abyss' : ''}`} style={{ '--bg': `url(${landBgUrl(i)})` } as Record<string, string>}>
        <div class="lc-top">
          <div class="lc-name">
            <span class="ln">{L.n}</span>
            {s.cleared[i] ? <span class="lstat done">Pokonana</span> : i === s.maxLand ? <span class="lstat front">Front</span> : null}
          </div>
          <button class="info corner" onClick={() => onInfo(i)} aria-label={`Co wypada: ${L.n}`}>i</button>
        </div>
        <div class="lc-bot">
          <div class="lc-info">
            <div class="lc-ores">
              {L.drops.map(([o, p]) => <span key={o} class={`lo${isRareOre(L, o) ? ' rare' : ''}`} title={ORES[o].n}><Px src={oreUrl(o)} size={16} />{pctS(p)}</span>)}
              {L.el && <span class="lo" title={`Domieszka: ${ELEM[L.el].n}`}><Px src={elemUrl(L.el)} size={16} />4%</span>}
            </div>
            <div class="lc-boss">Boss: {L.boss} · Moc <span class={cls}>{fmt(rec)}</span></div>
          </div>
          {locked ? <span class="lc-lock">Zablokowana</span> : cur ? <span class="lc-here">Tu walczysz</span> : <button class="btn small primary" onClick={() => game.goLand(i)}>Walcz tutaj</button>}
        </div>
      </div>
    );
  };
  // Otchłań: najdalszy krąg (front) i kilka poprzednich; pierwszy krąg widać od początku jako cel na koniec kampanii.
  const top = Math.max(ABYSS_FROM, s.maxLand);
  const from = Math.max(ABYSS_FROM, top - ABYSS_SHOWN + 1);
  const abyss = Array.from({ length: top - from + 1 }, (_, k) => top - k);
  const done = abyssCleared(s);
  // Akt z frontem (najdalszą odblokowaną krainą) jest rozwinięty; w Otchłani wszystkie akty są zwinięte.
  const frontAct = s.maxLand >= ABYSS_FROM ? 5 : landDef(s.maxLand).act;
  const here = game.b.mode === 'camp' ? s.cur.land : -1;
  const act = (a: number) => {
    const ids = LANDS.map((L, i) => (L.act === a ? i : -1)).filter(i => i >= 0);
    if (a === frontAct || open[a]) {
      return (
        <section class="act" key={a}>
          {a === frontAct ? <div class="act-h">{actName(a)}</div> : <ActFold ids={ids} a={a} s={s} here={here} open onToggle={() => setOpen({ ...open, [a]: false })} />}
          {ids.map(card)}
        </section>
      );
    }
    return <ActFold key={a} ids={ids} a={a} s={s} here={here} open={false} onToggle={() => setOpen({ ...open, [a]: true })} />;
  };
  return (
    <>
      {s.maxLand >= ABYSS_FROM && <AbyssSection list={abyss} done={done} card={card} />}
      {[1, 2, 3, 4].map(act)}
      {s.maxLand < ABYSS_FROM && <AbyssFold />}
    </>
  );
}

/** Zwinięty akt: miniatury krain, postęp i „tu walczysz”; zamknięty akt mówi, co go otwiera. */
function ActFold({ ids, a, s, here, open, onToggle }: {
  ids: number[]; a: number; s: Game['s']; here: number; open: boolean; onToggle: () => void;
}) {
  const locked = ids[0] > s.maxLand;
  const done = ids.filter(i => s.cleared[i]).length;
  const hereIn = ids.includes(here);
  return (
    <button class={`act-fold${locked ? ' locked' : ''}${open ? ' open' : ''}`} onClick={locked ? undefined : onToggle} aria-expanded={locked ? undefined : open} aria-disabled={locked || undefined}>
      <span class="af-strip" aria-hidden="true">
        {ids.map(i => <i key={i} class={`${s.cleared[i] ? 'done' : ''}${i === here ? ' here' : ''}`} style={{ '--bg': `url(${landBgUrl(i)})` } as Record<string, string>} />)}
      </span>
      <span class="af-t">
        <b>{actName(a)}</b>
        <small>{locked ? `Po pokonaniu: ${landDef(ids[0] - 1).boss}` : hereIn ? `${done}/${ids.length} pokonane · tu walczysz` : `${done}/${ids.length} pokonane`}</small>
      </span>
      {locked ? <span class="af-lock"><LockIcon /></span> : <span class="af-go">{open ? 'Zwiń' : 'Pokaż'}<i aria-hidden="true">{open ? '˄' : '˅'}</i></span>}
    </button>
  );
}

/** Otchłań przed końcem kampanii: cel na koniec, jednym paskiem. */
function AbyssFold() {
  return (
    <div class="act-fold locked abyss">
      <span class="af-strip" aria-hidden="true"><i style={{ '--bg': `url(${landBgUrl(ABYSS_FROM)})` } as Record<string, string>} /></span>
      <span class="af-t"><b>Otchłań</b><small>Po ostatniej krainie: kręgi bez dna i rudy z końca gry</small></span>
      <span class="af-lock"><LockIcon /></span>
    </div>
  );
}

function AbyssSection({ list, done, card }: { list: number[]; done: number; card: (i: number) => preact.JSX.Element }) {
  return (
    <section class="act abyss-act">
      <div class="act-h">Otchłań</div>
      <p class="sub">Po ostatniej krainie kampanii: kręgi bez dna. Każdy krąg to znane krainy w mroczniejszej wersji, silniejsi wrogowie,
        rudy z końca gry i większa szansa na Boską Rudę u bossów.{done > 0 ? ` Pokonane kręgi: ${done}.` : ''}</p>
      {list.map(card)}
    </section>
  );
}
