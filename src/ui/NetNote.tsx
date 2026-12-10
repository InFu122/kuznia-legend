// Informacja „brak połączenia z serwerem” przy rzeczach, które go wymagają (sklep, arena, klan, czat…),
// z przyciskiem do natychmiastowej próby połączenia. Stan połączenia ustawia App przy każdym odświeżeniu.
import { getLink } from '../save/server';

/** Stan połączenia widziany przez całą grę (ustawiany w App z informacji o zapisie). */
interface NetState { mode: 'local' | 'cloud' | 'server' | 'connecting' | 'offline'; retry?: () => void }
let net: NetState | null = null;
export const setNetState = (s: NetState) => { net = s; };
/** Gra z serwerem, ale teraz bez połączenia (albo dopiero się łączy). */
export const isOffline = () => !!getLink() && !!net && net.mode !== 'server';
export const reconnect = () => { net?.retry?.(); };

/** Ikonka chmury z przekreśleniem. */
export const OfflineIcon = () => (
  <svg class="off-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 18h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.2 9.6 4.2 4.2 0 0 0 7 18z" />
    <path d="M3 3l18 18" />
  </svg>
);

/** Ramka „Brak połączenia z serwerem” z wyjaśnieniem, co wróci po połączeniu, i przyciskiem „Połącz”. */
export function OfflineNote({ what }: { what: string }) {
  if (!isOffline()) return null;
  const busy = net?.mode === 'connecting';
  return (
    <div class="offnote" role="status">
      <OfflineIcon />
      <div class="cmain"><b>{busy ? 'Łączenie z serwerem…' : 'Brak połączenia z serwerem'}</b><small>{what}</small></div>
      {!busy && net?.retry && <button class="btn small" onClick={reconnect}>Połącz</button>}
    </div>
  );
}
