// Okno „Skąd wziąć złoto?”: z paska złota u góry albo spod przycisku, na który brakuje złota (kuźnia, badania).
// Źródła od tego, co daje złoto od razu, przez to, co gracz może zrobić teraz, do tego, co działa samo albo jest zamknięte.
// „Pokaż” zamyka okno, prowadzi na miejsce i wskazuje przycisk palcem jak samouczek (App.tsx: `guide`).
import { useEffect, useState } from 'preact/hooks';
import { dungeonBgUrl, resUrl, techUrl } from '../art/render';
import { AD_BUFFS } from '../data';
import type { Game } from '../engine/game';
import type { ModalData } from '../engine/types';
import { fmt, tfmt } from './format';
import { goldSources, needText, vaultPerKey, type GoldSrc, type GoldSrcId } from './goldSources';
import { LockIcon } from './icons';
import { Note } from './panels/ClanLife';
import { ChestIcon } from './panels/ClanUi';
import { useAdWatch, useShopAct } from './panels/Shop';
import { Px } from './Px';
import { short } from './short';

const ICON: Partial<Record<GoldSrcId, string>> = {
  kalendarz: 'czas', zadania: 'trofeum', passa: 'reklama', arena: 'puchar', sakwa: 'klejnot', walka: 'moc', offline: 'swieca', sprzedaz: 'kowadlo',
};
const SCENE: Partial<Record<GoldSrcId, string>> = { skarbiec: 'skarbiec', wieza: 'wieza' };

function SrcIcon({ x }: { x: GoldSrc }) {
  const scene = SCENE[x.id];
  if (scene) return <span class="gh-ic scene" style={{ '--bg': `url(${dungeonBgUrl(scene)})` } as Record<string, string>}><Px src={resUrl(x.id === 'skarbiec' ? 'zloto' : 'klucz')} size={26} /></span>;
  if (x.id === 'prezent') return <span class="gh-ic"><ChestIcon tier={2} state={x.state === 'done' ? 'got' : 'open'} size={34} /></span>;
  if (x.id === 'kupiec') return <span class="gh-ic"><Px src={techUrl('e_kupiec')} size={30} /></span>;
  return <span class="gh-ic"><Px src={resUrl(ICON[x.id] ?? 'zloto')} size={28} />{x.id === 'passa' && <em class="gh-x2">×2</em>}</span>;
}

function Row({ x, i, onGuide, tip }: { x: GoldSrc; i: number; onGuide: (id: GoldSrcId) => void; tip?: string }) {
  const off = x.state === 'locked' || x.state === 'done';
  return (
    <li class={`gh-row st-${x.state}`} style={{ '--i': String(i) } as Record<string, string>} data-gold={x.id}>
      <SrcIcon x={x} />
      <div class="gh-main">
        <div class="gh-n">
          <b>{x.n}</b>
          {x.state === 'ready' && <em class="gh-badge ready">do odebrania</em>}
          {x.id === 'skarbiec' && x.state === 'go' && <em class="gh-badge best">najwięcej</em>}
        </div>
        <p>{x.d}</p>
        {x.status && <small class="gh-st">{x.state === 'locked' && <LockIcon />}{x.status}</small>}
        {tip && <small class="gh-tip">{tip}</small>}
      </div>
      <div class="gh-side">
        {x.gold != null ? (
          <span class={`gh-amt${off ? ' off' : ''}`}><span class="gh-amt-v"><Px src={resUrl('zloto')} size={14} /><b>{short(x.gold)}</b></span><small>{x.per}</small></span>
        ) : x.tag ? <span class={`gh-amt gh-tag${off ? ' off' : ''}`}><b>{x.tag}</b></span> : null}
        {x.go && <button class={`btn small${x.state === 'ready' ? ' primary' : ''}`} onClick={() => onGuide(x.id)}>{x.state === 'ready' ? 'Odbierz' : 'Pokaż'}<i aria-hidden="true">›</i></button>}
      </div>
    </li>
  );
}

type GoldWhat = Extract<ModalData, { kind: 'gold' }>['what'];

/** „Skąd wziąć złoto? ›” przy czymś, na co brakuje złota (runy, przekuwanie, cecha przebudzenia, datek). */
export function GoldHowBtn({ game, need, what, cls = '' }: { game: Game; need: number; what: GoldWhat; cls?: string }) {
  return (
    <button class={`gold-how ${cls}`} onClick={() => game.openModal({ kind: 'gold', need, what })}>
      <Px src={resUrl('zloto')} size={16} />Skąd wziąć złoto?<i aria-hidden="true">›</i>
    </button>
  );
}

/**
 * Złota passa na samej górze okna: gracz, któremu brakuje złota, pierwsze co widzi, to jedno dotknięcie do ×2 złota.
 * Reklamę ogląda się tu od razu (jak z ikonki na polu walki), bez przechodzenia do Sklepu.
 */
function AdHero({ game, watch, busy, msg }: { game: Game; watch: () => void; busy: boolean; msg: string }) {
  const B = AD_BUFFS.zloto;
  const used = game.shopNow.ads.zloto ?? 0;
  const until = game.s.buffs.zloto ?? 0;
  const now = game.ctx.now();
  const on = until > now;
  return (
    <section class={`gh-ad${on ? ' on' : ''}`} data-gold="passa">
      <div class="gh-ad-row">
        <span class="gh-ad-ic" aria-hidden="true"><Px src={resUrl('zloto')} size={34} /><em>×{B.mult}</em></span>
        <div class="gh-ad-t">
          <b>{on ? `${B.n} trwa!` : `${B.n}: złoto ×${B.mult}`}</b>
          <p>{on ? `Jeszcze ${tfmt(until - now)}. Kolejna reklama przedłuży ją o godzinę.` : 'Krótka reklama: przez godzinę złoto z walki ×2, także w nagrodach offline.'}</p>
        </div>
      </div>
      <button class="btn primary gh-ad-go" disabled={busy} onClick={watch}>
        <Px src={resUrl('reklama')} size={18} />{on ? 'Przedłuż o godzinę' : 'Obejrzyj reklamę'}<small>dziś {used}/{B.day}</small>
      </button>
      <Note msg={msg} />
    </section>
  );
}

export function GoldHelpView({ game, need, what, close, onGuide }: {
  game: Game; need?: number; what?: string; close: () => void; onGuide: (id: GoldSrcId) => void;
}) {
  const [, force] = useState(0);
  useEffect(() => game.on(e => { if (e.t === 'change') force(x => x + 1); }), []);
  const a = useShopAct(game);
  const ad = useAdWatch();
  if (ad.view) return ad.view;
  const s = game.s;
  const B = AD_BUFFS.zloto;
  const adOn = game.unlocked('sklep') && (game.shopNow.ads.zloto ?? 0) < B.day;
  const okMsg = `${B.n}: ${B.d}!`;
  const watch = () => ad.watch(() => void a.act(() => game.adReward('zloto'), l => l.adReward('zloto'), okMsg));
  const list = goldSources(game);
  // Złota passa, gdy jest dostępna, stoi osobno nad listą (AdHero).
  const now = list.filter(x => (x.state === 'ready' || x.state === 'go') && !(adOn && x.id === 'passa'));
  const auto = list.filter(x => x.state === 'info');
  const later = list.filter(x => x.state === 'done' || x.state === 'locked');
  const miss = need ? Math.max(0, need - s.gold) : 0;
  // Ile brakującego złota dadzą dzisiejsze klucze do Skarbca.
  const keys = game.dungUnlocked('skarbiec') ? game.dungKeys('skarbiec') : 0;
  const share = miss > 0 && keys > 0 ? Math.round((keys * vaultPerKey(game) / miss) * 100) : 0;
  const tip = share >= 100 ? 'Dzisiejsze klucze wystarczą na cały brak!' : share >= 5 ? `Dzisiejsze klucze: ok. ${share}% brakującego złota.` : undefined;
  let i = 0;
  return (
    <>
      <div class="gh-head">
        <span class="gh-coin" aria-hidden="true"><Px src={resUrl('zloto')} size={44} /><i class="gh-spark a" /><i class="gh-spark b" /><i class="gh-spark c" /></span>
        <div class="eyebrow">Złoto</div>
        <div class="h">Skąd wziąć złoto?</div>
        {need ? (
          miss > 0 ? (
            <div class="gh-need">
              <div class="gh-need-t"><span>{needText(what)}</span><b><Px src={resUrl('zloto')} size={16} />{fmt(miss)}</b></div>
              <div class="bar"><i style={{ width: Math.min(100, (s.gold / need) * 100) + '%' }} /></div>
              <small>Masz {fmt(s.gold)} z {fmt(need)}</small>
            </div>
          ) : <div class="gh-need ok"><b>Masz już dość złota!</b></div>
        ) : <p class="sub">Złoto ulepsza kuźnię i opłaca badania. Tak je zdobywasz:</p>}
      </div>
      {adOn && <AdHero game={game} watch={watch} busy={a.busy || ad.loading} msg={ad.msg || (a.msg === okMsg ? '' : a.msg)} />}
      {now.length > 0 && <div class="eyebrow gh-sec">Teraz</div>}
      <ul class="gh-list">{now.map(x => <Row key={x.id} x={x} i={i++} onGuide={onGuide} tip={x.id === 'skarbiec' ? tip : undefined} />)}</ul>
      <div class="eyebrow gh-sec">Działa samo</div>
      <ul class="gh-list">{auto.map(x => <Row key={x.id} x={x} i={i++} onGuide={onGuide} />)}</ul>
      {later.length > 0 && <div class="eyebrow gh-sec">Później</div>}
      <ul class="gh-list later">{later.map(x => <Row key={x.id} x={x} i={i++} onGuide={onGuide} />)}</ul>
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}
