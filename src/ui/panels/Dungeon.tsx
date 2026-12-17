// Zakładka Lochy: pasek kluczy, dostępne lochy jako szerokie karty (jak Krainy) z nagrodą, kluczami i rekordem,
// a na końcu krótka lista tych, które dopiero się odblokują. Szczegóły lochu — w oknie „i” (DungInfoView).
// Wydarzenie i sezon są nad zakładkami Przygody (Adventure.tsx), Arena — w osobnej zakładce (Pvp.tsx).
import { DUNGEONS, DUNGEON_FOES, DUNG_ORDER, ELEM, ELEM_KEYS, EVENT, KRYPTA_RULES, ORES, SEAL_FAME, SETS, setOfLand, landDef } from '../../data';
import { dungeonBgUrl, elemUrl, foeUrl, frameAt, itemUrl, landBgUrl, oreUrl, resUrl, setOreUrl } from '../../art/render';
import { LockIcon } from '../icons';
import { dungUnlockText, elemChoiceDay, elementOfDay, kryptaRule, lezaBosses, lezaPower } from '../../engine/dungeon';
import { dungName, dungScene, eventFloorPts, eventIcon, eventOf } from '../../engine/events';
import type { Game } from '../../engine/game';
import type { DungId, ElemKey } from '../../engine/types';
import { locale } from '../../i18n/core';
import { fmt, tfmt } from '../format';
import { Px } from '../Px';

function best(game: Game, id: DungId): string {
  const b = game.s.dungeons[id].best;
  if (!b) return '—';
  switch (id) {
    case 'skarbiec': return `${fmt(b)} goblinów`;
    case 'oltarze': return `${b}/5`;
    case 'leza': return `${fmt(b)} zwycięstw`;
    case 'kopalnia': return `fala ${b}`;
    case 'labirynt': return `komnata ${b}`;
    case 'zbrojownia': return `skrzynie: ${b}`;
    case 'krypta': return `${b}/5`;
    default: return `piętro ${b}`;
  }
}

/** Główna nagroda lochu dziś: nazwa i ikona. */
function reward(game: Game, id: DungId): [string, string] {
  const now = game.ctx.now();
  switch (id) {
    case 'skarbiec': return ['Złoto', resUrl('zloto')];
    case 'sztolnia': return [ORES[game.dungTier()].n, oreUrl(game.dungTier())];
    case 'wieza': return ['Księgi Wiedzy', resUrl('ksiega')];
    case 'leza': { const l = lezaBosses(game.ctx); const set = l.length ? setOfLand(l[l.length - 1]) : null; return ['Rudy unikalne', set ? setOreUrl(set) : resUrl('pieczec')]; }
    case 'oltarze': { const el = elementOfDay(now); return elemChoiceDay(now) ? ['Żywioł do wyboru', elemUrl(el)] : [ELEM[el].n, elemUrl(el)]; }
    case 'kopalnia': return ['Kamienie', resUrl('kamien')];
    case 'labirynt': return ['Rudy i Księgi', resUrl('zwoj')];
    case 'zbrojownia': return ['Przedmioty', itemUrl('Miecz', 3, 3)];
    case 'krypta': return ['Pieczęcie', resUrl('pieczec')];
    case 'sezon': { const ev = eventOf(now); return [ev.def.cur, resUrl(eventIcon(ev.kind))]; }
  }
}

/** Wszystkie nagrody lochu z ikonami (okno „i”). */
export function rewardList(game: Game, id: DungId): [string, string][] {
  const now = game.ctx.now();
  switch (id) {
    case 'skarbiec': return [[resUrl('zloto'), 'Złoto: każdy kolejny goblin daje więcej']];
    case 'sztolnia': return [[oreUrl(game.dungTier()), `${ORES[game.dungTier()].n}: ruda o poziom lepsza niż w twojej krainie`]];
    case 'wieza': return [[resUrl('ksiega'), 'Księgi Wiedzy co 5 pięter'], [resUrl('zloto'), 'Złoto z każdego piętra']];
    case 'leza': {
      const last = lezaBosses(game.ctx).slice(-1)[0];
      const set = last !== undefined ? setOfLand(last) : null;
      return [[set ? setOreUrl(set) : resUrl('pieczec'), 'Ruda unikalna wybranego bossa: 2–3 sztuki'], [resUrl('ksiega'), 'Księga Wiedzy'], [resUrl('jajo3'), 'Czasem jajo chowańca albo Siodło']];
    }
    case 'oltarze': {
      const el = elementOfDay(now);
      return elemChoiceDay(now) ? [[elemUrl(el), 'Domieszka żywiołu, który dziś wybierzesz']] : [[elemUrl(el), `${ELEM[el].n}: żywioł dnia (${ELEM[el].el})`]];
    }
    case 'kopalnia': return [[resUrl('kamien'), 'Kamienie z każdej fali'], [resUrl('siodlo'), 'Siodło za 10. falę (od aktu III)']];
    case 'labirynt': return [[oreUrl(Math.min(6, game.dungTier())), 'Rzadkie rudy'], [resUrl('ksiega'), 'Księgi Wiedzy'], [resUrl('zwoj'), 'Zwoje zaklęć']];
    case 'zbrojownia': return [[itemUrl('Miecz', 3, 3), 'Przedmioty z historią dawnych kowali (do decyzji)']];
    case 'krypta': return [[resUrl('pieczec'), `Pieczęcie Legendy (+${fmt(SEAL_FAME)} Sławy Czynów)`]];
    case 'sezon': {
      const ev = eventOf(now);
      return [
        [resUrl(eventIcon(ev.kind)), `${ev.def.cur} za każde piętro (od ${eventFloorPts(1)} do ${eventFloorPts(EVENT.FLOORS)}), od razu, także gdy bohater padnie`],
        [resUrl('ksiega'), `Skrzynia za ${ev.def.boss}: Księgi, Kamienie, złoto i Zwój`],
      ];
    }
  }
}

/** Klucze jako ikonki: pełne — dostępne, przygaszone — zużyte dziś. */
export function Keys({ game, id }: { game: Game; id: DungId }) {
  const D = DUNGEONS[id];
  const keys = game.dungKeys(id);
  if (!Number.isFinite(keys)) return <span class="dkeys inf" aria-label="Bez limitu wejść">∞ bez limitu</span>;
  return (
    <span class="dkeys" aria-label={`Klucze: ${keys} z ${D.keys}`}>
      {Array.from({ length: D.keys }, (_, i) => <Px key={i} src={resUrl('klucz')} size={18} cls={i < keys ? '' : 'used'} />)}
    </span>
  );
}

/** Do północy (klucze odnawiają się o północy). */
export const untilMidnight = (now: number) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d.getTime() - now; };

/** Strażnik lochu na kafelku: kto tam czeka (w Leżu — boss ostatnio pokonanej krainy, w lochu sezonowym — boss wydarzenia). */
function guardian(game: Game, id: DungId): [string, string] {
  const s = game.s;
  switch (id) {
    case 'skarbiec': return ['Goblin z workiem', 'Bestie'];
    case 'sztolnia': return [DUNGEON_FOES[1], 'Bestie'];
    case 'wieza': return ['Strażnik piętra', 'Demony'];
    case 'leza': { const L = landDef(Math.max(0, Math.min(s.maxLand, 15) - 1)); return [L.boss, L.type]; }
    case 'oltarze': return [elemChoiceDay(game.ctx.now()) ? 'Strażnik żywiołów' : `Strażnik: ${ELEM[elementOfDay(game.ctx.now())].el}`, 'Demony'];
    case 'kopalnia': return ['Kryształowy golem', 'Bestie'];
    case 'labirynt': return ['Minotaur', 'Bestie'];
    case 'zbrojownia': return ['Duch dawnego kowala', 'Nieumarli'];
    case 'krypta': return ['Strażnik Krypty', 'Nieumarli'];
    case 'sezon': { const ev = eventOf(game.ctx.now()).def; return [ev.boss, ev.type]; }
  }
}

/** Ruszający się strażnik (dwie klatki), przy zablokowanym lochu — sama sylwetka. */
function Guardian({ game, id, locked = false }: { game: Game; id: DungId; locked?: boolean }) {
  const [name, type] = guardian(game, id);
  return <img class={`dt-foe${locked ? ' shadow' : ''}`} src={foeUrl(name, type, locked ? 0 : frameAt(game.ctx.now(), 520))} alt="" aria-hidden="true" />;
}

/** Lochy jeszcze zamknięte: krótkie wiersze z warunkiem (dotknięcie — szczegóły). */
function LockedList({ game, ids, onInfo }: { game: Game; ids: DungId[]; onInfo: (id: DungId) => void }) {
  if (!ids.length) return null;
  return (
    <section class="card dlock2">
      <div class="eyebrow">Jeszcze zamknięte · {ids.length}</div>
      <ul>
        {ids.map(id => {
          const [rn, ric] = reward(game, id);
          return (
            <li key={id}>
              <button onClick={() => onInfo(id)}>
                <span class="dl-ic"><LockIcon /></span>
                <span class="dl-t"><b>{dungName(id, game.ctx.now())}</b><small>{dungUnlockText(id)}</small></span>
                <span class="dl-r"><Px src={ric} size={16} />{rn}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Loch jako niska karta: strażnik, nazwa, nagroda, klucze i rekord; dotknięcie otwiera okno lochu (tam „Wejdź”). */
function DungRow({ game, id, onInfo }: { game: Game; id: DungId; onInfo: (id: DungId) => void }) {
  const keys = game.dungKeys(id);
  const unlimited = !Number.isFinite(keys);
  const run = game.b.mode === 'dung' ? game.b.dung : null;
  const here = run?.id === id;
  const spent = !here && !unlimited && keys < 1;
  const [rn, ric] = reward(game, id);
  const n = dungName(id, game.ctx.now());
  return (
    <button class={`dungrow${here ? ' cur' : ''}${spent ? ' spent' : ''}${id === 'sezon' ? ' event' : ''}`} data-dung={id} onClick={() => onInfo(id)}
      style={{ '--bg': `url(${dungeonBgUrl(dungScene(id, game.ctx.now()))})` } as Record<string, string>} aria-label={`${n}: nagroda ${rn}`}>
      <span class="dr-foe"><Guardian game={game} id={id} /></span>
      <span class="dr-main">
        <span class="dr-name">{n}</span>
        <span class="dr-reward"><Px src={ric} size={16} />{rn}</span>
        <span class="dr-meta"><Keys game={game} id={id} /><span>{id === 'leza' ? 'zwycięstwa' : 'rekord'}: <b>{best(game, id)}</b></span></span>
      </span>
      <span class={`dr-go${here ? ' here' : spent ? ' off' : ''}`}>{here ? 'Trwa' : spent ? 'Jutro' : unlimited ? `Piętro ${game.s.dungeons.wieza.best + 1}` : id === 'leza' ? 'Wybierz' : 'Wejdź'}<i aria-hidden="true">›</i></span>
    </button>
  );
}

export function DungeonPanel({ game, onInfo }: { game: Game; onInfo: (id: DungId) => void }) {
  const openIds = DUNG_ORDER.filter(id => game.dungUnlocked(id));
  const lockedIds = DUNG_ORDER.filter(id => !game.dungUnlocked(id));
  return (
    <>
      <section class="card dstrip">
        <Px src={resUrl('klucz')} size={22} />
        <span>{openIds.length === 0 ? 'Pierwszy loch otworzy się po pokonaniu bossa pierwszej krainy.'
          : <>Nowe klucze za <b>{tfmt(untilMidnight(game.ctx.now()))}</b> · otwarte {openIds.length}/{DUNG_ORDER.length}</>}</span>
      </section>
      <div class="dungrows">{openIds.map(id => <DungRow key={id} game={game} id={id} onInfo={onInfo} />)}</div>
      <LockedList game={game} ids={lockedIds} onInfo={onInfo} />
    </>
  );
}

/**
 * Po wejściu do lochu ekran jedzie na górę, do walki. Drugi raz po zamknięciu okna (gdy ekran się już przerysuje),
 * bo inaczej na niektórych telefonach zostawał na liście lochów.
 */
function toFight(): void {
  window.scrollTo?.({ top: 0, behavior: 'smooth' });
  window.setTimeout(() => { if (window.scrollY > 40) window.scrollTo?.({ top: 0, behavior: 'smooth' }); }, 450);
}

/** Okno „i” lochu: opis, nagrody z ikonami, klucze, rekord i wejście (w Leżu — wybór bossa). */
export function DungInfoView({ game, id, close }: { game: Game; id: DungId; close: () => void }) {
  const D = { ...DUNGEONS[id], n: dungName(id, game.ctx.now()) };
  const unlocked = game.dungUnlocked(id);
  const keys = game.dungKeys(id);
  const unlimited = !Number.isFinite(keys);
  const run = game.b.mode === 'dung' ? game.b.dung : null;
  const blocked = run ? (run.id === id ? 'Trwa: walka u góry' : 'Trwa inny loch') : !unlimited && keys < 1 ? 'Klucze wrócą o północy' : '';
  const enter = (land?: number, el?: ElemKey) => { if (game.startDung(id, land, el)) { close(); toFight(); } };
  const choose = id === 'oltarze' && elemChoiceDay(game.ctx.now());
  return (
    <>
      <div class="li-head di-head" style={{ '--bg': `url(${dungeonBgUrl(dungScene(id, game.ctx.now()))})` } as Record<string, string>}>
        <Guardian game={game} id={id} locked={!unlocked} />
        <div class="eyebrow">Loch{unlocked ? '' : ' · zablokowany'}</div>
        <div class="h">{D.n}</div>
      </div>
      <p class="sub">{D.how}</p>
      {id === 'sezon' && <p class="sub"><b>{eventOf(game.ctx.now()).def.n}:</b> wrogowie to {eventOf(game.ctx.now()).def.foes.join(', ')}; na 10. piętrze czeka {eventOf(game.ctx.now()).def.boss}.</p>}
      {id === 'krypta' && unlocked && <p class="sub"><b>W tym tygodniu:</b> {KRYPTA_RULES[kryptaRule(game.ctx.now())].d}.</p>}
      <div class="eyebrow">Nagrody</div>
      <ul class="droplist">
        {rewardList(game, id).map(([ic, t]) => <li key={t}><Px src={ic} size={24} /><span>{t}</span></li>)}
      </ul>
      {id === 'oltarze' && <ElemWeek now={game.ctx.now()} />}
      <div class="di-stats">
        <div class="stat"><small>Klucze</small><b>{unlocked ? <Keys game={game} id={id} /> : `${D.keys || '∞'} dziennie`}</b></div>
        <div class="stat"><small>{id === 'leza' ? 'Zwycięstwa' : 'Rekord'}</small><b>{best(game, id)}</b></div>
      </div>
      {!unlocked ? <div class="lockline">Odblokujesz {dungUnlockText(id)}.</div>
        : blocked ? <div class="lockline">{blocked}</div>
          : id === 'leza' ? (
            <>
              <div class="eyebrow">Wybierz bossa · zużywa 1 klucz</div>
              <LezaPicker game={game} onPick={enter} />
            </>
          ) : choose ? (
            <>
              <div class="eyebrow">Niedziela: wybierz żywioł · zużywa 1 klucz</div>
              <ElemPicker game={game} onPick={el => enter(-1, el)} />
            </>
          ) : (
            <button class="btn primary di-go" onClick={() => enter()}>
              {unlimited ? `Wejdź na piętro ${game.s.dungeons.wieza.best + 1}` : 'Wejdź'}
              <small>{unlimited ? 'bez kluczy' : `zużywa 1 klucz · zostanie ${keys - 1}`}</small>
            </button>
          )}
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}

/**
 * Wybór bossa w Leżach: karta na bossa (od ostatnio pokonanego) z jego rudą unikalną, ile jej masz,
 * zalecaną Mocą (kolor jak na liście krain) i przyciskiem walki. Zestaw wybrany w kuźni jest oznaczony.
 */
function LezaPicker({ game, onPick }: { game: Game; onPick: (land: number) => void }) {
  const s = game.s;
  const pw = game.stats.power;
  return (
    <div class="lz-list">
      {lezaBosses(game.ctx).slice().reverse().map(land => {
        const L = landDef(land);
        const set = setOfLand(land)!;
        const st = SETS[set];
        const rec = lezaPower(s, land);
        const cls = pw >= rec ? 'pw-ok' : pw >= rec * 0.7 ? 'pw-mid' : 'pw-low';
        const mine = s.uniqSel === set;
        return (
          <div key={land} class={`lz-card${mine ? ' mine' : ''}`} style={{ '--c': st.col, '--bg': `url(${landBgUrl(land)})` } as Record<string, string>}>
            <Px src={foeUrl(L.boss, L.type)} size={56} cls="lz-boss" />
            <div class="lz-info">
              <div class="lz-name">{L.boss}{mine && <span class="lz-tag">Twój zestaw</span>}</div>
              <div class="lz-land">{L.n}</div>
              <div class="lz-ore"><Px src={setOreUrl(set)} size={16} /><b style={{ color: st.col }}>{st.ore}</b></div>
              <div class="lz-pw">masz {fmt(s.uniq[set] ?? 0)} · Moc bossa <span class={cls}>{fmt(rec)}</span></div>
            </div>
            <button class="btn small primary" onClick={() => onPick(land)}>Walcz</button>
          </div>
        );
      })}
    </div>
  );
}

const EL_COL: Record<ElemKey, string> = { zar: '#ff8a3a', szron: '#7fd6ff', burz: '#ffe066', jad: '#7ed957', cien: '#b38cff', jasn: '#fff0a0' };

/** Tydzień w Ołtarzach: żywioł każdego dnia (od poniedziałku), w niedzielę wybór; dzisiejszy dzień podświetlony. */
function ElemWeek({ now }: { now: number }) {
  const today = new Date(now);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const fmtDay = new Intl.DateTimeFormat(locale(), { weekday: 'short' });
  return (
    <div class="ew">
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12);
        const t = d.getTime();
        const el = elementOfDay(t);
        const pick = elemChoiceDay(t);
        return (
          <span key={i} class={`ew-d${d.getDay() === today.getDay() ? ' today' : ''}${pick ? ' pick' : ''}`} style={{ '--ec': pick ? '#f2c94c' : EL_COL[el] } as Record<string, string>}>
            <small translate={false}>{fmtDay.format(d).replace('.', '')}</small>
            {pick ? <b class="ew-any">?</b> : <Px src={elemUrl(el)} size={20} />}
          </span>
        );
      })}
    </div>
  );
}

/** Niedziela w Ołtarzach: wybór żywiołu (domieszka, efekt i ile jej masz). */
function ElemPicker({ game, onPick }: { game: Game; onPick: (el: ElemKey) => void }) {
  return (
    <div class="ep-grid">
      {ELEM_KEYS.map(el => (
        <button key={el} class="ep" style={{ '--ec': EL_COL[el] } as Record<string, string>} onClick={() => onPick(el)}>
          <Px src={elemUrl(el)} size={28} />
          <span class="ep-t"><b>{ELEM[el].el}</b><small>{ELEM[el].n} · masz {fmt(game.s.els[el] ?? 0)}</small></span>
        </button>
      ))}
    </div>
  );
}
