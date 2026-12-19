// Odtworzenie pojedynku policzonego przez serwer (arena, bitwa wojny klanów) w oknie nad grą: wejście „VS”,
// karty obu wojowników (ramka, Moc, życie w %, stany: tarcza, ogłuszenie, wzmocnienie, jad), duża scena z ciosami,
// krytykami, unikami i umiejętnościami, paski umiejętności z odnowieniem, liczniki walki na żywo i kronika
// najważniejszych chwil. Ostatnie pół sekundy w zwolnionym tempie. Starszy serwer nie przysyła przebiegu (`ev`):
// wtedy widać same paski życia, jak dawniej.
import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SKILLS } from '../../data';
import { dungeonBgUrl, skillUrl } from '../../art/render';
import type { DuelEv } from '../../engine/duel';
import { DUEL_FRAME_MS } from '../../engine/duel';
import type { SkillId } from '../../engine/types';
import type { DuelShow } from '../../save/server';
import { HeroSprite } from '../Arena';
import { Avatar } from '../Avatar';
import { Px } from '../Px';
import { fmtShort } from '../format';
import { play } from '../sound';
import { Nick } from '../Nick';

/** Odtworzenie w tempie walki (z „×2” dwa razy szybciej). Wybór „×2” gra pamięta. */
const BASE = 1;
const FAST_KEY = 'kl-duel-fast';
const readFast = () => { try { return localStorage.getItem(FAST_KEY) === '1'; } catch { return false; } };
const saveFast = (on: boolean) => { try { localStorage.setItem(FAST_KEY, on ? '1' : '0'); } catch { /* bez pamięci */ } };
/** Ostatnie pół sekundy walki w zwolnionym tempie. */
const SLOW_MS = 450;
/** Ile ms walki „ślad” na pasku życia zostaje w tyle. */
const TRAIL_MS = 650;
/** Wejście: imiona i „VS”, potem „Walcz!” (ms prawdziwego czasu). */
const INTRO_MS = 1500;
/** Umiejętności zaczynają walkę z takim odnowieniem (jak w silniku walki). */
const FIRST_CD = 1500;
/** Zmęczenie w silniku walki zaczyna się po 20 s. */
const FATIGUE_MS = 20000;

interface Fl { id: number; c: ComponentChildren; cls: string; x: number; y: number }
interface Cast { id: number; sk: SkillId }
interface Line { id: number; side: Side; c: ComponentChildren; cls: string }
type Side = 0 | 1;

/**
 * Zdrowie strony `side` w % w chwili `t` (ms walki). Klatki są co DUEL_FRAME_MS, a ostatnia przypada
 * na koniec walki `ms` (zwykle między pełnymi klatkami).
 */
export function hpAt(frames: [number, number][], t: number, side: Side, ms: number): number {
  const n = frames.length;
  const at = (i: number) => (i === n - 1 ? Math.max(ms, (n - 2) * DUEL_FRAME_MS) : i * DUEL_FRAME_MS);
  if (t >= at(n - 1)) return frames[n - 1][side];
  const i = Math.min(n - 2, Math.floor(Math.max(0, t) / DUEL_FRAME_MS));
  const k = Math.max(0, Math.min(1, (t - at(i)) / Math.max(1, at(i + 1) - at(i))));
  return frames[i][side] + (frames[i + 1][side] - frames[i][side]) * k;
}

/** Umiejętności każdej strony w kolejności pierwszego użycia (z całego przebiegu walki). */
export function duelSkills(ev: DuelEv[]): [SkillId[], SkillId[]] {
  const out: [SkillId[], SkillId[]] = [[], []];
  for (const e of ev) {
    const sk = e[4] as SkillId | undefined;
    if (e[2] === 's' && sk && SKILLS[sk] && !out[e[1]].includes(sk)) out[e[1]].push(sk);
  }
  return out;
}

/** Krótki efekt na postaci: klasa na chwilę (cios, trafienie). */
function bump(el: HTMLElement | null, cls: 'lunge' | 'hit', ms = 240) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const secs = (ms: number) => (ms / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 });

/**
 * `summary` — linijka pod napisem Zwycięstwo/Porażka; `outro` — własne podsumowanie zamiast niego (arena);
 * `ko` — napis na koniec walki zamiast „Zwycięstwo!” / „Porażka” (np. przy rewanżu).
 */
export function DuelReplay({ f, summary, outro, ko: koText, title = 'Pojedynek', onDone }: {
  f: DuelShow; summary?: ComponentChildren; outro?: ComponentChildren; ko?: string; title?: string; onDone: () => void;
}) {
  const ev: DuelEv[] = f.ev ?? [];
  const [skl] = useState(() => duelSkills(ev));
  const [t, setT] = useState(0);
  const [intro, setIntro] = useState(() => (calm() ? 0 : 2));
  const [ko, setKo] = useState(false);
  const [done, setDone] = useState(false);
  const [fast, setFast] = useState(readFast);
  const [fls, setFls] = useState<Fl[]>([]);
  const [casts, setCasts] = useState<[Cast | null, Cast | null]>([null, null]);
  const [lines, setLines] = useState<Line[]>([]);
  const [shake, setShake] = useState(0);
  const refs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const run = useRef({ t: 0, i: 0, last: 0, id: 0, fast, over: false, flAt: 0, lane: [0, 0], tired: false });
  const fx = useRef({ shield: [0, 0], frozen: [0, 0], buff: [0, 0], poison: [0, 0], burn: [0, 0], slow: [0, 0], mark: [0, 0], cast: [{}, {}] as [Partial<Record<SkillId, number>>, Partial<Record<SkillId, number>>] });
  const stat = useRef({ dmg: [0, 0], crit: [0, 0], dodge: [0, 0], skill: [0, 0] });
  const timers = useRef<number[]>([]);
  run.current.fast = fast;
  const who = [f.me, f.foe] as const;

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const float = (side: Side, c: ComponentChildren, cls: string, force = false) => {
    const R = run.current;
    const now = performance.now();
    if (R.over || (!force && now - R.flAt < 70)) return;
    R.flAt = now;
    const id = ++R.id;
    // Trzy pasy na różnej wysokości po każdej stronie, żeby kolejne liczby nie nachodziły na siebie.
    const lane = R.lane[side] = (R.lane[side] + 1) % 3;
    const x = (side === 1 ? 56 : 10) + lane * 5 + Math.random() * 6;
    const y = 26 + lane * 14 + Math.random() * 4;
    const big = cls.includes('crit') || cls.includes('skill');
    setFls(l => (l.length > 6 && !force ? l : [...l.slice(-8), { id, c, cls, x, y }]));
    later(() => setFls(l => l.filter(z => z.id !== id)), big ? 1000 : 750);
  };
  const cast = (side: Side, sk: SkillId) => {
    const id = ++run.current.id;
    setCasts(c => { const n = c.slice() as [Cast | null, Cast | null]; n[side] = { id, sk }; return n; });
    later(() => setCasts(c => { if (c[side]?.id !== id) return c; const n = c.slice() as [Cast | null, Cast | null]; n[side] = null; return n; }), 1200);
  };
  /** Kronika walki: najważniejsze chwile (krytyki, uniki, umiejętności), ostatnie cztery. */
  const log = (side: Side, c: ComponentChildren, cls = '') => {
    const id = ++run.current.id;
    setLines(l => [...l.slice(-3), { id, side, c, cls }]);
  };

  const fire = (e: DuelEv) => {
    const [at, s, k, v] = e;
    const tg = (1 - s) as Side;
    const me = refs[s].current, foe = refs[tg].current;
    const num = (x: number) => fmtShort(x);
    const S0 = stat.current;
    const nm = <b translate={false}>{who[s].name}</b>;
    switch (k) {
      case 'h':
        bump(me, 'lunge', 260); bump(foe, 'hit');
        float(tg, '−' + num(v), tg === 1 ? 'dmg' : 'hurt');
        S0.dmg[s] += v;
        play('hit');
        break;
      case 'c':
        bump(me, 'lunge', 260); bump(foe, 'hit');
        float(tg, <><small>KRYTYK</small>{num(v)}</>, tg === 1 ? 'crit' : 'crit hurt', true);
        S0.dmg[s] += v; S0.crit[s]++;
        log(s, <>{nm} trafia krytycznie <em>−{num(v)}</em></>, 'crit');
        setShake(x => x + 1);
        play('crit');
        break;
      case 'd':
        bump(me, 'lunge', 260);
        float(tg, 'Unik!', 'miss', true);
        S0.dodge[tg]++;
        log(tg, <><b translate={false}>{who[tg].name}</b> robi unik</>, 'miss');
        play('dodge');
        break;
      case 'p':
        float(tg, '−' + num(v), 'pet');
        S0.dmg[s] += v;
        break;
      case 's': {
        const sk = e[4] as SkillId;
        const S = SKILLS[sk];
        if (!S) break;
        cast(s, sk);
        play('skill');
        S0.skill[s]++;
        const F = fx.current;
        F.cast[s][sk] = at;
        const sn = <i class="dxf-sk"><Px src={skillUrl(sk)} size={14} />{S.n}</i>;
        if (S.kind === 'dmg' || S.kind === 'meteor' || S.kind === 'multi') {
          if (S.burn && S.burnDur) F.burn[tg] = at + S.burnDur; // Oddech Smoka: podpalenie
          bump(me, 'lunge', 260); bump(foe, 'hit');
          float(tg, num(v), 'skill', true);
          setShake(x => x + 1);
          S0.dmg[s] += v;
          if (S.kind === 'meteor') F.frozen[tg] = at + (S.stun ?? 0) * 500; // na arenie ogłuszenie trwa połowę
          log(s, <>{nm}: {sn} <em>−{num(v)}</em></>, 'skill');
        } else if (S.kind === 'dot') {
          float(tg, <><small>JAD</small>{num(v)}</>, 'poison', true);
          F.poison[tg] = at + S.dur;
          S0.dmg[s] += v;
          log(s, <>{nm}: {sn} <em>−{num(v)} w {secs(S.dur)} s</em></>, 'poison');
        } else if (S.kind === 'heal') {
          float(s, '+' + num(v), 'heal', true);
          log(s, <>{nm}: {sn} <em class="good">+{num(v)}</em></>, 'heal');
        } else if (S.kind === 'shield') {
          F.shield[s] = at + S.dur;
          log(s, <>{nm}: {sn} <em>{num(v)} na {secs(S.dur)} s</em></>, 'shield');
        } else if (S.kind === 'slow' || S.kind === 'mark') {
          (S.kind === 'slow' ? F.slow : F.mark)[tg] = at + S.dur; // stan na rywalu
          log(s, <>{nm}: {sn} <em>{S.kind === 'slow' ? `wróg wolniej przez ${secs(S.dur)} s` : `wróg otrzymuje więcej obrażeń przez ${secs(S.dur)} s`}</em></>, 'buff');
        } else if (S.kind === 'stun') {
          F.frozen[tg] = at + v;
          log(s, <>{nm}: {sn} <em>zamraża na {secs(v)} s</em></>, 'stun');
        } else {
          F.buff[s] = at + S.dur;
          log(s, <>{nm}: {sn} <em>na {secs(S.dur)} s</em></>, 'buff');
        }
        break;
      }
    }
  };

  const finish = (skipped: boolean) => {
    const R = run.current;
    if (R.over) return;
    R.over = true;
    R.t = f.ms;
    setT(f.ms);
    setFls([]);
    setIntro(0);
    setKo(true);
    play(f.win ? 'win' : 'lose');
    if (skipped) setDone(true);
    else later(() => setDone(true), 1100);
  };

  useEffect(() => {
    document.body.classList.add('dxf-open');
    const R = run.current;
    let raf = 0;
    const start = () => {
      R.last = performance.now();
      const tick = (now: number) => {
        if (R.over) return;
        const dt = Math.max(0, Math.min(100, now - R.last));
        R.last = now;
        const slow = f.ms - R.t < SLOW_MS && ev.length ? 0.3 : 1;
        R.t = Math.min(f.ms, R.t + dt * BASE * (R.fast ? 2 : 1) * slow);
        while (R.i < ev.length && ev[R.i][0] <= R.t) fire(ev[R.i++]);
        if (!R.tired && R.t >= FATIGUE_MS) { R.tired = true; log(0, <>Zmęczenie: od teraz ciosy obu stron są coraz mocniejsze.</>, 'tired'); }
        setT(R.t);
        if (R.t >= f.ms) { finish(false); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (intro) {
      play('skill');
      later(() => { setIntro(1); play('hit'); }, INTRO_MS - 450);
      later(() => { setIntro(0); if (!R.over) start(); }, INTRO_MS);
    } else start();
    return () => { cancelAnimationFrame(raf); timers.current.forEach(clearTimeout); document.body.classList.remove('dxf-open'); };
  }, []);

  /** Pominięcie: reszta przebiegu bez pokazu, ale liczniki walki do końca. */
  const skip = () => {
    const R = run.current, S0 = stat.current;
    for (; R.i < ev.length; R.i++) {
      const [, s, k, v] = ev[R.i];
      if (k === 'h' || k === 'c' || k === 'p') S0.dmg[s] += v;
      if (k === 'c') S0.crit[s]++;
      if (k === 'd') S0.dodge[1 - s]++;
      if (k === 's') {
        S0.skill[s]++;
        const kind = SKILLS[ev[R.i][4] as SkillId]?.kind;
        if (kind === 'dmg' || kind === 'meteor' || kind === 'dot' || kind === 'multi') S0.dmg[s] += v;
      }
    }
    finish(true);
  };
  const toggleFast = () => { setFast(x => { saveFast(!x); return !x; }); };

  const hp = (side: Side) => hpAt(f.frames, t, side, f.ms);
  const trail = (side: Side) => (ko ? hp(side) : Math.max(hp(side), hpAt(f.frames, t - TRAIL_MS, side, f.ms)));
  const F = fx.current;
  const S0 = stat.current;
  const st = (side: Side) => (ko ? 'dx-st' : `dx-st${F.shield[side] > t ? ' shield' : ''}${F.frozen[side] > t ? ' frozen' : ''}${F.buff[side] > t ? ' buff' : ''}`);
  const lost: Side = f.win ? 1 : 0;
  const low = (side: Side) => !ko && hp(side) < 25;

  /** Stany na karcie wojownika: co działa i ile jeszcze. */
  const states = (side: Side) => {
    if (ko) return null;
    const list: [string, string, number][] = [];
    if (F.shield[side] > t) list.push(['shield', 'Tarcza', F.shield[side] - t]);
    if (F.buff[side] > t) list.push(['buff', 'Wzmocnienie', F.buff[side] - t]);
    if (F.frozen[side] > t) list.push(['stun', 'Ogłuszony', F.frozen[side] - t]);
    if (F.poison[side] > t) list.push(['poison', 'Jad', F.poison[side] - t]);
    if (F.burn[side] > t) list.push(['burn', 'Podpalony', F.burn[side] - t]);
    if (F.slow[side] > t) list.push(['slow', 'Spowolniony', F.slow[side] - t]);
    if (F.mark[side] > t) list.push(['mark', 'Naznaczony', F.mark[side] - t]);
    return list.length ? (
      <span class="dxf-states">{list.map(([c, n, ms]) => <i key={c} class={`dxf-state ${c}`}>{n} <small class="num">{Math.ceil(ms / 1000)} s</small></i>)}</span>
    ) : null;
  };
  const card = (side: Side) => (
    <div class={`dxf-card${side ? ' foe' : ''}${ko && lost === side ? ' lost' : ''}${ko && lost !== side ? ' won' : ''}${low(side) ? ' low' : ''}`}>
      <div class="dxf-who">
        <Avatar skin={who[side].sk} frame={who[side].fr} size={32} />
        <div class="dxf-nm">
          <Nick name={who[side].name} ns={who[side].ns} />
          <small>Moc <b class="num">{fmtShort(who[side].power)}</b>{side === 1 && f.foe.ghost ? ' · duch' : ''}</small>
        </div>
      </div>
      <div class={`hp dx-hp dxf-hp${side ? ' foe' : ''}`}>
        <s style={{ width: trail(side) + '%' }} /><i style={{ width: hp(side) + '%' }} />
        <b class="num">{Math.round(hp(side))}%</b>
      </div>
      {states(side) ?? <span class="dxf-states" />}
    </div>
  );
  /** Pasek umiejętności: ikona rozbłyska przy użyciu, potem ciemny wycinek pokazuje odnowienie. */
  const skills = (side: Side) => (
    <div class={`dxf-skills${side ? ' foe' : ''}`}>
      {skl[side].length ? skl[side].map(sk => {
        const S = SKILLS[sk];
        const at = F.cast[side][sk];
        const left = ko ? 0 : at === undefined ? Math.max(0, FIRST_CD - t) : Math.max(0, at + S.cd - t);
        const tot = at === undefined ? FIRST_CD : S.cd;
        const lit = at !== undefined && t - at < 500 && !ko;
        return (
          <span key={sk} class={`dxf-ski rb${S.r}${lit ? ' lit' : ''}${left > 0 ? ' cd' : ' ready'}`} style={{ '--cd': (left / tot) * 360 + 'deg' } as Record<string, string>} title={S.n}>
            <Px src={skillUrl(sk)} size={22} />
            {left > 0 && <small class="num">{Math.ceil(left / 1000)}</small>}
          </span>
        );
      }) : <small class="dxf-none">bez umiejętności</small>}
    </div>
  );
  const actor = (side: Side) => (
    <div ref={refs[side]} class={`actor dx-a ${side ? 'dx-r' : 'dx-l'}${ko && lost === side ? ' dead' : ''}${ko && lost !== side ? ' won' : ''}${side && f.foe.ghost ? ' ghost' : ''}`}>
      <span class={side ? 'dx-flip' : 'dx-noflip'}><HeroSprite eq={who[side].look ?? {}} skin={who[side].sk} /></span>
      <span class={st(side)} aria-hidden="true" />
      {casts[side] && (
        <span key={casts[side]!.id} class={`dx-cast rb${SKILLS[casts[side]!.sk].r}`}>
          <Px src={skillUrl(casts[side]!.sk)} size={16} />{SKILLS[casts[side]!.sk].n}
        </span>
      )}
    </div>
  );
  /** Liczniki w jednym pasku: nazwa nad wynikiem „my : rywal”. */
  const cell = (n: string, a: ComponentChildren, b: ComponentChildren, lead: number) => (
    <li><small>{n}</small><span class="num"><b class={lead > 0 ? 'lead' : ''}>{a}</b><i>:</i><b class={lead < 0 ? 'lead' : ''}>{b}</b></span></li>
  );
  const view = (
    <div class={`dxf cmp win${ko ? ' over' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div class="dxf-top">
        <span class="eyebrow">{title}</span>
        <span class={`dxf-time num${t >= FATIGUE_MS && !ko ? ' tired' : ''}`}>{ko ? 'koniec' : `${Math.floor(t / 1000)} s`}</span>
        {!done && (
          <span class="dxf-ctl">
            {ev.length > 0 && <button class={`btn small dx-fast${fast ? ' on' : ''}`} aria-pressed={fast} onClick={toggleFast}>×2</button>}
            <button class="btn small" onClick={skip}>Pomiń</button>
          </span>
        )}
      </div>
      <div class="dxf-cards">
        {card(0)}
        <span class="dxf-vs" aria-hidden="true">VS</span>
        {card(1)}
      </div>
      <div class="duel-box dx dxf-box" style={{ '--bg': `url(${dungeonBgUrl('arena')})` } as Record<string, string>}>
        <div class={`stage duel dx-stage dxf-stage${shake ? ` sh${shake % 2}` : ''}${intro ? ' intro' : ''}`}>
          {actor(0)}
          {actor(1)}
          <div class="floats">
            {fls.map(x => <span key={x.id} class={`fl dx-fl ${x.cls}`} style={{ left: x.x + '%', top: x.y + '%' }}>{x.c}</span>)}
          </div>
          {intro === 2 && <div class="dxf-intro" aria-hidden="true"><b class="l" translate={false}>{who[0].name}</b><i>VS</i><b class="r" translate={false}>{who[1].name}</b></div>}
          {intro === 1 && <div class="dxf-go" role="status">Walcz!</div>}
          {ko && <div class={`dx-ko ${f.win ? 'win' : 'lose'}`} role="status">{koText ?? (f.win ? 'Zwycięstwo!' : 'Porażka')}</div>}
        </div>
        <div class="dxf-skrow">{skills(0)}{skills(1)}</div>
      </div>
      {!done ? (
        <>
          <ul class="dxf-stats4" aria-label="Przebieg walki">
            {cell('obrażenia', fmtShort(S0.dmg[0]), fmtShort(S0.dmg[1]), S0.dmg[0] - S0.dmg[1])}
            {cell('krytyki', S0.crit[0], S0.crit[1], S0.crit[0] - S0.crit[1])}
            {cell('uniki', S0.dodge[0], S0.dodge[1], S0.dodge[0] - S0.dodge[1])}
            {cell('umiejętności', S0.skill[0], S0.skill[1], S0.skill[0] - S0.skill[1])}
          </ul>
          <ul class="dxf-log" aria-live="polite">
            {lines.length ? lines.slice(-3).map(l => <li key={l.id} class={`${l.cls} s${l.side}`}>{l.c}</li>) : <li class="muted">{intro ? 'Wojownicy wchodzą na arenę…' : 'Walka trwa…'}</li>}
          </ul>
        </>
      ) : (
        <div class="dxf-end">
          <div class={`duel-result dx-res ${f.win ? 'win' : 'lose'}`} role="status">
            {outro ?? <span class="dx-sum">{summary}</span>}
            <small>Walka trwała {Math.round(f.ms / 1000)} s · obrażenia {fmtShort(S0.dmg[0])}:{fmtShort(S0.dmg[1])} · krytyki {f.crits[0]}:{f.crits[1]} · umiejętności {f.skills[0]}:{f.skills[1]}</small>
          </div>
          <button class="btn primary big" onClick={onDone}>Dalej</button>
        </div>
      )}
    </div>
  );
  return createPortal(<div class="dxw">{view}</div>, document.body);
}
