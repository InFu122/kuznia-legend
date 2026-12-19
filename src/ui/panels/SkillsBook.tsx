// Zakładka Umiejętności (grudzień 2026, wariant A wybrany przez Adama): Zwoje w jednym wierszu, założone jako trzy kafelki,
// kolekcja w pięciu rzędach według rzadkości (brakujące jako cienie) i okno umiejętności z zamianą w wybranym slocie.
import { dungeonBgUrl, resUrl, skillUrl } from '../../art/render';
import { Banner, IconEyebrow } from '../Banner';
import { InfoBtn } from './Forge';
import { Px } from '../Px';
import { DRAW_ODDS, SKILLS, SKILL_IDS, SKILL_MAX } from '../../data';
import { skillNeed } from '../../engine/companions';
import type { Game } from '../../engine/game';
import type { SkillId } from '../../engine/types';
import { f1, fmt } from '../format';
import { skillFx } from '../skillText';

/** Rzadkość umiejętności (rodzaj żeński) i nazwa rzędu kolekcji. */
const RAR_F = ['Zwykła', 'Niepospolita', 'Rzadka', 'Epicka', 'Legendarna'];
const RAR_PL = ['Zwykłe', 'Niepospolite', 'Rzadkie', 'Epickie', 'Legendarne'];

/** Zwój do otwarcia: jeden wiersz z liczbą i przyciskiem. */
function ScrollStrip({ game }: { game: Game }) {
  const n = game.s.scrolls;
  return (
    <div class={`sk2-scroll${n > 0 ? ' has' : ''}`}>
      <span class="sk2-sic"><Px src={resUrl('zwoj')} size={36} /><b>{fmt(n)}</b></span>
      <span class="sk2-st"><b>{n > 0 ? `Zwoje zaklęć: ${fmt(n)}` : 'Brak Zwojów'}</b><small>{n > 0 ? 'Nowa umiejętność albo kopia do poziomu' : 'Dają je bossowie, lochy, wydarzenia i Przepustka'}</small></span>
      <button class="btn btn-scroll" disabled={n < 1} onClick={() => game.openScroll()}><Px src={resUrl('zwoj')} size={18} />Otwórz</button>
    </div>
  );
}

/** Pasek kopii do następnego poziomu (albo „maks.”). */
function Copies({ game, id }: { game: Game; id: SkillId }) {
  const lvl = game.s.skills.lv[id] ?? 1;
  if (lvl >= SKILL_MAX) return <span class="sk2-copies max"><small>maks.</small></span>;
  const have = game.s.skills.cards[id] ?? 0, need = skillNeed(lvl);
  return <span class="sk2-copies"><span class="bar"><i style={{ width: Math.min(100, (have / need) * 100) + '%' }} /></span><small>{have}/{need}</small></span>;
}

/** Trzy założone umiejętności w jednym rzędzie. Dotknięcie otwiera okno umiejętności. */
function Slots({ game }: { game: Game }) {
  const s = game.s;
  const owned = SKILL_IDS.some(id => s.skills.lv[id]);
  return (
    <section class="card">
      <div class="row"><IconEyebrow icon={<Px src={resUrl('zwoj')} size={16} />}>Założone · rzucają się same</IconEyebrow>{owned && <button class="btn small primary best-btn" onClick={() => game.equipBest('skills')}>Załóż najlepsze</button>}</div>
      <div class="sk2-slots">
        {s.skills.eq.map((id, i) => {
          if (!id) return (
            <div key={i} class="sk2-slot empty">
              <small class="sk2-sn">Slot {i + 1}</small>
              <span class="sk2-ic"><Px src={resUrl('zwoj')} size={28} cls="ghost" /></span>
              <b>pusty</b><small class="muted">wybierz niżej</small>
            </div>
          );
          const S = SKILLS[id], lvl = s.skills.lv[id] ?? 1, fx = skillFx(id, lvl);
          return (
            <button key={i} class={`sk2-slot r${S.r}`} onClick={() => game.openModal({ kind: 'skill', id })}>
              <small class="sk2-sn">Slot {i + 1} <i>· co {f1(S.cd / 1000)} s</i></small>
              <span class="sk2-ic"><Px src={skillUrl(id)} size={44} /><i class="sk2-lv">{lvl}</i></span>
              <b class={`rt${S.r}`}>{S.n}</b>
              <span class="sk2-main"><b>{fx.main}</b> {fx.label}</span>
            </button>
          );
        })}
      </div>
      <p class="sub sk2-hint">Kolejność: slot 1 rusza po 1,5 s walki, slot 2 po 3 s, slot 3 po 4,5 s.</p>
    </section>
  );
}

/** Nagłówek z księgą i zwojami (wspólny). */
function Head({ game }: { game: Game }) {
  return (
    <section class="card">
      <Banner bg={dungeonBgUrl('wieza')} icon={<Px src={resUrl('zwoj')} size={32} />} eyebrow="Umiejętności" cls="fb-i" title="Księga zaklęć">
        <InfoBtn corner onClick={() => game.openModal({ kind: 'info', k: 'skills' })} label="Jak działają umiejętności" />
      </Banner>
      <ScrollStrip game={game} />
    </section>
  );
}

/** Kafelek kolekcji: ikona, poziom, nazwa, kopie; nieposiadana jako cień. */
function Tile({ game, id }: { game: Game; id: SkillId }) {
  const s = game.s, S = SKILLS[id], lvl = s.skills.lv[id];
  const slot = s.skills.eq.indexOf(id);
  return (
    <button class={`sk2-tile r${S.r}${lvl ? '' : ' none'}${slot >= 0 ? ' on' : ''}`} onClick={() => game.openModal({ kind: 'skill', id })}>
      <span class="sk2-ic">
        <Px src={skillUrl(id)} size={36} />
        {lvl ? <i class="sk2-lv">{lvl}</i> : <i class="sk2-lock">?</i>}
        {slot >= 0 && <i class="sk2-on">{slot + 1}</i>}
      </span>
      <b class={lvl ? `rt${S.r}` : ''}>{S.n}</b>
      {lvl ? <Copies game={game} id={id} /> : <small class="muted">brak</small>}
    </button>
  );
}

/** Księga zaklęć: kolekcja w pięciu rzędach według rzadkości, po trzy umiejętności. */
export function SkillsBook({ game }: { game: Game }) {
  const s = game.s;
  const owned = SKILL_IDS.filter(id => s.skills.lv[id]).length;
  return (
    <>
      <Head game={game} />
      <Slots game={game} />
      <section class="card">
        <div class="row"><IconEyebrow icon={<Px src={resUrl('zwoj')} size={16} />}>Kolekcja</IconEyebrow><span class="num sub">{owned}/{SKILL_IDS.length}</span></div>
        <p class="sub sk2-hint">Dotknij umiejętności, żeby zobaczyć opis i założyć ją w wybrany slot.</p>
        <div class="sk2-coll">
          {RAR_PL.map((name, r) => (
            <div key={r} class={`sk2-crow r${r}`}>
              <span class={`sk2-rname rt${r}`}>{name}<small>{DRAW_ODDS[r]}% ze Zwoju</small></span>
              {SKILL_IDS.filter(id => SKILLS[id].r === r).map(id => <Tile key={id} game={game} id={id} />)}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/** Okno umiejętności: opis, ten i następny poziom, kopie i zamiana w wybranym slocie. */
export function SkillInfoView({ game, id, close }: { game: Game; id: SkillId; close: () => void }) {
  const s = game.s, S = SKILLS[id], lvl = s.skills.lv[id];
  const fx = skillFx(id, lvl ?? 1);
  const nx = lvl && lvl < SKILL_MAX ? skillFx(id, lvl + 1) : null;
  const slot = s.skills.eq.indexOf(id);
  return (
    <div class={`sk2-info r${S.r}`}>
      <div class="sk2-ihead">
        <span class="sk2-ibig"><Px src={skillUrl(id)} size={64} /></span>
        <div>
          <div class="eyebrow"><span class={`rt${S.r}`}>{RAR_F[S.r]}</span> · <span class={`skc-k k-${fx.kind}`}>{fx.tag}</span></div>
          <div class="h"><span class={`rt${S.r}`}>{S.n}</span></div>
          <div class="sk2-imain"><b>{fx.main}</b> {fx.label}</div>
        </div>
      </div>
      <p class="sub">{fx.text}</p>
      <ul class="sk2-stats">
        {lvl ? <li><small>Poziom</small><b>{lvl}/{SKILL_MAX}</b></li> : <li><small>Szansa ze Zwoju</small><b>{DRAW_ODDS[S.r]}%</b></li>}
        <li><small>Odnowienie</small><b>{f1(S.cd / 1000)} s</b></li>
        {lvl ? <li><small>Kopie</small><b>{lvl < SKILL_MAX ? `${s.skills.cards[id] ?? 0}/${skillNeed(lvl)}` : 'maks.'}</b></li> : <li><small>Masz</small><b>nie</b></li>}
      </ul>
      {nx && <div class="sk2-next"><small>Poziom {lvl! + 1}</small><span><b class="sk2-nv">{nx.main}</b> {nx.label} · zbierz kopie ze Zwojów</span><Copies game={game} id={id} /></div>}
      {!lvl ? (
        <p class="sub sk2-none">Jeszcze jej nie masz. Wypada ze Zwojów razem z innymi umiejętnościami tej rzadkości.</p>
      ) : (
        <>
          <div class="eyebrow sk2-eye">{slot >= 0 ? 'Zamień miejscami albo zdejmij' : 'Załóż w slot'}</div>
          <div class="sk2-pick">
            {s.skills.eq.map((cur, i) => (
              <button key={i} class={`sk2-p${cur === id ? ' here' : ''}${cur ? ` r${SKILLS[cur].r}` : ''}`} disabled={cur === id}
                onClick={() => { game.equipSkill(id, i); close(); }}>
                <small>Slot {i + 1}</small>
                {cur ? <Px src={skillUrl(cur)} size={28} /> : <span class="sk2-pe" />}
                <span>{cur === id ? 'tutaj' : cur ? SKILLS[cur].n : 'pusty'}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div class="result-actions">
        {slot >= 0 && <button class="btn" onClick={() => { game.equipSkill(null, slot); close(); }}>Zdejmij</button>}
        <button class="btn primary" onClick={close}>Gotowe</button>
      </div>
    </div>
  );
}
