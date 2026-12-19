import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../engine/game';
import type { ModalData } from '../engine/types';
import { Arena } from './Arena';
import { ModalShell, ModalView } from './Modals';
import { ProfileView } from './panels/Profile';
import { onProfile } from './profile';
import { Toasts } from './Toasts';
import { fmt, fmtShort } from './format';
import { LockIcon, TabIcon, type Tab } from './icons';
import { toast } from '../engine/context';
import { ADVENTURE, NAVS, NAV_OF, VIEW_NAME, reachText, reachTarget, type Nav } from './nav';
import { ForgeDock } from './Dock';
import { ChatPop, GoalStrip } from './Goal';
import { menuTodo } from './Menu';
import { Coach, findTarget, type CoachMark } from './Coach';
import { anyGuideDest, anyGuideModalKind, anyGuideSteps, type GuideId } from './missionGuide';
import { openClanTab } from './panels/ClanUi';
import { ClanPanel } from './panels/Clan';
import { CodexPanel } from './panels/Codex';
import { dungeonBgUrl, landBgUrl, resUrl } from '../art/render';
import { Px } from './Px';
import { DungeonPanel } from './panels/Dungeon';
import { ForgePanel } from './panels/Forge';
import { HeroPanel } from './panels/Hero';
import { LandsPanel } from './panels/Lands';
import { ResearchPanel } from './panels/Research';
import { B, FEATURES, FEATURE_IDS, ORES, TUTORIAL, landDef, logList, type FeatureId } from '../data';
import { getLang } from '../i18n/core';
import { gearHint, tutStep, tutView } from '../engine/tutorial';
import { bossEarly, bossWaiting } from '../engine/combat';
import { researchIdle } from '../engine/tech';
import { play, setSound, unlockAudio } from './sound';
import { initMusic, kickMusic, moodOf, onTrackEnd, setMood, setMusic, setTrack } from './music';
import { NoteIcon } from './MusicSheet';
import { OfflineIcon, setNetState } from './NetNote';
import { hasUpdate, isNative, onPwa } from './pwa';
import { getLink } from '../save/server';
import { googleAvailable } from '../save/google';
import { onStoreUpdate, storeUpdateReady, updateFromStore } from './storeupdate';
import { UpdateWall } from './UpdateWall';
import { initHistoryBack, initNative, notifyOn, notifyState } from './native';
import { runBack } from './back';
import { PowerSave } from './PowerSave';
import { queueModal } from './modalQueue';
import { rateDue } from './rate';
import { dungKeysLeft, dungTodo, forgeTodo, heroAny } from './todo';
import { unlockWhen } from '../engine/unlocks';
import { runeGuideSteps, runeGuideWanted } from './runeGuide';
import { ArenaPanel } from './panels/Pvp';
import { scrollToTop, setTabAutoScroll } from './tabScroll';
import { setHaptics } from './haptics';


/** Okna, których nie zamyka się obok ani „wstecz” — czekają na decyzję. */
const LOCKED = new Set<ModalData['kind']>(['dungChoice', 'labChoice', 'decide', 'intro']);
/** Okna, przy których auto-wytop i walka idą dalej (nie czekają na decyzję gracza). */
/** Przerwa między prośbą o Google a przypomnieniem o powiadomieniach. */
const NOTIFY_ASK_GAP_MS = 3 * 60000;
const NOT_BUSY = new Set<ModalData['kind']>(['chat', 'ranking', 'arena', 'menu', 'ores', 'gold']);
/** Okna, które „Pokaż” przy źródle złota zamyka, prowadząc gracza na miejsce (zwykłe okna, a nie nagrody czy decyzje). */
const GUIDE_CLOSES = new Set<ModalData['kind']>(['gold', 'item', 'menu', 'shop', 'missions', 'ranking', 'info', 'ores', 'dunginfo', 'landinfo', 'techSlot', 'look', 'event', 'chat', 'arena']);

/** Widoki odblokowywane z postępem (kłódka). */
/** Samouczek, krok „Pierwszy loch” w trakcie walki. */
const DUNG_WAIT = 'Bohater walczy sam, nic nie musisz klikać. Poczekaj, aż walka się skończy: zobaczysz podsumowanie z nagrodą.';
const TAB_FEATURE: Partial<Record<Tab, FeatureId>> = { bohater: 'bohater', nauka: 'nauka', krainy: 'krainy', lochy: 'lochy', arena: 'arena', klan: 'klan' };

export interface SaveInfo {
  mode: 'local' | 'cloud' | 'server' | 'connecting' | 'offline';
  error?: string;              // serwer odrzucił zapis
  reason?: string;             // dlaczego nie ma połączenia
  retry?: () => void;          // połącz ponownie teraz
  redeem?: (code: string) => Promise<void>;  // przejmij konto z kodu przeniesienia
  flush?: () => Promise<void>;               // zapisz teraz (np. przed odświeżeniem po aktualizacji)
  deleteAccount?: (confirm: string) => Promise<void>; // usuń konto na serwerze i zacznij od zera
}

export function App({ game, save, onReady }: { game: Game; save: SaveInfo; onReady?: () => void }) {
  setNetState(save);
  const [tab, setTab] = useState<Tab>('kuznia');
  const [, force] = useState(0);
  /** Otwarty profil gracza: `undefined` — zamknięty, `null` — własny. */
  const [profile, setProfile] = useState<string | null | undefined>(undefined);
  useEffect(() => onProfile(id => setProfile(id)), []);
  setTabAutoScroll(game.s.opts.scroll !== false); // ustawienie gracza (Kodeks → Ustawienia → Ekran)
  const queue = useRef<ModalData[]>([]);
  const clanAsking = useRef(false);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (game.s.stats.smelted === 0) queue.current.push({ kind: 'intro' });
    const off = game.on(e => {
      if (e.t === 'modal') { queueModal(queue.current, e.m); force(x => x + 1); }
      else if (e.t === 'change') force(x => x + 1);
      else if (e.t === 'sfx') play(e.k, e.r);
      else if (e.t === 'drop') play(e.rare ? 'dropRare' : 'drop');
    });
    const id = setInterval(() => {
      // Prośba o opinię: po wejściu do kolejnego aktu, gdy żadne okno nie jest otwarte (zasady: ui/rate.ts).
      if (!queue.current.length && rateDue(game.s.maxLand)) queue.current.push({ kind: 'rate' });
      // Polecany klan: raz, po samouczku i drugim bossie, gdy gracz nie ma klanu (serwer wybiera otwarty, aktywny klan).
      const s = game.s;
      if (!queue.current.length && !clanAsking.current && game.net && s.tut >= TUTORIAL.length && game.unlocked('klan') && !s.clanLvl && s.maxLand >= 2 && !s.opts.cAsk) {
        clanAsking.current = true;
        void getLink()?.clanSuggest(getLang()).then(r => {
          game.setClanAsked();
          if (r.clan) { queue.current.push({ kind: 'clanSuggest', clan: r.clan }); force(x => x + 1); }
        }).catch(() => { clanAsking.current = false; });
      }
      force(x => x + 1);
    }, 250);
    const offPwa = onPwa(() => force(x => x + 1));
    const offStore = onStoreUpdate(() => force(x => x + 1));
    // Aplikacja na telefon: powiadomienia i „wstecz” (zamyka okno; okna z decyzją zostają, bez okna — gra chowa się).
    // Najpierw najwyższe okno (rejestrują się w ModalShell), potem powrót do Kuźni z innej zakładki.
    const back = () => {
      if (runBack()) return true;
      if (tabRef.current !== 'kuznia') { goTabRef.current('kuznia'); return true; }
      return false;
    };
    void initNative(game, back);
    const offHist = initHistoryBack(back);
    force(x => x + 1);
    onReady?.();
    // Po aktualizacji „Co nowego” (raz na włączenie gry, dopóki gracz nie zaznaczy „Nie pokazuj ponownie”).
    const latestLog = logList(getLang())[0]?.id;
    if (game.s.stats.smelted > 0 && latestLog && game.s.opts.logSeen !== latestLog) { queue.current.push({ kind: 'changelog' }); force(x => x + 1); }
    // Kalendarz logowania wita gracza, który już grał (nowy gracz ma najpierw wstęp i samouczek).
    if (game.s.stats.smelted > 0 && game.unlocked('zadania') && game.canClaimLogin()) { queue.current.push({ kind: 'missions', tab: 'login' }); force(x => x + 1); }
    // Aktywna oferta specjalna (niekupiona) wita gracza przy każdym włączeniu gry: ta, która najszybciej znika.
    const offer = game.liveOffers()[0];
    if (game.s.stats.smelted > 0 && offer) { queueModal(queue.current, { kind: 'offer', id: offer }); force(x => x + 1); }
    // Na telefonie przeglądarka pozwala na dźwięk dopiero po puszczeniu palca (pointerup/touchend/click),
    // a nie przy samym dotknięciu — dlatego nasłuchujemy kilku zdarzeń i ponawiamy start muzyki.
    const unlock = () => { unlockAudio(); initMusic(); kickMusic(); };
    const evs = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
    for (const ev of evs) window.addEventListener(ev, unlock, { capture: true, passive: true });
    // W aplikacji z Google Play dźwięk wolno włączyć bez dotknięcia (MainActivity), więc muzyka rusza od razu.
    // W przeglądarce to się nie uda, dlatego zostaje start przy pierwszym geście.
    if (isNative()) unlock();
    return () => { off(); offPwa(); offStore(); offHist(); clearInterval(id); for (const ev of evs) window.removeEventListener(ev, unlock, { capture: true }); };
  }, [game]);

  // Samouczek: bieżący krok i wskazówka „palcem” (ukryta przez gracza do następnego kroku).
  const raw = tutStep(game.s);
  const step = raw && tutView(game.s, raw); // „Ulepsz kuźnię” w trakcie ulepszenia: darmowe przyspieszenie
  const [coachOff, setCoachOff] = useState('');
  /** Wskazówka po ogłoszeniu nowej funkcji („Pokaż”). */
  const [feat, setFeat] = useState<FeatureId | null>(null);
  /** „Pokaż” w oknie „Skąd wziąć złoto?”: gra prowadzi do źródła złota i wskazuje przycisk palcem (jak samouczek). */
  const [guide, setGuide] = useState<GuideId | null>(null);
  /** Samouczek Run (po odblokowaniu, raz na konto) — prowadzi palcem jak samouczek. */
  const [runeGuide, setRuneGuide] = useState(false);
  /** Zakładka, w której gracz właśnie obejrzał nową funkcję — póki w niej jest, samouczek nie ciągnie go gdzie indziej. */
  const [featTab, setFeatTab] = useState<Tab | null>(null);
  useEffect(() => { if (featTab && tab !== featTab) setFeatTab(null); }, [tab]);
  // Wybrany utwór się skończył — muzyka wraca do automatycznej i tak zostaje w ustawieniach.
  useEffect(() => onTrackEnd(() => game.setTrack(null)), []);
  // Nowe funkcje w otwartej zakładce: znika znaczek „nowe”.
  useEffect(() => { game.seenFeatures(FEATURE_IDS.filter(id => FEATURES[id].at.tab === tab)); }, [tab]);
  setSound(game.s.opts.sound, game.s.opts.vol);
  // Najpierw utwór, potem włączenie — wybór utworu przy wyłączonej muzyce od razu gra ten utwór (bez podwójnego przejścia).
  setTrack(game.s.opts.track ?? null);
  setMusic(game.s.opts.music, game.s.opts.mvol);
  setMood(moodOf(game.b.mode, !!game.b.enemy?.boss));

  /** Kiedy gra ostatnio o coś prosiła (Google) i czy już sprawdzała powiadomienia w tej sesji. */
  const askedAt = useRef(0);
  const notifyCheck = useRef(false);
  // Raz na konto, po pierwszym pokonanym bossie i samouczku: prośba o połączenie postępu z Google (aplikacja z Google Play).
  useEffect(() => {
    const gl = getLink();
    if (queue.current.length || step || game.s.opts.gAsk || game.s.stats.bosses < 1) return;
    if (!googleAvailable() || !gl?.online || gl.google) return;
    game.setGoogleAsked();
    askedAt.current = Date.now();
    queue.current.push({ kind: 'google' });
    force(x => x + 1);
  });

  // Raz na konto, po pokonaniu bossa pierwszej krainy (aplikacja na telefon): gdy powiadomienia nie działają —
  // przypomnienie, co dają. Nie zaraz po innej prośbie (np. o Google): najpierw chwila gry.
  useEffect(() => {
    if (notifyCheck.current || queue.current.length || step || game.s.opts.nAsk || !game.s.cleared[0] || !isNative()) return;
    if (Date.now() - askedAt.current < NOTIFY_ASK_GAP_MS) return;
    notifyCheck.current = true;
    void notifyState().then(st => {
      if (st === 'web') return;
      game.setNotifyAsked();
      if (notifyOn(game, st)) return; // już działają — nie ma o co prosić
      queue.current.push({ kind: 'notifyAsk' });
      force(x => x + 1);
    }).catch(() => { notifyCheck.current = false; });
  });

  // Samouczek Run: zaczyna się sam po odblokowaniu Run (gdy nie ma okien ani innego prowadzenia).
  useEffect(() => {
    if (runeGuide || guide || feat || queue.current.length || !runeGuideWanted(game, !!raw)) return;
    setRuneGuide(true);
  });

  // Wstęp jest dla nowego gracza — znika, gdy z serwera przyszedł zapis z postępem.
  if (queue.current[0]?.kind === 'intro' && game.s.stats.smelted > 0) queue.current.shift();
  const modal = queue.current[0] ?? null;
  // Okno z decyzją wstrzymuje auto-wytop; czat, rankingi, arena i menu nie.
  game.uiBusy = !!modal && !NOT_BUSY.has(modal.kind);
  const close = () => { queue.current.shift(); force(x => x + 1); };
  const open = (m: ModalData) => { queue.current.unshift(m); force(x => x + 1); };
  const goTab = (t: Tab, scroll = false) => {
    const f = TAB_FEATURE[t];
    if (f && !game.unlocked(f)) { open({ kind: 'locked', id: f }); return; }
    setTab(t);
    if (scroll) panelRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  };
  /** „Pokaż” przy źródle złota: zamyka okno, otwiera miejsce (zakładkę albo okno) i włącza wskazówkę palcem. */
  const startGuide = (id: GuideId) => {
    // Zamyka okno złota i okna, z których gracz do niego przyszedł (np. przedmiot z przekuwaniem), ale nie nagrody w kolejce.
    while (queue.current[0] && GUIDE_CLOSES.has(queue.current[0].kind)) queue.current.shift();
    force(x => x + 1);
    setGuide(id);
    setFeat(null);
    const d = anyGuideDest(id, game);
    if (d.tab) goTab(d.tab, true);
    if (d.clan) openClanTab(d.clan);
    if (d.modal) open(d.modal);
  };
  // Prowadzenie się kończy, gdy gracz zamknie okno docelowe (Sklep, Zadania) albo wyjdzie z zakładki docelowej.
  const modalKind = modal?.kind ?? null;
  useEffect(() => {
    if (!guide) return;
    const mk = anyGuideModalKind(guide, game);
    const d = anyGuideDest(guide, game);
    if (mk ? modalKind !== mk : !!d.tab && tab !== d.tab && !modalKind) setGuide(null);
  }, [tab, modalKind]);
  /** Krainy · Lochy · Arena: po przełączeniu pasek zakładek jedzie na górę ekranu — widać go i treść od początku. */
  const advSegRef = useRef<HTMLDivElement>(null);
  const pickAdv = (t: Tab) => {
    const f = TAB_FEATURE[t];
    goTab(t);
    if (f && !game.unlocked(f)) return;
    scrollToTop(advSegRef.current);
  };
  // Dla przycisku „wstecz” (rejestrowanego raz przy starcie) — bieżąca zakładka i przełączanie.
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const goTabRef = useRef(goTab);
  goTabRef.current = goTab;
  /** Ostatnio oglądana część Przygody (przycisk na dole wraca do niej). */
  const lastAdv = useRef<Tab>('krainy');
  if (ADVENTURE.includes(tab)) lastAdv.current = tab;
  const nav = NAV_OF[tab];
  const goNav = (n: Nav) => {
    if (n === 'menu') { open({ kind: 'menu' }); return; }
    if (n === 'nauka' && !game.unlocked('nauka')) { open({ kind: 'locked', id: 'nauka' }); return; }
    if (n === 'przygoda') { goTab(lastAdv.current); return; }
    goTab(n);
  };

  // Wysokość dolnego paska (kowadło, czat, zakładki) — tyle miejsca zostawia strona pod treścią.
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--bottom-h', Math.ceil(el.getBoundingClientRect().height) + 'px'));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** „Pokaż” w pasku samouczka: znowu wskazuje palcem bieżący krok. */
  const showStep = () => { setCoachOff(''); setFeat(null); };
  /** Przycisk w nagłówku: zablokowany — okno z kłódką, inaczej akcja (i koniec znaczka „nowe”). */
  const headBtn = (id: FeatureId, act: () => void) => () => {
    if (!game.unlocked(id)) { open({ kind: 'locked', id }); return; }
    game.seenFeatures([id]);
    act();
  };
  const s = game.s;
  const mt = menuTodo(game, save.mode === 'server');
  setHaptics(s.opts.vibe !== false);

  // Wskazówka palcem: najpierw nowa funkcja (po „Pokaż” w ogłoszeniu), potem bieżący krok samouczka.
  // `navHint` — wskazówka, jak dojść do miejsca (może świecić też nad otwartym Menu).
  let mark: (CoachMark & { key: string }) | null = null;
  let navHint = false;
  /** Bieżący krok prowadzenia do źródła złota (pierwszy pasujący, którego cel widać). */
  let gstep: ReturnType<typeof anyGuideSteps>[number] | null = null;
  /** Bieżący krok samouczka Run. */
  let rstep: ReturnType<typeof runeGuideSteps>[number] | null = null;
  const runeOn = !guide && (runeGuide || feat === 'runy');
  if (guide) {
    const steps = anyGuideSteps(guide, game);
    gstep = steps.find(x => x.when(tab, modal) && !!findTarget(x.target)) ?? null;
    if (gstep) mark = { key: `g:${guide}:${steps.indexOf(gstep)}`, target: gstep.target, title: gstep.title, text: gstep.text, act: gstep.act };
  } else if (runeOn) {
    const steps = runeGuideSteps(game);
    rstep = steps.find(x => x.when(tab, modal) && !!findTarget(x.target)) ?? null;
    if (rstep) mark = { key: `r:${steps.indexOf(rstep)}:${rstep.title}`, target: rstep.target, title: rstep.title, text: rstep.text, act: rstep.act };
  } else if (feat) {
    const F = FEATURES[feat];
    const where = F.at.inTab;
    if (where && tab !== where) {
      mark = { key: `f:${feat}:tab`, target: reachTarget(where), title: `Nowość: ${F.n}`, text: reachText(where) };
      navHint = true;
    } else if (F.at.tab) {
      const deep = NAV_OF[F.at.tab] !== F.at.tab;
      mark = { key: `f:${feat}`, target: reachTarget(F.at.tab), title: `Nowość: ${F.n}`, text: deep ? `${F.d} ${reachText(F.at.tab)}` : F.d };
      navHint = true;
    } else if (F.at.btn === 'zadania' || F.at.btn === 'czat') {
      mark = { key: `f:${feat}`, target: [F.target, '[data-tab="menu"]'], title: `Nowość: ${F.n}`, text: `${F.d} Otwórz Menu → ${F.at.btn === 'czat' ? 'Czat' : 'Zadania'}.` };
      navHint = true;
    } else {
      mark = { key: `f:${feat}`, target: F.target, title: `Nowość: ${F.n}`, text: F.d };
    }
  } else if (step && coachOff !== step.id) {
    const gear = gearHint(s);
    const waiting = step.id === 'boss1' && bossWaiting(game.ctx);
    if (step.id === 'dung1' && game.b.mode === 'dung') {
      // Walka w lochu toczy się sama: zamiast dłoni na lochu (gracz myślał, że ma coś klikać) obwódka areny i prośba o cierpliwość.
      mark = { key: 'dung1:fight', target: '.arena', title: 'Walka w lochu', text: DUNG_WAIT, act: 'look' };
    } else if (tab !== step.tab) {
      // Poza zakładką kroku zawsze droga z powrotem (gracz nie może zostać bez wskazówki).
      mark = { key: `${step.id}:tab`, target: reachTarget(step.tab), title: step.t, text: reachText(step.tab) };
      navHint = true;
    } else if (gear && (!waiting || game.b.bossLost === s.cur.land)) {
      // Zamiast czekać na bohatera: kuj dalej, póki są puste miejsca i ruda. Po przegranej z bossem też najpierw to,
      // zamiast od razu wskazywać „Wyzwij” (gracz przegrywałby w kółko z połową ekwipunku).
      const lost = waiting && game.b.bossLost === s.cur.land;
      mark = { key: `${step.id}:gear`, target: '.dock-go', title: lost ? 'Wzmocnij się przed bossem' : 'Wypełnij ekwipunek',
        text: `Bohater nosi ${gear.worn}/8 przedmiotów, a masz ${fmt(gear.ore)} × ${ORES[s.oreSel].n}. Kuj dalej, każdy nowy przedmiot to więcej Mocy na bossa.` };
    } else if (step.id === 'boss1') {
      // Przycisk bossa jest dopiero na 10. etapie — wcześniej tylko obwódka paska etapów, bez dłoni.
      mark = waiting ? { key: 'boss1:go', target: '.arena-actions .btn', title: step.t, text: step.d }
        : bossEarly(game.ctx) ? { key: 'boss1:go', target: '.arena-actions .btn', title: step.t, text: step.d } // bez słowa o skrócie (to tylko samouczek)
        : { key: 'boss1:look', target: '.arena .track', title: step.t, text: step.d, act: 'look' };
    } else mark = { key: step === raw ? step.id : `${step.id}:run`, target: step.target, title: step.t, text: step.d, act: step.act };
  }
  // Nad oknami wskazówka tylko w Menu (droga do funkcji) i przy decyzji o pierwszej broni (krok „Załóż broń”).
  // Prowadzenie do źródła złota świeci także nad oknem, do którego prowadzi (Sklep, Zadania, okno lochu).
  const coachOn = !!mark && (!!gstep || !modal || (modal.kind === 'menu' && navHint) || (!feat && modal.kind === 'decide' && step?.id === 'equip1'));
  const endRunes = () => { setRuneGuide(false); if (feat === 'runy') setFeat(null); game.setRuneTutDone(); };
  const hideCoach = () => { if (guide) setGuide(null); else if (runeOn) endRunes(); else if (feat) setFeat(null); else if (step) setCoachOff(step.id); };
  const tapCoach = () => {
    if (guide) { if (gstep?.final) setGuide(null); return; }
    if (runeOn) { if (rstep?.final) endRunes(); return; }
    if (!feat || mark?.key !== `f:${feat}`) return;
    const F = FEATURES[feat];
    setFeat(null);
    setFeatTab(F.at.inTab ?? F.at.tab ?? tab);
  };
  const elTab = tab === 'kuznia' && s.forge.lvl >= B.ELEM_FORGE_LVL;
  /** Czerwone kropki w Przygodzie: zostały dziś klucze do lochów albo walki na Arenie. */
  const advDots: Partial<Record<Tab, boolean>> = { lochy: dungTodo(game) };
  return (
    <>
      {/* Na Kuźni od poziomu domieszek nad przyciskiem rudy wystaje „dobudówka” — treść i dymek czatu robią jej miejsce. */}
      <div class={`app${elTab ? ' el-tab' : ''}`}>
        <header class="hud">
          <button class="hud-chip gold" data-btn="zloto" onClick={() => open({ kind: 'gold' })} aria-label={`Złoto: ${fmt(s.gold)}. Skąd wziąć złoto`}>
            <Px src={resUrl('zloto')} size={22} /><b>{fmtShort(s.gold)}</b>
          </button>
          <button class={`hud-chip gems${game.unlocked('sklep') ? '' : ' locked'}`} data-btn="sklep" onClick={headBtn('sklep', () => open({ kind: 'shop', tab: 'klejnoty' }))}
            aria-label={game.unlocked('sklep') ? `Klejnoty: ${fmt(s.gems)}. Kup w sklepie` : `Klejnoty: ${fmt(s.gems)}. Sklep zablokowany`}>
            <Px src={resUrl('klejnot')} size={22} /><b>{fmtShort(s.gems)}</b>
            {game.unlocked('sklep') ? <i class="plus" aria-hidden="true">+</i> : <LockIcon />}
          </button>
          <span class="hud-gap" />
          {s.speed > 1 && <span class="speed-badge" title="Tempo testowe">×{s.speed}</span>}
          {(save.error || save.mode === 'offline' || save.mode === 'connecting') && (
            <button class={`net-pill ${save.mode}`} title={save.error ?? save.reason}
              onClick={() => {
                if (save.error) { toast(game.ctx, `Serwer odrzucił zapis: ${save.error}`, 'bad'); return; }
                if (save.mode === 'offline' && save.retry) {
                  // Dotknięcie „Offline” od razu próbuje połączyć (gra i tak próbuje sama co kilka sekund).
                  toast(game.ctx, `Łączę ponownie… ${save.reason ? `(${save.reason})` : ''}`.trim());
                  save.retry();
                  return;
                }
                toast(game.ctx, save.reason || (save.mode === 'connecting' ? 'Łączenie z serwerem…' : 'Brak połączenia z serwerem, gra zapisuje się na telefonie.'));
              }}>
              {save.error ? 'Zapis odrzucony' : save.mode === 'connecting' ? 'Łączenie…' : <><OfflineIcon />Offline · dotknij, aby połączyć</>}
            </button>
          )}
          <button class={`hud-mus${s.opts.music ? '' : ' off'}`} data-btn="muzyka" onClick={() => open({ kind: 'music' })}
            aria-label={s.opts.music ? 'Muzyka: wybierz utwór' : 'Muzyka wyłączona. Włącz albo wybierz utwór'}>
            <NoteIcon off={!s.opts.music} />
          </button>
          <div class="hud-chip moc" title="Moc bohatera"><Px src={resUrl('moc')} size={20} /><b>{fmtShort(game.stats.power)}</b></div>
        </header>
        <GoalStrip game={game} step={step} hint={!coachOn} onShow={showStep} onMissions={t => headBtn('zadania', () => open({ kind: 'missions', tab: t }))()} />
        <Arena game={game} onTab={t => goTab(t, true)} onInfo={land => open({ kind: 'landinfo', land })} onAd={what => open({ kind: 'adOffer', what })} onPass={() => open({ kind: 'shop', tab: 'przepustka' })} onEvent={() => open({ kind: 'event' })} onOffer={id => open({ kind: 'offer', id, top: true })} />
        <main class="panel" ref={panelRef}>
          {nav === 'przygoda' && (
            <div ref={advSegRef} class={`seg ${ADVENTURE.length === 3 ? 'seg3' : 'seg2'} adv-seg adv-pics`} role="tablist" aria-label="Przygoda">
              {ADVENTURE.map(t => {
                const f = TAB_FEATURE[t]!;
                const locked = !game.unlocked(f);
                const ev = t === 'lochy' && tab !== 'lochy' && game.eventTodo() > 0;
                const dot = !ev && tab !== t && !locked && advDots[t];
                // Kafelki z obrazkiem: kraina, w której walczysz, i lochy z liczbą kluczy na dziś.
                const keys = t === 'lochy' ? dungKeysLeft(game) : 0;
                const sub = locked ? unlockWhen(f) : t === 'krainy' ? landDef(s.cur.land).n : ev ? 'nagrody wydarzenia czekają' : keys > 0 ? `klucze na dziś: ${keys}` : 'klucze wrócą jutro';
                const bg = t === 'krainy' ? landBgUrl(s.cur.land) : dungeonBgUrl('krypta');
                return (
                  <button key={t} role="tab" data-tab={t} aria-selected={tab === t} class={`adv-pic${tab === t ? ' on' : ''}${locked ? ' locked' : ''}`} onClick={() => pickAdv(t)} style={{ '--bg': `url(${bg})` } as Record<string, string>}>
                    <span class="adv-ic" aria-hidden="true">{locked ? <LockIcon /> : <TabIcon tab={t} />}</span>
                    <span class="adv-txt"><b>{VIEW_NAME[t]}</b><small>{sub}</small></span>
                    {ev && <i class="seg-badge">!</i>}
                    {dot && <i class="tab-dot" aria-label="zostały klucze do lochów" />}
                  </button>
                );
              })}
            </div>
          )}
          {nav === 'menu' && (
            <div class="view-head">
              <button class="modal-back" onClick={() => open({ kind: 'menu' })} aria-label="Wróć do Menu"><span aria-hidden="true">‹</span> Menu</button>
              <span class="vh-t">{VIEW_NAME[tab]}</span>
            </div>
          )}
          {tab === 'kuznia' && <ForgePanel game={game} onGold={need => open({ kind: 'gold', need, what: 'kuznia' })} onInfo={k => open({ kind: 'info', k })} onFound={() => open({ kind: 'found' })} onMix={what => open({ kind: 'mix', what })} onDecide={() => open({ kind: 'decide' })} onPick={() => open({ kind: 'ores' })} />}
          {tab === 'bohater' && <HeroPanel game={game} onItem={item => open({ kind: 'item', item })} />}
          {tab === 'nauka' && <ResearchPanel game={game} />}
          {tab === 'krainy' && <LandsPanel game={game} onInfo={land => open({ kind: 'landinfo', land })} />}
          {tab === 'klan' && <ClanPanel game={game} online={save.mode === 'server'} openChat={() => open({ kind: 'chat', ch: 'clan' })} />}
          {tab === 'lochy' && <DungeonPanel game={game} onInfo={id => open({ kind: 'dunginfo', id })} />}
          {tab === 'arena' && <ArenaPanel game={game} online={save.mode === 'server'} />}
          {tab === 'kodeks' && <CodexPanel game={game} save={save} onReset={() => open({ kind: 'reset' })} onRanking={() => open({ kind: 'ranking' })} onFeedback={() => open({ kind: 'feedback' })} />}
        </main>
      </div>
      <PowerSave awake={s.opts.awake !== false} dim={s.opts.dim !== false} />
      {/* Nowa wersja gry: cały ekran prosi o aktualizację (przy każdej nowej wersji). */}
      {(storeUpdateReady() || hasUpdate()) && (
        <UpdateWall store={storeUpdateReady()}
          onShow={() => { void (save.flush?.() ?? Promise.resolve()).catch(() => {}); }}
          onUpdate={async () => {
            await (save.flush?.() ?? Promise.resolve()).catch(() => {});
            if (storeUpdateReady()) await updateFromStore();
            else location.reload();
          }} />
      )}
      <div class="tabs" ref={bottomRef}>
        <div class={`tabs-wrap${elTab ? ' el-tab' : ''}`}>
          <ChatPop game={game} onOpen={ch => { game.seenFeatures(['czat']); open({ kind: 'chat', ch }); }} />
          {tab === 'kuznia' && <ForgeDock game={game} onElem={() => open({ kind: 'mix', what: 'el' })} onUniq={() => open({ kind: 'mix', what: 'set' })} onPick={() => open({ kind: 'ores' })} onDecide={() => open({ kind: 'decide' })} onAuto={() => open({ kind: 'auto' })} />}
          <nav class="tabs-in" aria-label="Zakładki">
            {NAVS.map(([id, n]) => {
              const locked = id === 'bohater' ? !game.unlocked('bohater') : id === 'przygoda' ? !game.unlocked('krainy') && !game.unlocked('lochy') : id === 'nauka' ? !game.unlocked('nauka') : false;
              const on = id === 'menu' ? nav === 'menu' || modal?.kind === 'menu' : nav === id;
              return (
                <button key={id} data-tab={id} class={`tab tab-${id}${on ? ' on' : ''}${locked ? ' locked' : ''}`} aria-current={on && id !== 'menu' ? 'page' : undefined}
                  aria-haspopup={id === 'menu' ? 'dialog' : undefined} aria-label={locked ? `${n}: zablokowane` : undefined} onClick={() => goNav(id)}>
                  <span class="tab-ic">{locked ? <LockIcon /> : <TabIcon tab={id} />}</span><span>{n}</span>
                  {id === 'kuznia' && nav !== 'kuznia' && forgeTodo(game) && <i class="tab-dot" aria-label="znaleziska czekają" />}
                  {id === 'bohater' && nav !== 'bohater' && !locked && heroAny(game) && <i class="tab-dot" aria-label="coś do otwarcia" />}
                  {id === 'przygoda' && ((tab !== 'lochy' && game.eventTodo() > 0) || (nav !== 'przygoda' && !locked && advDots.lochy))
                    && <i class="tab-dot" aria-label="w Przygodzie coś czeka" />}
                  {id === 'nauka' && nav !== 'nauka' && !locked && researchIdle(game.s) && <i class="tab-dot" aria-label="można zacząć badanie" />}
                  {id === 'menu' && (mt.n > 0 ? <i class="tab-num">{mt.n > 99 ? '99+' : mt.n}</i> : mt.dot && <i class="tab-dot" aria-label="w menu coś do odebrania" />)}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
      {modal && (
        <ModalShell name={modal.kind} locked={LOCKED.has(modal.kind)} onClose={close} cls={modal.kind === 'menu' || modal.kind === 'auto' || modal.kind === 'music' ? 'sheet' : modal.kind === 'ores' ? 'sheet ores-sheet' : ''}>
          <ModalView m={modal} game={game} close={close} goTab={t => goTab(t)} onFeature={id => setFeat(id)} onGuide={startGuide} />
        </ModalShell>
      )}
      {profile !== undefined && (
        <ModalShell name="profil" locked={false} onClose={() => setProfile(undefined)}>
          <ProfileView game={game} id={profile} close={() => setProfile(undefined)} />
        </ModalShell>
      )}
      {coachOn && mark && <Coach key={mark.key} mark={mark} onHide={hideCoach} onTap={tapCoach} />}
      <Toasts game={game} modal={!!modal} />
    </>
  );
}
