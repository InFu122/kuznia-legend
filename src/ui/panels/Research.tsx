import { useState } from 'preact/hooks';
import { TECH, TECH_BRANCHES, TECH_IDS, TECH_QUEUE, TECH_UNLOCK_FORGE, type TechBranch } from '../../data';
import { dungeonBgUrl, resUrl, techUrl } from '../../art/render';
import { Costs, Px } from '../Px';
import { CardScene } from '../Banner';
import type { Game } from '../../engine/game';
import {
  branchBaseDone, branchPct, masteryOf, nextTier, techBlock, techCost, techLvl, techMax, techNext, techPending, techSlotNext, techSlots, techText, techTier, techValue, type TechBlock,
} from '../../engine/tech';
import type { TechId } from '../../engine/types';
import { fmt, tfmt } from '../format';
import { booksShort } from '../texts';
import { Res } from '../RewardIcons';
import { AdUpButton, SpeedupButton, TechSlotButton } from './Shop';
import { ClanHelpLine } from './ClanLife';

/** Kolor gałęzi: ramki ikon, paski i zakładki (jak tła ikon badań). */
const BR_COL: Record<TechBranch, string> = { kucie: '#ff9f43', walka: '#e35a52', ekonomia: '#6dc57b', towarzysze: '#a77bff' };
const ROMAN = ['I', 'II', 'III', 'IV'];

/** Przycisk przy badaniu, które teraz nie może ruszyć. */
const LACK: Partial<Record<Exclude<TechBlock, null>, string>> = { books: 'Za mało Ksiąg', gold: 'Za mało złota', busy: 'Kolejka pełna' };

/** Jednostka efektu wzięta z opisu (np. „%” albo „ min”). */
const unit = (id: TechId) => { const after = TECH[id].d.split('{v}')[1] ?? ''; return after.startsWith('%') ? '%' : after.startsWith(' min') ? ' min' : ''; };

/** Badania gałęzi w kolejności odblokowania, bez Mistrzostwa (to zawsze na końcu ścieżki). */
const branchIds = (br: TechBranch) => TECH_IDS.filter(id => TECH[id].branch === br && !TECH[id].mastery).sort((a, b) => TECH[a].req - TECH[b].req);

/** Jeden krok ścieżki gałęzi: ikona, poziom, efekt teraz → po następnym poziomie, koszt i przycisk (Badaj / Do kolejki). */
function AkNode({ game, id }: { game: Game; id: TechId }) {
  const s = game.s;
  const T = TECH[id];
  const l = techLvl(s, id);
  const next = techNext(s, id);
  const pend = techPending(s, id);
  const block = techBlock(s, id);
  const max = techMax(id, s.forge.lvl);
  const nt = nextTier(id, s.forge.lvl);
  const c = techCost(id, next);
  const cur = s.tech.cur?.id === id;
  const queued = pend - (cur ? 1 : 0);
  const tierNow = l > 0 ? techTier(id, Math.min(l, max) - 1).tier : 0;
  const st = block === 'max' ? 'max' : block === 'forge' || block === 'branch' ? 'locked' : block === 'tier' ? 'wait' : !block ? 'can' : 'lack';
  const [done, all] = T.mastery ? branchBaseDone(s, T.branch) : [0, 0];
  const slot = techSlotNext(s);
  return (
    <li class={`ak-node ${st}${cur ? ' busy' : ''}${T.mastery ? ' mastery' : ''}`} data-tech={id}>
      <span class="ak-ic">
        <Px src={techUrl(id)} size={32} />
        {tierNow > 0 && <em class="ak-tier" aria-hidden="true">{ROMAN[tierNow]}</em>}
      </span>
      <div class="ak-main">
        <div class="ak-top">
          <b>{T.n}</b>
          <span class="ak-lv">{block === 'forge' ? '' : T.mastery ? `poziom ${l}` : `${l}/${max}`}</span>
        </div>
        {!T.mastery && block !== 'forge' && <i class="ak-bar"><i style={{ width: (Math.min(l, max) / Math.max(1, max)) * 100 + '%' }} /></i>}
        {(cur || queued > 0) && <div class="ak-pend">{cur ? 'W toku' : ''}{cur && queued > 0 ? ' · ' : ''}{queued > 0 ? `w kolejce: ${queued}` : ''}</div>}
        <div class="ak-eff">
          {block === 'forge' ? `Od ${Math.max(T.req, TECH_UNLOCK_FORGE)}. poziomu kuźni` : l === 0 ? techText(id, Math.max(1, next + 1)) : (
            <>{techText(id, l)}{block !== 'max' && block !== 'tier' && block !== 'branch' ? <em> → {techValue(id, next + 1)}{unit(id)}{pend > 0 ? <small> (poziom {next + 1})</small> : null}</em> : null}</>
          )}
        </div>
        {block === 'branch' && <div class="ak-cost">Otwiera się po I stopniu całej gałęzi: {done}/{all} poziomów</div>}
        {block === 'tier' && nt && <div class="ak-cost">Stopień {ROMAN[(T.tiers ?? []).indexOf(nt) + 1]} (+{nt[1]}) od {nt[0]}. poziomu kuźni</div>}
        {(st === 'can' || st === 'lack') && (
          <div class="ak-cost">
            <Costs items={[[resUrl('ksiega'), booksShort(c.books)], [resUrl('zloto'), `${fmt(c.gold)} zł.`], [resUrl('czas'), tfmt(c.ms)]]}
              cls={block === 'books' ? 'lack-0' : block === 'gold' ? 'lack-1' : ''} />
          </div>
        )}
      </div>
      {st === 'max' ? <span class="ak-stamp">Maks.</span> : block === 'busy' && slot ? (
        // Kolejka pełna, a da się dokupić miejsce: okno zakupu (cena dopiero tam, żeby nie wyglądała na opłatę za to badanie).
        <button class="btn small ak-full" onClick={() => game.openModal({ kind: 'techSlot' })} aria-label="Kolejka pełna, zobacz więcej miejsc w kolejce">
          Kolejka pełna<small>Więcej miejsc ›</small>
        </button>
      ) : block === 'gold' ? (
        // Za mało złota: zamiast martwego przycisku — okno „Skąd wziąć złoto?”.
        <button class="btn small ak-gold" onClick={() => game.openModal({ kind: 'gold', need: c.gold, what: 'badanie' })} aria-label="Za mało złota. Skąd wziąć złoto">
          Za mało złota<small>Skąd wziąć? ›</small>
        </button>
      ) : st === 'can' || st === 'lack' ? (
        <button class={`btn small${!block && !s.tech.cur ? ' primary' : ''}`} disabled={!!block} onClick={() => game.research(id)}>
          {block ? LACK[block] ?? 'Zablokowane' : s.tech.cur ? 'Do kolejki' : 'Badaj'}
        </button>
      ) : null}
    </li>
  );
}

/** Stół badań: trwające badanie z paskiem i przyspieszeniami oraz kolejka (dotknięcie badania w kolejce — usunięcie). */
function Bench({ game }: { game: Game }) {
  const s = game.s;
  const cur = s.tech.cur;
  const q = s.tech.q ?? [];
  const [ask, setAsk] = useState<number | null>(null);
  const slots = techSlots(s);
  // Poziomy badań w kolejce: kolejne po trwającym i wcześniejszych wpisach tego samego badania.
  const lvOf = (i: number) => techLvl(s, q[i].id) + (cur?.id === q[i].id ? 1 : 0) + q.slice(0, i).filter(e => e.id === q[i].id).length + 1;
  return (
    <div class="ak-bench">
      <span class="ak-ql">Badanie</span>
      {cur ? (
        <>
          <div class="ak-now ak-slot on" style={{ '--bc': BR_COL[TECH[cur.id].branch] }}>
            <span class="ak-ic big"><Px src={techUrl(cur.id)} size={40} /></span>
            <div class="cmain">
              <div class="ak-top"><b>{TECH[cur.id].n}</b><span class="ak-lv">poziom {techLvl(s, cur.id) + 1}</span></div>
              <div class="bar"><i style={{ width: Math.max(0, (1 - cur.left / cur.total) * 100) + '%' }} /></div>
              <div class="ak-cost">zostało {tfmt(cur.left)}</div>
            </div>
          </div>
          {game.net && <ClanHelpLine game={game} what="tech" />}
          <SpeedupButton game={game} what="tech" />
          <AdUpButton game={game} what="tech" />
        </>
      ) : (
        <div class="ak-slot">
          <span class="ak-ic big ak-plus" aria-hidden="true">+</span>
          <div class="cmain"><b>Wolne miejsce</b><small>Wybierz badanie poniżej.</small></div>
        </div>
      )}
      <div class="ak-q" aria-label="Kolejka badań">
        <span class="ak-ql">Kolejka</span>
        {Array.from({ length: TECH_QUEUE }, (_, i) => i >= slots ? <TechSlotButton key={i} game={game} i={i} /> : q[i] ? (
          <button key={i} class={`ak-qs on${ask === i ? ' ask' : ''}`} onClick={() => { if (ask === i) { game.cancelResearch(i); setAsk(null); } else setAsk(i); }}
            aria-label={`${TECH[q[i].id].n}, poziom ${lvOf(i)}`}>
            <Px src={techUrl(q[i].id)} size={20} />
            {ask === i ? 'Usunąć?' : <>{TECH[q[i].id].n} {lvOf(i)}</>}
          </button>
        ) : <span key={i} class="ak-qs" aria-hidden="true">+</span>)}
      </div>
      <p class="sub ak-qhint">
        {cur ? 'Gdy trwa badanie, kolejne trafiają do kolejki i ruszają same, także gdy nie grasz. Księgi i złoto płacisz od razu, a usunięcie z kolejki je zwraca.' : 'Gdy trwa badanie, kolejne trafiają do kolejki i ruszają same, także gdy nie grasz.'}
        {slots < TECH_QUEUE && <> Pierwsze miejsce w kolejce jest za darmo, kolejne kupisz na zawsze za Klejnoty.</>}
      </p>
    </div>
  );
}

export function ResearchPanel({ game }: { game: Game }) {
  const s = game.s;
  const cur = s.tech.cur;
  const [br, setBr] = useState<TechBranch>(() => (cur ? TECH[cur.id].branch : TECH_BRANCHES.find(b => branchIds(b.id).some(id => !techBlock(s, id)))?.id) ?? 'kucie');
  if (s.forge.lvl < TECH_UNLOCK_FORGE) {
    return (
      <section class="card">
        <div class="eyebrow">Nauka</div>
        <div class="h">Akademia Kowalska</div>
        <p class="sub">Akademia otwiera się na {TECH_UNLOCK_FORGE}. poziomie kuźni. Badania kosztują Księgi Wiedzy i złoto, a dają stałe premie do kucia, walki i zarobku.</p>
        <p class="sub">Księgi Wiedzy masz już teraz: <Res r={{ books: s.books }} />. Wypadają z bossów, z fal wrogów (rzadko) i z Wieży Wyzwań.</p>
      </section>
    );
  }
  const pct = branchPct(s, br);
  return (
    <>
      <section class="card ak-desk">
        <div class="forge-banner ak-banner" style={{ '--bg': `url(${dungeonBgUrl('akademia')})` } as Record<string, string>}>
          <div class="fb-txt">
            <div class="eyebrow">Nauka</div>
            <div class="h">Akademia Kowalska</div>
          </div>
          <span class="keys bookbal"><Px src={resUrl('ksiega')} size={24} />{fmt(s.books)}<small>{booksShort(s.books).replace(/^[\d\s ,.]+/, '')}</small></span>
        </div>
        <Bench game={game} />
        <p class="sub ak-src">Księgi Wiedzy wypadają z bossów (najwięcej za pierwsze pokonanie), rzadko z fal wrogów i co 5 pięter Wieży Wyzwań.</p>
      </section>
      <section class="card ak-tree has-scene" style={{ '--bc': BR_COL[br] }} aria-label="Drzewka badań">
        <CardScene id={'nauka_' + br} />
        <div class="ak-tabs" role="tablist">
          {TECH_BRANCHES.map(b => {
            const can = [...branchIds(b.id), masteryOf(b.id)].some(id => !techBlock(s, id));
            return (
              <button key={b.id} role="tab" data-br={b.id} aria-selected={b.id === br} class={`ak-tab${b.id === br ? ' on' : ''}${can ? ' can' : ''}`} style={{ '--tc': BR_COL[b.id] }} onClick={() => setBr(b.id)}>
                <Px src={techUrl(branchIds(b.id)[0])} size={24} />
                <span>{b.n}</span>
                <small>{branchPct(s, b.id)}%</small>
              </button>
            );
          })}
        </div>
        <div class="ak-prog"><span>Gałąź ukończona w {pct}%</span><i class="ak-bar wide"><i style={{ width: pct + '%' }} /></i></div>
        <ul class="ak-path">
          {branchIds(br).map(id => <AkNode key={id} game={game} id={id} />)}
          <AkNode game={game} id={masteryOf(br)} />
        </ul>
      </section>
    </>
  );
}
