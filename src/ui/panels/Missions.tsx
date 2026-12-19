import { useState } from 'preact/hooks';
import { LOGIN_DAYS, MISSIONS, PART_HINT, PART_HINTS, PART_NAME, missionText, type MissionPart } from '../../data';
import type { Game } from '../../engine/game';
import { boxReady, canClaimLogin, dayBoxReward, loginGold, loginItem, missionBar, missionReward, rerollLeft, rerollOptions, weekBoxEpic, weekBoxReward } from '../../engine/missions';
import type { Mission, MissionKind, Reward } from '../../engine/types';
import { fmt, tfmt, untilReset } from '../format';
import { RewardIcons, rewardChips, short } from '../RewardIcons';
import { Px } from '../Px';
import { bossUrl, resUrl, skillUrl, techUrl } from '../../art/render';
import { achCount } from '../../engine/achievements';
import { AchievementsView } from './Achievements';
import { ChestIcon } from './ClanUi';
import { ClaimReveal } from './Track';
import { tap } from '../haptics';

type Tab = 'daily' | 'weekly' | 'login' | 'ach';
type Scope = 'daily' | 'weekly';
const TABS: [Tab, string][] = [['daily', 'Dzienne'], ['weekly', 'Tygodniowe'], ['login', 'Logowanie'], ['ach', 'Osiągnięcia']];

/** Ikona zadania: od razu widać, czego dotyczy. */
const MICON: Record<MissionKind, () => string> = {
  smelt: () => resUrl('kowadlo'), jump: () => resUrl('iskra'), refine: () => techUrl('k_miech'), mix: () => resUrl('blyskawica'),
  bossTry: () => techUrl('w_pogromca'), boss: () => techUrl('w_pogromca'), stage: () => resUrl('moc'),
  dung: () => resUrl('klucz'), dungEv: () => resUrl('swieca'), dungMix: () => resUrl('klucz'),
  arena: () => resUrl('zeton'), arenaWin: () => resUrl('puchar'),
  donate: () => resUrl('moneta'), cboss: () => bossUrl('golem'), dragon: () => resUrl('luska'), war: () => skillUrl('tarcza'), join: () => resUrl('moneta'), clanPts: () => resUrl('moneta'),
  rune: () => resUrl('runa'), scroll: () => resUrl('zwoj'), pet: () => resUrl('lapa'), saddle: () => resUrl('siodlo'), research: () => resUrl('ksiega'), evpts: () => resUrl('trofeum'),
};
const iconOf = (k: MissionKind) => (MICON[k] ?? MICON.smelt)();

/** Nagroda za zadanie: Księga i złoto (małe kafelki). */
function RewardPill({ r }: { r: Reward }) {
  const cs = rewardChips(r).sort((a, b) => Number(a.key === 'gold') - Number(b.key === 'gold'));
  return <span class="mis-rws">{cs.map(c => <span key={c.key} class="mis-rw" title={c.t}><Px src={c.ic!} size={14} /><b>{c.n}</b></span>)}</span>;
}

function MissionRow({ m, reward, hint, swap, onClaim, onGo, onSwap }: {
  m: Mission; reward: Reward; hint: string | null; swap: boolean; onClaim: () => void; onGo?: () => void; onSwap: () => void;
}) {
  const done = m.n >= m.goal;
  const part = (m.part ?? MISSIONS[m.kind]?.part ?? 'kuznia') as MissionPart;
  return (
    <li class={`mis mis2${m.claimed ? ' claimed' : done ? ' done' : ''}${m.nw ? ' is-new' : ''}`} data-mission={m.kind}>
      <span class="mis-ic"><Px src={iconOf(m.kind)} size={26} />{m.claimed && <i class="mis-ok" aria-label="odebrano">✓</i>}</span>
      <div class="mis-main">
        <div class="mis-tag"><span class={`mis-part p-${part}`}>{PART_NAME[part]}</span>{m.nw && <span class="mis-new">Nowość</span>}{!m.claimed && <RewardPill r={reward} />}</div>
        <div class="mis-n">{missionText(m.kind, m.goal)}</div>
        {hint && !m.claimed && <div class="mis-hint">{hint}</div>}
        <div class="mis-bar" aria-label={`${m.n} z ${m.goal}`}><i style={{ width: Math.min(100, (m.n / m.goal) * 100) + '%' }} /><span>{fmt(m.n)} / {fmt(m.goal)}</span></div>
      </div>
      <div class="mis-side">
        <span class="mis-pts" title="punkty aktywności"><b>+{m.pts ?? 0}</b> pkt</span>
        {m.claimed ? <span class="mis-got">Odebrano</span>
          : done ? <button class="btn small primary mis-go" onClick={onClaim}>Odbierz</button>
          : onGo && <button class="btn small mis-idz" onClick={onGo}>Idź</button>}
        {swap && !done && !m.claimed && <button class="mis-swap" onClick={onSwap} aria-label="Wymień zadanie na inne" title="Wymień zadanie (raz dziennie za darmo)">⟳ wymień</button>}
      </div>
    </li>
  );
}

/** Pasek punktów ze skrzyniami: skrzynia świeci, gdy pasek do niej dojdzie; dotknięcie zamkniętej pokazuje nagrodę. */
function PtsBar({ game, scope, onOpen }: { game: Game; scope: Scope; onOpen: (r: Reward, t: string) => void }) {
  const s = game.s;
  const bar = missionBar(s, scope);
  const [peek, setPeek] = useState<number | null>(null);
  const top = bar.at[bar.at.length - 1];
  const scale = scope === 'daily' ? bar.max : top + 100; // tydzień: ostatnia skrzynia nie na samym końcu (do 900 jest zapas)
  const pct = (v: number) => Math.min(100, (v / scale) * 100);
  const rw = (j: number) => (scope === 'daily' ? dayBoxReward(s, j) : weekBoxReward(s, j));
  const tap2 = (j: number) => {
    if (boxReady(s, scope, j)) {
      void tap('medium');
      const x = game.claimBox(scope, j);
      if (x) onOpen(x.reward, scope === 'daily' ? 'Skrzynia dnia otwarta!' : 'Skrzynia tygodnia otwarta!');
      setPeek(null);
    } else setPeek(peek === j ? null : j);
  };
  return (
    <div class={`mbar2 ${scope}`}>
      <div class="mbar2-h">
        <b>{scope === 'daily' ? 'Punkty dnia' : 'Punkty tygodnia'}</b>
        <span class="num"><b>{fmt(bar.pts)}</b> / {fmt(scope === 'daily' ? bar.max : top)}</span>
      </div>
      <div class="mbar2-track">
        <div class="mbar2-rail"><i style={{ width: pct(bar.pts) + '%' }} /></div>
        {bar.at.map((v, j) => {
          const got = bar.opened(j), ready = boxReady(s, scope, j);
          const tier = scope === 'daily' ? j + 1 : j + 2;
          return (
            <button key={j} class={`mbox${ready ? ' ready' : ''}${got ? ' got' : ''}${peek === j ? ' peek' : ''}`} style={{ left: pct(v) + '%' }} onClick={() => tap2(j)}
              aria-label={got ? `Skrzynia przy ${v} pkt: odebrana` : ready ? `Otwórz skrzynię przy ${v} pkt` : `Skrzynia przy ${v} pkt`}>
              <ChestIcon tier={tier} state={got ? 'got' : ready ? 'open' : 'lock'} size={j === bar.at.length - 1 ? 46 : 38} />
              <small class="num">{v}</small>
            </button>
          );
        })}
      </div>
      {peek !== null && (
        <div class="mbox-peek" role="status">
          <span>{bar.opened(peek) ? 'Odebrana' : `Przy ${bar.at[peek]} pkt:`}</span>
          {scope === 'weekly' && weekBoxEpic(s, peek) && <span class="rwi"><span class="rwc rt3"><Px src={resUrl('zwoj')} size={16} /><span><b>Epicka</b> umiejętność</span></span></span>}
          <RewardIcons r={rw(peek)} size={16} />
        </div>
      )}
      <small class="mbar2-sub">{scope === 'daily'
        ? 'Zadania dają punkty, a punkty otwierają skrzynie. Wszystkie skrzynie są przy 80, więc jedno zadanie możesz pominąć.'
        : 'Punkty z zadań dziennych też się liczą. Na wszystkie skrzynie wystarczy 5 dni gry.'}</small>
    </div>
  );
}

function ScopeView({ game, scope, onOpen, onGo }: { game: Game; scope: Scope; onOpen: (r: Reward, t: string) => void; onGo?: (k: MissionKind) => void }) {
  const ms = game.missions();
  const s = game.s;
  const list = ms[scope];
  const swapLeft = scope === 'daily' ? rerollLeft(s, game.ctx.now()) : 0;
  const hintOf = (m: Mission) => {
    const part = (m.part ?? MISSIONS[m.kind]?.part) as MissionPart | undefined;
    return part && (ms.hint?.[part] ?? 0) < PART_HINTS ? PART_HINT[part] : null;
  };
  const claim = (i: number) => { void tap('medium'); game.claimMission(scope, i); };
  return (
    <>
      <PtsBar game={game} scope={scope} onOpen={onOpen} />
      <ul class="mlist">
        {list.map((m, i) => (
          <MissionRow key={m.kind + i} m={m} reward={missionReward(s, scope)} hint={hintOf(m)}
            swap={swapLeft > 0 && rerollOptions(game.ctx, i).length > 0}
            onClaim={() => claim(i)} onGo={onGo ? () => onGo(m.kind) : undefined} onSwap={() => { void tap('light'); game.rerollMission(i); }} />
        ))}
      </ul>
      <p class="sub mreset"><Px src={resUrl('czas')} size={14} /> {scope === 'daily' ? 'Nowe zadania' : 'Nowe zadania tygodniowe'} za {tfmt(untilReset(game.ctx.now(), scope === 'weekly'))}
        {scope === 'daily' && <> · {swapLeft > 0 ? 'wymiana: 1 za darmo' : 'wymiana wykorzystana'}</>}</p>
    </>
  );
}

export function MissionsView({ game, initial, close, onGo }: { game: Game; initial?: Tab; close: () => void; onGo?: (k: MissionKind) => void }) {
  const ms = game.missions();
  const s = game.s;
  const todo = (scope: Scope) => ms[scope].some(m => m.n >= m.goal && !m.claimed) || missionBar(s, scope).at.some((_, j) => boxReady(s, scope, j));
  const dot = (t: Tab) => (t === 'daily' || t === 'weekly' ? todo(t) : t === 'ach' ? achCount(s) > 0 : canClaimLogin(game.ctx));
  // Bez wskazanej zakładki: pierwsza, w której jest coś do odebrania (inaczej „1 do odebrania” w Menu prowadzi w pustkę).
  const [tab, setTab] = useState<Tab>(() => initial ?? TABS.find(([id]) => dot(id))?.[0] ?? 'daily');
  // Otwarta skrzynia albo „Odbierz wszystko”: okno z wyskakującymi kafelkami nagród (jak kalendarz i przepustka).
  const [chest, setChest] = useState<{ r: Reward; t: string } | null>(null);
  const many = (tab === 'daily' || tab === 'weekly') && game.claimable() - (canClaimLogin(game.ctx) ? 1 : 0) - achCount(s) >= 2;
  const all = () => { void tap('medium'); const x = game.claimAllMissions(); if (x.n) setChest({ r: x.reward, t: 'Nagrody odebrane!' }); };
  const go = onGo ? (k: MissionKind) => { void tap('light'); onGo(k); } : undefined;
  return (
    <>
      <div class="eyebrow">Zadania</div>
      <div class="seg seg4" role="tablist">
        {TABS.map(([id, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {n}{dot(id) && <span class="dot" aria-label="do odebrania" />}
          </button>
        ))}
      </div>
      {many && <button class="btn primary mall" onClick={all}>Odbierz wszystko</button>}
      {(tab === 'daily' || tab === 'weekly') && <ScopeView key={tab} game={game} scope={tab} onOpen={(r, t) => setChest({ r, t })} onGo={go} />}
      {tab === 'login' && <LoginView game={game} />}
      {tab === 'ach' && <AchievementsView game={game} />}
      {chest && <ClaimReveal r={chest.r} title={chest.t} onClose={() => setChest(null)} />}
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}

function LoginView({ game }: { game: Game }) {
  // Odbiór jak w przepustce: okno z promieniami i kafelkami nagrody dnia, „Super!” wysyła ją do liczników.
  // 7. dzień ma własne okno (losowanie Zwoju z epicką umiejętnością).
  const [got, setGot] = useState<{ day: number; r: Reward } | null>(null);
  const claim = () => { const r = game.claimLogin(); if (r && !r.skill) setGot({ day: r.idx + 1, r: r.reward }); };
  const s = game.s;
  const can = canClaimLogin(game.ctx);
  const today = s.login.idx;
  return (
    <>
      <div class="lcal-head">
        <b>Kalendarz · dzień {today + 1} z 7</b>
        <small>Opuszczony dzień nie przepada, kalendarz czeka.</small>
      </div>
      <div class="lcal">
        {LOGIN_DAYS.map((d, i) => {
          const state = i < today ? 'got' : i === today ? (can ? 'now' : 'next') : 'soon';
          const r = loginItem(s, i);
          const all = rewardChips(r);
          const gem = all.find(c => c.key === 'gems');
          const chips = all.filter(c => c.key !== 'gems');
          const gold = loginGold(s, i);
          const epic = i === 6 && !chips.length;
          return (
            <div key={i} class={`lday ${state}${i === 6 ? ' big' : ''}`} aria-label={state === 'got' ? `Dzień ${i + 1}, odebrano` : undefined}>
              <span class="lday-n">Dzień {i + 1}</span>
              {state === 'now' && <span class="lday-today">Dziś</span>}
              {state === 'next' && <span class="lday-today soon">Jutro</span>}
              {epic ? (
                <>
                  <span class="lday-ic"><Px src={resUrl('zwoj')} size={40} /></span>
                  <span class="lday-t"><b>{d.n}</b><small>od razu ją losujesz: Epicka albo lepsza</small></span>
                </>
              ) : (
                <>
                  <span class="lday-ic">{chips.map(c => <Px key={c.key} src={c.ic!} size={chips.length > 1 ? 26 : 32} />)}</span>
                  <span class="lday-t">
                    {chips.map(c => <span key={c.key}><b>{c.n}</b> {c.nm}</span>)}
                    {r.uniq && <small>ruda unikalna, jakość IV–V</small>}
                  </span>
                </>
              )}
              <span class="lday-g" title={`${fmt(gold)} złota`}>
                <Px src={resUrl('zloto')} size={16} /><b>{short(gold)}</b>
                {gem && <span class="lday-gem" title={`${gem.n} Klejnotów`}><Px src={resUrl('klejnot')} size={16} /><b>+{gem.n}</b></span>}
              </span>
            </div>
          );
        })}
      </div>
      {got && <ClaimReveal r={got.r} title={`Nagroda ${got.day}. dnia!`} onClose={() => setGot(null)} />}
      <button class="btn primary" data-login-claim disabled={!can} onClick={claim}>{can ? `Odbierz nagrodę dnia ${today + 1}` : 'Następna nagroda jutro'}</button>
    </>
  );
}
