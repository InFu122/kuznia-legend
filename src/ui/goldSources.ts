// „Skąd wziąć złoto?”: lista źródeł złota z tym, co gracz może zrobić teraz, i drogą do miejsca (jak w samouczku).
// Liczby to szacunek z tych samych wzorów co w grze (fale złota z najdalszego etapu), żeby gracz widział, co się opłaca.
import { AD_BUFFS, B, DUNGEONS, FEATURES, GEM_SHOP, TECH, type FeatureId } from '../data';
import { dungUnlockText, vaultUnit } from '../engine/dungeon';
import { goldWaveOf } from '../engine/formulas';
import { goldUnit } from '../engine/goldunit';
import type { Game } from '../engine/game';
import { loginGold, missionReward } from '../engine/missions';
import { allMods } from '../engine/mods';
import { offlineCapMs } from '../engine/offline';
import { gemItemLeft, gemItemOpen, gemItemReward, giftReward } from '../engine/shop';
import { techBlock, techLvl, techMaxAll, techValue } from '../engine/tech';
import type { ModalData } from '../engine/types';
import { unlockWhen } from '../engine/unlocks';
import { tfmt } from './format';
import { short } from './short';
import type { Tab } from './icons';
import { reachTarget, reachText } from './nav';

export type GoldSrcId = 'skarbiec' | 'prezent' | 'kalendarz' | 'zadania' | 'passa' | 'wieza' | 'arena' | 'kupiec' | 'sakwa' | 'walka' | 'offline' | 'sprzedaz';

/**
 * `ready` — złoto do odebrania od ręki · `go` — można iść i zarobić teraz · `info` — działa samo ·
 * `done` — na dziś wykorzystane · `locked` — jeszcze zamknięte.
 */
export type GoldState = 'ready' | 'go' | 'info' | 'done' | 'locked';

export interface GoldSrc {
  id: GoldSrcId;
  n: string;
  d: string;
  /** Ile złota (szacunek) i za co („za klucz”, „dziś”). */
  gold?: number;
  per?: string;
  /** Zamiast kwoty: mnożnik albo procent („×2”, „+5%”). */
  tag?: string;
  state: GoldState;
  status?: string;
  /** Ma przycisk „Pokaż” (prowadzi na miejsce). */
  go: boolean;
}

/** Dlaczego funkcja jest zamknięta: jeszcze nieosiągnięta albo działa tylko z serwerem (gra bez połączenia). */
const lockText = (game: Game, id: FeatureId) =>
  FEATURES[id].net && !game.net ? 'działa tylko z połączeniem z serwerem' : `Odblokujesz ${unlockWhen(id)}`;

/** Kolejność na liście: najpierw to, co da złoto od razu, na końcu zamknięte. */
const ORDER: Record<GoldState, number> = { ready: 0, go: 1, info: 2, done: 3, locked: 4 };

/** Średnia liczba goblinów w Skarbcu (30 s), gdy gracz nie ma jeszcze rekordu. */
const VAULT_KILLS_GUESS = 12;

/** Złoto za wygraną na Arenie (jak na serwerze, bez serii): 30 fal i część kosztu ulepszenia kuźni. */
const arenaWin = (game: Game) => Math.round(goldWaveOf(game.s) * 30 + B.ARENA_WIN_U * goldUnit(game.s));

/** Złoto z jednego klucza do Skarbca: goblin k wart (3 + 0,5k) jednostek; liczymy do rekordu gracza. */
export function vaultPerKey(game: Game): number {
  const s = game.s;
  const kills = Math.max(6, s.dungeons.skarbiec?.best || VAULT_KILLS_GUESS);
  let units = 0;
  for (let k = 1; k <= kills; k++) units += 3 + 0.5 * Math.min(k, B.VAULT_KILL_CAP);
  return Math.round(vaultUnit(s) * units * B.VAULT_MULT * (1 + allMods(s).goldPct / 100));
}

export function goldSources(game: Game): GoldSrc[] {
  const s = game.s;
  const sh = game.shopNow;
  const now = game.ctx.now();
  const wave = goldWaveOf(s);
  const shop = game.unlocked('sklep');
  const out: GoldSrc[] = [];

  // Skarbiec Złota — główne źródło złota od środka gry.
  {
    const open = game.dungUnlocked('skarbiec');
    const keys = open ? game.dungKeys('skarbiec') : 0;
    const max = Math.max(DUNGEONS.skarbiec.keys, keys);
    out.push({
      id: 'skarbiec', n: 'Skarbiec Złota', d: '30 sekund walki z goblinami, każdy kolejny niesie więcej złota. Najwięcej złota w grze.',
      gold: vaultPerKey(game), per: 'za klucz',
      state: !open ? 'locked' : keys > 0 ? 'go' : 'done',
      status: !open ? `Odblokujesz ${dungUnlockText('skarbiec')}` : keys > 0 ? `klucze: ${keys}/${max}` : 'klucze wrócą o północy',
      go: open && keys > 0,
    });
  }
  // Prezent dnia w Sklepie.
  {
    const done = sh.gift === sh.day;
    out.push({
      id: 'prezent', n: 'Prezent dnia', d: 'Darmowe złoto i ruda w Sklepie, codziennie.',
      gold: giftReward(s).gold, per: 'dziś',
      state: !shop ? 'locked' : done ? 'done' : 'ready',
      status: !shop ? lockText(game, 'sklep') : done ? 'odebrano dziś' : undefined,
      go: shop && !done,
    });
  }
  // Kalendarz logowania i zadania dzienne (okno Zadania).
  {
    const open = game.unlocked('zadania');
    const can = open && game.canClaimLogin();
    out.push({
      id: 'kalendarz', n: 'Kalendarz', d: 'Nagroda za każdy dzień gry, a w niej złoto.',
      gold: loginGold(s, s.login.idx), per: can ? 'dziś' : 'jutro',
      state: !open ? 'locked' : can ? 'ready' : 'done',
      status: !open ? lockText(game, 'zadania') : can ? undefined : 'następna nagroda jutro',
      go: can,
    });
    const daily = s.missions.daily;
    const claim = daily.filter(m => !m.claimed && m.n >= m.goal).length;
    const left = daily.filter(m => !m.claimed).length;
    out.push({
      id: 'zadania', n: 'Zadania dzienne', d: 'Każde wykonane zadanie dzienne to złoto i Księgi Wiedzy.',
      gold: missionReward(s, 'daily').gold ?? 0, per: 'za zadanie',
      state: !open ? 'locked' : claim > 0 ? 'ready' : left > 0 ? 'go' : 'done',
      status: !open ? lockText(game, 'zadania') : claim > 0 ? `do odebrania: ${claim}` : left > 0 ? `zostało dziś: ${left}` : 'wszystkie odebrane',
      go: open && left > 0,
    });
  }
  // Złota passa: reklama, ×2 złoto z walki przez godzinę.
  {
    const used = sh.ads.zloto ?? 0;
    const max = AD_BUFFS.zloto.day;
    const until = s.buffs.zloto ?? 0;
    out.push({
      id: 'passa', n: AD_BUFFS.zloto.n, d: 'Krótka reklama: przez godzinę złoto z walki ×2, także w nagrodach offline.',
      tag: `×${AD_BUFFS.zloto.mult}`,
      state: !shop ? 'locked' : used < max ? 'go' : 'done',
      status: !shop ? lockText(game, 'sklep') : until > now ? `trwa jeszcze ${tfmt(until - now)} · dziś ${used}/${max}` : `dziś ${used}/${max}`,
      go: shop && used < max,
    });
  }
  // Wieża Wyzwań: złoto z każdego piętra, bez kluczy.
  {
    const open = game.dungUnlocked('wieza');
    out.push({
      id: 'wieza', n: 'Wieża Wyzwań', d: 'Złoto z każdego zdobytego piętra, bez kluczy. Co 5 pięter Księgi Wiedzy.',
      gold: Math.round((wave * 3 + B.TOWER_FLOOR_U * goldUnit(s)) * (1 + allMods(s).goldPct / 100)), per: 'za piętro',
      state: open ? 'go' : 'locked',
      status: open ? `następne piętro: ${s.dungeons.wieza.best + 1}` : `Odblokujesz ${dungUnlockText('wieza')}`,
      go: open,
    });
  }
  // Arena: złoto za każdą walkę (najwięcej za wygraną).
  {
    const open = game.unlocked('arena');
    out.push({
      id: 'arena', n: 'Arena', d: 'Złoto za każdą walkę, najwięcej za wygraną. Seria wygranych daje więcej.',
      gold: arenaWin(game), per: 'za wygraną',
      state: open ? 'go' : 'locked',
      status: open ? '5 walk dziennie' : lockText(game, 'arena'),
      go: open,
    });
  }
  // Badanie Kupiec: stała premia do złota.
  {
    const open = game.unlocked('nauka');
    const l = techLvl(s, 'e_kupiec');
    const max = techMaxAll('e_kupiec');
    const block = open ? techBlock(s, 'e_kupiec') : 'forge';
    const full = l >= max;
    out.push({
      id: 'kupiec', n: 'Badanie Kupiec', d: 'Stała premia do złota z walki i sprzedaży (Nauka → Ekonomia).',
      tag: `do +${techValue('e_kupiec', max)}%`,
      state: full ? 'done' : !open || block === 'forge' ? 'locked' : 'go',
      status: full ? 'zbadane do końca' : !open ? lockText(game, 'nauka') : block === 'forge' ? `od ${TECH.e_kupiec.req}. poziomu kuźni`
        : `teraz +${techValue('e_kupiec', l)}%`,
      go: open && !full && block !== 'forge',
    });
  }
  // Sakwa złota za Klejnoty.
  if (shop && gemItemOpen(s, 'zloto')) {
    const left = gemItemLeft(sh, 'zloto');
    out.push({
      id: 'sakwa', n: GEM_SHOP.zloto.n, d: `Złoto od ręki za ${GEM_SHOP.zloto.cost} Klejnotów.`,
      gold: gemItemReward(s, 'zloto').gold ?? 0, per: `za ${GEM_SHOP.zloto.cost} Klejnotów`,
      state: left > 0 ? 'go' : 'done',
      status: left > 0 ? `zostało dziś: ${left}` : 'na dziś wyprzedane',
      go: left > 0,
    });
  }
  // Działa samo: walka, nagrody offline, sprzedaż.
  out.push({ id: 'walka', n: 'Walka w krainach', d: 'Bohater zbiera złoto z każdej fali. Im dalszy etap, tym więcej.', gold: wave, per: 'za falę', state: 'info', go: false });
  out.push({
    id: 'offline', n: 'Nagrody offline', d: 'Gdy nie grasz, bohater walczy dalej w połowie tempa. Dłużej z badaniem Nocna zmiana.',
    state: 'info', status: `teraz do ${tfmt(offlineCapMs(s))}`, go: false,
  });
  out.push({ id: 'sprzedaz', n: 'Sprzedaż przedmiotów', d: 'Słabsze przedmioty z wytopu zamieniaj na złoto (auto-sprzedaż robi to sama).', state: 'info', go: false });

  return out.map((x, i) => [x, i] as const).sort((a, b) => ORDER[a[0].state] - ORDER[b[0].state] || a[1] - b[1]).map(([x]) => x);
}

/* ---------- droga do miejsca: „Pokaż” ---------- */

/** Dokąd prowadzi „Pokaż”: zakładka albo okno. */
export function guideDest(id: GoldSrcId): { tab?: Tab; modal?: ModalData } {
  switch (id) {
    case 'skarbiec': case 'wieza': return { tab: 'lochy' };
    case 'arena': return { tab: 'arena' };
    case 'kupiec': return { tab: 'nauka' };
    case 'prezent': case 'passa': case 'sakwa': return { modal: { kind: 'shop', tab: 'sklep' } };
    case 'zadania': return { modal: { kind: 'missions', tab: 'daily' } };
    case 'kalendarz': return { modal: { kind: 'missions', tab: 'login' } };
    default: return {};
  }
}

export interface GuideStep {
  target: string | string[];
  title: string;
  text: string;
  act?: 'tap' | 'look';
  /** Dotknięcie celu kończy prowadzenie (ostatni krok). */
  final?: boolean;
  /** Kiedy krok ma sens (otwarte okno, zakładka). */
  when: (tab: Tab, modal: ModalData | null) => boolean;
}

/** Kroki prowadzenia od ostatniego (pierwszy pasujący i widoczny wygrywa). */
export function guideSteps(id: GoldSrcId, game: Game): GuideStep[] {
  const tabSteps = (tab: Tab, title: string, steps: GuideStep[]): GuideStep[] => [
    ...steps,
    { target: reachTarget(tab), title, text: reachText(tab), when: (t, m) => !m && t !== tab },
  ];
  switch (id) {
    case 'skarbiec':
    case 'wieza': {
      const sk = id === 'skarbiec';
      const n = sk ? 'Skarbiec Złota' : 'Wieża Wyzwań';
      return tabSteps('lochy', n, [
        {
          target: '.di-go', final: true, title: sk ? 'Wejdź do Skarbca' : 'Wejdź do Wieży',
          text: sk ? 'Masz 30 sekund. Każdy kolejny goblin niesie więcej złota, więc bij jak najszybciej.' : 'Każde zdobyte piętro to złoto. Postęp zostaje, następnym razem zaczniesz wyżej.',
          when: (_t, m) => m?.kind === 'dunginfo' && m.id === id,
        },
        {
          target: `[data-dung="${id}"]`, title: n,
          text: sk ? `Najwięcej złota w grze: ok. ${short(vaultPerKey(game))} za klucz. Dotknij Skarbca.` : 'Złoto z każdego piętra, bez kluczy. Dotknij Wieży.',
          when: (t, m) => !m && t === 'lochy',
        },
      ]);
    }
    case 'arena':
      return tabSteps('arena', 'Arena', [
        { target: '.ao-go:not([disabled])', final: true, title: 'Walcz na Arenie', text: `Wygrana to ok. ${short(arenaWin(game))} złota i Żetony Areny.`, when: (t, m) => !m && t === 'arena' },
      ]);
    case 'kupiec':
      return tabSteps('nauka', 'Badanie Kupiec', [
        { target: '[data-tech="e_kupiec"] .btn', final: true, title: 'Badanie Kupiec', text: 'Każdy poziom to stała premia do złota z walki i sprzedaży.', when: (t, m) => !m && t === 'nauka' },
        { target: '[data-br="ekonomia"]', title: 'Gałąź Ekonomia', text: 'Kupiec jest w gałęzi Ekonomia.', when: (t, m) => !m && t === 'nauka' },
      ]);
    case 'prezent':
      return [{ target: '.chest.ready .btn', final: true, title: 'Prezent dnia', text: `Odbierz ${short(giftReward(game.s).gold ?? 0)} złota i rudę. Co dzień nowy prezent.`, when: (_t, m) => m?.kind === 'shop' }];
    case 'passa':
      return [{ target: '[data-ad="zloto"] .btn', final: true, title: AD_BUFFS.zloto.n, text: 'Obejrzyj krótką reklamę: przez godzinę złoto z walki ×2, także offline.', when: (_t, m) => m?.kind === 'shop' }];
    case 'sakwa':
      return [{ target: '[data-gem="zloto"] .btn', final: true, title: GEM_SHOP.zloto.n, text: `${short(gemItemReward(game.s, 'zloto').gold ?? 0)} złota od ręki za ${GEM_SHOP.zloto.cost} Klejnotów.`, when: (_t, m) => m?.kind === 'shop' }];
    case 'zadania': {
      const g = short(missionReward(game.s, 'daily').gold ?? 0);
      return [
        { target: '.mis-go', final: true, title: 'Odbierz nagrodę', text: `Każde zadanie dzienne to ${g} złota i Księgi Wiedzy.`, when: (_t, m) => m?.kind === 'missions' },
        { target: '.mis:not(.claimed)', act: 'look', title: 'Zadania dzienne', text: `Wykonaj zadanie, a dostaniesz ${g} złota. Postęp liczy się sam.`, when: (_t, m) => m?.kind === 'missions' },
      ];
    }
    case 'kalendarz':
      return [{ target: '[data-login-claim]:not([disabled])', final: true, title: 'Kalendarz', text: `Dzisiejsza nagroda: ${short(loginGold(game.s, game.s.login.idx))} złota i więcej.`, when: (_t, m) => m?.kind === 'missions' }];
    default:
      return [];
  }
}

/** Czy prowadzenie wciąż ma sens: okno docelowe otwarte albo (dla zakładek) gracz jest na drodze do miejsca. */
export const guideModalKind = (id: GoldSrcId) => guideDest(id).modal?.kind ?? null;

/** Wiersz okna „brakuje złota” — co gracz chce kupić. */
const NEED: Record<string, string> = {
  kuznia: 'Na ulepszenie kuźni brakuje', badanie: 'Na badanie brakuje', runa: 'Na poziom runy brakuje',
  przekucie: 'Na przekucie brakuje', cecha: 'Na zmianę cechy brakuje', datek: 'Na datek brakuje',
};
export const needText = (what?: string) => (what && NEED[what]) || 'Brakuje';
