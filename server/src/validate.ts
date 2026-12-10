// Kontrola zapisu wysłanego przez klienta. Odrzuca wartości, których uczciwa gra nie może wytworzyć.
// Pochodzenie przedmiotów (ziarno wytopu, podpis serwera na przedmiotach Zbrojowni) i tempo rozwoju kuźni sprawdza save.ts.
import {
  ABYSS_FROM, ACHIEVEMENTS, B, CLAN, COMPANION_MAX, EVENT, EVENT_MILESTONES, FRAMES, FRAME_IDS, NICKS, NICK_IDS, SKINS, SKIN_IDS, MOUNTS, OFFERS, ORES, PETS, RANK_MAX, RAR, SKILLS, SKILL_MAX, SLOTS, STARS_MAX, SUBS, TECH, TECH_QUEUE, FEATURE_IDS, rRank,
} from '../../src/data';
import { eventOf, eventPtsMax, eventReached } from '../../src/engine/events';
import { maxJump, oreRamps } from '../../src/engine/formulas';
import { techCost, techMax } from '../../src/engine/tech';
import type { GameState, Item, SubId, TechId } from '../../src/engine/types';

const MAX_ITEM_LVL = 2 * B.FORGE_MAX + 2;
const fin = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const nonNeg = (n: unknown) => fin(n) && n >= 0;

/**
 * Zakres rang rzadkości, które da się dostać z rudy (dawne zasady z twardym minimum i zasady v6 z płynnymi szansami),
 * z zapasem jednej rangi w górę na skrzynię Zbrojowni.
 */
function rankRange(ore: number): [number, number] {
  const O = ORES[ore];
  const old = rRank(O.floor), mj = maxJump(ore);
  const lo = Math.min(old - (oreRamps(ore) ? 1 : 0), Math.ceil(O.v6[0] - 1e-9) - 1);
  const hi = Math.min(RANK_MAX, Math.max(old + mj + 1, Math.ceil(O.v6[1] - 1e-9) + mj + 1));
  return [lo, hi];
}

function checkItem(it: Item, where: string, out: string[]): void {
  const bad = (m: string) => out.push(`${where}: ${m}`);
  if (!it || typeof it !== 'object') { bad('brak przedmiotu'); return; }
  if (!SLOTS[it.slot]) bad('nieznany slot');
  if (!fin(it.ore) || !ORES[it.ore]) { bad('nieznana ruda'); return; }
  const [lo, hi] = rankRange(it.ore);
  if (!fin(it.r) || !RAR[it.r] || rRank(it.r) < lo || rRank(it.r) > hi) bad(`rzadkość ${it.r} niemożliwa z rudy ${ORES[it.ore].n}`);
  if (!fin(it.lvl) || it.lvl < 1 || it.lvl > MAX_ITEM_LVL) bad(`poziom ${it.lvl}`);
  if (!Array.isArray(it.subs) || it.subs.length > 6) bad('za dużo statystyk dodatkowych');
  else for (const sub of it.subs) {
    const S = SUBS[sub.id as SubId];
    if (!S || !fin(sub.v) || sub.v < 0 || sub.v > S.hi * (1 + 0.15 * 6) + 0.05) bad(`statystyka ${String(sub.id)}=${String(sub.v)}`);
  }
  if (!nonNeg(it.fame)) bad('Sława Czynów');
}

/** Zwraca listę problemów; pusta lista = zapis wiarygodny. */
export function validateSave(s: GameState): string[] {
  const out: string[] = [];
  const bad = (m: string) => out.push(m);
  if (!fin(s.forge.lvl) || s.forge.lvl < 1 || s.forge.lvl > B.FORGE_MAX || Math.floor(s.forge.lvl) !== s.forge.lvl) bad(`poziom kuźni ${s.forge.lvl}`);
  if (s.forge.up && s.forge.up !== s.forge.lvl + 1) bad('ulepszenie kuźni');
  // kampania i kręgi Otchłani (bez końca): najdalsza kraina najwyżej o jedną za ostatnią pokonaną
  if (!fin(s.maxLand) || s.maxLand < 0 || s.maxLand > 10000 || !Array.isArray(s.cleared) || s.maxLand > s.cleared.length) bad('kraina');
  if (!fin(s.bestG) || s.bestG < 0 || s.bestG > Math.max(ABYSS_FROM, s.maxLand + 1) * 10) bad('postęp kampanii');
  for (const k of ['gold', 'books', 'scrolls', 'saddles', 'stones', 'seals'] as const) if (!nonNeg(s[k])) bad(`zasób ${k}`);
  if (!Array.isArray(s.ores) || s.ores.length !== ORES.length || !s.ores.every(nonNeg)) bad('rudy');
  if (!Array.isArray(s.eggs) || !s.eggs.every(nonNeg)) bad('jaja');
  // poziomy badań: najwyżej tyle, ile otwiera obecny poziom kuźni (stopnie II i III)
  for (const [id, l] of Object.entries(s.tech.lv)) if (!TECH[id as keyof typeof TECH] || !fin(l) || l < 0 || l > techMax(id as TechId, s.forge.lvl)) bad(`technologia ${id}`);
  // Kolejka badań: najwyżej TECH_QUEUE miejsc, poziomy w granicach stopnia, a zapłacone (i zwracane przy anulowaniu)
  // Księgi, złoto i czas nie większe niż dwukrotny koszt tego poziomu (zapas na przyszłe zmiany cen).
  const q = Array.isArray(s.tech.q) ? s.tech.q : null;
  if (!q || q.length > TECH_QUEUE || (q.length && !s.tech.cur)) bad('kolejka badań');
  else q.forEach((e, i) => {
    if (!TECH[e.id] || ![e.books, e.gold, e.ms].every(nonNeg)) { bad('kolejka badań'); return; }
    const l = (s.tech.lv[e.id] ?? 0) + (s.tech.cur?.id === e.id ? 1 : 0) + q.slice(0, i).filter(x => x.id === e.id).length;
    const c = techCost(e.id, l);
    if (l >= techMax(e.id, s.forge.lvl) || e.books > 2 * c.books || e.gold > 2 * c.gold + 10 || e.ms > 2 * c.ms) bad(`kolejka badań ${e.id}`);
  });
  for (const [id, l] of Object.entries(s.skills.lv)) if (!SKILLS[id as keyof typeof SKILLS] || !fin(l) || l < 1 || l > SKILL_MAX) bad(`umiejętność ${id}`);
  for (const [id, c] of Object.entries(s.pets)) if (!PETS[id as keyof typeof PETS] || !c || c.lvl < 1 || c.lvl > COMPANION_MAX || c.stars < 0 || c.stars > STARS_MAX) bad(`chowaniec ${id}`);
  for (const [id, c] of Object.entries(s.mounts)) if (!MOUNTS[id as keyof typeof MOUNTS] || !c || c.lvl < 1 || c.lvl > COMPANION_MAX || c.stars < 0 || c.stars > STARS_MAX) bad(`wierzchowiec ${id}`);
  for (const [slot, it] of Object.entries(s.eq)) if (it) { checkItem(it, `ekwipunek/${slot}`, out); if (it.slot !== slot) bad(`ekwipunek/${slot}: zły slot`); }
  if (s.pending) checkItem(s.pending, 'wytop', out);
  for (const it of s.found) checkItem(it, 'znalezisko', out);
  if (!Number.isInteger(s.sx) || s.sx < 0) bad('numer wytopu');
  if (!Array.isArray(s.seeds) || s.seeds.length > 2 * B.SEEDS_RESERVE || !s.seeds.every(x => Number.isInteger(x) && x >= 0 && x <= 0xffffffff)) bad('ziarna wytopu');
  if (!Array.isArray(s.obIn) || s.obIn.length > B.GHOST_STOCK + 4) bad('zapas Zbrojowni');
  else s.obIn.forEach(it => checkItem(it, 'Zbrojownia', out));
  if (!Array.isArray(s.obOut) || s.obOut.length > 40) bad('dawna kolejka Obiegu');
  else s.obOut.forEach(it => checkItem(it, 'dawny Obieg', out));
  if (typeof s.name !== 'string' || s.name.length > 16) bad('imię');
  if (!nonNeg(s.clanCoins)) bad('Monety klanowe');
  if (!Array.isArray(s.clanGot) || s.clanGot.length > 200 || !s.clanGot.every(x => typeof x === 'string' && x.length <= 40)) bad('nagrody klanu');
  if (!Array.isArray(s.codex) || s.codex.length > 400 || !s.codex.every(k => typeof k === 'string' && k.length <= 40)) bad('kolekcja');
  // odblokowane funkcje (kłódki): tylko znane nazwy; stary klient ich nie wysyła
  for (const k of ['unl', 'unlNew'] as const) if (s[k] !== undefined && (!Array.isArray(s[k]) || s[k].length > FEATURE_IDS.length || !s[k].every(x => (FEATURE_IDS as string[]).includes(x)))) bad('odblokowane funkcje');
  for (const [id, n] of Object.entries(s.ach || {})) if (!ACHIEVEMENTS[id as keyof typeof ACHIEVEMENTS] || !fin(n) || n < 0 || n > ACHIEVEMENTS[id as keyof typeof ACHIEVEMENTS].tiers.length) bad(`osiągnięcie ${id}`);
  for (const [sl, l] of Object.entries(s.runes || {})) if (!SLOTS[sl as keyof typeof SLOTS] || !fin(l) || l < 0 || l > B.RUNE_MAX || Math.floor(l) !== l) bad(`runa ${sl}`);
  if (!s.clanHelp || !fin(s.clanHelp.n) || s.clanHelp.n < 0 || s.clanHelp.n > CLAN.HELP_MAX) bad('pomoc klanu');
  if (s.clanHelpT && (!fin(s.clanHelpT.n) || s.clanHelpT.n < 0 || s.clanHelpT.n > CLAN.HELP_MAX)) bad('pomoc klanu w badaniu');
  // oferty specjalne: znane oferty z czasem początku (kupione trzyma serwer)
  if (s.offers !== undefined && (!s.offers || typeof s.offers !== 'object'
    || Object.entries(s.offers).some(([id, o]) => !(id in OFFERS) || !o || !nonNeg(o.t)))) bad('oferty specjalne');
  const l = s.look;
  if (!l || !Array.isArray(l.skins) || !Array.isArray(l.frames) || l.skins.length > SKIN_IDS.length || l.frames.length > FRAME_IDS.length
    || !l.skins.every(x => x in SKINS) || !l.frames.every(x => x in FRAMES) || !l.skins.includes(l.skin) || !l.frames.includes(l.frame)
    || !Array.isArray(l.nicks) || l.nicks.length > NICK_IDS.length || !l.nicks.every(x => x in NICKS) || !l.nicks.includes(l.nick)) bad('wygląd');
  const e = s.event;
  if (e) {
    const now = Date.now();
    if (!fin(e.ev) || !nonNeg(e.pts) || !nonNeg(e.dpts) || e.dpts > EVENT.DAY_CAP || !fin(e.got) || e.got < 0 || e.got > EVENT_MILESTONES.length
      || !fin(e.best) || e.best < 0 || e.best > EVENT.FLOORS) bad('wydarzenie');
    else if (e.ev > eventOf(now).i + 1) bad('wydarzenie z przyszłości');
    else if (e.pts + e.dpts > eventPtsMax(e, now)) bad(`punkty wydarzenia ${e.pts + e.dpts}`);
    else if (e.got > eventReached(e)) bad('nagrody wydarzenia');
  }
  return out;
}

/** Imię kowala bez znaków sterujących i nadmiarowych spacji. */
export function cleanName(name: unknown): string {
  const n = typeof name === 'string' ? name.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '';
  return n || 'Kowal';
}
