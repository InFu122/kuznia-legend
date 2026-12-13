import { render } from 'preact';
import { DEFAULT_NAME } from './engine/nick';
import { B, R, rGe } from './data';
import { Game } from './engine/game';
import { migrate, newState } from './engine/state';
import type { GameState } from './engine/types';
import { toast } from './engine/context';
import { ChatLink, setChat } from './save/chat';
import { CLAN_SYNC_MS, clanLife } from './save/clanlife';
import { ServerError, ServerLink, serverConfig, setFlush, setGoogleSwitch, setLink } from './save/server';
import { clearLocal, connectArtifactCloud, loadLocal, saveCloud, saveLocal } from './save/storage';
import { App, type SaveInfo } from './ui/App';
import { initPwa } from './ui/pwa';
import { initStoreUpdate } from './ui/storeupdate';
import { recoverPurchases } from './ui/billing';
import { gemsText } from './ui/texts';
import { bootDone, bootStep, bootWait } from './ui/boot';
import { watchErrors } from './ui/report';
import { initLang } from './i18n/lang';
import { addNames } from './i18n/core';
import './ui/fonts.css';
import './ui/styles.css';

/**
 * Kolejne próby połączenia z serwerem po zerwaniu: szybko na początku, potem rzadziej (5 s, 10 s, 20 s, 40 s, dalej co minutę).
 * Powrót do gry i odzyskanie sieci próbują od razu.
 */
const RETRY_STEPS = [5000, 10000, 20000, 40000, 60000];
/** Co ile gra uzupełnia u serwera zapas przedmiotów dawnych kowali (Zapomniana Zbrojownia). */
const GHOST_MS = 120000;

/** Czytelny powód braku połączenia z serwerem (widać go w Kodeksie). */
function why(e: unknown): string {
  if (e instanceof ServerError) {
    if (e.status === 401) return 'serwer odrzucił klucz gry: klucz w grze różni się od NAKAMA_SERVER_KEY (przebuduj: docker compose up -d --build)';
    return `błąd serwera ${e.status}: ${e.message}`;
  }
  if (e instanceof DOMException && e.name === 'AbortError') return 'serwer nie odpowiedział w 10 sekund';
  return 'brak połączenia z serwerem (' + (e instanceof Error ? e.message : String(e)) + ')';
}

/** Najdłużej tyle od startu strony ekran ładowania czeka na odpowiedź Google Play o nowej wersji. */
const STORE_CHECK_MAX_MS = 5000;

function boot(hotData?: { s?: string }) {
  bootStep(45, 'Wczytywanie zapisu…');
  const now = Date.now();
  let fromHot = false;
  let state = null;
  if (hotData?.s) { try { state = migrate(JSON.parse(hotData.s), now); fromHot = true; } catch { state = null; } }
  state ??= loadLocal(now) ?? newState(now);

  // Z serwerem gra liczy czas od zegara serwera (dzienne resety, klucze, misje).
  const cfg = serverConfig();
  const link = cfg ? new ServerLink(cfg) : null;
  setLink(link);
  const game = new Game(state, { now: () => Date.now() + (link?.offset ?? 0), net: !!link });
  addNames([state.name]);
  const save: SaveInfo = { mode: link ? 'connecting' : 'local' };
  let cloud: Awaited<ReturnType<typeof connectArtifactCloud>> = null;

  /** Przyjmuje nowszy zapis z innego urządzenia i nalicza czas nieobecności. `force` — bez porównywania dat. */
  const adopt = (remote: GameState, force = false) => {
    const s = migrate(remote, Date.now());
    if (!force && (s.savedAt || 0) <= (game.s.savedAt || 0)) return false;
    game.load(s);
    game.offline(Date.now() - (s.lastSeen || Date.now()));
    return true;
  };

  /** Nick nadaje serwer (unikalny); nowy gracz dowiaduje się, jak go zmienić. */
  const takeName = (r: { name?: string; newName?: boolean }) => {
    if (!r.name || r.name === game.s.name) return;
    const wanted = game.s.name;
    game.applyServerName(r.name);
    if (!r.newName) return;
    // Nowy gracz jeszcze w oknie powitalnym (imię wybierze za chwilę) — bez komunikatu.
    if (wanted === DEFAULT_NAME) { if (game.s.stats.smelted > 0) toast(game.ctx, `Twój nick: ${r.name}. Zmienisz go w Kodeksie → Konto.`, 'good'); }
    else toast(game.ctx, `Imię „${wanted}” jest już zajęte, grasz jako ${r.name}. Zmienisz je w Kodeksie → Konto.`, 'good');
  };

  /** Czat i klan startują po pierwszym udanym połączeniu z serwerem. */
  let chat: ChatLink | null = null;
  const startChat = (l: ServerLink) => {
    if (chat) return;
    chat = new ChatLink(l);
    chat.onDivine = m => toast(game.ctx, m.t, 'good');
    setChat(chat);
    void chat.start();
    l.clanInfo().then(i => chat?.setClan(i.clan?.id ?? null, i.clan?.name ?? '', i.clan?.ann ?? '')).catch(() => {});
  };
  // Przedmiot Mityczny albo Boski: wpis na czacie klanu (serwer sprawdza, czy naprawdę go wykuto).
  game.on(e => {
    if (e.t !== 'forged' || !link || !chat?.clanId || !rGe(e.item.r, R.MITYCZNY) || typeof e.item.sx !== 'number') return;
    link.chatDrop(e.item, false).catch(() => {});
  });

  /** Zakupy w Google Play zapłacone, ale niewydane (np. zamknięta aplikacja) — dokańczane raz po połączeniu. */
  let recovered = false;
  const finishPurchases = async (l: ServerLink) => {
    for (const r of await recoverPurchases(l, game.offerOf)) {
      game.applyShop(r);
      clanLife.rewards(game, r.rewards);
      if (r.given && r.offer) game.ctx.emit({ t: 'modal', m: { kind: 'purchase', res: 'ok', pack: r.offer, offer: true, r: r.got } });
      else if (r.given) toast(game.ctx, `Zakup z Google Play dokończony, masz teraz ${gemsText(r.gems ?? 0)}.`, 'good');
    }
  };

  const saveServer = async (l: ServerLink) => {
    try {
      let r = await l.save(game.s);
      if (r.conflict !== undefined) {
        if (r.conflict && r.force) adopt(r.conflict, true); // na serwerze są późniejsze wytopy — wygrywa serwer
        else if (!(r.conflict && adopt(r.conflict))) r = await l.save(game.s); // nasz zapis jest nowszy — nadpisz
      }
      takeName(r);
      if (typeof r.clanLvl === 'number') game.setClanLvl(r.clanLvl);
      if (r.shop && typeof r.shop.gems === 'number') game.applyShop(r.shop);
      game.setMaxSpeed(l.testSpeed);
      save.mode = 'server';
      save.error = undefined;
      fails = 0;
      startChat(l);
      void extras(l);
      if (!recovered) { recovered = true; void finishPurchases(l); }
    } catch (e) {
      if (e instanceof ServerError && e.status === 400) { save.error = e.message; return; } // serwer odrzucił zapis
      l.online = false;
      save.mode = 'offline';
      save.reason = why(e);
      later(l);
    }
  };

  /** Konto usunięte — od tej chwili nic już nie zapisujemy (gra zaraz uruchomi się od nowa). */
  let wiped = false;
  const persist = async () => {
    if (wiped) return;
    game.s.savedAt = Date.now();
    game.s.lastSeen = Date.now();
    const json = JSON.stringify(game.s);
    saveLocal(json);
    if (link?.online) await saveServer(link);
    else if (cloud && !(await saveCloud(cloud.cloud, json))) { cloud = null; save.mode = 'local'; }
  };

  /** Po zapisie: zapas ziaren wytopu i co jakiś czas zapas przedmiotów Zbrojowni. */
  let lastGhost = 0;
  let syncing = false;
  const extras = async (l: ServerLink) => {
    if (syncing) return;
    syncing = true;
    try {
      const need = game.seedNeed();
      if (need.n > 0) {
        const r = await l.seeds(need.from, need.n);
        game.addSeeds(r.from, r.seeds);
      }
      // Klan: nagrody do odebrania, pomoc w ulepszeniu kuźni, poziom klanu.
      if (Date.now() - clanLife.at >= CLAN_SYNC_MS) await clanLife.sync(game).catch(e => console.warn('Kuźnia Legend: klan —', e));
      if (game.ghostNeed() > 0 && Date.now() - lastGhost >= GHOST_MS) {
        lastGhost = Date.now();
        const r = await l.ghostItems(game.ghostNeed());
        game.ghostIn(r.items);
      }
    } catch (e) {
      console.warn('Kuźnia Legend: synchronizacja z serwerem nieudana —', e);
    } finally {
      syncing = false;
    }
  };

  let retry: ReturnType<typeof setTimeout> | undefined;
  let fails = 0;
  let connecting = false;
  /** Następna próba połączenia — coraz rzadziej, im więcej nieudanych z rzędu. */
  const later = (l: ServerLink) => {
    clearTimeout(retry);
    retry = setTimeout(() => void connect(l), RETRY_STEPS[Math.min(fails, RETRY_STEPS.length - 1)]);
    fails++;
  };
  const connect = async (l: ServerLink) => {
    if (connecting) return;
    connecting = true;
    clearTimeout(retry);
    try {
      bootStep(80, 'Łączenie z serwerem…');
      const remote = await l.load();
      bootStep(92, 'Pobieranie postępu…');
      game.setMaxSpeed(l.testSpeed);
      save.reason = undefined;
      if (remote) adopt(remote);
      await saveServer(l);
    } catch (e) {
      save.mode = 'offline';
      save.reason = why(e);
      console.warn('Kuźnia Legend: serwer niedostępny —', save.reason);
      later(l);
    } finally {
      connecting = false;
      bootDone();
    }
  };
  /** Bez połączenia: spróbuj od razu (powrót do gry, odzyskana sieć, dotknięcie „Offline”). */
  const reconnectNow = () => {
    if (!link || link.online || connecting) return;
    fails = 0;
    void connect(link);
  };
  if (link) {
    save.retry = () => { save.mode = 'connecting'; reconnectNow(); };
    // Przeniesienie konta (kod albo konto Google): to urządzenie dołącza do tamtego konta i przejmuje jego zapis.
    const switchTo = async (remote: GameState | null) => {
      if (remote) adopt(remote, true);
      clanLife.reset();
      if (chat) {
        chat.restart();
        link.clanInfo().then(i => chat?.setClan(i.clan?.id ?? null, i.clan?.name ?? '', i.clan?.ann ?? '')).catch(() => {});
      }
      saveLocal(JSON.stringify(game.s));
      save.mode = 'server';
      save.reason = undefined;
      await saveServer(link);
    };
    save.redeem = async (code: string) => switchTo(await link.redeem(code));
    setGoogleSwitch(async (token: string) => switchTo(await link.googleSwitch(token)));
    save.deleteAccount = async (confirm: string) => {
      wiped = true;
      try {
        await link.deleteAccount(confirm);
      } catch (e) {
        wiped = false;
        throw e;
      }
      clearLocal();
      setTimeout(() => location.reload(), 2500);
    };
  }

  const onReady = () => {
    bootStep(70, 'Rozgrzewanie kowadła…');
    if (!fromHot) game.offline(Date.now() - (game.s.lastSeen || Date.now()));
    // Najdłużej 8 s ekranu ładowania (np. wolny serwer) — gra działa dalej i połączy się w tle.
    setTimeout(bootDone, 8000);
    if (link) { void connect(link); return; }
    if (document.fonts) void document.fonts.ready.then(bootDone, bootDone); else bootDone();
    connectArtifactCloud().then(c => {
      if (!c) return;
      cloud = c;
      save.mode = 'cloud';
      if (c.remote) adopt(c.remote);
      void persist();
    });
  };

  render(<App game={game} save={save} onReady={onReady} />, document.getElementById('root')!);

  // Pętla gry: czas rzeczywisty → czas gry; dłuższa przerwa (np. telefon w kieszeni) = nagrody offline.
  let last = performance.now();
  let lastWall = Date.now();
  const frame = (t: number) => {
    const wall = Date.now();
    if (wall - lastWall > 60000) game.offline(wall - lastWall);
    lastWall = wall;
    game.tick(Math.min(t - last, 250));
    last = t;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  setInterval(() => { if (game.takeDirty()) void persist(); }, link ? 30000 : 15000);
  // Tempo testowe z serwerem: wytopy zużywają ziarna szybciej — gdy zapas maleje, zapis od razu (po nim gra dobiera ziarna).
  let refill = false;
  if (link) setInterval(() => {
    if (refill || !link.online || game.s.speed <= 1 || game.s.seeds.length >= B.SEEDS_REFILL) return;
    refill = true;
    game.takeDirty();
    void persist().finally(() => { refill = false; });
  }, 2000);
  // Telefon w kieszeni: zapis przy wyjściu z gry. Po powrocie (i po odzyskaniu sieci) gra sama łączy się od nowa —
  // zapis w tle często się nie udaje, bo system wstrzymuje sieć, a czekanie na następną próbę wyglądało jak rozłączenie.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { void persist(); return; }
    reconnectNow();
    chat?.wake();
  });
  window.addEventListener('online', () => { reconnectNow(); chat?.wake(); });
  save.flush = persist;
  setFlush(persist);
  initPwa();
  // Ekran ładowania czeka na odpowiedź Google Play o nowej wersji (najdłużej 5 s od startu), żeby gracz
  // na starej wersji nie zaczął grać, zanim zobaczy ekran aktualizacji (np. po wejściu z powiadomienia).
  bootWait(initStoreUpdate(), STORE_CHECK_MAX_MS);
  watchErrors(game);
  window.claude?.hot?.snapshot?.(() => ({ s: JSON.stringify(game.s) }));
}

const hot = window.claude?.hot;
void initLang().finally(() => {
  if (hot?.ready) hot.ready(boot);
  else boot(hot?.data);
});
