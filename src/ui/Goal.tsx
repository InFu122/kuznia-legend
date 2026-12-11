// Pasek „Cel” nad areną (samouczek, a potem najbliższe zadanie) i wyskakujący czat nad dolnym paskiem.
import { useEffect, useRef, useState } from 'preact/hooks';
import { TUTORIAL, missionText, type TutStep } from '../data';
import type { Game } from '../engine/game';
import { TUT_REWARDS } from '../engine/tutorial';
import type { GameState, Mission } from '../engine/types';
import { getChat, type ChatMsg } from '../save/chat';
import { resUrl } from '../art/render';
import { Px } from './Px';
import { TabIcon } from './icons';
import { fmt } from './format';
import { RewardIcons } from './RewardIcons';

/** Zadanie do pokazania: niedokończone, najbliżej celu (najpierw dzienne). */
function pickMission(ms: Mission[]): Mission | null {
  let best: Mission | null = null, bp = -1;
  for (const m of ms) {
    if (m.claimed || m.n >= m.goal) continue;
    const p = m.n / m.goal;
    if (p > bp) { best = m; bp = p; }
  }
  return best;
}

/** Ikona kroku na karcie Ścieżki kowala. */
const STEP_ICON: Record<string, string> = {
  smelt1: 'kowadlo', equip1: 'moc', smelt3: 'kowadlo', upgrade: 'iskra', stage5: 'swieca', skill: 'zwoj', boss1: 'puchar', dung1: 'klucz',
};
/** Jak długo karta pokazuje „Zrobione” z nagrodą po wykonanym kroku (ms). */
const DONE_MS = 2200;

/**
 * Karta Ścieżki kowala (samouczek): pasek kroków, bieżący krok i jego nagroda. Polecenie jest w dymku przy przycisku,
 * więc karta powtarza je tylko wtedy, gdy dymka nie widać (ukryty albo zasłonięty oknem). Po wykonanym kroku karta
 * na chwilę pokazuje „Zrobione” i zdobytą nagrodę (zamiast komunikatu u góry ekranu).
 */
function TutCard({ s, step, hint, onShow }: { s: GameState; step: TutStep; hint: boolean; onShow: () => void }) {
  const prev = useRef(s.tut);
  const [done, setDone] = useState<{ from: number; to: number } | null>(null);
  useEffect(() => {
    const from = prev.current;
    prev.current = s.tut;
    if (s.tut <= from) return;
    setDone({ from, to: s.tut });
    const id = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(id);
  }, [s.tut]);
  const n = TUTORIAL.length;
  const got = done ? TUTORIAL.slice(done.from, done.to) : [];
  return (
    <button class={`goal tutq${done ? ' done' : ''}`} onClick={onShow}
      aria-label={`Ścieżka kowala, krok ${s.tut + 1} z ${n}: ${step.t}. ${step.d} Pokaż, gdzie nacisnąć`}>
      <span class="tq-top">
        <small>Ścieżka kowala</small>
        <span class="tq-seg" aria-hidden="true">
          {TUTORIAL.map((_, i) => <i key={i} class={i < s.tut ? (done && i >= done.from ? 'ok new' : 'ok') : i === s.tut ? 'now' : ''} />)}
        </span>
        <small class="tq-n">{s.tut + 1}/{n}</small>
      </span>
      {done ? (
        <span class="tq-row" key={`d${done.to}`}>
          <span class="tq-check" aria-hidden="true">✓</span>
          <span class="tq-main"><small>Zrobione</small><b>{got.map(g => g.t).join(' · ')}</b></span>
          <span class="tq-rew got">{got.map(g => <RewardIcons key={g.id} r={TUT_REWARDS[g.id] ?? {}} size={16} />)}</span>
        </span>
      ) : (
        <span class="tq-row" key={`s${s.tut}`}>
          <span class="tq-ic"><Px src={resUrl(STEP_ICON[step.id] ?? 'swieca')} size={26} /></span>
          <span class="tq-main"><b>{step.t}</b>{hint && <span class="tq-d">{step.d}</span>}</span>
          <span class="tq-rew"><small>Nagroda</small><RewardIcons r={TUT_REWARDS[step.id] ?? {}} size={16} /></span>
        </span>
      )}
      {!done && hint && <span class="tq-go">Pokaż</span>}
    </button>
  );
}

export function GoalStrip({ game, step, hint, onShow, onMissions }: {
  game: Game; step: TutStep | null; hint: boolean; onShow: () => void; onMissions: (tab?: 'login') => void;
}) {
  const s = game.s;
  if (step) return <TutCard s={s} step={step} hint={hint} onShow={onShow} />;
  if (!game.unlocked('zadania')) return null;
  const n = game.claimable();
  if (n > 0 || game.canClaimLogin()) {
    const login = n === 0;
    return (
      <button class="goal ready" onClick={() => onMissions(login ? 'login' : undefined)}>
        <Px src={resUrl('trofeum')} size={26} />
        <span class="goal-main"><b>{login ? 'Prezent za logowanie czeka' : `Nagrody do odebrania: ${n}`}</b></span>
        <span class="goal-go">Odbierz</span>
      </button>
    );
  }
  const ms = game.missions();
  const m = pickMission(ms.daily) ?? pickMission(ms.weekly);
  if (!m) return null;
  return (
    <button class="goal" onClick={() => onMissions()} aria-label={`Cel: ${missionText(m.kind, m.goal)}, ${m.n} z ${m.goal}. Otwórz zadania`}>
      <Px src={resUrl('trofeum')} size={26} />
      <span class="goal-main">
        <b>{missionText(m.kind, m.goal)}</b>
        <span class="goal-bar"><i style={{ width: Math.min(100, (m.n / m.goal) * 100) + '%' }} /></span>
      </span>
      <span class="goal-num">{fmt(m.n)}/{fmt(m.goal)}</span>
    </button>
  );
}

/** Jak długo wiadomość wisi nad dolnym paskiem. */
const POP_MS = 6000;
/** Czas na zniknięcie (płynne wygaszenie). */
const POP_OUT_MS = 400;

const msgText = (m: ChatMsg) => (m.k === 'drop' && m.it ? `wykuł(a) ${m.it.name}` : m.t);

/**
 * Wyskakujący czat: gdy ktoś napisze, nad dolnym paskiem na kilka sekund pojawia się jego wiadomość
 * (dotknięcie otwiera czat na tym kanale), potem pasek znika. Nowa wiadomość przedłuża czas.
 * Na stałe czat jest w Menu. Pasek unosi się nad treścią, więc nic na ekranie nie skacze.
 */
export function ChatPop({ game, onOpen }: { game: Game; onOpen: (ch: 'global' | 'clan') => void }) {
  const chat = getChat();
  if (!game.net || !game.unlocked('czat') || !chat?.live || chat.viewing) return null;
  const m = chat.live;
  if (chat.muted.has(m.uid)) return null;
  const age = Date.now() - chat.liveAt;
  if (age > POP_MS + POP_OUT_MS) return null;
  const unread = chat.unreadTotal;
  return (
    <button key={m.id} class={`chatpop${age > POP_MS ? ' out' : ''}`} data-chat onClick={() => onOpen(m.ch)}
      aria-label={`Nowa wiadomość${m.ch === 'clan' ? ' w klanie' : ''} od ${m.n || 'gracza'}: ${msgText(m)}. Otwórz czat`}>
      <TabIcon tab="czat" />
      <span class="cp-t">
        {m.ch === 'clan' && <b class="cl-ch">[Klan]</b>}
        {m.k === 'ann' ? <i>{m.t}</i> : <><b class="cl-n" translate={false}>{m.n}:</b> {msgText(m)}</>}
      </span>
      {unread > 1 && <i class="badge">{unread > 99 ? '99+' : unread}</i>}
    </button>
  );
}
