// Sklep: prezent dnia, reklamy z nagrodą, towary za Klejnoty, wygląd (animowane ramki, style nicku), Przepustka Kowala
// i pakiety Klejnotów.
// Z serwerem każdą akcję wykonuje serwer (Klejnoty w jego portfelu); bez serwera — silnik gry.
// Reklamy: w aplikacji na Androida — prawdziwa reklama z nagrodą (AdMob, ads.ts); w przeglądarce — reklama testowa (odliczanie).
// Pakiety Klejnotów: w aplikacji z Google Play — płatność Google (billing.ts); serwer w trybie testowym — bez płatności.
import { useEffect, useState } from 'preact/hooks';
import { AD, AD_BUFFS, FRAMES, GEM_ITEM_IDS, GEM_PACKS, GEM_SHOP, LOOK_SHOP, NICKS, PASS, passLevelsFor, SKINS, TECH_QUEUE, TECH_SLOT_GEMS, TECH_SLOT_IDS, lookWare, type BuffId, type FrameId, type GemItemId, type LookWare, type NickId, type SkinId } from '../../data';
import { lookOwned, lookWorn } from '../../engine/cosmetics';
import { HeroSprite } from '../Arena';
import { techSlotNext, techSlots } from '../../engine/tech';
import { dungeonBgUrl, resUrl } from '../../art/render';
import type { Game } from '../../engine/game';
import type { Reward } from '../../engine/types';
import { RewardOpen } from '../RewardOpen';
import {
  addReward, adUpInfo, gemItemBlock, gemItemLeft, gemItemOpen, gemItemReward, giftReward, passItemsReward, passLevel, passUnclaimed, packReward, passXp, seasonOf, speedupCost, speedupFree,
} from '../../engine/shop';
import { clanLife } from '../../save/clanlife';
import { flushSave, getLink, type ServerLink, type ShopResp } from '../../save/server';
import { fmt, tfmt } from '../format';
import { Px } from '../Px';
import { gemsText } from '../texts';
import { buffIcon } from '../buffs';
import { Note, errText, useAction } from './ClanLife';
import { Res, RewardIcons, rewardChips } from '../RewardIcons';
import { Avatar } from '../Avatar';
import { Nick } from '../Nick';
import { OfflineNote, isOffline } from '../NetNote';
import { LockIcon } from '../icons';
import { ClaimReveal, RewardCard, Track, TrackHead, rewardTier, type CardState } from './Track';
import { adsNative, showRewarded } from '../ads';
import { PlayError, billingNative, buyPack, recoverPurchases, storePrices } from '../billing';
import { OddsTable, type OddsWhat } from '../Odds';
import { legalUrl } from '../pages';
import { dec } from '../../i18n/core';
import { OfferCards } from '../Offer';
import { buzz, tap } from '../haptics';
import { BuyAsk } from '../BuyAsk';
import { play } from '../sound';

export type ShopTab = 'sklep' | 'wyglad' | 'przepustka' | 'klejnoty';
const TABS: [ShopTab, string][] = [['sklep', 'Sklep'], ['wyglad', 'Wygląd'], ['przepustka', 'Przepustka'], ['klejnoty', 'Klejnoty']];

const GemIco = ({ size = 16 }: { size?: number }) => <Px src={resUrl('klejnot')} size={size} />;
const decN = (v: number) => dec(String(v));
const ITEM_ICON: Record<GemItemId, string> = { zloto: 'zloto', kamienie: 'kamien', siodlo: 'siodlo', jajo: 'jajo2', klucze: 'klucz' };

/** Odpowiedź serwera sklepu: stan do gry, nagrody z kolejki, odnowienie kluczy. */
function applyResp(game: Game, r: ShopResp, quiet?: (why: string) => boolean): void {
  game.applyShop(r);
  clanLife.rewards(game, r.rewards, quiet);
  if (r.keys) game.refillKeys();
}

/** Akcja sklepu: bez serwera — silnik gry, z serwerem — RPC. Zwraca komunikat dla gracza. */
export function useShopAct(game: Game) {
  const a = useAction();
  /** `quiet` — nagrody bez dymków (np. prezent dnia, który pokazuje własne okno). */
  const run = (local: () => boolean, remote: (l: ServerLink) => Promise<ShopResp>, done: string, fail = 'Nie udało się.', quiet?: (why: string) => boolean) => a.run(async () => {
    if (!game.net) return local() ? done : fail;
    const l = getLink();
    if (!l?.online) return 'Sklep działa po połączeniu z serwerem.';
    applyResp(game, await remote(l), quiet);
    return done;
  });
  return { ...a, act: run };
}

/** Czy w sklepie coś czeka (kropka na przycisku): prezent dnia albo nagrody przepustki. */
export function shopTodo(game: Game): boolean {
  const s = game.s;
  const sh = game.shopNow;
  const pass = s.pass ? passUnclaimed(s.pass, s) : null;
  return sh.gift !== sh.day || !!(pass && (pass.free || pass.prem));
}

/* ---------- reklama testowa ---------- */

export function TestAd({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => {
      const x = Date.now() - t0;
      setT(x);
      if (x >= AD.TEST_AD_MS) { clearInterval(id); onDone(); }
    }, 100);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((AD.TEST_AD_MS - t) / 1000));
  return (
    <div class="testad" role="status">
      <Px src={resUrl('reklama')} size={48} />
      <b>Reklama testowa</b>
      <p class="sub">W aplikacji z Google Play będzie tu krótka reklama. Nagroda za {left} s.</p>
      <div class="bar"><i style={{ width: Math.min(100, (t / AD.TEST_AD_MS) * 100) + '%' }} /></div>
      <button class="linkbtn" onClick={onCancel}>Przerwij (bez nagrody)</button>
    </div>
  );
}

/**
 * Oglądanie reklamy z nagrodą: w aplikacji — prawdziwa reklama (AdMob), gdzie indziej — reklama testowa.
 * `view` — ekran reklamy testowej do pokazania zamiast okna (null, gdy nie trwa).
 */
export function useAdWatch() {
  const [test, setTest] = useState<(() => void) | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const watch = (reward: () => void) => {
    setMsg('');
    if (!adsNative()) { setTest(() => reward); return; }
    if (loading) return;
    setLoading(true);
    void showRewarded().then(r => {
      setLoading(false);
      if (r === 'ok') reward();
      else if (r === 'cancel') setMsg('Reklama przerwana. Nagroda tylko za obejrzenie do końca.');
      else setMsg('Reklama nie jest teraz dostępna, spróbuj za chwilę.');
    });
  };
  const view = test ? <TestAd onDone={() => { setTest(null); test(); }} onCancel={() => setTest(null)} /> : null;
  return { watch, view, loading, msg };
}

/* ---------- okno ikonki reklamy z pola walki ---------- */

export function AdOfferView({ game, what, close }: { game: Game; what: BuffId | 'gems'; close: () => void }) {
  const a = useShopAct(game);
  const ad = useAdWatch();
  const gems = what === 'gems';
  const B = gems ? null : AD_BUFFS[what];
  const max = gems ? AD.GEMS_DAY : B!.day;
  const used = game.shopNow.ads[what] ?? 0;
  const until = gems ? 0 : game.s.buffs[what] ?? 0;
  const now = game.ctx.now();
  const reward = () => {
    if (!gems) game.dismissAdOffer();
    void a.act(() => game.adReward(what), l => l.adReward(what), gems ? `+${gemsText(AD.GEMS)}!` : `${B!.n}: ${B!.d}!`).then(() => setTimeout(close, 900));
  };
  if (ad.view) return ad.view;
  return (
    <>
      <div class="eyebrow">Nagroda za reklamę</div>
      <div class="adhero">
        {gems
          ? <span class="adoffer big" aria-hidden="true"><GemIco size={40} /><b>+{AD.GEMS}</b></span>
          : <span class="adoffer big" aria-hidden="true"><Px src={buffIcon(game, what)} size={40} /><b>×{B!.mult}</b></span>}
        <div>
          <div class="h">{gems ? gemsText(AD.GEMS) : B!.n}</div>
          <p class="sub">{gems ? `Obejrzyj reklamę do końca, a Klejnoty od razu trafią do skarbca.` : `${B!.d}. Działa też w nagrodach za nieobecność.`}</p>
        </div>
      </div>
      {until > now && <p class="sub">Już trwa jeszcze {tfmt(until - now)}, kolejna reklama przedłuży je o godzinę (najwyżej do 3 h naprzód).</p>}
      <p class="tech-cost">Dziś: {used}/{max}</p>
      <Note msg={a.msg || ad.msg} />
      <button class="btn primary" disabled={a.busy || ad.loading || used >= max} onClick={() => ad.watch(reward)}>
        {used >= max ? 'Na dziś koniec' : ad.loading ? 'Wczytywanie reklamy…' : 'Obejrzyj reklamę'}
      </button>
      <button class="btn" onClick={() => { if (!gems) game.dismissAdOffer(); close(); }}>Nie teraz</button>
    </>
  );
}

/* ---------- przyspieszenie (kuźnia, badania) ---------- */

export function SpeedupButton({ game, what, onShop }: { game: Game; what: 'forge' | 'tech'; onShop?: () => void }) {
  const a = useShopAct(game);
  const [sure, setSure] = useState(false);
  const cost = speedupCost(game.s, what);
  if (!cost) return null;
  const free = speedupFree(game.s, what); // pierwsze przyspieszenie (samouczek): bez Klejnotów i bez „Na pewno?”
  const lack = !free && game.s.gems < cost;
  const shop = game.unlocked('sklep'); // przed 3. poziomem kuźni Sklepu jeszcze nie ma, więc nie ma dokąd odesłać
  const go = () => {
    if (lack) { if (shop) (onShop ?? (() => game.openModal({ kind: 'shop', tab: 'klejnoty' })))(); return; }
    if (!free && !sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; }
    setSure(false);
    // Najpierw zapis: serwer liczy cenę i czas z zapisanego stanu, więc musi znać to samo ulepszenie co gra.
    const key = what === 'forge' ? game.s.forge.up : game.s.tech.cur?.id;
    void a.act(() => game.speedup(what), async l => { await flushSave(); return l.speedup(what, key); }, what === 'forge' ? 'Ulepszenie kuźni gotowe!' : 'Badanie gotowe!');
  };
  return (
    <div class={`speedup gems${free ? ' free' : ''}`}>
      <button class={`btn small${sure || free ? ' primary' : ''}`} disabled={a.busy || (lack && !shop)} onClick={go}>
        {free ? <>Dokończ teraz · <s><GemIco size={14} /> {fmt(cost)}</s> za darmo</>
          : lack ? <>Potrzeba <GemIco size={14} /> {fmt(cost)}{shop ? ' · kup Klejnoty' : ''}</>
          : sure ? <>Na pewno? <GemIco size={14} /> {fmt(cost)}</> : <>Dokończ teraz · <GemIco size={14} /> {fmt(cost)}</>}
      </button>
      <Note msg={a.msg} />
    </div>
  );
}

/** Zamknięte miejsce w kolejce badań: kolejne do kupienia otwiera okno zakupu, dalsze tylko pokazują cenę. */
export function TechSlotButton({ game, i }: { game: Game; i: number }) {
  const next = techSlotNext(game.s);
  const cost = TECH_SLOT_GEMS[i];
  const mine = !!next && TECH_SLOT_IDS[i] === next.id;
  return (
    <button class={`ak-qs lock${mine ? '' : ' off'}`} disabled={!mine} onClick={() => game.openModal({ kind: 'techSlot' })}
      aria-label={mine ? `Kup miejsce w kolejce za ${cost} Klejnotów` : `Miejsce w kolejce za ${cost} Klejnotów, najpierw poprzednie`}>
      <LockIcon /><GemIco size={14} />{fmt(cost)}
    </button>
  );
}

/** Okno zakupu miejsca w kolejce badań: co daje, cena, stan Klejnotów; za mało Klejnotów — przejście do sklepu. */
export function TechSlotView({ game, close }: { game: Game; close: () => void }) {
  const a = useShopAct(game);
  const s = game.s;
  const next = techSlotNext(s);
  const have = techSlots(s);
  if (!next) return <><div class="h">Kolejka badań</div><p class="sub">Wszystkie miejsca w kolejce są już kupione.</p><div class="result-actions"><button class="btn primary" onClick={close}>Zamknij</button></div></>;
  const lack = s.gems < next.gems;
  const buy = () => void a.act(() => game.buyTechSlot(), l => l.techSlot(), '').then(() => {
    if (techSlots(game.s) <= have) return;
    if (game.net) game.notice('Nowe miejsce w kolejce badań!'); // bez serwera komunikat daje już sam zakup
    close();
  });
  return (
    <div class="tslot">
      <div class="tslot-art" aria-hidden="true">
        <span class="tslot-slot">+</span>
        <span class="tslot-n">{have} → {have + 1}</span>
      </div>
      <div class="eyebrow">Akademia Kowalska</div>
      <div class="h">Nowe miejsce w kolejce</div>
      <p class="sub">Badanie z kolejki rusza samo, gdy skończy się poprzednie, także gdy nie grasz. Więcej miejsc to rzadsze zaglądanie do Akademii.</p>
      <OfflineNote what="Zakup za Klejnoty zadziała, gdy gra się połączy." />
      <ul class="tslot-list">
        <li>Miejsca w kolejce: <b>{have} → {have + 1}</b> z {TECH_QUEUE}</li>
        <li>Zakup na zawsze, dla tego konta</li>
        {next.id === TECH_SLOT_IDS[1] && <li>Ostatnie miejsce kosztuje potem <GemIco size={14} /> {fmt(TECH_SLOT_GEMS[2])}</li>}
      </ul>
      <p class="tslot-have">Masz <GemIco size={16} /> {fmt(s.gems)}</p>
      <Note msg={a.msg} />
      <div class="result-actions">
        <button class="btn" onClick={close}>Anuluj</button>
        {lack
          ? <button class="btn primary" onClick={() => { close(); game.openModal({ kind: 'shop', tab: 'klejnoty' }); }}>Kup Klejnoty</button>
          : <button class="btn primary" disabled={a.busy} onClick={buy}>Kup za <GemIco size={16} /> {fmt(next.gems)}</button>}
      </div>
    </div>
  );
}

/**
 * Przyspieszenie reklamą: raz na jedno ulepszenie kuźni i raz na jedno badanie, −10% pełnego czasu (co najmniej 5 min).
 * Po użyciu zostaje cicha informacja, żeby było wiadomo, czemu przycisku już nie ma.
 */
export function AdUpButton({ game, what }: { game: Game; what: 'forge' | 'tech' }) {
  const a = useShopAct(game);
  const ad = useAdWatch();
  const i = adUpInfo(game.s, what);
  if (!i) return null;
  if (i.used) return <p class="adup-used"><Px src={resUrl('reklama')} size={14} /> Przyspieszone reklamą, raz na {what === 'forge' ? 'ulepszenie' : 'badanie'}</p>;
  if (ad.view) return <div class="speedup">{ad.view}</div>;
  const key = i.key;
  const go = () => ad.watch(() => {
    void a.act(() => game.adUp(what), async l => { await flushSave(); return l.adUp(what, key); }, `Skrócono o ${tfmt(i.cut)}.`);
  });
  return (
    <div class="speedup adup">
      <button class="btn small" disabled={a.busy || ad.loading} onClick={go}>
        <Px src={resUrl('reklama')} size={16} /> {ad.loading ? 'Wczytywanie reklamy…' : <>Obejrzyj reklamę · −{tfmt(i.cut)}</>}
      </button>
      <Note msg={a.msg || ad.msg} />
    </div>
  );
}

/* ---------- okno sklepu ---------- */

/**
 * Powrót do sklepu po oknie nad nim (potwierdzenie zakupu wyglądu): sklep otwiera się na tej samej zakładce
 * i z tym samym przymierzanym towarem. Zużywa go zakładka Wygląd.
 */
let resume: { tab: ShopTab; pick?: string } | null = null;

export function ShopView({ game, initial, close }: { game: Game; initial?: ShopTab; close: () => void }) {
  const [tab, setTab] = useState<ShopTab>(resume?.tab ?? initial ?? 'sklep');
  const [, force] = useState(0);
  useEffect(() => {
    // Z serwerem: świeży stan sklepu przy otwarciu.
    const l = getLink();
    if (game.net && l?.online) l.shopState().then(r => { applyResp(game, r); force(x => x + 1); }).catch(() => {});
    return game.on(e => { if (e.t === 'change') force(x => x + 1); });
  }, []);
  const s = game.s;
  const sh = game.shopNow;
  const dots: Partial<Record<ShopTab, boolean>> = {
    sklep: sh.gift !== sh.day,
    przepustka: !!(s.pass && (passUnclaimed(s.pass, s).free || passUnclaimed(s.pass, s).prem)),
  };
  return (
    <>
      <div class="row">
        <div class="eyebrow">Sklep</div>
        <span class="gembal"><GemIco size={18} /><b>{fmt(s.gems)}</b></span>
      </div>
      <div class="seg shoptabs" role="tablist">
        {TABS.map(([id, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {n}{dots[id] && <span class="dot" aria-label="coś czeka" />}
          </button>
        ))}
      </div>
      <OfflineNote what="Zakupy, prezent dnia i nagrody przepustki wrócą, gdy gra się połączy." />
      {(tab === 'sklep' || tab === 'klejnoty') && <ShopHero game={game} tab={tab} />}
      {(tab === 'sklep' || tab === 'klejnoty') && <OfferCards game={game} onOpen={id => game.ctx.emit({ t: 'modal', m: { kind: 'offer', id, top: true } })} />}
      {tab === 'sklep' && <ShopTabView game={game} goGems={() => setTab('klejnoty')} />}
      {tab === 'wyglad' && <LookTabView game={game} goGems={() => setTab('klejnoty')} />}
      {tab === 'przepustka' && <PassTabView game={game} goGems={() => setTab('klejnoty')} />}
      {tab === 'klejnoty' && <GemsTabView game={game} />}
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}

/**
 * Nagłówek zakładki Sklep albo Klejnoty: scena w pixel arcie (kram kupca / kryształowa grota) z tytułem.
 * Tylko wygląd — tak jak scena sezonu na zakładce Przepustka.
 */
function ShopHero({ game, tab }: { game: Game; tab: 'sklep' | 'klejnoty' }) {
  const sh = game.shopNow;
  const reset = Date.parse(sh.day + 'T00:00:00Z') + 86400000 - game.ctx.now();
  const gems = tab === 'klejnoty';
  return (
    <section class={`shop-hero${gems ? ' gems' : ''}`} style={{ '--bg': `url(${dungeonBgUrl(gems ? 'skarbiec_kl' : 'kram')})` } as Record<string, string>}>
      <span class="eyebrow">{gems ? 'Klejnoty' : <>Sklep · nowy towar za {tfmt(reset)}</>}</span>
      <div class="psh-title">{gems ? 'Kryształowa Grota' : 'Kram Kupca'}</div>
      <small>{gems ? <>Masz <GemIco size={14} /> <b>{fmt(game.s.gems)}</b></> : 'Prezent dnia i towary za Klejnoty'}</small>
    </section>
  );
}

/** Przedmioty z losową zawartością — przy nich przycisk „Szanse”. */
const RANDOM: OddsWhat[] = ['zwoj', 'siodlo', 'jajo'];

function ShopTabView({ game, goGems }: { game: Game; goGems: () => void }) {
  const a = useShopAct(game);
  const ad = useAdWatch();
  /** Otwarta tabela szans (losowe przedmioty — Google Play wymaga ich pokazania przed zakupem). */
  const [odds, setOdds] = useState<OddsWhat | null>(null);
  /** Towar za Klejnoty czekający na potwierdzenie. */
  const [ask, setAsk] = useState<GemItemId | null>(null);
  const s = game.s;
  const sh = game.shopNow;
  const now = game.ctx.now();
  const giftDone = sh.gift === sh.day;
  /** Otwarty prezent dnia (okno z nagrodami). */
  const [opened, setOpened] = useState<Reward | null>(null);
  const claimGift = async () => {
    const r = giftReward(s);
    await a.act(() => !!game.claimGift(), l => l.shopGift(), '', 'Nie udało się.', () => true);
    if (game.shopNow.gift === game.shopNow.day) setOpened(r);
  };
  const msUntilReset = Date.parse(sh.day + 'T00:00:00Z') + 86400000 - now;
  if (ad.view) return ad.view;
  const watch = (k: BuffId | 'gems') => ad.watch(() => {
    void a.act(() => game.adReward(k), l => l.adReward(k), k === 'gems' ? `+${gemsText(AD.GEMS)}!` : `${AD_BUFFS[k].n}: ${AD_BUFFS[k].d}!`);
  });
  const adRow = (k: BuffId | 'gems') => {
    const max = k === 'gems' ? AD.GEMS_DAY : AD_BUFFS[k].day;
    const used = sh.ads[k] ?? 0;
    const until = k === 'gems' ? 0 : s.buffs[k] ?? 0;
    return (
      <li key={k} data-ad={k}>
        <span class="adoffer small" aria-hidden="true">{k === 'gems' ? <GemIco size={22} /> : <><Px src={buffIcon(game, k)} size={22} /><b>×{AD_BUFFS[k].mult}</b></>}</span>
        <div class="cmain">
          <div class="cname">{k === 'gems' ? <Res r={{ gems: AD.GEMS }} /> : AD_BUFFS[k].n}</div>
          <div class="tech-cost">{k === 'gems' ? (AD.GEMS_DAY === 1 ? 'raz dziennie' : `${AD.GEMS_DAY} razy dziennie`) : AD_BUFFS[k].d}{until > now ? ` · trwa jeszcze ${tfmt(until - now)}` : ''} · dziś {used}/{max}</div>
        </div>
        <button class="btn small" disabled={a.busy || ad.loading || used >= max} onClick={() => watch(k)}><Px src={resUrl('reklama')} size={16} /> {ad.loading ? '…' : 'Obejrzyj'}</button>
      </li>
    );
  };
  return (
    <>
      <section class={`chest${giftDone ? '' : ' ready'}`}>
        <div>
          <b>Prezent dnia</b>
          <div class="sub"><RewardIcons r={giftReward(s)} size={16} /></div>
        </div>
        {giftDone ? <span class="tech-busy">za {tfmt(msUntilReset)}</span>
          : <button class="btn small primary" disabled={a.busy} onClick={() => void claimGift()}>Odbierz</button>}
      </section>
      {opened && <RewardOpen box="gift" title="Prezent dnia" sub="Następny jutro, zaglądaj codziennie" r={opened} onDone={() => setOpened(null)} />}
      <div class="eyebrow" style={{ marginTop: '6px' }}>Nagrody za reklamy</div>
      <ul class="clist shoplist">{(['ruda', 'zloto', 'gems'] as const).map(adRow)}</ul>
      <Note msg={ad.msg} />
      <div class="eyebrow" style={{ marginTop: '6px' }}>Za Klejnoty</div>
      <ul class="gemgrid">
        {GEM_ITEM_IDS.filter(id => gemItemOpen(s, id)).map(id => {
          const it = GEM_SHOP[id];
          const block = gemItemBlock(s, sh, id, s.gems);
          const left = gemItemLeft(sh, id);
          const r = gemItemReward(s, id);
          const rnd = RANDOM.includes(id as OddsWhat) ? (id as OddsWhat) : null;
          return (
            <li key={id} class={left <= 0 ? 'out' : ''} data-gem={id}>
              <Px src={resUrl(ITEM_ICON[id])} size={28} />
              <b>{it.n}</b>
              <small>{id === 'klucze' ? it.d : <RewardIcons r={r} size={14} />}</small>
              {rnd && <button class={`linkbtn odds-btn${odds === rnd ? ' on' : ''}`} aria-expanded={odds === rnd} onClick={() => setOdds(odds === rnd ? null : rnd)}>Szanse</button>}
              <small class="muted">{left > 0 ? `zostało dziś: ${left}` : 'na dziś wyprzedane'}</small>
              <button class="btn small primary" disabled={a.busy || (!!block && block !== 'za mało Klejnotów')}
                onClick={() => (block === 'za mało Klejnotów' ? goGems() : setAsk(id))}>
                <GemIco size={14} /> {it.cost}
              </button>
            </li>
          );
        })}
      </ul>
      {odds && <OddsTable what={odds} />}
      <Note msg={a.msg} />
      {ask && (() => {
        const it = GEM_SHOP[ask];
        const rnd = RANDOM.includes(ask as OddsWhat) ? (ask as OddsWhat) : null;
        return (
          <BuyAsk icon={resUrl(ITEM_ICON[ask])} glow="#c77dff" eyebrow="Sklep · Za Klejnoty" title={it.n} desc={it.d}
            gets={ask === 'klucze' ? undefined : gemItemReward(s, ask)} extra={rnd ? <OddsTable what={rnd} /> : undefined}
            list={[`Dziś zostało: ${gemItemLeft(sh, ask)} z ${it.day}`, 'Limity odnawiają się o północy czasu UTC']}
            pay={{ ic: n => <GemIco size={n} />, have: s.gems, cost: it.cost }}
            onNo={() => setAsk(null)}
            onYes={() => { setAsk(null); void a.act(() => game.buyGemItem(ask), l => l.shopBuy(ask), `Kupiono: ${it.n}.`).then(() => void tap('success')); }} />
        );
      })()}
      {(s.forge.up > 0 || s.tech.cur) && (
        <>
          <div class="eyebrow" style={{ marginTop: '6px' }}>Przyspieszenia</div>
          {s.forge.up > 0 && <div class="row"><span class="sub">Ulepszenie kuźni do poziomu {s.forge.up} · {tfmt(s.forge.left)}</span><SpeedupButton game={game} what="forge" onShop={goGems} /></div>}
          {s.tech.cur && <div class="row"><span class="sub">Badanie · {tfmt(s.tech.cur.left)}</span><SpeedupButton game={game} what="tech" onShop={goGems} /></div>}
          <p class="sub">Kuźnia i badania: 1 Klejnot za każdą minutę, która została.</p>
        </>
      )}
      <p class="sub">Limity odnawiają się o północy czasu UTC.</p>
    </>
  );
}

/* ---------- wygląd: animowane ramki i style nicku ---------- */

/**
 * Zakładka Wygląd: przymierzalnia (awatar i nick tak, jak zobaczą je inni) i towary za Klejnoty. Dotknięcie towaru
 * go przymierza, zakup jest drugim krokiem (przycisk pod przymierzalnią) — bez przypadkowych wydatków.
 */
function LookTabView({ game, goGems }: { game: Game; goGems: () => void }) {
  const a = useShopAct(game);
  const s = game.s;
  const l = s.look;
  const [pick, setPick] = useState<string | null>(() => {
    const back = resume?.pick;
    resume = null;
    return back ?? LOOK_SHOP.find(w => !lookOwned(s, w))?.key ?? null;
  });
  const w = pick ? lookWare(pick) : undefined;
  const frame = w?.kind === 'frame' ? w.id : l.frame;
  const nick = w?.kind === 'nick' ? w.id : l.nick;
  const name = s.name || 'Kowal';
  const wear = (x: LookWare) => game.wearLook(x);
  const worn = (x: LookWare) => lookWorn(s, x);
  const title = lookTitle;
  const buy = (x: LookWare) => {
    if (s.gems < x.gems) { goGems(); return; }
    resume = { tab: 'wyglad', pick: x.key };
    game.openModal({ kind: 'lookBuy', key: x.key });
  };
  // Dotknięcie: towar, którego nie masz, od razu otwiera okno zakupu (z podglądem na twoim bohaterze),
  // a twój od razu go zakłada. Bez przewijania do przymierzalni na górze.
  const tapLook = (x: LookWare) => {
    setPick(x.key);
    if (lookOwned(s, x)) { if (!worn(x)) { wear(x); void tap('light'); } return; }
    resume = { tab: 'wyglad', pick: x.key };
    game.openModal({ kind: 'lookBuy', key: x.key });
  };
  const card = (x: LookWare) => {
    const have = lookOwned(s, x);
    return (
      <li key={x.key} class={`${pick === x.key ? 'pick' : ''}${worn(x) ? ' on' : ''}`}>
        <button onClick={() => tapLook(x)} aria-pressed={pick === x.key}>
          {x.kind === 'cape' ? <span class="lk-hero sm"><HeroSprite eq={{}} skin={x.id} /></span>
            : x.kind === 'frame' ? <Avatar skin={l.skin} frame={x.id} size={46} /> : <Nick name={name} ns={x.id} class="lk-nick" />}
          <b>{title(x)}</b>
          <small>{worn(x) ? 'założone' : have ? 'masz' : <><GemIco size={12} /> {fmt(x.gems)}</>}</small>
        </button>
      </li>
    );
  };
  return (
    <>
      <section class="lk-stage">
        <div class="lk-show">
          {w?.kind === 'cape' ? <span class="lk-hero big"><HeroSprite eq={s.eq} skin={w.id} /></span> : <Avatar skin={l.skin} frame={frame} size={72} />}
          <Nick name={name} ns={nick} class="lk-name" />
        </div>
        {w ? (
          <div class="lk-pick">
            <b>{title(w)}</b>
            <small>{lookDesc(w)}</small>
            {lookOwned(s, w)
              ? <button class="btn small" disabled={worn(w)} onClick={() => wear(w)}>{worn(w) ? 'Założone' : 'Załóż'}</button>
              : <button class="btn small primary" disabled={a.busy} onClick={() => buy(w)}>{s.gems < w.gems ? <>Brakuje <GemIco size={14} /> {fmt(w.gems - s.gems)}</> : <>Kup za <GemIco size={14} /> {fmt(w.gems)}</>}</button>}
          </div>
        ) : <p class="sub lk-pick">Tak widzą cię inni gracze. Dotknij peleryny, ramki albo stylu, żeby przymierzyć.</p>}
      </section>
      <Note msg={a.msg} />
      <div class="eyebrow" style={{ marginTop: '6px' }}>Peleryny</div>
      <ul class="lookgrid lk-shop capes">{LOOK_SHOP.filter(x => x.kind === 'cape').map(card)}</ul>
      <div class="eyebrow" style={{ marginTop: '6px' }}>Animowane ramki</div>
      <ul class="lookgrid lk-shop">{LOOK_SHOP.filter(x => x.kind === 'frame').map(card)}</ul>
      <div class="eyebrow" style={{ marginTop: '6px' }}>Style nicku</div>
      <ul class="lookgrid lk-shop nicks">{LOOK_SHOP.filter(x => x.kind === 'nick').map(card)}</ul>
      <p class="sub">Tylko wygląd, bez wpływu na statystyki. Zakup jest na zawsze. Pelerynę widać w walce, na arenie i w profilu, a ramkę i styl nicku w rankingach, na arenie, w klanie i na czacie. Zmienisz je też w oknie Wygląd (dotknij awatara w panelu Bohatera).</p>
    </>
  );
}

/** Kolor blasku towaru (efekt zakupu, okno potwierdzenia). */
const NICK_GLOW: Record<string, string> = { zloty: '#ffd25a', zar: '#ff8a2a', szron: '#7ad8ff', zorza: '#c88aff', runiczny: '#7ae8ff', krolewski: '#ffd25a' };
const CAPE_GLOW: Record<string, string> = { krolewski: '#e8506a', gwiezdny: '#9aa8ff', lodowy: '#9ae0ff', zorza: '#5ae0c8', ognisty: '#ff8a2a', upiorny: '#b070ff' };
const lookGlow = (w: LookWare) => (w.kind === 'frame' ? FRAMES[w.id as FrameId].glow : w.kind === 'cape' ? CAPE_GLOW[w.id] : NICK_GLOW[w.id]) ?? '#f2c14e';
const lookTitle = (w: LookWare) => (w.kind === 'cape' ? SKINS[w.id as SkinId].n : w.kind === 'frame' ? FRAMES[w.id as FrameId].n : NICKS[w.id as NickId].n);
const lookDesc = (w: LookWare) => (w.kind === 'cape' ? `Peleryna: ${SKINS[w.id as SkinId].d}` : w.kind === 'frame' ? 'Animowana ramka awatara' : NICKS[w.id as NickId].d);

/**
 * Okno zakupu ramki albo stylu nicku (jak zakup miejsca w kolejce badań): podgląd na awatarze gracza, co daje, cena
 * i stan Klejnotów przed i po. Po zakupie w tym samym oknie efekt: wybuch blasku, iskry, nowy wygląd już założony.
 */
export function LookBuyView({ game, wkey, close }: { game: Game; wkey: string; close: () => void }) {
  const a = useShopAct(game);
  const [got, setGot] = useState(false);
  const w = lookWare(wkey);
  const s = game.s;
  if (!w) return <><p class="sub">Nie ma takiego towaru.</p><div class="result-actions"><button class="btn primary" onClick={close}>Zamknij</button></div></>;
  const frame = w.kind === 'frame';
  const cape = w.kind === 'cape';
  const n = lookTitle(w);
  const name = s.name || 'Kowal';
  const glow = lookGlow(w);
  // Podgląd na graczu: peleryna na bohaterze w jego ekwipunku, ramka na awatarze, styl na nicku.
  const show = (size: number) => (
    <>
      {cape ? <span class="lk-hero" style={{ width: size * 1.3 + 'px', height: size * 1.3 + 'px' }}><HeroSprite eq={s.eq} skin={w.id} /></span>
        : <Avatar skin={s.look.skin} frame={frame ? w.id : s.look.frame} size={size} />}
      <Nick name={name} ns={w.kind === 'nick' ? w.id : s.look.nick} class="lkb-name" />
    </>
  );
  if (got) {
    return (
      <div class="dec draw revealed r6 lk-got" style={{ '--rc': glow } as Record<string, string>}>
        <div class="eyebrow">{cape ? 'Nowa peleryna!' : frame ? 'Nowa ramka!' : 'Nowy styl nicku!'}</div>
        <div class="dec-drop lk-drop" aria-hidden="true">
          <span class="dec-burst" />
          <span class="lk-glow" />
          {Array.from({ length: 18 }, (_, i) => <i key={i} class="lk-spark" style={{ '--i': i, '--a': `${i * 20 + (i % 2) * 9}deg` } as Record<string, string | number>} />)}
          {Array.from({ length: 10 }, (_, i) => <i key={'t' + i} class="lk-mote" style={{ '--i': i } as Record<string, number>} />)}
          <div class={`lk-pop${w.kind === 'nick' ? ' nick' : ''}`}>{show(w.kind === 'nick' ? 72 : cape ? 110 : 104)}</div>
        </div>
        <div class="dec-title">
          <div class="dec-name">{n}</div>
          <p class="sub lk-got-t">{cape ? 'Założona! Peleryna powiewa w każdej walce, a inni widzą ją na arenie i w twoim profilu.' : 'Założone! Tak widzą cię teraz inni gracze: w rankingach, na arenie, w klanie i na czacie.'}</p>
        </div>
        <button class="btn primary" onClick={close}>Super!</button>
      </div>
    );
  }
  const have = lookOwned(s, w);
  const lack = s.gems < w.gems;
  const buy = () => void a.act(() => game.buyLook(w.key), l => l.lookBuy(w.key), '').then(() => {
    if (!lookOwned(game.s, w)) return;
    game.wearLook(w); // z serwerem zakup tylko odblokowuje
    setGot(true);
    play('jump', 6);
    void buzz(6, game.s.opts.vibe !== false);
  });
  return (
    <div class="tslot lkb">
      <div class="lkb-art" style={{ '--rc': glow } as Record<string, string>} aria-hidden="true">{show(80)}</div>
      <div class="eyebrow">Sklep · Wygląd</div>
      <div class="h">{n}</div>
      <p class="sub">{cape ? `Peleryna: ${SKINS[w.id as SkinId].d}. Powiewa w każdej walce, a inni widzą ją na arenie i w twoim profilu.` : `${frame ? 'Animowana ramka awatara.' : `Styl nicku: ${NICKS[w.id as NickId].d}.`} Tak zobaczą cię inni gracze w rankingach, na arenie, w klanie i na czacie.`}</p>
      <OfflineNote what="Zakup za Klejnoty zadziała, gdy gra się połączy." />
      <ul class="tslot-list">
        <li>Zakup na zawsze, dla tego konta</li>
        <li>Tylko wygląd, bez wpływu na statystyki</li>
        <li>{cape ? 'Od razu założona, zmienisz ją w oknie Wygląd' : 'Od razu założony, zmienisz go w oknie Wygląd'}</li>
      </ul>
      <p class="tslot-have">Masz <GemIco size={16} /> {fmt(s.gems)}{!lack && !have && <> · po zakupie <GemIco size={16} /> {fmt(s.gems - w.gems)}</>}</p>
      <Note msg={a.msg} />
      <div class="result-actions">
        <button class="btn" onClick={close}>Anuluj</button>
        {have
          ? <button class="btn primary" disabled>Już to masz</button>
          : lack
            ? <button class="btn primary" onClick={() => { resume = { tab: 'klejnoty' }; close(); }}>Kup Klejnoty</button>
            : <button class="btn primary" disabled={a.busy} onClick={buy}>Kup za <GemIco size={16} /> {fmt(w.gems)}</button>}
      </div>
    </div>
  );
}

/** Wszystkie nagrody złotej ścieżki razem (na wizytówkę „co dostaniesz”). */
function premTotal(s: Game['s'], season: number): Reward {
  return passLevelsFor(season).reduce<Reward>((r, L) => addReward(r, passItemsReward(L.prem, s)), {});
}
/** Na wizytówce: tylko to, co najbardziej kusi (wygląd, jaja, Boska Ruda, Pieczęcie, Siodło, Zwoje, Klejnoty). */
const SHOW_KEYS = (c: { key: string; cls?: string }) => c.cls === 'rt6' || ['skin', 'frame', 'egg', 'seals', 'saddles', 'scrolls', 'gems'].some(k => c.key.startsWith(k));

function PassTabView({ game, goGems }: { game: Game; goGems: () => void }) {
  const a = useShopAct(game);
  const [reveal, setReveal] = useState<Reward | null>(null);
  const s = game.s;
  const now = game.ctx.now();
  const season = seasonOf(now);
  const p = s.pass!;
  const lvl = passLevel(p);
  const xp = passXp(p);
  const max = lvl >= PASS.LEVELS;
  const inLvl = max ? PASS.XP_PER_LVL : xp - lvl * PASS.XP_PER_LVL;
  const un = passUnclaimed(p, s);
  const todo = un.free + un.prem;
  const waiting = p.prem ? 0 : lvl - p.cp; // złote nagrody z osiągniętych poziomów, które odbierzesz od razu po odblokowaniu
  const total = premTotal(s, season.n);
  const show = rewardChips(total).filter(SHOW_KEYS).sort((x, y) => (x.cls === 'look' ? -1 : 0) - (y.cls === 'look' ? -1 : 0));
  const claim = async () => {
    const r = un.r;
    await a.act(() => !!game.claimPass(), l => l.passClaim(), '');
    if ((game.s.pass?.cf ?? 0) >= lvl) setReveal(r);
  };
  /** Potwierdzenie zakupu złotej ścieżki (500 Klejnotów — największy wydatek w sklepie, więc nie na jedno dotknięcie). */
  const [ask, setAsk] = useState(false);
  const buy = () => (s.gems < PASS.PREM_COST ? goGems() : setAsk(true));
  const buyNow = () => { setAsk(false); void a.act(() => game.buyPass(), l => l.passBuy(), 'Złota ścieżka odblokowana! Odbierz nagrody na torze.').then(() => void tap('success')); };
  const focus = Math.min(PASS.LEVELS - 1, Math.min(p.cf, p.prem ? p.cp : p.cf, lvl));
  const st = (n: number, claimed: number, open: boolean): CardState =>
    !open ? 'locked' : n <= claimed ? 'got' : n <= lvl ? 'ready' : 'lock';
  return (
    <>
      <section class="ps-hero" style={{ '--bg': `url(${dungeonBgUrl(season.bg)})` } as Record<string, string>}>
        <div class="psh-top">
          <span class="eyebrow">Przepustka Kowala · sezon {season.n}</span>
          <span class="ps-time"><Px src={resUrl('czas')} size={14} />{tfmt(season.end - now)}</span>
        </div>
        <div class="psh-title">{season.name}</div>
        <div class="psh-lvl">
          <div class="ps-badge" aria-hidden="true"><Px src={resUrl('przepustka')} size={30} /><b>{lvl}</b></div>
          <div class="psh-xp">
            <div class="psh-xt"><b>Poziom {lvl}<span> / {PASS.LEVELS}</span></b><span class="num">{max ? 'ukończona!' : `${fmt(inLvl)} / ${fmt(PASS.XP_PER_LVL)}`}</span></div>
            <div class="bar big"><i style={{ width: (inLvl / PASS.XP_PER_LVL) * 100 + '%' }} /></div>
            <small>{max ? 'Wszystkie poziomy zdobyte.' : <>następny poziom za <b>{fmt(PASS.XP_PER_LVL - inLvl)} pkt</b></>} · dziś {fmt(p.dxp)}/{fmt(PASS.DAY_CAP)}</small>
          </div>
        </div>
        {p.prem && <span class="psh-gold">Złota ścieżka aktywna</span>}
      </section>

      {!p.prem && (
        <section class="ps-offer2">
          <span class="pso2-av" aria-hidden="true"><Avatar frame="przepustka" size={44} /></span>
          <div class="pso2-main">
            <b>Złota ścieżka</b>
            <small>{waiting > 0 ? <>od razu <b>{waiting}</b> {waiting === 1 ? 'nagroda' : waiting < 5 ? 'nagrody' : 'nagród'} · </> : null}druga nagroda na każdym poziomie · <span class="nowrap">zwraca <GemIco size={11} /> {fmt(total.gems ?? 0)}</span></small>
          </div>
          <button class="btn gold pso2-buy" disabled={a.busy} onClick={buy}><GemIco size={14} /> {PASS.PREM_COST}</button>
          <div class="pso2-more">
            <span class="eyebrow">Co zawiera złota ścieżka</span>
            <ul class="pso-show">
              {show.map(c => (
                <li key={c.key} class={`t-${rewardTier([c])}`} title={c.t}>
                  {c.frame ? <Avatar frame={c.frame} size={28} /> : <Px src={c.ic!} size={c.key.startsWith('skin') ? 28 : 24} />}
                  {c.n && c.n !== '1' && <b>{c.n}</b>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <TrackHead title="Linia nagród" done={lvl} total={PASS.LEVELS} part={inLvl / PASS.XP_PER_LVL} todo={todo} />
      <div class="trk-wrap">
        <div class="trk-lab" aria-hidden="true">
          <span class="tl-prem">{!p.prem && <LockIcon />}<i>Złota</i></span>
          <span class="tl-node" />
          <span class="tl-free"><i>Darmowa</i></span>
        </div>
        <Track focus={focus}>
          {passLevelsFor(season.n).map((L, i) => {
            const n = i + 1;
            const fill = n <= lvl ? 1 : n === lvl + 1 ? inLvl / PASS.XP_PER_LVL : 0;
            return (
              <li key={n} class={`tcol${n <= lvl ? ' done' : ''}${n === lvl + 1 ? ' cur' : ''}${n % 5 === 0 ? ' big' : ''}`} style={{ '--fill': fill } as Record<string, number>}>
                <RewardCard r={passItemsReward(L.prem, s)} prem state={st(n, p.cp, p.prem)} onClaim={() => void claim()} />
                <span class="tk-node"><b>{n}</b>{n === lvl + 1 && <i class="tk-me" aria-label="Twój postęp"><span>Ty</span></i>}</span>
                <RewardCard r={passItemsReward(L.free, s)} state={st(n, p.cf, true)} onClaim={() => void claim()} />
              </li>
            );
          })}
        </Track>
      </div>
      <Note msg={a.msg} />
      <div class="ps-how">
        <span class="eyebrow">Punkty przepustki</span>
        <ul>
          <li>Wytop <b>{decN(PASS.XP_SMELT)}</b></li><li>Wróg <b>{decN(PASS.XP_KILL)}</b></li><li>Boss krainy <b>{PASS.XP_BOSS}</b></li>
          <li>Klucz w lochu <b>{PASS.XP_KEY}</b></li><li>Piętro Wieży <b>{PASS.XP_TOWER}</b></li>
        </ul>
        <small>Najwyżej {fmt(PASS.DAY_CAP)} pkt dziennie (liczy się też nieobecność). Nieodebrane nagrody po końcu sezonu trafią do ciebie same.</small>
      </div>
      {todo > 0 && (
        <div class="claimbar">
          <button class="btn primary big" disabled={a.busy} onClick={() => void claim()}>Odbierz nagrody ({todo})</button>
        </div>
      )}
      {reveal && <ClaimReveal r={reveal} onClose={() => setReveal(null)} />}
      {ask && (
        <BuyAsk icon={resUrl('przepustka')} glow="#ffd25a" eyebrow={`Przepustka · sezon ${season.n}`} title="Złota ścieżka"
          desc={<>Druga, złota nagroda na każdym poziomie przepustki do końca sezonu „{season.name}”.</>}
          extra={<ul class="pso-show ba-show">{show.map(c => (
            <li key={c.key} class={`t-${rewardTier([c])}`} title={c.t}>
              {c.frame ? <Avatar frame={c.frame} size={28} /> : <Px src={c.ic!} size={c.key.startsWith('skin') ? 28 : 24} />}
              {c.n && c.n !== '1' && <b>{c.n}</b>}
            </li>
          ))}</ul>}
          list={[
            ...(waiting > 0 ? [`Od razu ${waiting} ${waiting === 1 ? 'nagroda' : waiting < 5 ? 'nagrody' : 'nagród'} z poziomów, które już masz`] : []),
            `W nagrodach wraca ${fmt(total.gems ?? 0)} Klejnotów`,
            `Sezon kończy się za ${tfmt(season.end - now)}`,
          ]}
          pay={{ ic: n => <GemIco size={n} />, have: s.gems, cost: PASS.PREM_COST }}
          onNo={() => setAsk(false)} onYes={buyNow} />
      )}
    </>
  );
}

function GemsTabView({ game }: { game: Game }) {
  const a = useShopAct(game);
  const s = game.s;
  const l = getLink();
  const testServer = game.net && (l?.testSpeed ?? 1) > 1;
  const free = !game.net || testServer; // gra bez serwera albo serwer w trybie testowym: zakup bez płatności
  const play = game.net && !testServer && billingNative(); // aplikacja z Google Play: prawdziwa płatność
  // Ceny wyłącznie z Google Play (w walucie gracza, tak jak w Konsoli Play); null — jeszcze się wczytują.
  const [prices, setPrices] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!play) return;
    void storePrices().then(setPrices);
    // Zapłacone, a niewydane zakupy (np. przerwane połączenie) — dokończ przy wejściu do sklepu.
    const lk = getLink();
    if (lk?.online) void recoverPurchases(lk, game.offerOf).then(rs => rs.forEach(r => applyResp(game, r)));
  }, []);
  const bought = s.shop.once ?? [];
  /** Wynik zakupu jako okno: udany (z animacją), w toku albo nieudany (z powodem). */
  const result = (res: 'ok' | 'pending' | 'fail', pack: string, msg?: string, paid?: boolean) =>
    game.ctx.emit({ t: 'modal', m: { kind: 'purchase', res, pack, msg, paid } });
  /** Wersja testowa (bez Google Play): pakiet za darmo, to samo okno wyniku. */
  const buyTest = (id: string) => a.run(async () => {
    if (!game.net) { if (!game.buyPack(id)) return 'Nie udało się.'; result('ok', id); return ''; }
    const l = getLink();
    if (!l?.online) return 'Sklep działa po połączeniu z serwerem.';
    try { applyResp(game, await l.iapTest({ id })); } catch (e) { result('fail', id, errText(e), false); return ''; }
    result('ok', id);
    return '';
  });
  const buyPlay = (id: string) => a.run(async () => {
    const lk = getLink();
    if (!lk?.online) return 'Zakupy działają po połączeniu z serwerem gry.';
    let r: Awaited<ReturnType<typeof buyPack>>;
    try {
      r = await buyPack(lk, id, game.offerOf);
    } catch (e) {
      // Błąd Google Play przed płatnością: pieniądze nie zeszły. Inny (np. serwer przy wydawaniu): zakup dokończy się sam.
      result('fail', id, errText(e), !(e instanceof PlayError));
      return '';
    }
    if (r.k === 'cancel') return '';
    if (r.k === 'pending') { result('pending', id); return ''; }
    applyResp(game, r.r);
    if (!r.r.given) return 'Ten zakup był już wydany wcześniej.';
    result('ok', id);
    return '';
  });
  return (
    <>
      <p class="sub">
        {free
          ? 'Wersja testowa: pakiety dostajesz bez płatności, żeby sprawdzić sklep.'
          : play
            ? 'Płatność obsługuje Google Play. Klejnoty trafiają na twoje konto na serwerze gry.'
            : 'Pakiety Klejnotów kupisz w aplikacji z Google Play. Tutaj Klejnoty zdobywasz w przepustce i za reklamy.'}
      </p>
      {play && !free && (
        // Treść cyfrowa dostarczana od razu: informacja o utracie prawa odstąpienia przed zakupem (ustawa o prawach konsumenta, art. 38).
        <p class="sub buy-note">
          Klejnoty i Pakiet Nowicjusza dostajesz od razu po zakupie. Kupując, zgadzasz się na natychmiastowe dostarczenie
          i przyjmujesz do wiadomości, że tracisz wtedy prawo odstąpienia od umowy.
          {legalUrl('terms') && <> <a class="linkbtn" href={legalUrl('terms')} target="_blank" rel="noopener">Regulamin</a></>}
        </p>
      )}
      <ul class="clist shoplist">
        {GEM_PACKS.map(p => {
          const done = !!p.once && bought.includes(p.id);
          const price = prices?.[p.id];
          // Bez ceny z Google Play nie ma zakupu: gra nigdy nie pokazuje własnej ceny, która mogłaby się różnić.
          const noPrice = play && !free && !price;
          return (
            <li key={p.id} class={p.once ? 'starter' : ''}>
              <GemIco size={28} />
              <div class="cmain">
                <div class="cname">{p.n}{p.bonus > 0 && <span class="tag">+{fmt(p.bonus)} gratis</span>}</div>
                <div class="tech-cost">{packReward(p.id) ? <RewardIcons r={packReward(p.id)!} size={14} /> : <Res r={{ gems: p.gems + p.bonus }} />}</div>
              </div>
              <button class="btn small primary" disabled={a.busy || done || (!free && !play) || noPrice}
                onClick={() => void (play ? buyPlay(p.id) : buyTest(p.id))}>
                {done ? 'Kupiony' : free ? 'Test · za darmo' : !play ? 'W aplikacji' : price ?? (isOffline() ? 'Brak połączenia' : prices ? 'Niedostępny' : '…')}
              </button>
            </li>
          );
        })}
      </ul>
      <Note msg={a.msg} />
      <details class="odds-all">
        <summary>Szanse losowań (Zwój zaklęć, Siodło, Rzadkie jajo)</summary>
        <p class="sub">Dotyczy też Zwojów i jaj z pakietów i przepustki.</p>
        {RANDOM.map(w => <OddsTable key={w} what={w} />)}
      </details>
      <p class="sub">Klejnoty kupione za pieniądze trzyma serwer, nie przepadają przy nowej grze ani zmianie telefonu (z kontem Google albo kodem przeniesienia).</p>
    </>
  );
}

export { errText };
