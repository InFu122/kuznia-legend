// Stan gry do zrzutów Google Play: Akt IV, kuźnia 78, ekwipunek ze Smoczej Stali, chowańce i wierzchowce.
// Uruchom: npx tsx tools/store/zrzuty/mkshow.ts NAZWA PLIK.json [dec]  (dec: nowy wytop czeka na decyzję)
import { writeFileSync } from 'node:fs';
import { ELEM_KEYS, FEATURE_IDS, OFFER_IDS, R, SLOTS, SLOT_ORDER, TECH, TECH_IDS, TUTORIAL } from '../../../src/data';
import { CHANGELOG } from '../../../src/data/changelog';
import { Game } from '../../../src/engine/game';
import { newState } from '../../../src/engine/state';
import { mulberry32 } from '../../../src/engine/rng';
import { devLand } from '../../../src/engine/dev';
import { JUMP_V, awakeningFor, itemLevelFor } from '../../../src/engine/formulas';
import { rollSubs, upgradeTime } from '../../../src/engine/forge';
import { techMax } from '../../../src/engine/tech';
import { equipBestSkills, selectBestMount, selectBestPet } from '../../../src/engine/companions';
import { invalidate } from '../../../src/engine/stats';
import type { Item, SlotId } from '../../../src/engine/types';

const NAME = process.argv[2] || 'Topór';
const now = Date.now();
const s = newState(now);
const g = new Game(s, { rng: mulberry32(11), now: () => now });
const ctx = g.ctx;
s.name = NAME;
s.tut = TUTORIAL.length;
s.unl = [...FEATURE_IDS]; s.unlNew = [];
s.opts = { ...s.opts, logSeen: CHANGELOG[0].id, gAsk: true, nAsk: true };
devLand(ctx, 13);
s.cur = { land: 13, stage: 10, wave: 1 };
s.frontStage = 10;
s.forge = { lvl: 78, up: 0, left: 0 };

const FORGE = 78, ORE = 5;
const PICK: Record<SlotId, [number, number, number, number]> = {
  // rzadkość, rodzaj (indeks w SLOTS.kinds), jakość, próg legendy
  bron: [R.PRADAWNY, 8, 4, 2], helm: [R.MITYCZNY, 1, 3, 2], zbroja: [R.MITYCZNY, 1, 4, 1], rekawice: [R.PRADAWNY, 1, 3, 2],
  buty: [R.PRADAWNY, 0, 3, 1], pas: [R.MITYCZNY, 0, 2, 1], pierscien: [R.PRADAWNY, 0, 3, 1], amulet: [R.LEGENDARNY, 0, 2, 0],
};
const LAND_N = ['Wulkaniczne Pustkowia', 'Burzowe Wyspy', 'Smocze Turnie'];
let k = 0;
function item(slot: SlotId, r: number, kind: number, q: number, ls: number, ore = ORE, extra = k % 3): Item {
  const [kn, gen] = SLOTS[slot].kinds[Math.min(kind, SLOTS[slot].kinds.length - 1)];
  const it: Item = {
    id: s.nid++, slot, kind: kn, g: gen, ore, r, lvl: itemLevelFor(FORGE, extra), subs: rollSubs(ctx.rng, r),
    el: ELEM_KEYS[(k++ * 2) % ELEM_KEYS.length], jump: r === R.PRADAWNY || r === R.MITYCZNY ? 1 : 0, flvl: FORGE, forced: '', jv: JUMP_V, q,
    smith: NAME, land: LAND_N[k % 3], fame: [800, 5200, 14000, 26000][ls], kills: {}, bosses: 6 + ls * 9, ls, aw: null, owners: [NAME], obieg: false, set: null,
  };
  if (ls >= 3) it.aw = awakeningFor(it);
  return it;
}
for (const sl of SLOT_ORDER) { const [r, kind, q, ls] = PICK[sl]; s.eq[sl] = item(sl, r, kind, q, ls); }
s.runes = Object.fromEntries(SLOT_ORDER.map((sl, i) => [sl, 14 + (i % 4) * 2]));
s.tech = { lv: Object.fromEntries(TECH_IDS.filter(id => !TECH[id].mastery).map((id, i) => [id, Math.max(0, techMax(id, FORGE) - (i % 3))])), cur: null, q: [] };
const SK = ['oddech', 'kula', 'burza', 'okrzyk', 'tarcza', 'eliksir', 'krwawe', 'nova', 'deszcz'] as const;
SK.forEach((id, i) => { s.skills.lv[id] = 14 - i; s.skills.cards[id] = 3; });
s.pets = { salamandra: { lvl: 40, stars: 5 }, wilczek: { lvl: 40, stars: 4 }, kruk: { lvl: 32, stars: 3 }, zolw: { lvl: 30, stars: 3 }, gryfiatko: { lvl: 26, stars: 2 }, sowa: { lvl: 22, stars: 2 }, smoczek: { lvl: 12, stars: 1 } };
s.mounts = { kon: { lvl: 40, stars: 4 }, wilk: { lvl: 34, stars: 3 }, jaszczur: { lvl: 24, stars: 2 }, gryf: { lvl: 14, stars: 1 } };
equipBestSkills(ctx); selectBestPet(ctx); selectBestMount(ctx);
s.hatch = { r: 4, left: 2 * 3600000 + 23 * 60000, total: 4 * 3600000 };
s.gold = 4.63e9; s.gems = 1240; s.books = 86; s.scrolls = 4; s.stones = 51450; s.saddles = 3; s.seals = 3;
s.ores = s.ores.map((_, i) => [0, 0, 0, 0, 2400, 860, 120, 0, 0, 0][i] ?? 0);
s.eggs = s.eggs.map((_, i) => [2, 1, 1, 0, 0][i] ?? 0);
s.stats.smelted = 4180; s.stats.bosses = 13;
s.smith.fame = 2400; // Mistrz Kuźni
const BEST: Record<string, number> = { skarbiec: 14, sezon: 9, sztolnia: 18, wieza: 25, oltarze: 11, leza: 6, kopalnia: 12, labirynt: 8, zbrojownia: 3, krypta: 4 };
for (const [id, b] of Object.entries(BEST)) if (s.dungeons[id as keyof typeof s.dungeons]) s.dungeons[id as keyof typeof s.dungeons].best = b;
s.offers = Object.fromEntries(OFFER_IDS.map(id => [id, { t: 0, skip: true }]));
s.login = { last: new Date(now).toISOString().slice(0, 10), idx: 3 };
// kuźnia w trakcie ulepszania (79)
s.forge = { lvl: FORGE, up: FORGE + 1, left: Math.round(upgradeTime(s, FORGE + 1) * 0.62) };
if (process.argv[4] === 'dec') {
  // Nowy wytop czeka na decyzję: Mityczny amulet z przeskokiem, jakość IV (założony jest Legendarny).
  s.pending = item('amulet', R.MITYCZNY, 0, 4, 0, ORE, 2);
  s.pending.fame = 0; s.pending.bosses = 0; s.pending.el = 'zar';
}
invalidate(ctx);
writeFileSync(process.argv[3] || '/dev/stdout', JSON.stringify(s));
