// Aktualizacja z Google Play: w aplikacji zainstalowanej ze sklepu gra pyta Google Play, czy jest nowsza wersja,
// i wtedy zasłania się ekranem „Zaktualizuj Kuźnię Legend” (UpdateWall) — przy każdej nowej wersji. „Aktualizuj”:
// Google pobiera ją w grze (ekran aktualizacji Google, potem gra sama się uruchamia ponownie) albo otwiera sklep.
// W aplikacji spoza sklepu (APK testowe z GitHub Actions) Google Play nic nie zwraca — wtedy ekranu nie ma.
import { isNative } from './pwa';

type Mod = typeof import('@capawesome/capacitor-app-update');

/** Co ile sprawdzać przy otwartej grze i po powrocie do niej. */
const CHECK_MS = 30 * 60_000;
const RESUME_MS = 60_000;
/**
 * Zapamiętana odpowiedź „jest nowsza wersja” dla tej kompilacji gry: przy następnym uruchomieniu (np. z powiadomienia)
 * ekran aktualizacji jest od razu, bez czekania na Google Play. Nowa kompilacja ma inne __BUILD_ID__, więc po aktualizacji
 * zapis sam przestaje pasować.
 */
const SEEN_KEY = 'kuznia-legend-update-seen';

const seenGet = () => { try { return localStorage.getItem(SEEN_KEY) === __BUILD_ID__; } catch { return false; } };
const seenSet = (on: boolean) => {
  try {
    if (on) localStorage.setItem(SEEN_KEY, __BUILD_ID__);
    else localStorage.removeItem(SEEN_KEY);
  } catch { /* bez pamięci — sprawdzimy w Google Play */ }
};

let mod: Mod | null = null;
let available = false;
let immediate = false;
let lastCheck = 0;
const subs = new Set<() => void>();
const notify = () => subs.forEach(f => f());

const load = async () => (mod ??= await import('@capawesome/capacitor-app-update'));

/** Google Play ma nowszą wersję niż zainstalowana. */
export const storeUpdateReady = () => available;
export function onStoreUpdate(f: () => void): () => void { subs.add(f); return () => subs.delete(f); }

/** Pyta Google Play o nowszą wersję. Zwraca: true — jest, false — nie ma, null — nie da się sprawdzić (np. APK testowe). */
export async function checkStoreUpdate(): Promise<boolean | null> {
  if (!isNative()) return null;
  lastCheck = Date.now();
  try {
    const m = await load();
    const r = await m.AppUpdate.getAppUpdateInfo();
    // „W trakcie” — gracz zaczął aktualizację i wyszedł z gry: ekran zostaje, „Aktualizuj” ją wznawia.
    const now = r.updateAvailability === m.AppUpdateAvailability.UPDATE_AVAILABLE
      || r.updateAvailability === m.AppUpdateAvailability.UPDATE_IN_PROGRESS;
    immediate = !!r.immediateUpdateAllowed;
    seenSet(now);
    if (now !== available) { available = now; notify(); }
    return now;
  } catch {
    return null; // aplikacja nie ze sklepu albo brak sieci
  }
}

/** „Aktualizuj”: aktualizacja w grze (ekran Google), a gdy się nie da albo gracz ją przerwie — strona gry w sklepie. */
export async function updateFromStore(): Promise<void> {
  const m = await load();
  if (immediate) {
    try {
      const r = await m.AppUpdate.performImmediateUpdate();
      if (r.code === m.AppUpdateResultCode.OK) return;
      if (r.code === m.AppUpdateResultCode.CANCELED) return; // gracz sam zrezygnował — ekran aktualizacji zostaje
    } catch { /* spróbujemy przez sklep */ }
  }
  await m.AppUpdate.openAppStore();
}

/** Wersja aplikacji na telefonie (jak w Google Play: nazwa i numer kompilacji) albo null poza aplikacją. */
export async function nativeVersion(): Promise<{ name: string; code: string } | null> {
  if (!isNative()) return null;
  try {
    const { App } = await import('@capacitor/app');
    const i = await App.getInfo();
    return { name: i.version, code: i.build };
  } catch {
    return null;
  }
}

/**
 * Start: od razu pyta Google Play (równolegle z wczytywaniem zapisu i łączeniem z serwerem). Zwraca pierwsze sprawdzenie —
 * main.tsx trzyma na nie ekran ładowania (bootWait), żeby gracz na starej wersji nie zaczął grać przed ekranem aktualizacji.
 */
export function initStoreUpdate(): Promise<unknown> {
  if (!isNative()) return Promise.resolve();
  if (seenGet()) { available = true; notify(); }
  const first = checkStoreUpdate();
  setInterval(() => void checkStoreUpdate(), CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck >= RESUME_MS) void checkStoreUpdate();
  });
  return first;
}
