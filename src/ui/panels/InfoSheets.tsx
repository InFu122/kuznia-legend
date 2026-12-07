// Okna „i” w stylu „Jak działa wytop”: trzy kroki, tabelka z liczbami gry i krótkie karty z zasadami.
// Runy bohatera, chowańce i wierzchowce.
import type { ComponentChildren } from 'preact';
import {
  B, COMPANION_MAX, DIVINE_ORE, DRAW_ODDS, DUPE_STONES, FORGE_UNLOCKS, HATCH_MS, MOUNTS, MOUNT_IDS, ORES, ORE_ORDER, PETS, PET_IDS, RAR,
  REVIVE_MAX, SKILLS, SKILL_DUPE_BOOKS, SKILL_GROWTH, SKILL_IDS, SKILL_MAX, SKILL_SLOTS, SLOTS, SLOT_ORDER, STARS_MAX, STAR_BONUS, TECH,
} from '../../data';
import { itemUrl, oreUrl, resUrl, skillUrl, techUrl } from '../../art/render';
import { upgradeCost, upgradeTime } from '../../engine/forge';
import { jumpChances } from '../../engine/formulas';
import { techMods } from '../../engine/mods';
import type { Game } from '../../engine/game';
import { runeCost, runeLvl } from '../../engine/runes';
import { f1, fmt, pct, tfmt } from '../format';

import { tr } from '../../i18n/core';
import { Px } from '../Px';
import { CompPortrait, mountTraitText, petAwakenText, petTraitText } from './Companions';

/** Nazwa rzadkości małą literą, już w języku gracza (słownik zna tylko formę z wielkiej litery). */
const rarLow = (r: number) => tr(RAR[r].n).toLowerCase();

type Tip = [string, string, ComponentChildren];

function Sheet({ eyebrow, title, steps, children, tips, close }: {
  eyebrow: string; title: string; steps: [string, string, string][]; children?: ComponentChildren; tips: Tip[]; close: () => void;
}) {
  return (
    <>
      <div class="eyebrow">{eyebrow}</div>
      <div class="h">{title}</div>
      <div class="fi-steps">
        {steps.map(([ic, b, d]) => <div class="fi-step" key={b}><Px src={ic} size={32} /><b>{b}</b><small>{d}</small></div>)}
      </div>
      {children}
      <div class="fi-sec">Warto wiedzieć</div>
      <div class="fi-tips">
        {tips.map(([ic, h, d]) => <div class="fi-tip" key={h}><Px src={ic} size={24} /><div><b>{h}</b><p>{d}</p></div></div>)}
      </div>
      <button class="btn primary" onClick={close}>Rozumiem</button>
    </>
  );
}

/* ---------- runy ---------- */

export function RuneInfo({ game, close }: { game: Game; close: () => void }) {
  const s = game.s;
  const total = SLOT_ORDER.reduce((a, sl) => a + runeLvl(s, sl), 0);
  const tiers = Array.from({ length: B.RUNE_MAX / 5 }, (_, t) => {
    const lo = t * 5 + 1, hi = lo + 4;
    return { lo, hi, ore: runeCost(s, lo).ore, n0: runeCost(s, lo).n, n1: runeCost(s, hi).n };
  });
  const weapon = s.eq.bron;
  return (
    <Sheet
      eyebrow="Bohater · runy" title="Jak działają runy" close={close}
      steps={[
        [resUrl('runa'), '1. Miejsce, nie przedmiot', 'runa siedzi w miejscu ekwipunku (Broń, Hełm…), a nie w samym przedmiocie'],
        [weapon ? itemUrl(weapon.kind, weapon.ore, weapon.r) : itemUrl('Miecz', 1, 1), '2. Wymiana nic nie zabiera', 'zakładasz nowy przedmiot, runa od razu działa na niego'],
        [resUrl('moc'), '3. Cały bohater, na zawsze', `+${B.RUNE_PCT}% głównej statystyki za poziom (do ${B.RUNE_MAX}), trwałe wzmocnienie do końca gry`],
      ]}
      tips={[
        [oreUrl(0), 'Brakuje rudy?', <>Każdy slot płaci dokładnie rudą ze swojego poziomu: po kolei Miedź, Żelazo, Srebro… aż do Boskiej Rudy (rzadkie rudy kosztują mniej sztuk). Słabsze rudy farmisz we wcześniejszych krainach (karta runy podpowiada gdzie). Zanim zamienisz zapasy w Rafinacji, zostaw trochę na runy.</>],
        [itemUrl('Miecz', 3, 3), 'Co najpierw', <>Broń, Pierścień i Amulet dają obrażenia, reszta zdrowie. Runa mnoży główną statystykę, więc najwięcej daje w slocie z najsilniejszym przedmiotem.</>],
        [resUrl('zloto'), 'Złoto', <>Każdy poziom kosztuje też złoto, tym więcej, im wyższy poziom runy i im dalej jesteś w kampanii.</>],
        [resUrl('kowadlo'), `Przekuwanie · od ${B.REFORGE_FORGE_LVL}. poziomu`, <>W oknie założonego przedmiotu losujesz od nowa jedną statystykę dodatkową (za rudę przedmiotu i złoto) i wybierasz, którą wersję zostawić.</>],
      ]}
    >
      <div class="fi-sec">Koszt kolejnych poziomów</div>
      <ul class="fi-odds">
        {tiers.map(t => (
          <li key={t.lo} class={total > 0 && SLOT_ORDER.some(sl => runeLvl(s, sl) + 1 >= t.lo && runeLvl(s, sl) + 1 <= t.hi) ? 'sel' : ''}>
            <Px src={oreUrl(t.ore)} size={28} />
            <div class="fi-o">
              <div class="fi-on"><b>Poziomy {t.lo}–{t.hi}</b><small>masz {fmt(s.ores[t.ore] ?? 0)}</small></div>
              <small class="muted">{t.n0}–{t.n1} × {ORES[t.ore].n} na poziom</small>
            </div>
          </li>
        ))}
      </ul>
      <p class="sub">Twoje runy: <b>{total}</b> z {B.RUNE_MAX * SLOT_ORDER.length} poziomów{total ? ` (${SLOT_ORDER.filter(sl => runeLvl(s, sl) > 0).map(sl => `${SLOTS[sl].n} +${runeLvl(s, sl) * B.RUNE_PCT}%`).join(', ')})` : ''}.</p>
    </Sheet>
  );
}

/* ---------- chowańce ---------- */

/** Gwiazdki i kopie: co daje kopia i ile Kamieni po komplecie gwiazdek (według rzadkości). */
const StarsTip = () => (
  <>
    Kopia tego samego daje gwiazdkę: +{Math.round(STAR_BONUS * 100)}% siły, do {STARS_MAX} gwiazdek (widać je przy każdym: złote to zdobyte, szare to brakujące).
    Kopia ponad komplet zamienia się w Kamienie, tym więcej, im rzadszy:{' '}
    {DUPE_STONES.map((n, r) => <span key={r}>{r > 0 && ', '}<span class={`rt${r}`}>{rarLow(r)}</span> {n}</span>)}.
  </>
);

export function PetsInfo({ close }: { close: () => void }) {
  return (
    <Sheet
      eyebrow="Bohater · chowańce" title="Jak działają chowańce" close={close}
      steps={[
        [resUrl('jajo2'), '1. Jajo', 'z bossów od aktu II, Leży Bossów, Labiryntu, kalendarza i sklepu'],
        [resUrl('czas'), '2. Inkubator', 'jedno jajo naraz; wykluwa się także, gdy nie grasz'],
        [resUrl('lapa'), '3. Chowaniec', 'atakuje razem z bohaterem i daje stałą cechę'],
      ]}
      tips={[
        [resUrl('kamien'), 'Poziomy', <>Kamienie podnoszą poziom (do {COMPANION_MAX}): +5% siły za poziom. Kamienie dają bossowie, lochy, sklep, klan i arena.</>],
        [resUrl('trofeum'), 'Gwiazdki i kopie', <StarsTip />],
        [resUrl('moc'), 'Walczy jeden', <>Wybierasz jednego chowańca. Jego atak to % obrażeń bohatera, a cecha działa cały czas, także za nieobecność. Rzadsze chowańce biją mocniej.</>],
        [resUrl('pieczec'), 'Wyjątkowe cechy', <>{PETS.feniks.n}: Odrodzenie, czyli raz na przeciwnika bohater wstaje z częścią zdrowia (najwyżej {REVIVE_MAX}%, na arenie połowa). {PETS.wilkor.n}: obok kradzieży życia szansa na podwójny cios.</>],
        [resUrl('iskra'), 'Przebudzenie', <>Epicki i legendarny chowaniec z kompletem {STARS_MAX} gwiazdek budzi się i dostaje trzecią cechę, która dalej rośnie z poziomem. Poznasz go po złotym blasku.</>],
        [techUrl('t_wiez'), 'Badania', <>W Nauce: {TECH.t_wiez.n} wzmacnia chowańce i wierzchowce, {TECH.t_hodowca.n} daje więcej jaj, a {TECH.t_wylegarnia.n} skraca wykluwanie.</>],
        [resUrl('trofeum'), 'Na zawsze', <>Chowańce zostają z tobą na całą grę, warto inwestować w ulubionego.</>],
      ]}
    >
      <div class="fi-sec">Czas wykluwania</div>
      <ul class="fi-odds">
        {HATCH_MS.map((ms, r) => (
          <li key={r}>
            <Px src={resUrl('jajo' + r)} size={28} />
            <div class="fi-o">
              <div class="fi-on"><b class={`rt${r}`}>Jajo: {RAR[r].n}</b><small>{tfmt(ms)}</small></div>
              <small class="muted">wykluwa chowańca co najmniej tej rzadkości</small>
            </div>
          </li>
        ))}
      </ul>
      <div class="fi-sec">Chowańce</div>
      <ul class="fi-comp">
        {PET_IDS.map(id => (
          <li key={id}>
            <CompPortrait id={id} r={PETS[id].r} size={32} />
            <div><b class={`rt${PETS[id].r}`}>{PETS[id].n}</b><small>atak {PETS[id].atk}% co {f1(PETS[id].int / 1000)} s · {petTraitText(id, 1, 0)}</small>
              {PETS[id].aw && <small class="awk-line">Przebudzenie przy {STARS_MAX}★: {petAwakenText(id, 1)}</small>}</div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/* ---------- umiejętności ---------- */

export function SkillsInfo({ close }: { close: () => void }) {
  return (
    <Sheet
      eyebrow="Bohater · umiejętności" title="Jak działają umiejętności" close={close}
      steps={[
        [resUrl('zwoj'), '1. Zwój zaklęć', 'z bossów, lochów, zadań, kalendarza, klanu i ligi areny'],
        [skillUrl('kula'), '2. Losowanie', `rzadkość: ${DRAW_ODDS.map((p, r) => `${rarLow(r)} ${p}%`).join(', ')}`],
        [resUrl('moc'), `3. ${SKILL_SLOTS} miejsca`, 'założone umiejętności bohater rzuca sam, gdy są gotowe'],
      ]}
      tips={[
        [resUrl('trofeum'), 'Poziomy', <>Kopia tej samej umiejętności przybliża następny poziom: na poziom 2 potrzeba 1 kopii, na 3 dwóch i tak dalej, do {SKILL_MAX}. poziomu. Każdy poziom to +{Math.round(SKILL_GROWTH * 100)}% wartości z 1. poziomu.</>],
        [resUrl('ksiega'), 'Kopie po maksimum', <>Kopia umiejętności z kompletem poziomów zamienia się w Księgi Wiedzy, tym więcej, im rzadsza:{' '}
          {SKILL_DUPE_BOOKS.map((n, r) => <span key={r}>{r > 0 && ', '}<span class={`rt${r}`}>{rarLow(r)}</span> {n}</span>)}.</>],
        [resUrl('czas'), 'Kiedy rzuca', <>Umiejętność rusza, gdy minie jej odnowienie i jest w kogo. {SKILLS.eliksir.n} czeka, aż zdrowie spadnie poniżej 60%.</>],
        [resUrl('puchar'), 'Na arenie', <>Działają tak samo, tylko zamrożenie i ogłuszenie ({SKILLS.nova.n}, {SKILLS.meteor.n}) trwają o połowę krócej.</>],
      ]}
    >
      <div class="fi-sec">Umiejętności (1. poziom)</div>
      <ul class="fi-comp">
        {SKILL_IDS.map(id => (
          <li key={id}>
            <Px src={skillUrl(id)} size={32} />
            <div><b class={`rt${SKILLS[id].r}`}>{SKILLS[id].n}</b><small>{SKILLS[id].d.replace('{v}', f1(SKILLS[id].v))} · co {f1(SKILLS[id].cd / 1000)} s</small></div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/* ---------- wierzchowce ---------- */

export function MountsInfo({ close }: { close: () => void }) {
  return (
    <Sheet
      eyebrow="Bohater · wierzchowce" title="Jak działają wierzchowce" close={close}
      steps={[
        [resUrl('siodlo'), '1. Siodło', 'z bossów od aktu III, Leży Bossów, Kopalni Kryształów, sklepu, klanu i ligi areny'],
        [resUrl('klejnot'), '2. Losowanie', `rzadkość: ${DRAW_ODDS.map((p, r) => `${rarLow(r)} ${p}%`).join(', ')}`],
        [resUrl('moc'), '3. Dosiadasz', 'stała premia do obrażeń i zdrowia bohatera oraz cecha wierzchowca'],
      ]}
      tips={[
        [resUrl('kamien'), 'Poziomy', <>Kamienie podnoszą poziom (do {COMPANION_MAX}): +5% premii wierzchowca za poziom.</>],
        [resUrl('trofeum'), 'Gwiazdki i kopie', <StarsTip />],
        [resUrl('iskra'), 'Cecha', <>Każdy wierzchowiec ma też swoją cechę, np. szybkość ataku, unik albo obrażenia wobec bossów. Rośnie z poziomem i gwiazdkami tak jak premie, a {TECH.t_wiez.n} w Nauce wzmacnia ją razem z resztą.</>],
        [resUrl('lapa'), 'Razem z chowańcem', <>Wierzchowiec i chowaniec działają jednocześnie, to dwie osobne premie.</>],
        [resUrl('pieczec'), 'Na zawsze', <>Wierzchowce zostają z tobą na całą grę, warto inwestować w ulubionego.</>],
      ]}
    >
      <div class="fi-sec">Wierzchowce</div>
      <ul class="fi-comp">
        {MOUNT_IDS.map(id => (
          <li key={id}>
            <CompPortrait id={id} r={MOUNTS[id].r} size={32} />
            <div><b class={`rt${MOUNTS[id].r}`}>{MOUNTS[id].n}</b><small>bazowo +{MOUNTS[id].dmg}% obrażeń, +{MOUNTS[id].hp}% zdrowia · {mountTraitText(id, 1, 0)}</small></div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/* ---------- poziom kuźni ---------- */

/** Pierwsza litera wielka („wytop Srebra” → „Wytop Srebra”). */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function ForgeLevelInfo({ game, close }: { game: Game; close: () => void }) {
  const s = game.s;
  const lvl = s.forge.lvl;
  const rel = techMods(s).jumpRel;
  const jp = (l: number) => { const [a, b] = jumpChances(l, rel); return a + b; };
  const miles = Object.keys(FORGE_UNLOCKS).map(Number).sort((a, b) => a - b);
  const next = miles.find(m => m > lvl);
  const oresAt = (l: number) => ORE_ORDER.filter(i => ORES[i].lvl === l);
  const nextOre = ORE_ORDER.find(i => ORES[i].lvl > lvl);
  const weapon = s.eq.bron;
  const soon = Array.from({ length: 5 }, (_, k) => lvl + 1 + k).filter(l => l <= B.FORGE_MAX);
  const miech = TECH.k_miech;
  return (
    <Sheet
      eyebrow={`Kuźnia · poziom ${lvl} z ${B.FORGE_MAX}`} title="Co daje poziom kuźni" close={close}
      steps={[
        [resUrl('kowadlo'), 'Przeskok', 'większa szansa na rzadszy przedmiot'],
        [oreUrl(nextOre ?? DIVINE_ORE), 'Nowe rudy', 'co kilka poziomów lepsza ruda'],
        [weapon ? itemUrl(weapon.kind, weapon.ore, weapon.r) : itemUrl('Miecz', 1, 1), 'Moc przedmiotów', 'nowe przedmioty są silniejsze'],
      ]}
      tips={[
        [techUrl('k_miech'), 'Jak skrócić', <>{miech.n} w Nauce skracają każde ulepszenie, pomoc klanu odejmuje minuty, a przyspieszenie kosztuje 1 Klejnot za minutę.</>],
        [resUrl('czas'), 'Kuj dalej', <>W trakcie ulepszania kuźnia normalnie wytapia.</>],
        [oreUrl(4), 'Ruda dojrzewa z kuźnią', <>Świeżo odblokowana ruda daje jeszcze słabsze przedmioty. Z każdym poziomem kuźni wypada coraz lepiej.</>],
        [resUrl('klejnot'), 'Im rzadsze, tym trudniej', <>Im wyższa rzadkość, tym rzadszy przeskok. Najrzadsze przedmioty łatwiej wykuć z lepszych rud.</>],
      ]}
    >
      <div class="fl-prog">
        <div class="fl-row"><b>Poziom {lvl}</b><small>{B.FORGE_MAX - lvl > 0 ? `z ${B.FORGE_MAX}` : 'najwyższy poziom'}</small></div>
        <div class="bar"><i style={{ width: (lvl / B.FORGE_MAX) * 100 + '%' }} /></div>
        {next && <small class="muted">Następny kamień milowy: <b>{next}. poziom</b>, {FORGE_UNLOCKS[next]}.</small>}
      </div>
      <div class="fi-sec">Kamienie milowe</div>
      <ol class="fl-tl">
        {[1, ...miles].map(m => (
          <li key={m} class={m <= lvl ? 'done' : m === next ? 'sel' : ''}>
            <span class="fl-lv">{m <= lvl ? '✓' : m}</span>
            <div class="fl-card">
              <div class="fl-t">
                <b>{m === 1 ? 'Miedź i Żelazo' : cap(FORGE_UNLOCKS[m])}</b>
                <small>{m === 1 ? 'pierwsze rudy, pierwszy przedmiot' : <>{m}. poziom · przeskok {pct(jp(m))}</>}</small>
              </div>
              {oresAt(m).length > 0 && <span class="fl-ores">{oresAt(m).map(i => <Px key={i} src={oreUrl(i)} size={22} />)}</span>}
            </div>
          </li>
        ))}
      </ol>
      {soon.length > 0 && (
        <>
          <div class="fi-sec">Najbliższe ulepszenia</div>
          <ul class="fl-soon">
            {soon.map(l => (
              <li key={l}>
                <b>{l}</b>
                <span>przeskok {pct(jp(l))} <small class="up">+{pct(jp(l) - jp(l - 1))}</small></span>
                <span><Px src={resUrl('czas')} size={14} /> {tfmt(upgradeTime(s, l))}</span>
                <span><Px src={resUrl('zloto')} size={14} /> {fmt(upgradeCost(s, l))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
