// „Idź” przy zadaniu: dokąd prowadzi i kroki wskazówki palcem (jak „Pokaż” przy źródłach złota).
import { bossWaiting } from '../engine/combat';
import type { Game } from '../engine/game';
import type { MissionKind } from '../engine/types';
import type { ClanTab } from './panels/ClanLife';
import { guideDest, guideModalKind, guideSteps, type GoldSrcId, type GuideStep } from './goldSources';
import type { Tab } from './icons';
import type { ModalData } from '../engine/types';
import { reachTarget, reachText } from './nav';

/** Prowadzenie: do źródła złota albo do miejsca zadania (`m:<rodzaj>`). */
export type GuideId = GoldSrcId | `m:${MissionKind}`;
export const missionGuide = (k: MissionKind): GuideId => `m:${k}`;
const isMission = (id: GuideId): id is `m:${MissionKind}` => id.startsWith('m:');

export interface GuideDest { tab?: Tab; modal?: ModalData; clan?: ClanTab }

/** Boss krainy czeka (albo Leże Bossów jest zamknięte): prowadzenie do walki w krainie, inaczej do Leża. */
const bossHere = (game: Game) => bossWaiting(game.ctx) || !game.ctx.s.cleared[0];

function missionDest(k: MissionKind, game: Game): GuideDest {
  switch (k) {
    case 'smelt': case 'jump': case 'refine': case 'mix': return { tab: 'kuznia' };
    case 'bossTry': case 'boss': return bossHere(game) ? { tab: 'krainy' } : { tab: 'lochy' };
    case 'stage': return { tab: 'krainy' };
    case 'dung': case 'dungEv': case 'dungMix': return { tab: 'lochy' };
    case 'arena': case 'arenaWin': return { tab: 'arena' };
    case 'donate': return { tab: 'klan', clan: 'kuznia' };
    case 'cboss': return { tab: 'klan', clan: 'boss' };
    case 'dragon': return { tab: 'klan', clan: 'smok' };
    case 'war': return { tab: 'klan', clan: 'wojna' };
    case 'join': case 'clanPts': return { tab: 'klan' };
    case 'rune': case 'scroll': case 'pet': case 'saddle': return { tab: 'bohater' };
    case 'research': return { tab: 'nauka' };
    case 'evpts': return { modal: { kind: 'event' } };
  }
  return {};
}

function missionSteps(k: MissionKind, game: Game): GuideStep[] {
  const on = (tab: Tab) => (t: Tab, m: ModalData | null) => !m && t === tab;
  const reach = (tab: Tab, title: string, steps: GuideStep[]): GuideStep[] => [
    ...steps,
    { target: reachTarget(tab), title, text: reachText(tab), when: (t, m) => !m && t !== tab },
  ];
  /** Podzakładka Bohatera, potem przycisk na niej. */
  const hero = (sub: string, subName: string, target: string, title: string, text: string): GuideStep[] => reach('bohater', title, [
    { target, final: true, title, text, when: on('bohater') },
    { target: `[data-sub="${sub}"]`, title, text: `Otwórz zakładkę ${subName}.`, when: on('bohater') },
  ]);
  /** Zakładka klanu, potem przycisk akcji. */
  const clan = (ct: ClanTab, ctName: string, go: string, title: string, text: string): GuideStep[] => reach('klan', title, [
    { target: `[data-go="${go}"]:not([disabled])`, final: true, title, text, when: on('klan') },
    { target: [`[data-ctab="${ct}"]`, `[data-cgroup="${ct === 'kuznia' ? 'kuznia' : 'walki'}"]`], title, text: `Otwórz zakładkę ${ctName}.`, when: on('klan') },
  ]);
  /** Lochy: wiersz lochu, potem „Wejdź”. */
  const dung = (row: string, title: string, text: string, go: string): GuideStep[] => reach('lochy', title, [
    { target: '.di-go', final: true, title, text: go, when: (_t, m) => m?.kind === 'dunginfo' },
    { target: row, title, text, when: on('lochy') },
  ]);
  switch (k) {
    case 'smelt':
      return reach('kuznia', 'Wytop', [{ target: '.btn-forge', final: true, title: 'Wytop', text: 'Dotknij Wytop: ruda zamieni się w przedmiot. Auto-wytop też się liczy.', when: on('kuznia') }]);
    case 'jump':
      return reach('kuznia', 'Przeskok', [{ target: '.btn-forge', final: true, title: 'Przeskok', text: 'Przeskok to przedmiot rzadszy niż zwykle z tej rudy. Trafia się sam przy wytopie.', when: on('kuznia') }]);
    case 'refine':
      return reach('kuznia', 'Rafinacja rud', [
        { target: '.refine .btn.primary:not([disabled])', final: true, title: 'Rafinacja rud', text: 'Zamień tańszą rudę na lepszą. Dotknij Wszystko.', when: on('kuznia') },
        { target: '.refine', act: 'look', title: 'Rafinacja rud', text: 'Rafinacja jest niżej na ekranie Kuźni.', when: on('kuznia') },
      ]);
    case 'mix':
      return reach('kuznia', 'Domieszka żywiołu', [{ target: ['.dock-el', '.mixbtn'], final: true, title: 'Domieszka żywiołu', text: 'Wybierz domieszkę i wytop przedmiot. Przedmiot dostanie premię żywiołu.', when: on('kuznia') }]);
    case 'bossTry': case 'boss':
      if (bossHere(game)) {
        return [
          { target: '.arena-actions .btn', final: true, title: 'Wyzwij bossa', text: 'Boss czeka na 10. etapie. Pokonaj go, a otworzysz następną krainę.', when: () => true },
          { target: '.arena .track', act: 'look', final: true, title: 'Boss krainy', text: 'Boss czeka na 10. etapie. Bohater dojdzie tam sam.', when: () => true },
        ];
      }
      return dung('[data-dung="leza"]', 'Leże Bossów', 'Tu walczysz z silniejszymi wersjami pokonanych bossów. Dotknij Leża.', 'Wybierz bossa i wejdź.');
    case 'stage':
      return [{ target: '.arena .track', act: 'look', final: true, title: 'Nowe etapy', text: 'Bohater idzie naprzód sam. Lepszy ekwipunek to szybsze etapy.', when: () => true }];
    case 'dung':
      return dung('.dungrow:not(.spent)', 'Lochy', 'Wybierz loch z kluczem. Klucze wracają codziennie.', 'Wejdź do lochu.');
    case 'dungMix':
      return dung('.dungrow:not(.spent):not(.cur)', 'Różne lochy', 'Zagraj w dwóch różnych lochach. Każdy daje coś innego.', 'Wejdź do lochu.');
    case 'dungEv':
      return dung('[data-dung="sezon"]', 'Loch sezonowy', 'Loch wydarzenia daje punkty wydarzenia. Dotknij go.', 'Wejdź do lochu.');
    case 'arena': case 'arenaWin':
      return reach('arena', 'Arena', [{ target: '.ao-go:not([disabled])', final: true, title: 'Walcz na Arenie', text: 'Wybierz rywala i dotknij Walcz. Z łatwym rywalem łatwiej o wygraną.', when: on('arena') }]);
    case 'donate':
      return clan('kuznia', 'Wspólna Kuźnia', 'donate', 'Datek', 'Datek rozwija Wspólną Kuźnię, z której premii korzysta cały klan.');
    case 'cboss':
      return clan('boss', 'Boss', 'cboss', 'Boss klanu', 'Atakuj bossa razem z klanem. Za pokonanie są skrzynie dla wszystkich.');
    case 'dragon':
      return clan('smok', 'Smok', 'dragon', 'Smocze Leże', 'Atakuj smoka razem z klanem. Każda faza to skrzynia.');
    case 'war':
      return clan('wojna', 'Wojna', 'war', 'Wojna klanów', 'Wybierz obrońcę i atakuj. Wygrane dają punkty dla klanu.');
    case 'join':
      return reach('klan', 'Klan', [{ target: '[data-go="join"]:not([disabled])', final: true, title: 'Dołącz do klanu', text: 'Wybierz klan i dołącz. W klanie są datki, boss, smok i wojny.', when: on('klan') }]);
    case 'clanPts':
      return reach('klan', 'Skrzynia tygodnia klanu', [{ target: '[data-cgroup="klan"]', final: true, title: 'Punkty dla klanu', text: 'Datki, ataki i pomoc dają punkty do Skrzyni tygodnia klanu.', when: on('klan') }]);
    case 'rune': {
      const [fin, ...rest] = hero('runes', 'Runy', '.rup:not([disabled]):not(.rup-gold)', 'Runa', 'Runa wzmacnia każdy przedmiot w tym miejscu, na zawsze. Dotknij +1.');
      // Na żadną runę nie stać: obwódka run i podpowiedź, skąd wziąć rudę.
      return [fin, { target: '.rup', act: 'look', final: true, title: 'Runa', text: 'Na runę brakuje rudy albo złota. „Farmuj tam” pokaże krainę z tą rudą.', when: on('bohater') }, ...rest];
    }
    case 'scroll':
      return hero('skills', 'Umiejętności', '.btn-scroll:not([disabled])', 'Zwój zaklęć', 'Zwój losuje umiejętność. Kopie podnoszą jej poziom.');
    case 'pet':
      return [
        { target: '.cup-go:not([disabled])', final: true, title: 'Ulepsz', text: 'Wyższy poziom to większa premia towarzysza.', when: (_t, m) => m?.kind === 'compUp' },
        ...hero('pets', 'Chowaniec', '.comp-up', 'Towarzysz', 'Ulepsz chowańca za Kamienie.'),
      ];
    case 'saddle':
      return hero('mounts', 'Wierzchowiec', '.saddle-go:not([disabled])', 'Siodło', 'Siodło losuje wierzchowca. Kopie dają gwiazdki.');
    case 'research':
      return reach('nauka', 'Akademia', [{ target: '.ak-node .btn.primary:not([disabled])', final: true, title: 'Badanie', text: 'Badanie daje stałą premię. Dotknij Badaj przy wybranym badaniu.', when: on('nauka') }]);
    case 'evpts':
      return [{ target: '.ev-card, .modal .card', act: 'look', final: true, title: 'Wydarzenie', text: 'Punkty wydarzenia zdobywasz grając: walka, wytop, lochy. Progi dają nagrody.', when: (_t, m) => m?.kind === 'event' }];
  }
  return [];
}

export function anyGuideDest(id: GuideId, game: Game): GuideDest {
  return isMission(id) ? missionDest(id.slice(2) as MissionKind, game) : guideDest(id);
}
export function anyGuideSteps(id: GuideId, game: Game): GuideStep[] {
  return isMission(id) ? missionSteps(id.slice(2) as MissionKind, game) : guideSteps(id, game);
}
export function anyGuideModalKind(id: GuideId, game: Game): ModalData['kind'] | null {
  return isMission(id) ? missionDest(id.slice(2) as MissionKind, game).modal?.kind ?? null : guideModalKind(id);
}
