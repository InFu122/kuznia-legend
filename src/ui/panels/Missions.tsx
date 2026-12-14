import { useState } from 'preact/hooks';
import { LOGIN_DAYS, missionText } from '../../data';
import type { Game } from '../../engine/game';
import { canClaimLogin, chestReady, chestReward, loginGold, loginItem, missionReward, weekChestReady, weekChestReward } from '../../engine/missions';
import type { Mission, MissionKind, Reward } from '../../engine/types';
import { fmt, tfmt, untilReset } from '../format';
import { RewardIcons, rewardChips, short } from '../RewardIcons';
import { Px } from '../Px';
import { resUrl, skillUrl, techUrl } from '../../art/render';
import { achCount } from '../../engine/achievements';
import { skillsUnlocked } from '../../engine/companions';
import { AchievementsView } from './Achievements';
import { ChestIcon } from './ClanUi';
import { ClaimReveal } from './Track';
import { tap } from '../haptics';

type Tab = 'daily' | 'weekly' | 'login' | 'ach';
const TABS: [Tab, string][] = [['daily', 'Dzienne'], ['weekly', 'Tygodniowe'], ['login', 'Logowanie'], ['ach', 'Osiągnięcia']];

/** Ikona misji: od razu widać, czego dotyczy. */
const MICON: Record<MissionKind, () => string> = {
  smelt: () => resUrl('kowadlo'), wave: () => resUrl('moc'), boss: () => techUrl('w_pogromca'), jump: () => resUrl('iskra'),
  sell: () => resUrl('zloto'), equip: () => skillUrl('tarcza'), dung: () => resUrl('klucz'), research: () => resUrl('ksiega'), scroll: () => resUrl('zwoj'),
};

/** Nagroda krótko: ikonka i liczba (pełny opis w podpowiedzi). */
/** Nagroda misji: Księgi (główna) i złoto pod spodem. */
function RewardPill({ r }: { r: Reward }) {
  const cs = rewardChips(r).sort((a, b) => Number(a.key === 'gold') - Number(b.key === 'gold'));
  if (!cs.length) return null;
  return <span class="mis-rws">{cs.map(c => <span key={c.key} class="mis-rw" title={c.t}><Px src={c.ic!} size={16} /><b>{c.n}</b></span>)}</span>;
}

function MissionRow({ m, reward, onClaim }: { m: Mission; reward: Reward; onClaim: () => void }) {
  const done = m.n >= m.goal;
  return (
    <li class={`mis${m.claimed ? ' claimed' : done ? ' done' : ''}`}>
      <span class="mis-ic"><Px src={MICON[m.kind]()} size={26} />{m.claimed && <i class="mis-ok" aria-label="odebrano">✓</i>}</span>
      <div class="mis-main">
        <div class="mis-n">{missionText(m.kind, m.goal)}</div>
        <div class="mis-bar" aria-label={`${m.n} z ${m.goal}`}><i style={{ width: Math.min(100, (m.n / m.goal) * 100) + '%' }} /><span>{fmt(m.n)} / {fmt(m.goal)}</span></div>
      </div>
      {m.claimed ? <span class="mis-got">Odebrano</span>
        : done ? <button class="btn small primary mis-go" onClick={onClaim}>Odbierz<RewardPill r={reward} /></button>
        : <RewardPill r={reward} />}
    </li>
  );
}

/** Skrzynia za komplet: odcinki paska to misje (odebrane świecą), skrzynia otwiera się po ostatniej. */
function ChestCard({ title, list, ready, opened, reward, tier, epic, onOpen }: {
  title: string; list: Mission[]; ready: boolean; opened: boolean; reward: Reward; tier: number; epic?: boolean; onOpen: () => void;
}) {
  const got = list.filter(m => m.claimed).length;
  return (
    <div class={`mchest${ready ? ' ready' : ''}${opened ? ' opened' : ''}`}>
      <span class="mchest-ic"><ChestIcon tier={tier} state={opened ? 'got' : 'open'} size={46} /></span>
      <div class="mchest-main">
        <div class="mchest-h"><b>{title}</b><span>{opened ? 'odebrana' : `${got}/${list.length}`}</span></div>
        <div class="mchest-seg" aria-hidden="true">{list.map((m, i) => <i key={i} class={m.claimed ? 'on' : m.n >= m.goal ? 'half' : ''} />)}</div>
        <div class="mchest-rw">
          {epic && <span class="rwi"><span class="rwc rt3"><Px src={resUrl('zwoj')} size={16} /><span><b>Epicka</b> umiejętność</span></span></span>}
          <RewardIcons r={reward} size={16} />
        </div>
      </div>
      {ready && <button class="btn small primary" onClick={onOpen}>Otwórz</button>}
    </div>
  );
}


export function MissionsView({ game, initial, close }: { game: Game; initial?: Tab; close: () => void }) {
  const ms = game.missions();
  const s = game.s;
  const dot = (t: Tab) => {
    const ready = (l: Mission[]) => l.some(m => m.n >= m.goal && !m.claimed);
    return t === 'daily' ? ready(ms.daily) || chestReady(s) : t === 'weekly' ? ready(ms.weekly) || weekChestReady(s) : t === 'ach' ? achCount(s) > 0 : canClaimLogin(game.ctx);
  };
  // Bez wskazanej zakładki: pierwsza, w której jest coś do odebrania (inaczej „1 do odebrania” w Menu prowadzi w pustkę).
  const [tab, setTab] = useState<Tab>(() => initial ?? TABS.find(([id]) => dot(id))?.[0] ?? 'daily');
  // Otwarta skrzynia: okno z wyskakującymi kafelkami nagród (jak kalendarz i przepustka).
  const [chest, setChest] = useState<{ r: Reward; t: string } | null>(null);
  const claim = (t: 'daily' | 'weekly', i: number) => { void tap('medium'); game.claimMission(t, i); };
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
      {tab === 'daily' && (
        <>
          <ChestCard title="Skrzynia za komplet" list={ms.daily} ready={chestReady(s)} opened={ms.chest} reward={chestReward(s)} tier={2} onOpen={() => { const r = game.claimChest(); if (r) setChest({ r, t: 'Skrzynia otwarta!' }); }} />
          <ul class="mlist">
            {ms.daily.map((m, i) => <MissionRow key={m.kind} m={m} reward={missionReward(s, 'daily')} onClaim={() => claim('daily', i)} />)}
          </ul>
          <p class="sub mreset"><Px src={resUrl('czas')} size={14} /> Nowe misje za {tfmt(untilReset(game.ctx.now(), false))}</p>
        </>
      )}
      {tab === 'weekly' && (
        <>
          <ChestCard title="Skrzynia tygodnia" list={ms.weekly} ready={weekChestReady(s)} opened={!!ms.wchest} reward={weekChestReward(s)} tier={4}
            epic={skillsUnlocked(s)} onOpen={() => { const x = game.claimWeekChest(); if (x) setChest({ r: x.reward, t: 'Skrzynia tygodnia otwarta!' }); }} />
          <ul class="mlist">
            {ms.weekly.map((m, i) => <MissionRow key={m.kind} m={m} reward={missionReward(s, 'weekly')} onClaim={() => claim('weekly', i)} />)}
          </ul>
          <p class="sub mreset"><Px src={resUrl('czas')} size={14} /> Nowe misje tygodniowe za {tfmt(untilReset(game.ctx.now(), true))}</p>
        </>
      )}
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
