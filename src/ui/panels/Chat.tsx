// Okno czatu: pokój globalny i kanał klanu, ogłoszenie klanu, karty dropów, wyciszanie i zgłaszanie.
import { showProfile } from '../profile';
import { OfflineNote } from '../NetNote';
import { useEffect, useRef, useState } from 'preact/hooks';
import { B, ORES, RAR, SUBS, R } from '../../data';
import { itemUrl } from '../../art/render';
import { Px } from '../Px';
import type { Game } from '../../engine/game';
import { freshMsgs, getChat, type ChatCh, type ChatMsg } from '../../save/chat';
import { getLink } from '../../save/server';
import { f1 } from '../format';
import { clanLife } from '../../save/clanlife';
import type { ClanLife } from '../../save/server';
import { useClanLife, type ClanTab } from './ClanLife';
import { locale } from '../../i18n/core';
import { Avatar } from '../Avatar';
import { Nick } from '../Nick';

const hhmm = (t: number) => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const STATE: Record<string, string> = { on: 'połączono', connecting: 'łączenie…', off: 'brak połączenia' };

/**
 * Prośby z czatu klanu, przy których jeszcze można pomóc: prośba jest wciąż na liście w zakładce Pomoc
 * (nie spełniona, nie wygasła, a gracz jeszcze w niej nie pomógł), a przy kilku takich samych — tylko najnowsza.
 * Prośbę rozpoznajemy po treści (tak jak pisze ją serwer). Bez stanu klanu — nie wiadomo, więc wszystkie zostają.
 */
export function openAsks(msgs: ChatMsg[], life: Pick<ClanLife, 'helps' | 'ores'> | null): Set<string> {
  const out = new Set<string>();
  const seen = new Set<string>();
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.k !== 'ask') continue;
    if (!life) { out.add(m.id); continue; }
    let key = '';
    let ok = false;
    const f = /^(.+) prosi o pomoc: Kuźnia → poziom (\d+)\.$/.exec(m.t);
    const t = /^(.+) prosi o pomoc w badaniu: (.+)\.$/.exec(m.t);
    const o = /^(.+) prosi o rudę: \d+ × (.+)\.$/.exec(m.t);
    if (f) { key = `f|${f[1]}|${f[2]}`; ok = (life.helps ?? []).some(h => h.n === f[1] && h.k !== 't' && h.lvl === Number(f[2]) && !h.done); }
    else if (t) { key = `t|${t[1]}|${t[2]}`; ok = (life.helps ?? []).some(h => h.n === t[1] && h.k === 't' && h.tn === t[2] && !h.done); }
    else if (o) { key = `o|${o[1]}|${o[2]}`; ok = (life.ores ?? []).some(r => r.n === o[1] && ORES[r.ore]?.n === o[2] && r.got < r.want); }
    else { out.add(m.id); continue; } // nieznany wzór — przycisk zostaje
    if (ok && !seen.has(key)) out.add(m.id);
    seen.add(key);
  }
  return out;
}

function Message({ m, open, canHelp, onMenu, onMute, onReport, onHelp }: { m: ChatMsg; open: boolean; canHelp: boolean; onMenu: () => void; onMute: () => void; onReport: () => void; onHelp: () => void }) {
  if (m.k === 'sys') return <li class="cm sys">{m.t}</li>;
  // Prośba klanowicza (o pomoc albo o rudę) — od razu z przejściem do zakładki Pomoc; spełniona albo nieaktualna — bez przycisku.
  if (m.k === 'ask') {
    return (
      <li class={`cm ask${canHelp ? '' : ' done'}`}>
        <span class="cm-ask-t"><time>{hhmm(m.time)}</time>{m.t}</span>
        {canHelp && <button class="btn small primary" onClick={onHelp}>Pomóż ›</button>}
      </li>
    );
  }
  if (m.k === 'ann') return <li class="cm ann"><b>Ogłoszenie</b>{m.n ? ` · ${m.n}` : ''}: {m.t}</li>;
  if (m.k === 'drop' && m.it) {
    const it = m.it;
    return (
      <li class={`cm drop r${it.r}`}>
        {it.r === R.BOSKI && <div class="cm-div">✦ Boski przedmiot ✦</div>}
        <div class="cm-h"><b class="cn" translate={false}>{m.n}</b><time>{hhmm(m.time)}</time></div>
        <div class="cm-t">
          {it.kind && <Px src={itemUrl(it.kind, it.ore, it.r)} size={24} />}
          wykuł(a) <b class="rar">{it.name}</b> · {RAR[it.r].n} · poz. {it.lvl}{it.r === R.BOSKI ? ` · ${ORES[it.ore]?.n ?? ''}` : ''}
        </div>
        {it.subs.length > 0 && <div class="cm-subs">{it.subs.map(s => `${SUBS[s.id].n} +${f1(s.v)}${SUBS[s.id].u}`).join(' · ')}</div>}
      </li>
    );
  }
  return (
    <li class={`cm av${m.mine ? ' mine' : ''}`}>
      <Avatar skin={m.sk} frame={m.fr} size={30} />
      <div class="cm-body">
        <div class="cm-h">
          <Nick name={m.n} ns={m.ns} class="cn" /><time>{hhmm(m.time)}</time>
          {!m.mine && m.uid && <button class="cm-more" aria-label={`Opcje: ${m.n}`} aria-expanded={open} onClick={onMenu}>⋯</button>}
        </div>
        <div class="cm-t" translate={false}>{m.t}</div>
        {open && (
          <div class="btnrow cm-menu">
            <button class="btn small" onClick={() => showProfile(m.uid)}>Profil</button>
            <button class="btn small" onClick={onMute}>Wycisz: {m.n}</button>
            <button class="btn small danger" onClick={onReport}>Zgłoś wiadomość</button>
          </div>
        )}
      </div>
    </li>
  );
}

export function ChatView({ game, initial, close, goClan }: { game: Game; initial?: ChatCh; close: () => void; goClan: (tab?: ClanTab) => void }) {
  const chat = getChat();
  // Czat z Menu otwiera się na kanale globalnym; kanał klanu — z zakładki Klan albo z wiadomości klanu w wyskakującym pasku.
  const [ch, setCh] = useState<ChatCh>(initial ?? 'global');
  const [, force] = useState(0);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const count = chat ? chat.msgs[ch].length : 0;
  const life = useClanLife();
  // Na kanale klanu odświeżamy listę próśb, gdy jest starsza niż pół minuty (żeby przyciski „Pomóż” były aktualne).
  useEffect(() => {
    if (ch === 'clan' && Date.now() - clanLife.at > 30000) clanLife.sync(game).catch(() => { /* bez sieci — zostaje stary stan */ });
  }, [ch, count]);

  useEffect(() => chat?.on(() => force(x => x + 1)), [chat]);
  useEffect(() => {
    if (!chat) return;
    chat.viewing = ch;
    chat.unread[ch] = 0;
    return () => { chat.viewing = null; };
  }, [ch, chat, count]);
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [ch, count]);

  if (!chat) {
    return (<><div class="eyebrow">Czat</div>{game.net ? <OfflineNote what="Wiadomości wrócą, gdy gra się połączy." /> : <p class="sub">Czat działa po połączeniu z serwerem gry.</p>}<button class="btn" onClick={close}>Zamknij</button></>);
  }
  // Własnych próśb o pomoc nie pokazujemy (starsze, sprzed pola `by`, rozpoznajemy po nicku na początku).
  const ownAsk = (m: ChatMsg) => m.k === 'ask' && (m.mine || (!!game.s.name && m.t.startsWith(game.s.name + ' prosi o')));
  const msgs = freshMsgs(ch, chat.msgs[ch]).filter(m => !chat.muted.has(m.uid) && !ownAsk(m));
  const canHelp = openAsks(msgs, life?.clan ? life : null);
  const noClan = ch === 'clan' && !chat.clanId;
  const lockGlobal = ch === 'global' && game.s.forge.lvl < B.CHAT_GLOBAL_FORGE;

  const send = async (e: Event) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setNote('');
    try { await chat.say(ch, t); setText(''); } catch (x) { setNote((x as Error).message); } finally { setBusy(false); }
  };
  const report = (m: ChatMsg) => {
    setMenu(null);
    getLink()?.chatReport({ channel: chat.ids[m.ch] ?? '', message: m.id, sender: m.uid, name: m.n, text: m.t })
      .then(() => setNote('Dziękujemy, zgłoszenie trafiło do administratora.'))
      .catch(() => setNote('Nie udało się wysłać zgłoszenia.'));
  };

  return (
    <div class="chat">
      <div class="row">
        <div class="eyebrow">Czat</div>
        <span class={`chat-state ${chat.state}`}>{STATE[chat.state]}</span>
      </div>
      <div class="seg seg2" role="tablist">
        {(['global', 'clan'] as ChatCh[]).map(c => (
          <button key={c} role="tab" aria-selected={ch === c} class={ch === c ? 'on' : ''} onClick={() => { setCh(c); setMenu(null); setNote(''); }}>
            {c === 'global' ? 'Globalny' : chat.clanName ? `Klan: ${chat.clanName}` : 'Klan'}
            {chat.unread[c] > 0 && ch !== c && <i class="seg-badge">{chat.unread[c]}</i>}
          </button>
        ))}
      </div>
      {ch === 'clan' && chat.ann && <div class="pin"><b>Ogłoszenie:</b> {chat.ann}</div>}
      {noClan ? (
        <div class="lockline">
          Nie należysz do klanu. Czat klanu zobaczysz po dołączeniu.
          <div style={{ marginTop: '8px' }}><button class="btn small primary" onClick={() => goClan()}>Znajdź klan</button></div>
        </div>
      ) : (
        <ul class="chat-list" ref={listRef} aria-live="polite" aria-label={ch === 'global' ? 'Czat globalny' : 'Czat klanu'}>
          {msgs.length === 0 && <li class="cm sys">{chat.state === 'on' ? (ch === 'global' ? 'Nikt nic nie napisał przez ostatnią dobę.' : 'Nikt nic nie napisał przez ostatnie 3 dni.') : 'Łączenie z czatem…'}</li>}
          {msgs.map(m => (
            <Message key={m.id} m={m} open={menu === m.id} canHelp={canHelp.has(m.id)} onMenu={() => setMenu(menu === m.id ? null : m.id)} onHelp={() => goClan('pomoc')}
              onMute={() => { chat.mute(m.uid, true); setMenu(null); setNote(`Wyciszono: ${m.n}.`); }} onReport={() => report(m)} />
          ))}
        </ul>
      )}
      {!noClan && <small class="chat-keep">Wiadomości znikają po {ch === 'global' ? '24 godzinach' : '3 dniach'}.</small>}
      {lockGlobal && <p class="sub">Na czacie globalnym piszesz od {B.CHAT_GLOBAL_FORGE}. poziomu kuźni. Do tego czasu pisz na czacie klanu.</p>}
      {!noClan && (
        <form class="chat-in" onSubmit={send}>
          <input aria-label="Wiadomość" maxLength={B.CHAT_MAX_LEN} placeholder={ch === 'global' ? 'Napisz do wszystkich…' : 'Napisz do klanu…'}
            value={text} disabled={lockGlobal || chat.state !== 'on'} onInput={e => setText(e.currentTarget.value)} />
          <button class="btn primary small" disabled={busy || lockGlobal || chat.state !== 'on' || !text.trim()}>Wyślij</button>
        </form>
      )}
      {note && <p class="sub" role="status">{note}</p>}
      {chat.muted.size > 0 && (
        <button class="linkbtn" onClick={() => { for (const u of [...chat.muted]) chat.mute(u, false); setNote('Wyciszeni gracze znów są widoczni.'); }}>
          Wyciszeni gracze: {chat.muted.size}, pokaż ich wiadomości
        </button>
      )}
      <button class="btn" onClick={close}>Zamknij</button>
    </div>
  );
}
