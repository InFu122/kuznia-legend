// Postaci na polu walki: bohater złożony z założonego ekwipunku i wrogowie z szablonów (pixel art „z brył”).
// Moduł czysty (bez DOM): zwraca piksele RGBA, a render.ts robi z nich obrazki.
import { CLAN_BOSS_LOOK, COMPANION_LOOK, FOE_BY_TYPE, FOE_LOOK, FOE_TEMPLATES, HERO_BODY, HERO_H, HERO_LAYERS, HERO_W } from './actors-data';
import { METALS, tierOf } from './items';
import { type SkinId } from '../data/cosmetics';
import { CAPE_ALPH, CAPE_ART, CAPE_FRAMES } from './capes-data';
import { ACTOR_ALPH, actorPalette, rgba, shade, sprite, unrle, type Palette } from './pixel';

export { HERO_H, HERO_W };

/** Tyle ekwipunku, ile widać na postaci (rodzaj i ruda). */
export interface Look { kind: string; ore: number }
export type HeroGear = Partial<Record<'bron' | 'helm' | 'zbroja' | 'rekawice' | 'buty' | 'pas' | 'amulet', Look | null | undefined>>;

const OUTLINE: [number, number, number] = [0x1a, 0x13, 0x20];
const DEFAULT_KIND: Record<string, string> = { helm: 'Hełm', zbroja: 'Napierśnik', rekawice: 'Rękawice', buty: 'Buty', pas: 'Pas', bron: 'Miecz' };
/** Linia bioder: w drugiej klatce wszystko nad nią opada o piksel (oddech). */
const HIP = 35;

const hexRgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: string, b: string, k: number) => { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join(''); };

function paint(px: Uint8ClampedArray, W: number, H: number, x0: number, y0: number, rows: string[], pal: Palette) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const c = pal[ch];
      if (ch === '.' || !c) continue;
      const X = x0 + x, Y = y0 + y;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const [r, g, b] = hexRgb(c);
      const i = (Y * W + X) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  });
}

/** Ciemny obrys wokół całej sylwetki. */
function outline(px: Uint8ClampedArray, W: number, H: number) {
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] === 255;
  const ring: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) ring.push(y * W + x);
  }
  for (const p of ring) { const i = p * 4; px[i] = OUTLINE[0]; px[i + 1] = OUTLINE[1]; px[i + 2] = OUTLINE[2]; px[i + 3] = 255; }
}

function layer(px: Uint8ClampedArray, key: string, pal: Palette): boolean {
  const L = HERO_LAYERS[key];
  if (!L) return false;
  paint(px, HERO_W, HERO_H, L[0], L[1], L[2], pal);
  return true;
}

/** Klucz pamięci podręcznej dla wyglądu bohatera. */
export function heroKey(g: HeroGear, skin: SkinId = 'zwykly'): string {
  return skin + '#' + (['bron', 'helm', 'zbroja', 'rekawice', 'buty', 'pas', 'amulet'] as const).map(k => { const it = g[k]; return it ? `${it.kind}:${it.ore}` : '-'; }).join('|');
}

const gearCache = new Map<number, Palette>();
/** Paleta ekwipunku na postaci: p metal rudy (6 tonów z 4 kolorów rudy), q złoto, r skóra, s drewno, t sukno, u klejnot rudy. */
export function gearPalette(ore: number): Palette {
  const o = Math.max(0, Math.min(METALS.length - 1, ore));
  let pal = gearCache.get(o);
  if (!pal) {
    const m = METALS[o];
    pal = actorPalette({ q: '#d8a537', r: '#76452f', s: '#6e4528', t: '#b33440', u: m.gem[1], g: shade(m.gem[1], 0.3) });
    const r = m.ramp;
    [mix(r[0], '#140f1a', 0.5), r[0], r[1], r[2], mix(r[2], r[3], 0.5), r[3]].forEach((c, t) => { pal![ACTOR_ALPH[t]] = c; });
    gearCache.set(o, pal);
  }
  return pal;
}

/** Ile klatek ma bohater w tej pelerynie: 6 (powiew; oddech w 3..5) albo 2 bez peleryny (oddech w nieparzystych). */
export const heroFrames = (skin: SkinId = 'zwykly'): number => (CAPE_ART[skin] ? CAPE_FRAMES : 2);
const breathing = (skin: SkinId, frame: number) => (CAPE_ART[skin] ? frame % CAPE_FRAMES >= CAPE_FRAMES / 2 : frame % 2 === 1);

/** Warstwa peleryny (`fx`: efekty — tylko na puste piksele, bo idą po obrysie). */
function capeLayer(px: Uint8ClampedArray, skin: SkinId, frame: number, fx = false) {
  const A = CAPE_ART[skin];
  if (!A) return;
  const src = (fx ? A.fx : A.cape)[frame % CAPE_FRAMES];
  if (!src) return;
  for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) {
    const ch = src[j * A.w + i];
    if (ch === '.') continue;
    const X = A.x + i, Y = A.y + j;
    if (X < 0 || Y < 0 || X >= HERO_W || Y >= HERO_H) continue;
    const o = (Y * HERO_W + X) * 4;
    if (fx && px[o + 3]) continue;
    const k = CAPE_ALPH.indexOf(ch) * 6;
    px[o] = parseInt(A.pal.slice(k, k + 2), 16); px[o + 1] = parseInt(A.pal.slice(k + 2, k + 4), 16); px[o + 2] = parseInt(A.pal.slice(k + 4, k + 6), 16); px[o + 3] = 255;
  }
}

/** Ciało kowala z peleryną (za plecami). Zwraca paletę ciała. */
function body(px: Uint8ClampedArray, skin: SkinId, frame = 0): Palette {
  const pal = actorPalette({ ...HERO_BODY });
  capeLayer(px, skin, frame);
  layer(px, 'base', pal);
  return pal;
}

/** Oddech: wszystko nad biodrami o piksel niżej. */
function breathe(px: Uint8ClampedArray, W: number) {
  for (let y = HIP; y >= 1; y--) px.copyWithin(y * W * 4, (y - 1) * W * 4, y * W * 4);
  px.fill(0, 0, W * 4);
}

/**
 * Bohater 48×48: peleryna, ciało, zbroja, pas, buty, rękawice, amulet, hełm, broń w dłoni. Patrzy w prawo.
 * `frame`: bez peleryny 0/1 (oddech), z peleryną 0..5 (powiew, oddech w 3..5) — zob. heroFrames.
 */
export function heroPixels(g: HeroGear, skin: SkinId = 'zwykly', frame = 0): Uint8ClampedArray {
  const px = new Uint8ClampedArray(HERO_W * HERO_H * 4);
  const pal = body(px, skin, frame);
  const gear = (slot: 'helm' | 'zbroja' | 'buty' | 'pas' | 'bron', prefix: string = slot) => {
    const it = g[slot];
    if (!it) return;
    const t = tierOf(it.ore);
    if (!layer(px, `${prefix}:${it.kind}:${t}`, gearPalette(it.ore))) layer(px, `${prefix}:${DEFAULT_KIND[slot]}:${t}`, gearPalette(it.ore));
  };
  gear('zbroja'); gear('pas'); gear('buty');
  const gl = g.rekawice;
  const glKind = gl && HERO_LAYERS[`rekawice:${gl.kind}:0`] ? gl.kind : 'Rękawice';
  if (gl) layer(px, `rekawice:${glKind}:${tierOf(gl.ore)}`, gearPalette(gl.ore));
  if (g.amulet) layer(px, `amulet:${tierOf(g.amulet.ore)}`, gearPalette(g.amulet.ore));
  gear('helm');
  gear('bron');
  if (gl) layer(px, `rekawiceF:${glKind}:${tierOf(gl.ore)}`, gearPalette(gl.ore));
  else layer(px, 'hand', pal);
  if (breathing(skin, frame)) breathe(px, HERO_W);
  outline(px, HERO_W, HERO_H);
  capeLayer(px, skin, frame, true);
  return px;
}

/** Sama peleryna (klatka 1, z obrysem) na kwadracie dopasowanym do zajętego prostokąta — ikonka nagrody. */
export function capePixels(skin: SkinId): { px: Uint8ClampedArray; w: number; h: number } | null {
  const A = CAPE_ART[skin];
  if (!A) return null;
  const full = new Uint8ClampedArray(HERO_W * HERO_H * 4);
  capeLayer(full, skin, 1);
  outline(full, HERO_W, HERO_H);
  capeLayer(full, skin, 1, true);
  const x0 = Math.max(0, A.x - 1), y0 = Math.max(0, A.y - 1), w = Math.min(HERO_W - x0, A.w + 2), h = Math.min(HERO_H - y0, A.h + 2);
  const n = Math.max(w, h), dx = Math.floor((n - w) / 2), dy = Math.floor((n - h) / 2);
  const px = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < h; y++) px.set(full.subarray(((y0 + y) * HERO_W + x0) * 4, ((y0 + y) * HERO_W + x0 + w) * 4), ((y + dy) * n + dx) * 4);
  return { px, w: n, h: n };
}

export const AVATAR = 22;
/** Awatar 22×22: głowa i ramiona bohatera (bez ekwipunku). */
export function avatarPixels(skin: SkinId = 'zwykly'): Uint8ClampedArray {
  const px = new Uint8ClampedArray(HERO_W * HERO_H * 4);
  body(px, skin);
  outline(px, HERO_W, HERO_H);
  const out = new Uint8ClampedArray(AVATAR * AVATAR * 4);
  const x0 = 11, y0 = 2;
  for (let y = 0; y < AVATAR; y++) for (let x = 0; x < AVATAR; x++) {
    const i = ((y0 + y) * HERO_W + x0 + x) * 4, o = (y * AVATAR + x) * 4;
    out[o] = px[i]; out[o + 1] = px[i + 1]; out[o + 2] = px[i + 2]; out[o + 3] = px[i + 3];
  }
  return out;
}

/** Który wygląd ma wróg o tej nazwie (część nazw jest zmienna, np. „Strażnik 12. piętra”, „… z Otchłani”). */
export function foeKey(name: string, type = 'Bestie'): string {
  if (FOE_LOOK[name]) return name;
  const base = name.replace(/ z Otchłani$/, '');
  if (FOE_LOOK[base]) return base;
  if (name.startsWith('Strażnik Krypty')) return 'Strażnik Krypty';
  if (name.startsWith('Strażnik:')) return 'Strażnik ołtarza';
  if (name.startsWith('Strażnik ') && name.endsWith('piętra')) return 'Strażnik piętra';
  if (name.startsWith('Duch')) return 'Duch';
  return FOE_BY_TYPE[type] ?? FOE_BY_TYPE.Bestie;
}

/** Szablon wroga (np. „wilk”, „smok”) — do animacji zależnych od sylwetki. */
export const foeTemplate = (name: string, type?: string) => FOE_LOOK[foeKey(name, type)]?.[0] ?? 'wilk';

const rowsCache = new Map<string, string[]>();
function frameRows(tpl: string, frame: number): [string[], number] {
  const T = FOE_TEMPLATES[tpl] ?? FOE_TEMPLATES.wilk;
  const f = frame % 2;
  const key = tpl + ':' + f;
  let rows = rowsCache.get(key);
  if (!rows) { rows = unrle(f ? T[2] : T[1], T[0]); rowsCache.set(key, rows); }
  return [rows, T[0]];
}
function lookPixels([tpl, cols]: [string, Record<string, string>], frame: number): Uint8ClampedArray {
  return rgba(sprite(frameRows(tpl, frame)[0]), actorPalette(cols));
}

/** Bok płótna wroga w pikselach: 48 — zwykły wróg, 64 — boss krainy. */
export const foeSize = (name: string, type?: string) => (FOE_TEMPLATES[foeTemplate(name, type)] ?? FOE_TEMPLATES.wilk)[0];
/** Wróg (48×48 albo boss 64×64), patrzy w lewo. `frame` 0/1 — klatka ruchu. */
export const foePixels = (name: string, type?: string, frame = 0) => lookPixels(FOE_LOOK[foeKey(name, type)], frame);

export const companionSize = (id: string) => (FOE_TEMPLATES[(COMPANION_LOOK[id] ?? COMPANION_LOOK.wilczek)[0]])[0];
/** Chowaniec albo wierzchowiec 48×48 (patrzy w lewo; interfejs odwraca go w stronę bohatera). */
export const companionPixels = (id: string, frame = 0) => lookPixels(COMPANION_LOOK[id] ?? COMPANION_LOOK.wilczek, frame);

export const CLAN_BOSS_SIZE = 64;
/** Boss klanowy 64×64 (klucz: pal z CLAN_BOSSES). */
export const clanBossPixels = (k: string, frame = 0) => lookPixels(CLAN_BOSS_LOOK[k] ?? CLAN_BOSS_LOOK.golem, frame);
