import { unlockedNow } from './unlocks';
import { ACHIEVEMENTS, ELEM, LATEST_LOG, achFame, DUNGEONS, DUNG_ORDER, FRAMES, LANDS, NICKS, SKILLS, SKILL_DUPE_BOOKS, SKILL_MAX, SKILL_GIFT, SKILL_SLOTS, SKILL_START_MS, SKINS, TECH, TECH_QUEUE, TUTORIAL, type AchId, type FrameId, type NickId, type SkinId, rRank } from '../data';
import { awakeningFor, normAwakening, oldAwakening } from './formulas';
import { techCost, techMaxAll } from './tech';
import type { Battle, DungId, Fx, GameState, SkillId, TechId } from './types';

/**
 * Wersje zapisu:
 * 2 — poziom przedmiotu liczony z poziomu kuźni (wcześniej z postępu w kampanii),
 * 3 — technologie, Księgi Wiedzy, rudy unikalne, wiele lochów,
 * 4 — umiejętności, chowańce, wierzchowce, Kamienie, Pieczęcie Legendy, kolejne lochy,
 * 5 — misje, kalendarz logowania, samouczek, ustawienia dźwięku,
 * 6 — ziarna wytopu z serwera, prawdziwy Wielki Obieg,
 * 7 — życie klanu: poziom klanu, Monety i sklep klanowy, pomoc w ulepszeniach,
 * 8 — auto-wytop do wybranej rzadkości, nowe tempo gry (dłuższe ulepszenia kuźni, mniej złota, rozkłady rud krain),
 * 9 — Klejnoty, sklep, Przepustka Kowala, wzmocnienia z reklam, przyspieszenia kuźni,
 * 10 — Dziedzictwo (pokolenie, Gwiazdy Mistrza, Pamiątka Rodu),
 * 11 — runy slotów,
 * 12 — osiągnięcia i Kolekcja Kowala,
 * 13 — (bez zmian w poziomach badań),
 * 14 — badania podzielone na drobniejsze poziomy (TECH.split), kolejka badań i Mistrzostwo gałęzi.
 */
export const SAVE_VERSION = 14;
/** Od tej wersji zapisu poziomy badań z `split` liczą się w nowych (drobniejszych) jednostkach. */
export const TECH_SPLIT_VERSION = 14;

function newDungeons(): GameState['dungeons'] {
  const d = {} as GameState['dungeons'];
  for (const id of DUNG_ORDER) d[id] = { day: '', keys: DUNGEONS[id].keys, best: 0 };
  return d;
}

export function newState(now: number): GameState {
  return {
    v: SAVE_VERSION, name: 'Kowal', gold: 0, ores: [10, 5, 0, 0, 0, 0, 0, 0, 0, 0], els: {},
    forge: { lvl: 1, up: 0, left: 0 }, pity: 0, eq: {}, pending: null,
    cur: { land: 0, stage: 1, wave: 1 }, maxLand: 0, frontStage: 1, cleared: LANDS.map(() => false), bestG: 0,
    auto: false, autoStop: 0, oreSel: 1, elSel: null, autoEl: null,
    smith: { fame: 0, sent: [], log: [], v: 1 },
    dungeons: newDungeons(), books: 0, uniq: {}, uniqSel: null, tech: { lv: {}, cur: null, q: [] },
    scrolls: 0, gifts: [SKILL_GIFT.id], skills: { lv: {}, cards: {}, eq: Array(SKILL_SLOTS).fill(null) },
    eggs: [0, 0, 0, 0, 0], hatch: null, pets: {}, petSel: null,
    saddles: 0, mounts: {}, mountSel: null, stones: 0, stoneShop: {}, seals: 0, found: [],
    missions: { day: '', daily: [], chest: false, week: '', weekly: [] }, login: { last: '', idx: 0 }, offers: {}, tut: 0, unl: [], unlNew: [],
    // Nowy gracz nie ogląda „Co nowego” (nie ma z czym porównać) — dopiero po następnej aktualizacji.
    opts: { sound: true, vol: 0.6, music: true, mvol: 0.5, notify: true, logSeen: LATEST_LOG },
    stats: { smelted: 0, jumps: 0, kills: 0, bosses: 0, keys: 0, bestR: -1, leg: 0, missions: 0, days: 0 },
    sx: 0, seeds: [], obIn: [], obOut: [],
    clanLvl: 0, clanCoins: 0, clanShop: { week: '', n: {} }, clanHelp: { lvl: 0, n: 0 }, clanHelpT: { tk: '', n: 0 }, adUp: { forge: 0, tech: '' }, clanGot: [],
    gems: 0, shop: { day: '', n: {}, ads: {}, gift: '', once: [] }, buffs: {}, pass: null, event: null, look: { skin: 'zwykly', frame: 'prosta', nick: 'zwykly', skins: ['zwykly'], frames: ['prosta'], nicks: ['zwykly'] }, boost: { lvl: 0, ms: 0 },
    runes: {}, codex: [], ach: {}, legacy: { gen: 0, stars: 0, item: null },
    speed: 1, savedAt: 0, lastSeen: now, nid: 1,
  };
}

/** Dawne wieści „X trafił do Wielkiego Obiegu.” (po jednej na przedmiot) łączą się w jeden wpis z licznikiem. */
function mergeSentLog(log: GameState['smith']['log']): GameState['smith']['log'] {
  const out: GameState['smith']['log'] = [];
  for (const l of log) {
    const m = !l.k && typeof l.m === 'string' ? /^(.*) trafił do Wielkiego Obiegu\.$/.exec(l.m) : null;
    const e = m ? { t: l.t, m: m[1], k: 'sent' as const, n: 1 } : l;
    const prev = out[out.length - 1];
    if (e.k === 'sent' && prev?.k === 'sent') prev.n = (prev.n ?? 1) + (e.n ?? 1);
    else out.push(e);
  }
  return out;
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Uzupełnia brakujące pola starszego zapisu, żeby nowe wersje gry go wczytały. */
/**
 * Badania ponad obecny limit poziomów (listopad 2026: Nocna zmiana z 18 do 12 poziomów) — wracają do limitu,
 * a Księgi za nadmiarowe poziomy wracają do gracza. Trwające badanie ponad limit zostaje przerwane (zwrot Ksiąg i złota).
 */
function capTech(s: GameState): void {
  const ids = Object.keys(TECH) as TechId[];
  for (const id of ids) {
    const lv = s.tech.lv[id] ?? 0;
    const max = techMaxAll(id);
    if (!(lv > max)) continue;
    for (let l = max; l < lv; l++) s.books += techCost(id, l).books;
    s.tech.lv[id] = max;
  }
  // Kolejka ponad limit poziomów: zwrot zapłaconych Ksiąg i złota.
  const q = s.tech.q ?? [];
  const keep: typeof q = [];
  for (const e of q) {
    const pend = (s.tech.lv[e.id] ?? 0) + (s.tech.cur?.id === e.id ? 1 : 0) + keep.filter(x => x.id === e.id).length;
    if (pend < techMaxAll(e.id)) keep.push(e); else { s.books += e.books; s.gold += e.gold; }
  }
  s.tech.q = keep;
  const cur = s.tech.cur;
  if (cur && TECH[cur.id] && (s.tech.lv[cur.id] ?? 0) >= techMaxAll(cur.id)) {
    const c = techCost(cur.id, techMaxAll(cur.id));
    s.books += c.books;
    s.gold += c.gold;
    s.tech.cur = null;
  }
  // Kolejka bez trwającego badania: pierwsze z kolejki rusza od razu.
  if (!s.tech.cur && s.tech.q.length) { const [e, ...rest] = s.tech.q; s.tech.cur = { id: e.id, left: e.ms, total: e.ms }; s.tech.q = rest; }
}

/**
 * Grudzień 2026: badania z `split` mają `split` razy więcej poziomów o tyle samo słabszych — poziomy ze starego zapisu
 * mnożą się, więc efekt zostaje ten sam. Trwające badanie dawnego poziomu n+1 to nowe poziomy k·n+1 … k·n+k:
 * wszystkie oprócz ostatniego wliczają się od razu, a ostatni kończy się po pozostałym czasie (Księgi już zapłacone).
 */
function splitTech(s: GameState): void {
  for (const id of Object.keys(TECH) as TechId[]) {
    const k = TECH[id].split ?? 1;
    if (k === 1) continue;
    const lv = s.tech.lv[id] ?? 0;
    const cur = s.tech.cur?.id === id;
    if (lv > 0 || cur) s.tech.lv[id] = lv * k + (cur ? k - 1 : 0);
  }
}

/** Grudzień 2026: kopie umiejętności z kompletem poziomów, które dawniej przepadały, zamieniają się w Księgi. */
function maxedSkillCards(s: GameState): void {
  for (const id of Object.keys(s.skills?.cards ?? {}) as SkillId[]) {
    const n = Math.floor(s.skills.cards[id] ?? 0);
    if (!SKILLS[id] || (s.skills.lv[id] ?? 0) < SKILL_MAX || n <= 0) continue;
    s.books += n * (SKILL_DUPE_BOOKS[SKILLS[id].r] ?? 2);
    s.skills.cards[id] = 0;
  }
}

export function migrate(raw: unknown, now: number): GameState {
  const d = newState(now);
  if (!isObj(raw)) return d;
  const out = Object.assign(d, raw) as GameState & { dung?: { day: string; keys: number; best: number } };
  const fresh = newState(now);
  out.forge = Object.assign(fresh.forge, isObj(raw.forge) ? raw.forge : {});
  out.cur = Object.assign(fresh.cur, isObj(raw.cur) ? raw.cur : {});
  out.smith = Object.assign(fresh.smith, isObj(raw.smith) ? { v: 0, ...raw.smith } : {});
  if (!Array.isArray(out.smith.log)) out.smith.log = [];
  out.smith.log = mergeSentLog(out.smith.log);
  out.stats = Object.assign(fresh.stats, isObj(raw.stats) ? raw.stats : {});
  out.tech = Object.assign(fresh.tech, isObj(raw.tech) ? raw.tech : {});
  if (!isObj(out.tech.lv)) out.tech.lv = {};
  if (out.tech.cur && !TECH[out.tech.cur.id]) out.tech.cur = null;
  out.tech.q = Array.isArray(out.tech.q) ? out.tech.q.filter(e => isObj(e) && !!TECH[e.id] && [e.books, e.gold, e.ms].every(n => typeof n === 'number' && n >= 0)).slice(0, TECH_QUEUE) : [];
  if (typeof out.books !== 'number') out.books = 0;
  if ((typeof raw.v === 'number' ? raw.v : 1) < TECH_SPLIT_VERSION) splitTech(out);
  capTech(out);
  const dungeons = isObj(raw.dungeons) ? raw.dungeons : {};
  out.dungeons = fresh.dungeons;
  for (const id of DUNG_ORDER) if (isObj(dungeons[id])) Object.assign(out.dungeons[id as DungId], dungeons[id]);
  if (isObj(raw.dung)) Object.assign(out.dungeons.sztolnia, raw.dung); // zapis sprzed wersji 3
  delete out.dung;
  if (!Array.isArray(out.ores) || out.ores.length > fresh.ores.length) out.ores = fresh.ores;
  while (out.ores.length < fresh.ores.length) out.ores.push(0); // nowe rudy (Obsydian, Eteryt, Boska Ruda)
  if (!Array.isArray(out.cleared)) out.cleared = fresh.cleared;
  while (out.cleared.length < LANDS.length) out.cleared.push(false);
  if (!isObj(out.eq)) out.eq = {};
  if (!isObj(out.els)) out.els = {};
  if (!isObj(out.uniq)) out.uniq = {};
  if (typeof out.books !== 'number') out.books = 0;
  out.skills = Object.assign(fresh.skills, isObj(raw.skills) ? raw.skills : {});
  if (!isObj(out.skills.lv)) out.skills.lv = {};
  if (!isObj(out.skills.cards)) out.skills.cards = {};
  if (!Array.isArray(out.skills.eq)) out.skills.eq = fresh.skills.eq;
  while (out.skills.eq.length < SKILL_SLOTS) out.skills.eq.push(null);
  if ((typeof raw.v === 'number' ? raw.v : 1) < TECH_SPLIT_VERSION) maxedSkillCards(out);
  if (!Array.isArray(out.eggs) || out.eggs.length !== 5) out.eggs = fresh.eggs;
  for (const k of ['pets', 'mounts'] as const) if (!isObj(out[k])) out[k] = {};
  for (const k of ['scrolls', 'saddles', 'stones', 'seals'] as const) if (typeof out[k] !== 'number') out[k] = 0;
  if (!Array.isArray(out.found)) out.found = [];
  // Zapis sprzed prezentów po aktualizacji: prezenty jeszcze czekają (nowa gra ma je od razu jako odebrane).
  out.gifts = Array.isArray(raw.gifts) ? (raw.gifts as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  out.missions = Object.assign(fresh.missions, isObj(raw.missions) ? raw.missions : {});
  if (!Array.isArray(out.missions.daily) || !Array.isArray(out.missions.weekly)) out.missions = fresh.missions;
  out.login = Object.assign(fresh.login, isObj(raw.login) ? raw.login : {});
  out.opts = Object.assign(fresh.opts, isObj(raw.opts) ? raw.opts : {});
  // Zapis sprzed dziennika zmian: gracz jeszcze nic nie oglądał — pokaż mu najnowszy wpis.
  if (typeof out.opts.logSeen !== 'string' || !isObj(raw.opts) || typeof raw.opts.logSeen !== 'string') out.opts.logSeen = '';
  if (typeof out.tut !== 'number') out.tut = 0;
  if (typeof out.sx !== 'number' || !(out.sx >= 0)) out.sx = 0;
  if (!Array.isArray(out.seeds)) out.seeds = [];
  if (!Array.isArray(out.obIn)) out.obIn = [];
  out.obOut = []; // dawny Wielki Obieg — kolejka nieużywana
  if (typeof out.autoStop !== 'number') out.autoStop = 0;
  // Wytop seryjny usunięty (auto-wytop robi to lepiej) — dawne pole znika z zapisu.
  delete (out as unknown as Record<string, unknown>).batch;
  // Domieszka auto-wytopu: osobno od ręcznego wytopu (brak = bez domieszki).
  if (out.autoEl !== null && !(typeof out.autoEl === 'string' && out.autoEl in ELEM)) out.autoEl = null;
  if (typeof out.clanLvl !== 'number' || !(out.clanLvl >= 0)) out.clanLvl = 0;
  if (typeof out.clanCoins !== 'number' || !(out.clanCoins >= 0)) out.clanCoins = 0;
  if (!isObj(out.clanShop) || !isObj(out.clanShop.n)) out.clanShop = fresh.clanShop;
  if (!isObj(out.stoneShop)) out.stoneShop = {};
  if (!isObj(out.clanHelp) || typeof out.clanHelp.lvl !== 'number' || typeof out.clanHelp.n !== 'number') out.clanHelp = fresh.clanHelp;
  if (!isObj(out.clanHelpT) || typeof out.clanHelpT.tk !== 'string' || typeof out.clanHelpT.n !== 'number') out.clanHelpT = fresh.clanHelpT;
  if (!isObj(out.adUp) || typeof out.adUp.forge !== 'number' || typeof out.adUp.tech !== 'string') out.adUp = fresh.adUp;
  if (!Array.isArray(out.clanGot)) out.clanGot = [];
  if (typeof out.gems !== 'number' || !(out.gems >= 0)) out.gems = 0;
  if (!isObj(out.shop) || !isObj(out.shop.n) || !isObj(out.shop.ads)) out.shop = fresh.shop;
  if (!Array.isArray(out.shop.once)) out.shop.once = [];
  if (!isObj(out.buffs)) out.buffs = {};
  if (!isObj(out.pass) || !isObj(out.pass.base) || typeof out.pass.season !== 'number') out.pass = null;
  {
    const l = (isObj(raw.look) ? raw.look : {}) as Partial<GameState['look']>;
    const skins = (Array.isArray(l.skins) ? l.skins : []).filter((x): x is SkinId => typeof x === 'string' && x in SKINS);
    const frames = (Array.isArray(l.frames) ? l.frames : []).filter((x): x is FrameId => typeof x === 'string' && x in FRAMES);
    if (!skins.includes('zwykly')) skins.unshift('zwykly');
    if (!frames.includes('prosta')) frames.unshift('prosta');
    const nicks = (Array.isArray(l.nicks) ? l.nicks : []).filter((x): x is NickId => typeof x === 'string' && x in NICKS);
    if (!nicks.includes('zwykly')) nicks.unshift('zwykly');
    out.look = {
      skins: [...new Set(skins)], frames: [...new Set(frames)], nicks: [...new Set(nicks)],
      skin: typeof l.skin === 'string' && skins.includes(l.skin as SkinId) ? l.skin as SkinId : 'zwykly',
      frame: typeof l.frame === 'string' && frames.includes(l.frame as FrameId) ? l.frame as FrameId : 'prosta',
      nick: typeof l.nick === 'string' && nicks.includes(l.nick as NickId) ? l.nick as NickId : 'zwykly',
    };
  }
  if (!isObj(out.event) || !isObj(out.event.base) || typeof out.event.ev !== 'number' || typeof out.event.pts !== 'number') out.event = null;
  if (!isObj(out.boost) || typeof out.boost.lvl !== 'number' || typeof out.boost.ms !== 'number') out.boost = fresh.boost;
  if (!isObj(out.runes)) out.runes = {};
  if (!isObj(out.ach)) out.ach = {};
  for (const k of Object.keys(out.ach)) if (!(k in ACHIEVEMENTS)) delete out.ach[k as AchId]; // np. dawne „pokolenia”
  // Sława kowala za progi osiągnięć odebrane, zanim progi dawały Sławę — doliczana raz.
  if (!((out.smith.v ?? 0) >= 1)) {
    for (const [k, n] of Object.entries(out.ach)) {
      for (let t = 0; t < Math.min(Math.floor(n ?? 0), ACHIEVEMENTS[k as AchId].tiers.length); t++) out.smith.fame += achFame(t);
    }
    out.smith.v = 1;
  }
  if (!Array.isArray(raw.codex)) {
    // Kolekcja Kowala w starym zapisie: modele przedmiotów, które gracz ma teraz
    const have = [...Object.values(out.eq), out.legacy?.item, ...(Array.isArray(out.found) ? out.found : [])].filter((x): x is NonNullable<typeof x> => !!x && typeof x.kind === 'string');
    out.codex = [...new Set(have.map(it => `${it.kind}|${it.ore}`))];
  }
  if (!isObj(raw.stats) || typeof raw.stats.bestR !== 'number') out.stats.bestR = Object.values(out.eq).reduce((m, it) => (it && rRank(it.r) > rRank(m) ? it.r : m), -1);
  if (!isObj(out.legacy) || typeof out.legacy.gen !== 'number' || typeof out.legacy.stars !== 'number') out.legacy = fresh.legacy;
  if (!isObj(out.legacy.item)) out.legacy.item = null;
  const oldVersion = typeof raw.v === 'number' ? raw.v : 1;
  for (const it of [...Object.values(out.eq), out.pending, ...out.found, ...out.obIn, ...out.obOut, out.legacy.item]) {
    if (!it) continue;
    it.flvl ??= 0; it.forced ??= ''; it.kills ??= {}; it.bosses ??= 0; it.owners ??= [it.smith]; it.obieg ??= false; it.ls ??= 0;
    if (oldAwakening(it.aw)) it.awc = 0; // dawna cecha (Zguba, Pogromca): nowa do wyboru za darmo
    it.aw = normAwakening(it.aw);
    if ((it.ls || 0) >= 3 && !it.aw) it.aw = awakeningFor(it); // przebudzony bez (poprawnej) cechy — podpowiedź jak przy przebudzeniu
    if (it.awc !== undefined) it.awc = Math.max(0, Math.floor(Number(it.awc) || 0));
    it.set ??= null;
    if (oldVersion < 2) it.lvl = 2 * (it.flvl || out.forge.lvl) + 1;
  }
  if (oldVersion < 5 && out.stats.smelted > 0) out.tut = TUTORIAL.length; // stary gracz nie potrzebuje samouczka
  // Kampania i kręgi Otchłani: najdalsza kraina to najwyżej pierwsza nie pokonana po ostatniej pokonanej.
  if (!(out.maxLand >= 0)) out.maxLand = 0;
  out.maxLand = Math.min(Math.floor(out.maxLand), out.cleared.length);
  while (out.cleared.length <= out.maxLand) out.cleared.push(false);
  out.cur.land = Math.min(out.cur.land, out.maxLand);
  // Odblokowane funkcje: stary zapis zna już wszystko, co jest dostępne — bez ogłoszeń.
  if (!Array.isArray(raw.unl) || !raw.unl.every((x: unknown) => typeof x === 'string')) { out.unl = unlockedNow(out); out.unlNew = []; }
  if (!Array.isArray(out.unlNew) || !out.unlNew.every(x => typeof x === 'string')) out.unlNew = [];
  out.v = SAVE_VERSION;
  return out;
}

export function newFx(): Fx {
  return { cd: Array.from({ length: SKILL_SLOTS }, (_, i) => SKILL_START_MS[i] ?? 1500), dmgT: 0, dmgV: 0, spdT: 0, spdV: 0, lsT: 0, lsV: 0, shield: 0, shieldT: 0, stunT: 0, defT: 0, defV: 0 };
}

export function newBattle(): Battle {
  return { mode: 'camp', enemy: null, heroHp: 1, heroMax: 1, ht: 0, et: 0, pt: 0, pause: 0, dung: null, autoT: 0, fx: newFx() };
}
