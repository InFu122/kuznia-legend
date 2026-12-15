// Profil gracza: wygląd, tytuł, Moc, ekwipunek (z kartą przedmiotu), statystyki, umiejętności, klan, liga i arena.
// Własny bohater liczy się z gry (także bez serwera), cudzy — z serwera (player_profile).
import { useEffect, useState } from 'preact/hooks';
import { OfflineNote } from '../NetNote';
import { MOUNTS, PETS, R, RAR, SKILLS, SLOT_ORDER, SLOTS, landDef, rGe } from '../../data';
import { itemUrl, landBgUrl, resUrl, skillUrl } from '../../art/render';
import { fighterStats } from '../../engine/duel';
import { itemName, mainVal, smithTitle } from '../../engine/formulas';
import type { Game } from '../../engine/game';
import type { Item, SlotId } from '../../engine/types';
import { clanLife } from '../../save/clanlife';
import { getLink, ServerError, type Profile } from '../../save/server';
import { HeroSprite, bestRarity } from '../Arena';
import { IconEyebrow, StatIcon } from '../Banner';
import { SlotIcon } from '../icons';
import { CompPortrait } from './Companions';
import { Avatar } from '../Avatar';
import { f1, fmt, pct } from '../format';
import { ItemCard, QBadge } from '../ItemCard';
import { Px } from '../Px';
import { starsText } from '../texts';
import { LeagueBadge } from './League';
import { Nick } from '../Nick';

function ownProfile(game: Game): Profile {
  const s = game.s;
  const c = clanLife.data?.clan;
  return {
    id: '', me: true, name: s.name, title: smithTitle(s.smith.fame).n, sk: s.look.skin, fr: s.look.frame, ns: s.look.nick,
    power: game.stats.power, forge: s.forge.lvl, land: landDef(s.maxLand).n, maxLand: s.maxLand,
    eq: s.eq, st: fighterStats(game.stats), skills: s.skills.eq.filter((x): x is NonNullable<typeof x> => !!x), pet: s.petSel, mount: s.mountSel,
    clan: c ? { n: c.name, tag: c.tag } : null, arena: null, league: null,
    legacy: s.legacy?.gen ? { gen: s.legacy.gen, stars: s.legacy.stars } : null,
    codex: s.codex.length, ach: Object.values(s.ach).reduce((a, b) => a + (b ?? 0), 0),
  };
}

export function ProfileView({ game, id, close }: { game: Game; id: string | null; close: () => void }) {
  const [p, setP] = useState<Profile | null>(id ? null : ownProfile(game));
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<SlotId | null>(null);
  useEffect(() => {
    if (!id) return;
    const l = getLink();
    if (!l?.online) { setErr('Profil innego gracza wymaga połączenia z serwerem.'); return; }
    let live = true;
    l.playerProfile(id).then(r => { if (live) setP(r); }).catch(e => { if (live) setErr(e instanceof ServerError ? e.message : 'Brak połączenia z serwerem.'); });
    return () => { live = false; };
  }, [id]);

  if (!p) {
    return (
      <>
        <div class="eyebrow">Profil gracza</div>
        <OfflineNote what="Profil wczyta się, gdy gra się połączy." />
        <p class="sub" role={err ? 'alert' : undefined}>{err || 'Wczytywanie…'}</p>
        <button class="btn" onClick={close}>Zamknij</button>
      </>
    );
  }
  const st = p.st;
  const stats: [string, string, string][] = [
    ['dmg', 'Obrażenia', fmt(st.dmg)], ['hp', 'Zdrowie', fmt(st.hp)], ['crit', 'Krytyk', pct(st.crit)], ['critd', 'Obr. krytyczne', pct(st.critd)],
    ['spd', 'Szybkość ataku', '+' + pct(st.spd)], ['ls', 'Kradzież życia', pct(st.ls)], ['dodge', 'Unik', pct(st.dodge)], ['regen', 'Regeneracja', f1(st.regen) + '%/s'],
  ];
  const it = open ? p.eq[open] : null;
  const best = bestRarity(p.eq as Record<string, Item | null>);
  const pick = (sl: SlotId) => setOpen(open === sl ? null : sl);
  // Karta przedmiotu rozwija się pod rzędem, w którym jest dotknięty przedmiot (nie na dole listy).
  const openRow = open ? Math.floor(SLOT_ORDER.indexOf(open) / 2) : -1;
  const chips = [
    p.league !== null && <li key="lg"><LeagueBadge tier={p.league} small /></li>,
    p.arena && <li key="ar"><Px src={resUrl('zeton')} size={16} /><span>Arena <b>{fmt(p.arena.rating)}</b>{p.arena.rank ? <small> · #{p.arena.rank}</small> : null}</span></li>,
    <li key="kx"><Px src={resUrl('ksiega')} size={16} /><span>Kodeks <b>{p.codex}</b></span></li>,
    <li key="ach"><Px src={resUrl('puchar')} size={16} /><span>Osiągnięcia <b>{p.ach}</b></span></li>,
    p.legacy && p.legacy.stars > 0 && <li key="dz"><Px src={resUrl('trofeum')} size={16} /><span>Dziedzictwo <b>{starsText(p.legacy.stars)}</b></span></li>,
  ].filter(Boolean);
  return (
    <>
      {/* Bohater na tle najdalszej krainy (z poświatą najrzadszego przedmiotu), obok imię, tytuł i klan. */}
      <div class="pf-top">
        <div class={`actor hero doll scene pf-doll${rGe(best, R.RZADKI) ? ' r' + best : ''}`} aria-hidden="true"
          style={{ '--bg': `url(${landBgUrl(p.maxLand)})` } as Record<string, string>}>
          <HeroSprite eq={p.eq as Record<string, Item | null>} skin={p.sk} />
        </div>
        <div class="pf-id">
          <div class="eyebrow">{p.me ? 'Twój bohater' : 'Profil gracza'}</div>
          <div class="pf-nm"><Avatar skin={p.sk} frame={p.fr} size={34} /><div class="h"><Nick name={p.name} ns={p.ns} /></div></div>
          <div class="pf-title">{p.title}</div>
          {p.clan && <div class="pf-clan"><Px src={resUrl('moneta')} size={14} /><span>[{p.clan.tag}] {p.clan.n}</span></div>}
        </div>
      </div>
      {/* Najważniejsze liczby: duże i w jednym rzędzie. */}
      <div class="pf-keys">
        <div class="pfk moc"><Px src={resUrl('moc')} size={22} /><span><small>Moc</small><b>{fmt(p.power)}</b></span></div>
        <div class="pfk"><Px src={resUrl('kowadlo')} size={22} /><span><small>Kuźnia</small><b>{p.forge}</b></span></div>
        <div class="pfk pfk-far"><span class="pfk-land" style={{ backgroundImage: `url(${landBgUrl(p.maxLand)})` }} aria-hidden="true" /><span><small>Najdalej</small><b>{p.land}</b></span></div>
      </div>
      {chips.length > 0 && <ul class="pf-chips">{chips}</ul>}
      <div class="pf-sec">
        <IconEyebrow icon={<Px src={resUrl('kowadlo')} size={16} />}>Ekwipunek</IconEyebrow>
        <small>Dotknij przedmiotu, żeby zobaczyć szczegóły</small>
      </div>
      <div class="eqcards pf-eqc">
        {SLOT_ORDER.map((sl, i) => {
          const x = p.eq[sl];
          const card = !x ? (
            <button key={sl} class="eqc empty" disabled>
              <span class="eqc-ic"><SlotIcon slot={sl} /></span>
              <span class="eqc-t"><small>{SLOTS[sl].n}</small><b>puste miejsce</b></span>
            </button>
          ) : (
            <button key={sl} class={`eqc r${x.r}${open === sl ? ' on' : ''}`} aria-expanded={open === sl} onClick={() => pick(sl)}
              aria-label={`${SLOTS[sl].n}: ${itemName(x)}, ${RAR[x.r].n}, poziom ${x.lvl}`}>
              <span class="eqc-ic"><Px src={itemUrl(x.kind, x.ore, x.r)} size={36} /><QBadge q={x.q} size="sm" /></span>
              <span class="eqc-t">
                <small>{SLOTS[sl].n}</small>
                <b class={`rt${x.r}`}>{itemName(x)}</b>
                <span class="eqc-r"><span>{RAR[x.r].n}</span><span class="eqc-lv">poz. {x.lvl}</span></span>
                <span class="eqc-st">{SLOTS[sl].stat === 'dmg' ? '⚔' : '♥'} {fmt(mainVal(x))} {SLOTS[sl].stat === 'dmg' ? 'obr.' : 'zdr.'}</span>
              </span>
              <i class="pf-chev" aria-hidden="true">{open === sl ? '▴' : '▾'}</i>
            </button>
          );
          const after = i % 2 === 1 && openRow === Math.floor(i / 2) && it
            ? <div key={sl + '-card'} class="pf-open"><ItemCard it={it} history /></div> : null;
          return [card, after];
        })}
      </div>
      <div class="pf-sec"><IconEyebrow icon={<StatIcon k="dmg" size={16} />}>Statystyki</IconEyebrow></div>
      <div class="stats pf-stats">
        {stats.map(([ic, k, v]) => (
          <div class="stat sti" key={k}><StatIcon k={ic} /><span><small>{k}</small><b>{v}</b></span></div>
        ))}
      </div>
      {(p.skills.length > 0 || p.pet || p.mount) && (
        <>
          <div class="pf-sec"><IconEyebrow icon={<Px src={resUrl('zwoj')} size={16} />}>Umiejętności i towarzysze</IconEyebrow></div>
          <div class="pf-team">
            {p.skills.map(k => (
              <div key={k} class={`pft r${SKILLS[k].r}`}>
                <span class="pft-ic"><Px src={skillUrl(k)} size={34} /></span>
                <b class={`rt${SKILLS[k].r}`}>{SKILLS[k].n}</b><small>Umiejętność</small>
              </div>
            ))}
            {p.pet && (
              <div class={`pft r${PETS[p.pet].r}`}>
                <CompPortrait id={p.pet} r={PETS[p.pet].r} size={46} />
                <b class={`rt${PETS[p.pet].r}`}>{PETS[p.pet].n}</b><small>Chowaniec</small>
              </div>
            )}
            {p.mount && (
              <div class={`pft r${MOUNTS[p.mount].r}`}>
                <CompPortrait id={p.mount} r={MOUNTS[p.mount].r} size={46} />
                <b class={`rt${MOUNTS[p.mount].r}`}>{MOUNTS[p.mount].n}</b><small>Wierzchowiec</small>
              </div>
            )}
          </div>
        </>
      )}
      {!p.me && <p class="sub">Statystyki liczą się z przedmiotów, których pochodzenie sprawdził serwer, tak samo jak na arenie.</p>}
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}
