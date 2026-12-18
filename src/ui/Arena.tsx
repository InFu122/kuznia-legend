import { dungScene, eventIcon, eventOf, eventReached } from '../engine/events';
import { skinOr } from '../engine/cosmetics';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AD, AD_BUFFS, BUFF_IDS, ORES, SETS, SKILLS, SLOT_ORDER, TUTORIAL, type BuffId, actName, landDef, rRank } from '../data';
import { companionUrl, dungeonBgUrl, elemUrl, foeSize, foeUrl, frameAt, heroSheetUrl, heroUrl, itemUrl, landBgUrl, oreUrl, resUrl, setOreUrl, skillUrl } from '../art/render';
import { passLevel, passUnclaimed } from '../engine/shop';
import { foeTemplate, heroFrames } from '../art/actors';
import { Px } from './Px';
import { bossEarly, bossWaiting, holdLoud } from '../engine/combat';
import { heroWaits } from '../engine/tutorial';
import { recPowerAt } from '../engine/formulas';
import type { Game } from '../engine/game';
import type { Enemy, Item, LootDrop, Reward } from '../engine/types';
import { rewardChips } from './RewardIcons';
import { buffIcon } from './buffs';
import { fmt } from './format';
import type { Tab } from './icons';
import { rewardText, runHint, runLabel, runMeta, runTitle } from './texts';
import { flyOre } from './drops';
import { play } from './sound';
import { OfferIcon } from './Offer';
import type { OfferId } from '../data';
import { Nick } from './Nick';

interface Float { id: number; text: string; cls: string; x: number; y: number }
interface Loot { id: number; drops: LootDrop[]; boss: boolean }

/** Jedna pozycja łupu: ikona i liczba (rzadka ruda — z nazwą i poświatą). */
function LootChip({ d }: { d: LootDrop }) {
  switch (d.k) {
    case 'gold': return <span class="lc gold"><Px src={resUrl('zloto')} size={16} /><b>+{fmt(d.n)}</b></span>;
    case 'ore': return <span class={`lc ore${d.rare ? ' rare' : ''}`}><Px src={oreUrl(d.ore)} size={18} /><b>+{fmt(d.n)}</b>{d.rare && <small>{ORES[d.ore].n}</small>}</span>;
    case 'el': return <span class="lc el"><Px src={elemUrl(d.el)} size={16} /><b>+1</b></span>;
    case 'book': return <span class="lc book"><Px src={resUrl('ksiega')} size={16} /><b>+{d.n}</b></span>;
    case 'scroll': return <span class="lc scroll"><Px src={resUrl('zwoj')} size={16} /><b>+{d.n}</b></span>;
    case 'uniq': return <span class="lc rare"><Px src={setOreUrl(d.set)} size={18} /><b>+{d.n}</b><small>{SETS[d.set].ore}</small></span>;
  }
}

/** Najrzadszy założony przedmiot (indeks rzadkości) albo −1 — od niego zależy poświata bohatera. */
export const bestRarity = (eq: Record<string, Item | null>) => Object.values(eq).reduce((m, it) => (it && rRank(it.r) > rRank(m) ? it.r : m), -1);

/** Bohater w pixel arcie, ubrany w to, co ma założone. `frame` 0/1 — klatka oddechu (pole walki podaje ją z zegara). */
/**
 * Bohater w ekwipunku i pelerynie. Z `frame` — klatka z zegara walki; bez niej peleryna powiewa sama (pasek klatek
 * animowany w CSS), a bohater bez peleryny stoi w klatce 0.
 */
export function HeroSprite({ eq, flip = false, skin, frame }: { eq: Record<string, Item | null | { kind: string; ore: number }>; flip?: boolean; skin?: string; frame?: number }) {
  const sk = skinOr(skin);
  const g = eq as Record<string, Item | null>;
  if (frame === undefined && heroFrames(sk) > 2) {
    return <span class={`sprite csheet${flip ? ' flip' : ''}`} aria-hidden="true"><i style={{ backgroundImage: `url(${heroSheetUrl(g, sk)})` }} /></span>;
  }
  return <img class={`sprite${flip ? ' flip' : ''}`} src={heroUrl(g, sk, frame ?? 0)} alt="" draggable={false} />;
}

/** Klatka bohatera z zegara walki: peleryna powiewa co 170 ms (6 klatek), bez niej oddech co 520 ms. */
export const heroFrameAt = (t: number, skin?: string) => (heroFrames(skinOr(skin)) > 2 ? Math.floor(t / 170) % heroFrames(skinOr(skin)) : frameAt(t, 520));

/** Latający i unoszący się wrogowie machają skrzydłami szybciej niż reszta przestępuje z nogi na nogę. */
const FAST = new Set(['ptak', 'feniks', 'harpia', 'gryf', 'gryf_boss', 'chochlik', 'wywerna']);

/** Wróg (albo kilku — wtedy dalsi stoją z tyłu). Dwie klatki ruchu przełącza zegar pola walki. */
/** Łup z lochu w worku: duże ikony z liczbami w rogu sceny; liczba podskakuje przy każdym przyroście. */
function DungBag({ loot }: { loot?: Reward }) {
  const chips = loot ? rewardChips(loot) : [];
  if (!chips.length) return null;
  return (
    <div class="dbag" role="status" aria-label={`W worku: ${rewardText(loot!)}`}>
      <small>W worku</small>
      {chips.map(c => <span key={c.key + c.n} class={`dbag-c${c.cls ? ' ' + c.cls : ''}`}><Px src={c.ic!} size={20} /><b>{c.n}</b></span>)}
    </div>
  );
}

export function FoeSprite({ e, now = 0 }: { e: Enemy; now?: number }) {
  const n = foeSize(e.name, e.type);
  const f = frameAt(now, FAST.has(foeTemplate(e.name, e.type)) ? 240 : 460);
  const url = foeUrl(e.name, e.type, f);
  const back = Math.min(2, Math.max(0, e.count - 1));
  const sz = { width: n * 2 + 'px', height: n * 2 + 'px' };
  return (
    <>
      {Array.from({ length: back }, (_, i) => <img key={i} class={`sprite back b${i + 1}`} src={foeUrl(e.name, e.type, (f + i + 1) % 2)} alt="" draggable={false} />)}
      <img class="sprite" style={sz} src={url} alt="" draggable={false} />
    </>
  );
}

/**
 * Ikonki po prawej stronie pola walki: ×2 ruda i ×2 złoto za reklamę (godzina; gdy trwa — zostały minuty); po lewej Przepustka,
 * Wydarzenie i oferta specjalna (z odliczaniem)
 * i Przepustka Kowala (poziom, czerwona kropka, gdy są nagrody do odebrania).
 */
function SideIcons({ game, onAd, onPass, onEvent, onOffer, ads }: { game: Game; onAd?: (what: BuffId | 'gems') => void; onPass?: () => void; onEvent?: () => void; onOffer?: (id: OfferId) => void; ads: boolean }) {
  const s = game.s;
  const now = game.ctx.now();
  const sh = game.shopNow;
  const p = s.pass;
  const un = p ? passUnclaimed(p, s) : null;
  // Wydarzenie: ikona waluty wydarzenia, liczba zdobytych progów i kropka, gdy nagrody czekają.
  const ev = eventOf(now);
  const evTodo = game.eventTodo();
  const evGot = eventReached(game.event());
  return (
    <>
    <div class="side-icons">
      {ads && onAd && BUFF_IDS.map(k => {
        const until = s.buffs[k] ?? 0;
        const on = until > now;
        const left = Math.max(0, AD_BUFFS[k].day - (sh.ads[k] ?? 0));
        const offer = game.adOffer?.kind === k;
        return (
          <button key={k} class={`sideic buff-${k}${on ? ' on' : ''}${offer ? ' offer' : ''}${!on && !left ? ' spent' : ''}`} onClick={() => onAd(k)}
            aria-label={`${AD_BUFFS[k].n}: ${on ? `trwa jeszcze ${Math.ceil((until - now) / 60000)} min` : left ? 'obejrzyj reklamę' : 'na dziś koniec'}`}>
            <Px src={buffIcon(game, k)} size={22} />
            <b>{on ? `${Math.ceil((until - now) / 60000)}m` : `×${AD_BUFFS[k].mult}`}</b>
            {!on && left > 0 && <i class="ad-mark" aria-hidden="true"><Px src={resUrl('reklama')} size={10} /></i>}
          </button>
        );
      })}
      {ads && onAd && (() => {
        // Klejnoty za reklamę: kilka razy dziennie, także stąd (nie tylko ze sklepu).
        const left = Math.max(0, AD.GEMS_DAY - (sh.ads.gems ?? 0));
        return (
          <button class={`sideic gems${left ? '' : ' spent'}`} onClick={() => onAd('gems')}
            aria-label={`${AD.GEMS} Klejnotów za reklamę: ${left ? `zostało dziś ${left}` : 'na dziś koniec'}`}>
            <Px src={resUrl('klejnot')} size={22} />
            <b>+{AD.GEMS}</b>
            {left > 0 && <i class="ad-mark" aria-hidden="true"><Px src={resUrl('reklama')} size={10} /></i>}
          </button>
        );
      })()}
    </div>
    <div class="side-icons left">
      {p && onPass && (
        <button class="sideic pass" onClick={onPass} aria-label={`Przepustka Kowala: poziom ${passLevel(p)}${un && un.free + un.prem ? ', nagrody do odebrania' : ''}`}>
          <Px src={resUrl('przepustka')} size={22} />
          {passLevel(p) > 0 && <b>{passLevel(p)}</b>}
          {un && un.free + un.prem > 0 && <i class="dot" aria-hidden="true" />}
        </button>
      )}
      {onEvent && (
        <button class={`sideic event ev-${ev.kind}`} onClick={onEvent} aria-label={`${ev.def.n}: zdobyte nagrody ${evGot}${evTodo ? ', nagrody do odebrania' : ''}`}>
          <Px src={resUrl(eventIcon(ev.kind))} size={22} />
          {evGot > 0 && <b>{evGot}</b>}
          {evTodo > 0 && <i class="dot" aria-hidden="true" />}
        </button>
      )}
      {ads && onOffer && (() => { const o = game.liveOffers(); return o.length ? <OfferIcon game={game} id={o[0]} more={o.length - 1} onOpen={onOffer} /> : null; })()}
    </div>
    </>
  );
}

export function Arena({ game, onTab, onInfo, onAd, onPass, onEvent, onOffer }: { game: Game; onTab: (t: Tab) => void; onInfo: (land: number) => void; onAd?: (what: BuffId | 'gems') => void; onPass?: () => void; onEvent?: () => void; onOffer?: (id: OfferId) => void }) {
  const [, setFrame] = useState(0);
  const [floats, setFloats] = useState<Float[]>([]);
  const [loots, setLoots] = useState<Loot[]>([]);
  const heroRef = useRef<HTMLDivElement>(null);
  const foeRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLDivElement>(null);
  const lastFloat = useRef(0);
  const nextId = useRef(0);

  useEffect(() => {
    let raf = 0;
    const loop = () => { setFrame(f => (f + 1) % 1e6); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    const off = game.on(e => {
      if (e.t === 'bump') {
        const el = e.who === 'hero' ? heroRef.current : foeRef.current;
        if (!el) return;
        el.classList.remove(e.cls);
        void el.offsetWidth;
        el.classList.add(e.cls);
        setTimeout(() => el.classList.remove(e.cls), e.cls === 'lunge' ? 260 : 220);
      } else if (e.t === 'drop') {
        flyOre(foeRef.current, e.ore, e.n, e.rare);
      } else if (e.t === 'loot') {
        // Łup z pokonanej fali: na chwilę nad wrogiem (najwyżej dwa naraz).
        const id = ++nextId.current;
        setLoots(ls => [...ls.slice(-1), { id, drops: e.drops, boss: !!e.boss }]);
        setTimeout(() => setLoots(ls => ls.filter(x => x.id !== id)), e.boss ? 2600 : 1700);
      } else if (e.t === 'float') {
        // Atak chowańca: skacze na wroga.
        if (e.cls === 'pet' && petRef.current) {
          const el = petRef.current;
          el.classList.remove('lunge');
          void el.offsetWidth;
          el.classList.add('lunge');
          setTimeout(() => el.classList.remove('lunge'), 360);
        }
        const now = performance.now();
        if (!e.force && now - lastFloat.current < 110) return;
        lastFloat.current = now;
        const id = ++nextId.current;
        const f = { id, text: e.text, cls: e.cls, x: e.side === 'hero' ? 8 + Math.random() * 18 : 58 + Math.random() * 16, y: 18 + Math.random() * 22 };
        setFloats(fs => (fs.length > 14 ? fs : [...fs, f]));
        setTimeout(() => setFloats(fs => fs.filter(x => x.id !== id)), 900);
      }
    });
    return () => { cancelAnimationFrame(raf); off(); };
  }, [game]);

  const lastFoe = useRef<{ e: Enemy; id: number } | null>(null);
  const { s, b } = game;
  const L = landDef(s.cur.land);
  const e = b.enemy;
  const dung = b.mode === 'dung' && b.dung;
  const waiting = bossWaiting(game.ctx) || bossEarly(game.ctx); // samouczek: z kompletem ekwipunku boss od razu
  const st = game.stats;
  const hp = Math.max(0, b.heroHp);
  const idle = heroWaits(s); // samouczek: bohater czeka na pierwszą broń i jeszcze nie walczy
  const label = dung ? runLabel(dung) : e?.boss ? 'Boss' : waiting ? 'Boss czeka' : `Fala ${s.cur.wave}/5`;

  const bg = dung ? dungeonBgUrl(dungScene(dung.id, game.ctx.now())) : landBgUrl(s.cur.land);
  // Po śmierci wroga przez chwilę nie ma nowego — wtedy ostatni pada i znika.
  if (e && lastFoe.current?.e !== e) {
    lastFoe.current = { e, id: (lastFoe.current?.id ?? 0) + 1 };
    if (e.boss) play('bossIn'); // róg i zgiełk bitwy, gdy wychodzi boss
  }
  const shown = e ?? lastFoe.current?.e ?? null;
  const dead = !e || e.hp <= 0;
  const best = bestRarity(s.eq);
  const pet = s.petSel && s.pets[s.petSel] ? s.petSel : null;
  const mount = s.mountSel && s.mounts[s.mountSel] ? s.mountSel : null;
  const side = s.tut >= TUTORIAL.length && s.forge.lvl >= 3;
  const tnow = typeof performance !== 'undefined' ? performance.now() : 0;
  return (
    <section class="arena" aria-label="Arena walki" style={{ '--bg': `url(${bg})` } as Record<string, string>}>
      <div class="arena-head">
        <div>
          <div class="land">{dung ? runTitle(dung) : L.n}</div>
          <div class="ameta">{dung ? runMeta(dung) : `${actName(L.act)} · etap ${s.cur.stage}/10${waiting ? ' · boss czeka' : ''}`}</div>
        </div>
        <div class="arena-btns">
          {!dung && <button class="info corner" onClick={() => onInfo(s.cur.land)} aria-label={`Co wypada w krainie ${L.n} i z bossa`}>i</button>}
          {dung
            ? <button class="ghost" onClick={() => game.dungExit()}>Wyjdź z lochu</button>
            : <button class="ghost" onClick={() => onTab('krainy')}>Zmień krainę</button>}
        </div>
      </div>
      {!dung && (
        <div class="track">
          {Array.from({ length: 10 }, (_, i) => {
            const n = i + 1;
            return <i key={n} class={[n === 10 ? 'boss' : '', n < s.cur.stage ? 'done' : '', n === s.cur.stage ? 'now' : ''].join(' ')} />;
          })}
        </div>
      )}
      <div class={`stage${e?.boss ? ' boss' : ''}${side ? ' has-side' : ''}${mount ? ' with-mount' : ''}${pet ? ' with-pet' : ''}`}>
        {!idle && <div class={`st-tag${e?.boss ? ' boss' : ''}`}>{label}</div>}
        {dung && <DungBag loot={dung.loot} />}
        <div class={`actor hero${best >= 2 ? ' r' + best : ''}${hp <= 0 ? ' dead' : ''}`} ref={heroRef}>
          {/* Wierzchowiec stoi obok bohatera, z lewej (rusza się razem z nim), chowaniec u jego stóp skacze na wroga przy ataku. */}
          {mount && <span class="comp-mount" aria-hidden="true"><img class="px" src={companionUrl(mount, hp > 0 ? frameAt(tnow + 140, 600) : 0)} width={104} height={104} alt="" draggable={false} /></span>}
          <HeroSprite eq={s.eq} skin={s.look.skin} frame={hp > 0 ? heroFrameAt(tnow, s.look.skin) : 0} />
          {idle && <span class="hero-say" role="status">Potrzebuję broni!</span>}
          {pet && <div class="comp-pet" ref={petRef}><img class="px" src={companionUrl(pet, frameAt(tnow + 300, 420))} width={56} height={56} alt="" aria-hidden="true" draggable={false} /></div>}
        </div>
        {shown && (
          <div key={lastFoe.current?.id} class={`actor foe tp-${foeTemplate(shown.name, shown.type)}${shown.boss ? ' boss' : ''}${dead ? ' dead' : ''}`} ref={foeRef}>
            <div class="enter"><FoeSprite e={shown} now={dead ? 0 : tnow + 230} /></div>
          </div>
        )}
        {side && <SideIcons game={game} onAd={onAd} onPass={onPass} onEvent={onEvent} onOffer={onOffer} ads={!dung} />}
        <div class="floats">
          {floats.map(f => <span key={f.id} class={`fl ${f.cls}`} style={{ left: f.x + '%', top: f.y + '%' }}>{f.text}</span>)}
        </div>
        <div class="loots" aria-live="off">
          {loots.map(l => (
            <div key={l.id} class={`lootpop${l.boss ? ' boss' : ''}${l.drops.some(d => (d.k === 'ore' && d.rare) || d.k === 'uniq') ? ' rare' : ''}`}>
              {l.drops.map((d, i) => <LootChip key={i} d={d} />)}
            </div>
          ))}
        </div>
      </div>
      <div class="bars">
        <div class="bar-side">
          <div class="fname"><Nick name={s.name} ns={s.look.nick} /></div>
          <div class="hp"><i style={{ width: (hp / b.heroMax) * 100 + '%' }} /></div>
          <div class="hpnum">{fmt(hp)} / {fmt(st.hp)}{b.fx.shield > 0 ? ` · tarcza ${fmt(b.fx.shield)}` : ''}</div>
        </div>
        <div class="bar-side foe">
          <div class={`fname${e?.boss ? ' boss' : ''}`}>{e ? (e.count > 1 ? `${e.count}× ` : '') + e.name : '…'}</div>
          <div class="hp foe"><i style={{ width: e ? Math.max(0, (e.hp / e.max) * 100) + '%' : '0%' }} /></div>
          <div class="hpnum">{e ? `${fmt(Math.max(0, e.hp))} / ${fmt(e.max)}` : '\u00a0'}</div>
        </div>
      </div>
      {!dung && b.hold && holdLoud(s) && (
        <div class="stuck-bar hold">
          <p>
            <b>Bohater zbiera siły.</b>{' '}
            {b.hold.back !== undefined ? `Kraina ${landDef(b.hold.back).n} jest jeszcze za trudna.` : `Etap ${(b.hold.g % 10) + 1} jest jeszcze za trudny.`}{' '}
            {`Moc ${fmt(st.power)}, zalecana ${fmt(recPowerAt(b.hold.g))}. Ruszy sam, gdy będzie silniejszy.`}
          </p>
          <button class="sb-go" onClick={() => game.releaseHold()}>Spróbuj teraz ›</button>
        </div>
      )}
      {!dung && !b.hold && b.stuck === s.cur.land && s.cur.land > 0 && s.cur.stage === 1 && (
        <div class="stuck-bar">
          <p><b>Za trudna kraina.</b> Bohater pada już na 1. etapie.</p>
          <button class="sb-go" onClick={() => game.goLand(s.cur.land - 1)}>Wróć do: {landDef(s.cur.land - 1).n} ›</button>
        </div>
      )}
      <div class="kit">
        <div class="skicons" aria-label="Umiejętności">
          {s.skills.eq.some(Boolean) && s.skills.eq.map((id, i) => {
            if (!id) return <span key={i} class="skic empty" />;
            const left = Math.max(0, b.fx.cd[i] / SKILLS[id].cd);
            return (
              <span key={i} class={`skic rb${SKILLS[id].r}${left <= 0 ? ' ready' : ''}`} title={SKILLS[id].n} style={{ '--cd': `${Math.round(left * 360)}deg` } as Record<string, string>}>
                <Px src={skillUrl(id)} size={24} alt={SKILLS[id].n} />
                {left > 0 && <b>{Math.ceil(b.fx.cd[i] / 1000)}</b>}
              </span>
            );
          })}
        </div>
        <div class="geargrid" aria-label="Ekwipunek bohatera">
          {SLOT_ORDER.map(sl => {
            const it = s.eq[sl];
            return <span key={sl} class={`gi${it ? ' r' + it.r : ' empty'}`}>{it && <Px src={itemUrl(it.kind, it.ore, it.r)} size={18} />}</span>;
          })}
        </div>
      </div>
      {(waiting && !e?.boss) && (
        <div class="arena-actions"><button class="btn primary" onClick={() => game.challengeBoss()}>Wyzwij bossa: {L.boss}</button></div>
      )}
      {dung && <div class="arena-actions"><span class="sub">{runHint(dung)}</span></div>}
    </section>
  );
}
