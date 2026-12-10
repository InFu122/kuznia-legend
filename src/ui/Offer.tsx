// Oferty specjalne w interfejsie: ikona z odliczaniem przy polu walki, okno oferty i karta w sklepie.
// Zakup: w aplikacji z Google Play — płatność Google (billing.ts) i wydanie przez serwer; serwer w trybie testowym — bez
// płatności; gra bez serwera — silnik gry. Po udanym zakupie okno oferty zamyka się, a w jego miejsce wchodzi okno wyniku.
import { useEffect, useState } from 'preact/hooks';
import { OfflineNote, isOffline } from './NetNote';
import { OFFERS, type OfferId } from '../data';
import { oreUrl, resUrl } from '../art/render';
import type { Game } from '../engine/game';
import { offerBought, offerEnds, offerReward } from '../engine/offers';
import type { Reward } from '../engine/types';
import { clanLife } from '../save/clanlife';
import { flushSave, getLink, type ShopResp } from '../save/server';
import { PlayError, billingNative, buyOffer, storePrices, type BuyResult } from './billing';
import { Note, errText, useAction } from './panels/ClanLife';
import { Px } from './Px';
import { rewardChips } from './RewardIcons';

/** Odświeżanie co sekundę (licznik). */
function useTick(ms = 1000): number {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, []);
  return Date.now();
}

export const offerIcon = (ic: string) => (ic.startsWith('ore:') ? oreUrl(Number(ic.slice(4))) : resUrl(ic));

const pad = (n: number) => String(n).padStart(2, '0');
/** Odliczanie: „2d 14h”, a w ostatniej dobie „13:42:07”. */
export function countdown(ms: number, long = false): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  if (d > 0) return long ? `${d}d ${pad(h)}:${pad(m)}:${pad(x)}` : `${d}d ${h}h`;
  return `${pad(h)}:${pad(m)}:${pad(x)}`;
}


/** Ikona oferty przy polu walki: nagroda z poświatą i odliczaniem. */
export function OfferIcon({ game, id, more = 0, onOpen }: { game: Game; id: OfferId; more?: number; onOpen: (id: OfferId) => void }) {
  useTick();
  const d = OFFERS[id];
  const left = offerEnds(game.s, id) - game.ctx.now();
  const urgent = left < 86400000;
  return (
    <button class={`sideic offer-sp${urgent ? ' urgent' : ''}`} style={{ '--oc': d.col } as Record<string, string>} onClick={() => onOpen(id)}
      aria-label={`${d.n}: oferta specjalna, znika za ${countdown(left)}`}>
      <span class="osp-rays" aria-hidden="true" />
      <Px src={offerIcon(d.ic)} size={24} />
      <i class="osp-tag" aria-hidden="true">!</i>
      <b class="osp-time">{countdown(left)}</b>
      {more > 0 && <i class="osp-more" aria-hidden="true">+{more}</i>}
    </button>
  );
}

/** Cena oferty z Google Play: null — jeszcze się wczytuje, pusto — Google Play jej nie zna. */
function usePrice(id: OfferId, play: boolean): string | null {
  const [p, setP] = useState<string | null>(null);
  useEffect(() => { if (play) void storePrices().then(r => setP(r[OFFERS[id].play] ?? '')); }, [id, play]);
  return p;
}

/** Zakup oferty: wynik w oknie zakupu (udany zamyka okno oferty). Zwraca stan przycisku. */
function useOfferBuy(game: Game, id: OfferId, close: () => void) {
  const a = useAction();
  const l = getLink();
  const testServer = game.net && (l?.testSpeed ?? 1) > 1;
  const free = !game.net || testServer; // gra bez serwera albo serwer w trybie testowym: zakup bez płatności
  const play = game.net && !testServer && billingNative(); // aplikacja z Google Play: prawdziwa płatność
  const result = (res: 'ok' | 'pending' | 'fail', r?: Reward, msg?: string, paid?: boolean) => {
    if (res === 'ok') close();
    game.ctx.emit({ t: 'modal', m: { kind: 'purchase', res, pack: id, offer: true, r, msg, paid } });
  };
  const apply = (r: ShopResp) => { game.applyShop(r); clanLife.rewards(game, r.rewards); };
  const buy = () => a.run(async () => {
    if (!game.net) { const r = game.buyOffer(id); if (!r) return 'Nie udało się.'; result('ok', r); return ''; }
    const lk = getLink();
    if (!lk?.online) return 'Zakupy działają po połączeniu z serwerem gry.';
    // Serwer sprawdza ofertę w zapisie gry: najpierw świeży zapis (kamień milowy i początek oferty).
    await flushSave().catch(() => undefined);
    const item = { product: OFFERS[id].play, offer: id };
    if (free) {
      let r: ShopResp;
      try { r = await lk.iapTest(item); } catch (e) { result('fail', undefined, errText(e), false); return ''; }
      apply(r);
      result('ok', r.got);
      return '';
    }
    let r: BuyResult;
    try {
      r = await buyOffer(lk, id, game.offerOf);
    } catch (e) {
      // Błąd Google Play przed płatnością: pieniądze nie zeszły. Inny (np. serwer przy wydawaniu): zakup dokończy się sam.
      result('fail', undefined, errText(e), !(e instanceof PlayError));
      return '';
    }
    if (r.k === 'cancel') return '';
    if (r.k === 'pending') { result('pending'); return ''; }
    apply(r.r);
    if (!r.r.given) return 'Ten zakup był już wydany wcześniej.';
    result('ok', r.r.got);
    return '';
  });
  return { a, free, play, buy };
}

/** Okno oferty: blask, zawartość, licznik i duży przycisk zakupu. */
export function OfferView({ game, id, close }: { game: Game; id: OfferId; close: () => void }) {
  const now = useTick();
  const d = OFFERS[id];
  const left = offerEnds(game.s, id) - (game.ctx.now() + (Date.now() - now));
  const chips = rewardChips(offerReward(game.s, id));
  const gems = chips.find(c => c.key === 'gems');
  const rest = chips.filter(c => c.key !== 'gems');
  const { a, free, play, buy } = useOfferBuy(game, id, close);
  const price = usePrice(id, play);
  const bought = offerBought(game.s, id);
  // Bez ceny z Google Play nie ma zakupu: gra nigdy nie pokazuje własnej ceny, która mogłaby się różnić.
  const off = game.net && !free && isOffline();
  const label = bought ? 'Kupione' : left <= 0 ? 'Oferta wygasła' : off ? 'Brak połączenia' : free ? 'Kup · test za darmo' : !play ? 'Kup w aplikacji' : price === null ? '…' : !price ? 'Niedostępny' : null;
  return (
    <div class="offer" style={{ '--oc': d.col } as Record<string, string>}>
      <div class="of-top"><span class="of-ribbon">Oferta specjalna</span></div>
      <div class="of-hero">
        <span class="of-rays" aria-hidden="true" />
        <span class="of-glow" aria-hidden="true" />
        {Array.from({ length: 10 }, (_, i) => <i key={i} class="of-spark" aria-hidden="true" style={{ '--i': i } as Record<string, number>} />)}
        <Px src={offerIcon(d.ic)} size={104} cls="of-ic" />
        <span class={`of-timer${left < 86400000 ? ' urgent' : ''}`}><Px src={resUrl('czas')} size={14} />znika za <b>{countdown(left, true)}</b></span>
      </div>
      <div class="of-why">{d.why}</div>
      <div class="of-name">{d.n}</div>
      <div class="of-in">W środku</div>
      {/* Klejnoty to zawartość, nie cena: kafelek jak reszta, tylko z różowym blaskiem. */}
      <ul class="of-items" style={{ '--n': Math.min(4, rest.length + (gems ? 1 : 0)) } as Record<string, number>}>
        {gems && (
          <li class="gem">
            <span class="of-gemglow" aria-hidden="true" />
            <Px src={resUrl('klejnot')} size={30} />
            <b>{gems.n}</b>
            <small>Klejnotów</small>
          </li>
        )}
        {rest.map(c => (
          <li key={c.key} class={c.cls ?? ''}>
            <Px src={c.ic!} size={30} />
            <b>{c.n}</b>
            <small>{c.nm}</small>
          </li>
        ))}
      </ul>
      <div class="of-tags"><span>Tylko raz</span><span>Od razu na koncie</span></div>
      <OfflineNote what="Oferta czeka, kupisz ją, gdy gra się połączy." />
      <button class="btn of-buy" disabled={a.busy || bought || left <= 0 || off || (!free && (!play || !price))} onClick={() => void buy()}>
        <span class="of-shine" aria-hidden="true" />
        {label ?? <>Kup za <b>{price}</b></>}
      </button>
      <Note msg={a.msg} />
      <small class="of-legal">Zawartość dostajesz od razu po zakupie. Kupując, zgadzasz się na natychmiastowe dostarczenie i przyjmujesz do wiadomości, że tracisz wtedy prawo odstąpienia od umowy.</small>
      <button class="linkbtn of-close" onClick={close}>Może później</button>
    </div>
  );
}

/** Karty ofert w sklepie (nad pakietami). */
export function OfferCards({ game, onOpen }: { game: Game; onOpen: (id: OfferId) => void }) {
  useTick();
  const ids = game.liveOffers();
  if (!ids.length) return null;
  return (
    <div class="of-cards">
      {ids.map(id => {
        const d = OFFERS[id];
        const left = offerEnds(game.s, id) - game.ctx.now();
        return (
          <button key={id} class="of-card" style={{ '--oc': d.col } as Record<string, string>} onClick={() => onOpen(id)}>
            <span class="ofc-ic"><span class="osp-rays" /><Px src={offerIcon(d.ic)} size={40} /></span>
            <span class="ofc-main"><small>Oferta specjalna · {d.why}</small><b>{d.n}</b><span class="ofc-time">znika za {countdown(left)}</span></span>
            <span class="ofc-go">Zobacz</span>
          </button>
        );
      })}
    </div>
  );
}
