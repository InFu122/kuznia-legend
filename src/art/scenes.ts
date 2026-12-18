// Tła krain i lochów w pixel arcie, rysowane w kodzie (bez plików graficznych): niebo w gładkich pasach z chmurami,
// warstwy sylwetek (góry, lasy, ruiny, wydmy, jaskinie…) — dalsze toną w kolorze horyzontu — ziemia z fakturą
// i efekty (śnieg, żar, deszcz, gwiazdy, mgła).
// Każda scena to opis z kilku warstw; ten sam generator rysuje 16 krain i lochy. Obraz 160×96, skalowany ostro.
import { mulberry32 } from '../engine/rng';

export const SCENE_W = 160;
export const SCENE_H = 96;
/** Rozmiar obrazu, który właśnie powstaje (pionowe tła kart mają własny, np. 120 × 240). */
let CW = SCENE_W, CH = SCENE_H;

type RGB = [number, number, number];
const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lift = (c: RGB, k: number): RGB => (k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k));

/** Macierz Bayera 4×4 — dithering przejść kolorów. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

class Buf {
  readonly px = new Uint8ClampedArray(CW * CH * 4);
  set(x: number, y: number, c: RGB, a = 1): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= CW || y >= CH) return;
    const i = (y * CW + x) * 4;
    if (a >= 1) { this.px[i] = c[0]; this.px[i + 1] = c[1]; this.px[i + 2] = c[2]; this.px[i + 3] = 255; return; }
    // półprzezroczystość: mieszanie z tym, co już jest (mgła, poświata) — gładko, bez kropek
    if (a <= 0) return;
    this.px[i] += (c[0] - this.px[i]) * a; this.px[i + 1] += (c[1] - this.px[i + 1]) * a; this.px[i + 2] += (c[2] - this.px[i + 2]) * a; this.px[i + 3] = 255;
  }
  get(x: number, y: number): RGB {
    const i = (Math.max(0, Math.min(CH - 1, y)) * CW + Math.max(0, Math.min(CW - 1, x))) * 4;
    return [this.px[i], this.px[i + 1], this.px[i + 2]];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a);
  }
  /** Słupek od y do ziemi (dołu obrazu albo `to`). */
  col(x: number, y: number, c: RGB, to = CH): void { for (let j = Math.max(0, Math.round(y)); j < to; j++) this.set(x, j, c); }
  disc(cx: number, cy: number, r: number, c: RGB, a = 1): void {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) this.set(cx + x, cy + y, c, a);
  }
}

/* ---------- warstwy ---------- */

export type Layer =
  | { k: 'mountains'; base: number; amp: number; c: string; snow?: string; jag?: number; freq?: number }
  | { k: 'hills'; base: number; amp: number; c: string; freq?: number }
  | { k: 'dunes'; base: number; amp: number; c: string }
  | { k: 'pines'; base: number; h: number; c: string; gap?: number; snow?: string }
  | { k: 'gravelights'; base: number; n: number; colors: string[]; fire: string }
  | { k: 'deadtrees'; base: number; h: number; c: string; n: number }
  | { k: 'autumntrees'; base: number; h: number; c: string; n: number; colors: string[] }
  | { k: 'houses'; base: number; c: string; n: number; burnt?: boolean; smoke?: string }
  | { k: 'castle'; base: number; c: string; x: number; w: number; ruined?: boolean }
  | { k: 'tower'; base: number; c: string; x: number; h: number; w?: number; spire?: boolean; glow?: string }
  | { k: 'spires'; base: number; c: string; n: number; h: number }
  | { k: 'volcano'; base: number; c: string; x: number; h: number; lava: string }
  | { k: 'cave'; c: string; c2: string; lamps?: string }
  | { k: 'water'; y: number; c: string; c2: string; shine?: string }
  | { k: 'ground'; y: number; c: string; c2?: string; tufts?: string }
  | { k: 'graves'; base: number; c: string; n: number }
  | { k: 'bones'; base: number; c: string; n: number }
  | { k: 'crystals'; base: number; c: string; glow: string; n: number }
  | { k: 'mushrooms'; base: number; c: string; glow: string; n: number }
  | { k: 'islands'; base: number; c: string; n: number }
  | { k: 'arch'; base: number; c: string; x: number; w: number; h: number; glow?: string }
  | { k: 'pillars'; base: number; c: string; n: number; h: number }
  | { k: 'aurora'; y: number; amp: number; colors: string[] }
  | { k: 'runeglyphs'; n: number; c: string; glow: string; y0: number; y1: number }
  | { k: 'runecircle'; x: number; y: number; r: number; c: string; glow: string }
  | { k: 'menhirs'; x: number; base: number; w: number; c: string; snow: string }
  | { k: 'fog'; y: number; h: number; c: string; a: number }
  | { k: 'glow'; x: number; y: number; r: number; c: string; a?: number }
  | { k: 'bonfire'; x: number; base: number; fire: string; wood: string }
  | { k: 'ferns'; base: number; c: string; n: number; flower?: { x: number; c: string } }
  | { k: 'furnace'; x: number; base: number; w: number; h: number; c: string; fire: string }
  | { k: 'anvil'; x: number; base: number; c: string; hot?: string }
  | { k: 'tools'; x: number; y: number; c: string; n: number }
  | { k: 'bellows'; x: number; base: number; c: string }
  | { k: 'shelf'; x: number; y: number; w: number; c: string; bars: string[] }
  | { k: 'books'; x: number; y: number; w: number; h: number; c: string; spines: string[] }
  | { k: 'window'; x: number; y: number; w: number; h: number; c: string; sky: string; moon?: string }
  | { k: 'lectern'; x: number; base: number; c: string; glow: string }
  | { k: 'candles'; x: number; base: number; n: number; c: string; fire: string }
  | { k: 'planks'; c: string; c2: string; beam?: number }
  | { k: 'potions'; x: number; y: number; w: number; c: string; colors: string[] }
  | { k: 'counter'; x: number; w: number; base: number; c: string; gold: string; metal: string; gem?: string }
  | { k: 'sacks'; x: number; base: number; n: number; c: string; grain?: string }
  | { k: 'lantern'; x: number; y: number; c: string; fire: string }
  | { k: 'chest'; x: number; base: number; c: string; band: string; fill: string[] }
  | { k: 'bigcrystal'; x: number; base: number; h: number; c: string; glow: string }
  | { k: 'gempile'; x: number; base: number; w: number; colors: string[] }
  // huta, zbrojownia, plac ćwiczeń, skład kopalni, stajnia (drawHall)
  | { k: 'stonewall'; c: string; c2: string }
  | { k: 'torch'; x: number; y: number; fire: string }
  | { k: 'banner'; x: number; y: number; w: number; h: number; c: string; trim: string; sign?: 'sword' | 'hammer' | 'coin' | 'paw' }
  | { k: 'weaponrack'; x: number; base: number; w: number; c: string; metal: string }
  | { k: 'armorstand'; x: number; base: number; metal: string; cloth: string }
  | { k: 'shields'; x: number; y: number; n: number; colors: string[] }
  | { k: 'crucible'; x: number; y: number; base: number; c: string; molten: string }
  | { k: 'molds'; x: number; base: number; c: string; molten: string; bars: string[] }
  | { k: 'orepile'; x: number; base: number; w: number; h: number; colors: string[] }
  | { k: 'barrel'; x: number; base: number; c: string; water?: string }
  | { k: 'blueprint'; x: number; y: number; w: number; h: number; c: string; ink: string; draw: 'sword' | 'hammer' }
  | { k: 'dummy'; x: number; base: number; c: string }
  | { k: 'target'; x: number; base: number }
  | { k: 'fence'; base: number; c: string }
  | { k: 'beams'; x: number; w: number; top: number; base: number; c: string }
  | { k: 'minecart'; x: number; base: number; c: string; ore: string[] }
  | { k: 'keys'; x: number; y: number; c: string }
  | { k: 'hay'; x: number; base: number; c: string }
  | { k: 'nest'; x: number; base: number; c: string; eggs: string[] }
  | { k: 'saddle'; x: number; y: number; c: string; cloth: string }
  | { k: 'fireplace'; x: number; base: number; w: number; h: number; c: string; fire: string }
  | { k: 'crossed'; x: number; y: number; metal: string }
  | { k: 'rug'; x: number; y: number; w: number; h: number; c: string; trim: string };

export interface Scene {
  sky: string[];                                       // kolory nieba od góry do horyzontu
  skyH?: number;                                       // wysokość nieba (domyślnie cały obraz)
  sun?: { x: number; y: number; r: number; c: string; glow?: string; moon?: boolean };
  stars?: number;
  aurora?: string;
  layers: Layer[];
  w?: number; h?: number;                              // rozmiar obrazu, gdy inny niż 160 × 96 (pionowe tła kart)
  fx?: { k: 'snow' | 'embers' | 'rain' | 'spores' | 'lightning' | 'ash' | 'leaves'; c: string; n?: number }[];
  seed: number;
}

function noise1(rng: () => number, freq: number): (x: number) => number {
  const ph = [rng() * 6.28, rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const k = [1, 2.3, 5.1, 11.7].map(f => f * freq);
  return x => (Math.sin(x * k[0] + ph[0]) * 0.5 + Math.sin(x * k[1] + ph[1]) * 0.28 + Math.sin(x * k[2] + ph[2]) * 0.14 + Math.sin(x * k[3] + ph[3]) * 0.08 + 1) / 2;
}

/** Znaki run (3×5) do scen z runami. */
const RUNE_GLYPHS = [['010', '111', '010', '010', '010'], ['101', '101', '010', '101', '101'], ['110', '101', '110', '101', '110'], ['111', '100', '110', '100', '100'], ['100', '110', '101', '110', '100'], ['010', '101', '111', '101', '010']];

function drawLayer(b: Buf, L: Layer, rng: () => number): void {
  if (L.k === 'books' || L.k === 'window' || L.k === 'lectern' || L.k === 'candles' || L.k === 'gravelights') { drawStudy(b, L, rng); return; }
  if (SHOP_LAYERS.has(L.k)) { drawShop(b, L, rng); return; }
  if (HALL_LAYERS.has(L.k)) { drawHall(b, L, rng); return; }
  switch (L.k) {
    case 'mountains': {
      // Szczyty jak w klasycznym pixel arcie: trójkąty z jasnym zboczem z lewej i ciemnym z prawej, czapy śniegu.
      const c = hex(L.c), lit = lift(c, 0.17), dark = lift(c, -0.2), snow = L.snow ? hex(L.snow) : null;
      const n = Math.round(6 * (L.freq ?? 1) + rng() * 3);
      const peaks = Array.from({ length: n }, (_, i) => ({
        x: ((i + 0.2 + rng() * 0.6) / n) * (CW + 30) - 15,
        h: L.amp * (0.55 + rng() * 0.45),
        w: (CW / n) * (0.9 + rng() * 0.7),
      })).sort((a, b2) => a.h - b2.h);
      for (const pk of peaks) {
        const py = L.base - pk.h;
        for (let x = Math.floor(pk.x - pk.w); x <= pk.x + pk.w; x++) {
          const d = Math.abs(x - pk.x) / pk.w;
          const top = py + pk.h * d + (L.jag ? Math.sin(x * 1.7 + pk.x) * L.jag * 0.5 * (1 - d) : 0);
          for (let y = Math.max(0, Math.round(top)); y < CH; y++) {
            const ridge = pk.x + (y - py) * 0.18 + Math.sin(y * 0.8) * 0.8; // linia grani schodzi lekko w prawo
            let col = x < ridge ? lit : dark;
            if (y > L.base - 2) col = c;
            if (snow && y < py + pk.h * 0.28 + Math.sin(x * 1.3) * 1.5 && pk.h > L.amp * 0.62) col = x < ridge ? lift(snow, 0.15) : lift(snow, -0.12);
            b.set(x, y, col);
          }
        }
      }
      break;
    }
    case 'hills': {
      const c = hex(L.c), lit = lift(c, 0.1);
      const n = noise1(rng, (L.freq ?? 1) * 0.025);
      for (let x = 0; x < CW; x++) { const y = Math.round(L.base - L.amp * n(x)); b.col(x, y, c); b.set(x, y, lit); }
      break;
    }
    case 'dunes': {
      const c = hex(L.c), lit = lift(c, 0.16), dark = lift(c, -0.14);
      const n = noise1(rng, 0.03);
      const hs = Array.from({ length: CW }, (_, x) => L.base - L.amp * n(x));
      for (let x = 0; x < CW; x++) {
        const s = hs[Math.min(CW - 1, x + 2)] - hs[Math.max(0, x - 2)];
        const face = s < -0.25 ? lit : s > 0.25 ? dark : c;
        const y0 = Math.round(hs[x]);
        for (let y = y0; y < CH; y++) b.set(x, y, y - y0 < 3 + Math.abs(s) * 3 ? face : c);
        b.set(x, y0, lift(c, 0.28));
      }
      break;
    }
    case 'pines': {
      const c = hex(L.c), lit = lift(c, 0.1);
      for (let x = -4; x < CW + 4; x += (L.gap ?? 5) + Math.floor(rng() * 4)) {
        const h = L.h * (0.7 + rng() * 0.5);
        const top = L.base - h;
        for (let j = 0; j <= h; j++) {
          const w = Math.floor((j / h) * (h / 2.6)) + (j % 3 === 0 ? 0 : 1);
          for (let i = -w; i <= w; i++) b.set(x + i, top + j, i < 0 ? lit : c);
          // śnieg na gałęziach: górny rząd każdego piętra świerka
          if (L.snow) {
            const sn = hex(L.snow);
            if (j < 2) for (let i = -w; i <= w; i++) b.set(x + i, top + j, sn);
            else if (j % 3 === 2) { b.set(x - w, top + j, sn); b.set(x - w + 1, top + j, sn); b.set(x + w, top + j, lift(sn, -0.15)); if (j % 6 === 2) b.set(x - w + 2, top + j - 1, sn); }
          }
        }
        b.col(x, L.base, lift(c, -0.2), L.base + 3);
      }
      break;
    }
    case 'autumntrees': {
      // Drzewa liściaste jesienią: pień z gałęziami, korona z wielu małych kęp (u dołu ciemniejsza), jasne liście na wierzchu.
      const c = hex(L.c), cols = L.colors.map(hex);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(((t + 0.5) / L.n) * CW + (rng() - 0.5) * (CW / L.n) * 0.6), h = L.h * (0.75 + rng() * 0.35);
        const cy = L.base - h * 0.64, r0 = h * 0.3, base = cols[Math.floor(rng() * cols.length)];
        for (let j = 0; j < h * 0.6; j++) { b.set(x, L.base - j, c); if (j < h * 0.4) b.set(x + 1, L.base - j, lift(c, -0.2)); }
        for (const dir of [-1, 1]) for (let i = 0; i < r0 * 0.8; i++) b.set(x + dir * i, cy + r0 * 0.3 - i * 0.6, c);
        for (let k = 0; k < 16; k++) {
          const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r0, dx = Math.cos(a) * d * 1.25, dy = Math.sin(a) * d * 0.85;
          const col = rng() < 0.7 ? base : cols[Math.floor(rng() * cols.length)];
          b.disc(x + dx, cy + dy, r0 * (0.3 + rng() * 0.2), lift(col, dy > r0 * 0.25 ? -0.25 : 0));
        }
        for (let k = 0; k < 14; k++) b.set(x + (rng() - 0.5) * r0 * 2.2, cy - r0 * 0.2 + (rng() - 0.6) * r0 * 1.1, lift(base, 0.35));
      }
      break;
    }
    case 'deadtrees': {
      const c = hex(L.c);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), h = L.h * (0.6 + rng() * 0.5);
        for (let j = 0; j < h; j++) { b.set(x, L.base - j, c); if (j < h * 0.35) b.set(x + 1, L.base - j, c); }
        for (let k = 0; k < 4; k++) {
          const y0 = L.base - h * (0.45 + rng() * 0.5), dir = rng() < 0.5 ? -1 : 1, len = 3 + Math.floor(rng() * 6);
          for (let i = 0; i < len; i++) b.set(x + dir * i, y0 - i * (0.5 + rng() * 0.6), c);
        }
      }
      break;
    }
    case 'houses': {
      const c = hex(L.c), smoke = L.smoke ? hex(L.smoke) : null;
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor((t + 0.2 + rng() * 0.6) * (CW / L.n)) - 8, w = 12 + Math.floor(rng() * 8), h = 7 + Math.floor(rng() * 5);
        b.rect(x, L.base - h, w, h, c);
        for (let j = 0; j < w / 2 + 1; j++) {
          const broken = L.burnt && rng() < 0.35;
          if (!broken) for (let i = j; i < w - j; i++) b.set(x + i, L.base - h - j, c);
        }
        b.rect(x + Math.floor(w / 2) - 1, L.base - 4, 3, 4, lift(c, -0.35));
        if (L.burnt) b.rect(x + 2, L.base - h + 2, 2, 2, hex('#ff8a3c'));
        if (smoke) for (let j = 0; j < 26; j++) b.set(x + w / 2 + Math.sin(j * 0.4 + t) * 2.5, L.base - h - w / 2 - j, smoke, 0.55 - j * 0.018);
      }
      break;
    }
    case 'castle': {
      const c = hex(L.c), win = lift(c, -0.3);
      const top = L.base - 16;
      for (let i = 0; i < L.w; i++) {
        let h = 16;
        if (L.ruined) { const seg = Math.floor(i / 6); h -= ((seg * 7919) % 5) * 2 + (Math.sin(seg * 1.7) > 0.5 ? 6 : 0); }
        b.col(L.x + i, L.base - h, c, L.base);
        if (i % 4 < 2 && (!L.ruined || rng() < 0.7)) b.set(L.x + i, L.base - h - 1, c);
      }
      for (const tx of [L.x - 3, L.x + L.w - 5]) {
        const th = L.ruined ? 22 + Math.floor(rng() * 6) : 30;
        b.rect(tx, L.base - th, 8, th, c);
        for (let i = 0; i < 8; i += 2) b.set(tx + i, L.base - th - 1, c);
        b.rect(tx + 3, L.base - th + 6, 2, 3, win);
      }
      b.rect(L.x + Math.floor(L.w / 2) - 3, top + 6, 6, 10, win);
      break;
    }
    case 'tower': {
      const c = hex(L.c), w = L.w ?? 9;
      b.rect(L.x, L.base - L.h, w, L.h, c);
      for (let i = 0; i < w + 2; i += 2) b.set(L.x - 1 + i, L.base - L.h - 1, c);
      if (L.spire) for (let j = 0; j < 14; j++) { const hw = Math.max(0, Math.floor((14 - j) / 3)); for (let i = -hw; i <= hw; i++) b.set(L.x + w / 2 + i, L.base - L.h - 1 - j, c); }
      if (L.glow) { const g = hex(L.glow); for (let j = 8; j < L.h - 4; j += 9) b.rect(L.x + Math.floor(w / 2) - 1, L.base - L.h + j, 2, 3, g); }
      break;
    }
    case 'spires': {
      const c = hex(L.c), lit = lift(c, 0.12);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), h = L.h * (0.55 + rng() * 0.6), w = 3 + Math.floor(rng() * 4);
        for (let j = 0; j < h; j++) {
          const hw = Math.max(0, Math.round(w * (j / h)));
          for (let i = -hw; i <= hw; i++) b.set(x + i, L.base - h + j, i < 0 ? lit : c);
        }
      }
      break;
    }
    case 'volcano': {
      const c = hex(L.c), lava = hex(L.lava), lit = lift(c, 0.12);
      for (let i = -60; i <= 60; i++) {
        const top = L.base - L.h + Math.max(0, Math.abs(i) - 7) * (L.h / 52);
        if (top < L.base) b.col(L.x + i, top, i < 0 ? lit : c, L.base + 1);
      }
      for (let i = -6; i <= 6; i++) b.set(L.x + i, L.base - L.h, lava);
      for (let f = 0; f < 3; f++) {
        let x = L.x - 4 + f * 4;
        for (let j = 0; j < L.h - 4; j++) { x += (rng() - 0.5) * 1.6; b.set(x, L.base - L.h + 1 + j, lava, 0.85); }
      }
      for (let j = 1; j < 20; j++) b.disc(L.x + Math.sin(j) * 2, L.base - L.h - j * 1.6, 2 + j * 0.12, hex('#3a2a2a'), 0.5 - j * 0.02);
      break;
    }
    case 'cave': {
      const c = hex(L.c), c2 = hex(L.c2);
      // Tylna ściana: jaśniejsza pośrodku (pasami), z rzadkimi cegłami/spękaniami.
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const d = Math.hypot((x - CW / 2) / (CW * 0.62), (y - CH * 0.55) / (CH * 0.8));
        b.set(x, y, mix(c2, c, Math.max(0, 0.55 - Math.min(4, Math.floor(d * 5)) * 0.16)));
      }
      for (let k = 0; k < 26; k++) {
        const x = Math.floor(rng() * CW), y = 16 + Math.floor(rng() * 56), w = 3 + Math.floor(rng() * 5);
        const base = b.get(x, y);
        b.rect(x, y, w, 1, lift(base, -0.2)); if (rng() < 0.5) b.rect(x + w, y - 2, 1, 3, lift(base, -0.2)); else b.rect(x, y - 1, w - 1, 1, lift(base, 0.07));
      }
      const n = noise1(rng, 0.06);
      for (let x = 0; x < CW; x++) {
        const ceil = 6 + n(x) * 14 + (x % 7 === 0 ? 6 + rng() * 12 : 0);
        for (let y = 0; y < ceil; y++) b.set(x, y, y > ceil - 2 ? lift(c, 0.12) : c);
        const wall = x < 18 ? (18 - x) * 3 : x > CW - 18 ? (x - CW + 18) * 3 : 0;
        for (let y = CH - wall - 20; y < CH; y++) if (wall) b.set(x, y, c);
      }
      if (L.lamps) {
        const lp = hex(L.lamps);
        for (const lx of [28, 74, 122]) {
          b.col(lx, 30, lift(c, 0.2), 70);
          b.rect(lx - 6, 30, 13, 2, lift(c, 0.2));
          b.disc(lx + 4, 34, 6, lp, 0.18); b.rect(lx + 3, 33, 2, 3, lp);
        }
      }
      break;
    }
    case 'water': {
      const c = hex(L.c), c2 = hex(L.c2), shine = L.shine ? hex(L.shine) : lift(c, 0.35);
      for (let y = L.y; y < CH; y++) for (let x = 0; x < CW; x++) {
        const t = ((y - L.y) + Math.sin(x * 0.3 + y * 0.9) * 1.1) / (CH - L.y);
        b.set(x, y, mix(c, c2, Math.max(0, Math.min(4, Math.floor(t * 5))) / 4));
      }
      for (let k = 0; k < 40; k++) { const x = rng() * CW, y = L.y + 1 + rng() * (CH - L.y - 2), w = 2 + rng() * 6; for (let i = 0; i < w; i++) b.set(x + i, y, shine); }
      break;
    }
    case 'ground': {
      // Ziemia: kilka gładkich pasów ciemniejących ku dołowi (granice pasów lekko poszarpane), kamyki i plamki.
      const c = hex(L.c), c2 = L.c2 ? hex(L.c2) : lift(c, -0.2);
      const H = CH - L.y, BANDS = 4;
      for (let y = L.y; y < CH; y++) for (let x = 0; x < CW; x++) {
        const t = ((y - L.y) + Math.sin(x * 0.45 + y * 1.3) * 0.9) / H;
        b.set(x, y, mix(c, c2, Math.max(0, Math.min(BANDS - 1, Math.floor(t * BANDS))) / (BANDS - 1)));
      }
      for (let x = 0; x < CW; x++) { b.set(x, L.y, lift(c, 0.2)); if ((x * 7 + L.y) % 5 < 2) b.set(x, L.y + 1, lift(c, 0.09)); }
      for (let k = 0; k < 46; k++) {                                   // plamki faktury
        const x = Math.floor(rng() * CW), y = L.y + 2 + Math.floor(rng() * Math.max(1, H - 3));
        const base = b.get(x, y), up = rng() < 0.45;
        b.set(x, y, lift(base, up ? 0.1 : -0.16)); if (rng() < 0.5) b.set(x + 1, y, lift(base, up ? 0.07 : -0.12));
      }
      for (let k = 0; k < 7; k++) {                                    // kamyki z jasnym wierzchem
        const x = Math.floor(rng() * (CW - 4)), y = L.y + 3 + Math.floor(rng() * Math.max(1, H - 5)), w = 2 + Math.floor(rng() * 2);
        const base = b.get(x, y);
        b.rect(x, y, w, 2, lift(base, -0.22)); b.rect(x, y, w, 1, lift(base, 0.16)); b.set(x + w, y + 1, lift(base, -0.3));
      }
      if (L.tufts) { const t = hex(L.tufts); for (let k = 0; k < 30; k++) { const x = rng() * CW; b.set(x, L.y - 1, t); b.set(x + 1, L.y - 2, t); } }
      break;
    }
    case 'graves': {
      const c = hex(L.c);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), cross = rng() < 0.4, y = L.base + Math.floor(rng() * 6);
        if (cross) { b.rect(x, y - 9, 2, 9, c); b.rect(x - 2, y - 7, 6, 2, c); }
        else { b.rect(x, y - 6, 5, 6, c); b.rect(x + 1, y - 7, 3, 1, c); }
      }
      break;
    }
    case 'bones': {
      const c = hex(L.c);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), y = L.base + Math.floor(rng() * 8), r = 5 + Math.floor(rng() * 7);
        for (let k = 0; k < 5; k++) for (let a = 0; a <= 12; a++) {
          const ang = Math.PI * (a / 12);
          if (rng() < 0.85) b.set(x + k * 3 + Math.cos(ang) * 1.5, y - Math.sin(ang) * r, c);
        }
        b.rect(x - 2, y, 18, 1, c);
      }
      break;
    }
    case 'crystals': {
      const c = hex(L.c), g = hex(L.glow);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), y = L.base + Math.floor(rng() * 10), h = 6 + Math.floor(rng() * 12);
        b.disc(x, y - h / 2, Math.round(h * 0.6), g, 0.16);
        for (let j = 0; j < h; j++) { const hw = Math.max(0, Math.round(2 - Math.abs(j - h * 0.65) / (h * 0.35) * 2)); for (let i = -hw; i <= hw; i++) b.set(x + i, y - j, i < 0 ? lift(c, 0.3) : c); }
      }
      break;
    }
    case 'mushrooms': {
      const c = hex(L.c), g = hex(L.glow);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(rng() * CW), y = L.base + Math.floor(rng() * 10), h = 4 + Math.floor(rng() * 10), r = 2 + Math.floor(h / 3);
        b.disc(x, y - h, r + 3, g, 0.15);
        b.col(x, y - h, lift(c, -0.1), y);
        for (let i = -r; i <= r; i++) for (let j = 0; j <= Math.round(Math.sqrt(r * r - i * i) * 0.6); j++) b.set(x + i, y - h - j, j === 0 ? g : c);
      }
      break;
    }
    case 'islands': {
      const c = hex(L.c), lit = lift(c, 0.12);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor((t + 0.5) * (CW / L.n) + (rng() - 0.5) * 20), w = 14 + Math.floor(rng() * 22), h = 5 + Math.floor(rng() * 12);
        for (let i = 0; i < w; i++) { const top = L.base - Math.sin((i / w) * Math.PI) * h - (rng() < 0.2 ? 1 : 0); b.col(x + i, top, i < w / 2 ? lit : c, L.base + 1); }
      }
      break;
    }
    case 'arch': {
      const c = hex(L.c);
      for (let i = 0; i < L.w; i++) {
        const inner = Math.abs(i - L.w / 2) < L.w / 2 - 4;
        const archTop = L.base - L.h + 4 + (inner ? Math.sqrt(Math.max(0, (L.w / 2 - 4) ** 2 - (i - L.w / 2) ** 2)) * -1 + L.w / 2 : 0);
        b.col(L.x + i, L.base - L.h, c, inner ? Math.round(archTop) : L.base);
      }
      if (L.glow) b.disc(L.x + L.w / 2, L.base - 6, Math.round(L.w / 3), hex(L.glow), 0.3);
      break;
    }
    case 'runeglyphs': {
      // Runy wyryte w ścianie: małe znaki 3×5 ze świeceniem, rozrzucone między y0 a y1.
      const c = hex(L.c), g = hex(L.glow);
      for (let t = 0; t < L.n; t++) {
        const x = 4 + Math.floor(rng() * (CW - 10)), y = L.y0 + Math.floor(rng() * (L.y1 - L.y0)), G = RUNE_GLYPHS[Math.floor(rng() * RUNE_GLYPHS.length)];
        b.disc(x + 1, y + 2, 6, g, 0.12);
        G.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '1') b.set(x + i, y + j, j === 0 ? lift(c, 0.3) : c); }));
      }
      break;
    }
    case 'runecircle': {
      // Krąg run: świecący pierścień z runami po obwodzie i jaśniejszym środkiem.
      const c = hex(L.c), g = hex(L.glow);
      for (const [k, m] of [[L.r * 1.5, 0.08], [L.r * 1.1, 0.12], [L.r * 0.5, 0.2]] as const) b.disc(L.x, L.y, k, g, m);
      for (let a = 0; a < 360; a += 2) {
        const r = (a * Math.PI) / 180;
        b.set(L.x + Math.cos(r) * L.r, L.y + Math.sin(r) * L.r, c);
        b.set(L.x + Math.cos(r) * (L.r - 3), L.y + Math.sin(r) * (L.r - 3), lift(c, -0.3));
      }
      for (let k = 0; k < 8; k++) {
        const r = (k / 8) * Math.PI * 2, G = RUNE_GLYPHS[k % RUNE_GLYPHS.length];
        const gx = Math.round(L.x + Math.cos(r) * (L.r - 8) - 1), gy = Math.round(L.y + Math.sin(r) * (L.r - 8) - 2);
        G.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '1') b.set(gx + i, gy + j, lift(c, 0.25)); }));
      }
      for (let k = 0; k < 6; k++) {
        const r = (k / 6) * Math.PI * 2 + 0.5;
        for (let d = 2; d < L.r - 12; d++) if (d % 2) b.set(L.x + Math.cos(r) * d, L.y + Math.sin(r) * d, lift(c, -0.15));
      }
      b.disc(L.x, L.y, 3, lift(g, 0.5));
      break;
    }
    case 'aurora': {
      // Zorza: falujące wstęgi, każda pionowa smuga jaśniejsza u dołu i zanika ku górze.
      const cols = L.colors.map(hex);
      cols.forEach((c, k) => {
        for (let x = 0; x < CW; x++) {
          const y0 = L.y + k * 5 + Math.sin(x * 0.07 + k * 1.7) * L.amp + Math.sin(x * 0.19 + k) * 2;
          const len = 10 + Math.sin(x * 0.13 + k * 2.3) * 5;
          for (let j = 0; j < len; j++) b.set(x, y0 - j, lift(c, j < 2 ? 0.3 : 0), (1 - j / len) * 0.45);
        }
      });
      break;
    }
    case 'menhirs': {
      // Krąg kamieni: stojące głazy z czapami śniegu, środkowa para z kamiennym nadprożem.
      const c = hex(L.c), lit = lift(c, 0.16), dark = lift(c, -0.2), sn = hex(L.snow);
      const stones = [[-0.5, 12, 4], [-0.32, 17, 5], [-0.12, 22, 6], [0.12, 22, 6], [0.32, 17, 5], [0.5, 12, 4]];
      for (const [fx, h, w] of stones) {
        const x = Math.round(L.x + fx * L.w), y = L.base - h;
        b.rect(x, y + 1, w, h - 1, c); b.rect(x, y + 1, 1, h - 1, lit); b.rect(x + w - 1, y + 1, 1, h - 1, dark);
        b.rect(x + 1, y, w - 2, 1, c); b.rect(x + 1, y - 1, w - 2, 1, sn); b.set(x, y, sn); b.set(x + w - 1, y, sn);
      }
      const lx = Math.round(L.x - 0.12 * L.w) - 1, rx = Math.round(L.x + 0.12 * L.w) + 7;
      b.rect(lx, L.base - 26, rx - lx, 4, c); b.rect(lx, L.base - 26, rx - lx, 1, lit); b.rect(lx, L.base - 27, rx - lx, 1, sn);
      break;
    }
    case 'pillars': {
      const c = hex(L.c), lit = lift(c, 0.14);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor((t + 0.5) * (CW / L.n)) - 3, h = L.h * (rng() < 0.3 ? 0.4 + rng() * 0.4 : 1);
        b.rect(x, L.base - h, 6, h, c); b.rect(x, L.base - h, 2, h, lit); b.rect(x - 1, L.base - h, 8, 2, lit);
      }
      break;
    }
    case 'fog': {
      const c = hex(L.c);
      for (let y = L.y; y < L.y + L.h; y++) {
        const a = L.a * Math.sin(((y - L.y) / L.h) * Math.PI);
        for (let x = 0; x < CW; x++) b.set(x, y, c, a * (0.75 + 0.25 * Math.sin(x * 0.11 + y)));
      }
      break;
    }
    case 'bonfire': {
      // Ognisko: skrzyżowane polana, płomień w trzech kolorach i ciepła poświata.
      const f = hex(L.fire), w = hex(L.wood);
      for (const [k, m] of [[30, 0.07], [18, 0.12], [10, 0.18]] as const) b.disc(L.x, L.base - 9, k, f, m);
      for (let t = 0; t <= 14; t++) {
        const y = L.base - 1 - Math.floor(t / 3);
        b.rect(L.x - 7 + t, y, 2, 1, w); b.rect(L.x + 6 - t, y, 2, 1, lift(w, -0.2));
      }
      for (let r = 0; r < 16; r++) {
        const half = Math.max(1, 7 - Math.floor(r / 2)), dx = r % 4 === 1 ? 1 : r % 4 === 3 ? -1 : 0;
        const c = r < 4 ? lift(f, -0.2) : r < 10 ? f : lift(f, 0.55);
        b.rect(L.x - half + dx, L.base - 4 - r, half * 2, 1, c);
        if (r < 11 && half > 2) b.rect(L.x - half + 2 + dx, L.base - 4 - r, half * 2 - 4, 1, lift(f, 0.5));
      }
      for (const [dx, dy] of [[0, 21], [-4, 17], [4, 15], [-6, 12], [6, 11]] as const) b.set(L.x + dx, L.base - dy, lift(f, 0.6));
      break;
    }
    case 'ferns': {
      // Paprocie przy ziemi; jedna może mieć świecący kwiat paproci.
      const c = hex(L.c);
      for (let t = 0; t < L.n; t++) {
        const x = 4 + Math.floor(rng() * (CW - 8)), h = 5 + Math.floor(rng() * 5);
        for (const side of [-1, 1]) for (let i = 1; i <= h; i++) b.set(x + side * i, L.base - h + Math.floor((i * i) / (h + 2)), i % 2 ? c : lift(c, 0.15));
        b.col(x, L.base - h - 1, lift(c, -0.1), L.base);
      }
      if (L.flower) {
        const fc = hex(L.flower.c), x = L.flower.x, y = L.base - 12;
        b.col(x, y + 2, lift(c, 0.1), L.base);
        for (const side of [-1, 1]) for (let i = 1; i <= 6; i++) b.set(x + side * i, L.base - 6 + Math.floor((i * i) / 7), c);
        for (const [k, m] of [[14, 0.08], [8, 0.16], [4, 0.3]] as const) b.disc(x, y, k, fc, m);
        for (const [dx, dy] of [[0, -2], [2, 0], [0, 2], [-2, 0]] as const) { b.set(x + dx, y + dy, fc); b.set(x + dx / 2, y + dy / 2, fc); }
        b.set(x, y, lift(fc, 0.8));
      }
      break;
    }
    case 'glow': {
      // Poświata w kilku pierścieniach (zamiast płaskiego krążka).
      const g = hex(L.c), a0 = L.a ?? 0.3;
      for (const [k, m] of [[1.5, 0.3], [1.15, 0.45], [0.8, 0.6], [0.45, 0.8]] as const) b.disc(L.x, L.y, Math.max(1, Math.round(L.r * k)), g, a0 * m);
      break;
    }
    case 'furnace': {
      // Piec kowalski z cegieł: komin, łukowe palenisko z ogniem i poświata.
      const c = hex(L.c), mortar = lift(c, -0.35), lit = lift(c, 0.12), fire = hex(L.fire), core = lift(fire, 0.55);
      const x0 = L.x - Math.floor(L.w / 2), top = L.base - L.h;
      b.rect(x0 + Math.floor(L.w * 0.3), 0, Math.ceil(L.w * 0.4), top + 2, lift(c, -0.15)); // komin
      for (let y = top; y < L.base; y++) for (let x = x0; x < x0 + L.w; x++) {
        const row = Math.floor((y - top) / 3), off = row % 2 ? 3 : 0;
        const m = (y - top) % 3 === 2 || (x - x0 + off) % 6 === 5;
        b.set(x, y, m ? mortar : x < x0 + 3 ? lit : c);
      }
      b.rect(x0 - 2, top - 2, L.w + 4, 3, lift(c, 0.2)); // gzyms
      const mw = Math.floor(L.w * 0.5), mh = Math.floor(L.h * 0.45), mx = L.x - Math.floor(mw / 2), my = L.base - mh;
      for (let i = 0; i < mw; i++) {
        const arc = Math.round(Math.sqrt(Math.max(0, (mw / 2) ** 2 - (i - mw / 2 + 0.5) ** 2)) * 0.6);
        for (let y = my - arc + 4; y < L.base; y++) b.set(mx + i, y, (y - my) / mh > dith(mx + i, y) * 0.9 ? core : fire);
      }
      for (let k = 0; k < 6; k++) { const fx = mx + 2 + Math.floor(rng() * (mw - 4)); for (let j = 0; j < 3 + rng() * 5; j++) b.set(fx + Math.round(Math.sin(j) * 0.8), my + 3 - j, fire, 0.8); }
      b.disc(L.x, L.base - Math.floor(mh / 2), Math.floor(L.w * 0.75), fire, 0.12);
      b.disc(L.x, L.base - Math.floor(mh / 2), Math.floor(L.w * 0.45), fire, 0.14);
      break;
    }
    case 'anvil': {
      // Kowadło na pniu; na nim rozgrzany pręt.
      const c = hex(L.c), lit = lift(c, 0.3), dark = lift(c, -0.3), wood = hex('#5a3a22'), woodL = hex('#7a5232');
      b.rect(L.x - 7, L.base - 12, 14, 12, wood); b.rect(L.x - 7, L.base - 12, 3, 12, woodL); b.rect(L.x - 8, L.base - 13, 16, 2, woodL);
      const y = L.base - 13;
      b.rect(L.x - 6, y - 3, 12, 3, c);                   // stopa
      b.rect(L.x - 3, y - 7, 6, 4, dark);                 // talia
      b.rect(L.x - 11, y - 11, 22, 4, c);                 // blat
      b.rect(L.x - 11, y - 11, 22, 1, lit);
      for (let i = 0; i < 7; i++) b.rect(L.x - 11 - i, y - 11 + Math.floor(i / 2), 1, Math.max(1, 3 - Math.floor(i / 2)), c); // róg
      b.rect(L.x + 11, y - 11, 3, 3, c);
      if (L.hot) { const h = hex(L.hot); b.rect(L.x - 6, y - 13, 12, 2, h); b.rect(L.x - 5, y - 14, 10, 1, lift(h, 0.4)); }
      break;
    }
    case 'tools': {
      // Narzędzia na ścianie: młoty i szczypce na kołkach.
      const c = hex(L.c), wood = hex('#6a4428');
      for (let t = 0; t < L.n; t++) {
        const x = L.x + t * 9, hammer = t % 2 === 0;
        b.set(x + 2, L.y - 1, lift(c, 0.2));
        b.rect(x + 2, L.y, 1, 14, hammer ? wood : c);
        if (hammer) b.rect(x, L.y + 12, 5, 4, c); else { b.rect(x + 1, L.y + 12, 1, 4, c); b.rect(x + 3, L.y + 12, 1, 4, c); }
      }
      break;
    }
    case 'bellows': {
      // Miech kowalski: skórzany worek z żebrami między dwiema deskami, rura do pieca, uchwyt.
      const c = hex(L.c), dark = lift(c, -0.3), lit = lift(c, 0.18), wood = hex('#6a4428'), woodL = hex('#8a5c36'), iron = hex('#6a6e78');
      const y = L.base - 12;
      b.rect(L.x - 6, L.base - 6, 3, 6, wood); b.rect(L.x + 6, L.base - 6, 3, 6, wood); // nóżki
      for (let i = 0; i < 26; i++) {                                    // worek (klin) zwężający się ku piecowi
        const h = Math.round(2 + (25 - i) * 0.36);
        for (let j = -h; j <= h; j++) b.set(L.x - 13 + i, y + j, i % 5 === 0 ? dark : j < 0 ? lit : c);
        b.set(L.x - 13 + i, y - h - 1, woodL); b.set(L.x - 13 + i, y - h - 2, woodL); // deska górna
        b.set(L.x - 13 + i, y + h + 1, wood); b.set(L.x - 13 + i, y + h + 2, wood);   // deska dolna
      }
      b.rect(L.x - 17, y - 14, 5, 2, woodL); b.rect(L.x - 17, y - 14, 2, 6, woodL);   // uchwyt
      b.rect(L.x + 12, y - 1, 12, 3, iron); b.rect(L.x + 12, y - 1, 12, 1, lift(iron, 0.3)); // rura do pieca
      break;
    }
    case 'shelf': {
      // Półka ze sztabami rud (kolory z `bars`), na kołkach w ścianie.
      const c = hex(L.c), lit = lift(c, 0.2);
      for (const sy of [L.y, L.y + 14]) {
        b.rect(L.x, sy, L.w, 2, lit); b.rect(L.x, sy + 2, L.w, 1, lift(c, -0.25));
        b.rect(L.x + 3, sy + 2, 2, 4, c); b.rect(L.x + L.w - 5, sy + 2, 2, 4, c);
        let x = L.x + 3;
        for (let k = 0; x < L.x + L.w - 7; k++) {
          const bar = hex(L.bars[(k + (sy === L.y ? 0 : 2)) % L.bars.length]);
          b.rect(x, sy - 3, 7, 3, bar); b.rect(x + 1, sy - 4, 5, 1, lift(bar, 0.35)); b.set(x + 1, sy - 3, lift(bar, 0.5));
          x += 9;
        }
      }
      break;
    }
  }
}

/* Sklep: kram kupca (deski, półki z miksturami, lada z monetami i wagą, worki, latarnia, skrzynia złota)
   i grota klejnotów (wielkie kryształy, otwarta skrzynia pełna klejnotów, usypisko kamieni). */
const SHOP_LAYERS = new Set<Layer['k']>(['planks', 'potions', 'counter', 'sacks', 'lantern', 'chest', 'bigcrystal', 'gempile']);
const CORK: RGB = [150, 104, 62];

/** Mały szlifowany klejnot 5×4 z błyskiem. */
function gem(b: Buf, x: number, y: number, c: RGB): void {
  x = Math.round(x); y = Math.round(y);
  b.rect(x + 1, y, 3, 1, lift(c, 0.4)); b.rect(x, y + 1, 5, 1, c); b.set(x, y + 1, lift(c, 0.3));
  b.rect(x + 1, y + 2, 3, 1, lift(c, -0.2)); b.set(x + 2, y + 3, lift(c, -0.35)); b.set(x + 1, y, [255, 255, 255]);
}

function drawShop(b: Buf, L: Layer, rng: () => number): void {
  switch (L.k) {
    case 'planks': {
      // Ściana z pionowych desek: każda deska w trochę innym odcieniu, szpary, słoje i sęki; ciemniej przy brzegach.
      const c = hex(L.c), c2 = hex(L.c2);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const bi = Math.floor((x + 3) / 10);
        const tone = lift(c, (((bi * 37) % 5) - 2) * 0.035);
        const d = Math.hypot((x - CW * 0.62) / (CW * 0.7), (y - CH * 0.55) / (CH * 0.85));
        let col = mix(c2, tone, Math.max(0.2, 1 - Math.min(4, Math.floor(d * 5)) * 0.19));
        if ((x + 3) % 10 === 0) col = lift(col, -0.4); else if ((x + 3) % 10 === 1) col = lift(col, 0.07);
        b.set(x, y, col);
      }
      for (let k = 0; k < 50; k++) { const x = Math.floor(rng() * CW), y = Math.floor(rng() * CH), w = 2 + Math.floor(rng() * 4); if ((x + 3) % 10 > 1) b.rect(x, y, Math.min(w, 9 - ((x + 3) % 10)), 1, lift(b.get(x, y), -0.13)); }
      for (let k = 0; k < 7; k++) { const x = Math.floor(rng() * CW), y = 16 + Math.floor(rng() * 60); const base = b.get(x, y); b.rect(x, y, 2, 2, lift(base, -0.28)); b.set(x, y, lift(base, -0.12)); }
      const by = L.beam ?? 5, beam = lift(c, -0.15);
      b.rect(0, 0, CW, by, lift(c2, 0.04));
      b.rect(0, by, CW, 5, beam); b.rect(0, by, CW, 1, lift(beam, 0.2)); b.rect(0, by + 5, CW, 1, lift(c2, -0.3));
      for (let x = 7; x < CW; x += 25) { b.set(x, by + 2, [160, 150, 130]); b.set(x + 1, by + 3, [80, 74, 64]); }
      break;
    }
    case 'potions': {
      // Dwie półki z miksturami: okrągłe kolby, wysokie butelki, słoiki i zwoje.
      const c = hex(L.c), lit = lift(c, 0.22);
      for (const sy of [L.y, L.y + 17]) {
        b.rect(L.x, sy, L.w, 2, lit); b.rect(L.x, sy + 2, L.w, 1, lift(c, -0.3));
        for (const bx of [L.x + 3, L.x + L.w - 5]) { b.rect(bx, sy + 3, 2, 3, c); b.set(bx, sy + 3, lit); }
        let x = L.x + 2;
        while (x < L.x + L.w - 6) {
          const col = hex(L.colors[Math.floor(rng() * L.colors.length)]), t = rng();
          if (t < 0.38) {        // kolba
            b.disc(x + 2, sy - 3, 2, lift(col, -0.35)); b.rect(x + 1, sy - 3, 3, 2, col); b.rect(x, sy - 3, 5, 1, col);
            b.set(x + 1, sy - 4, lift(col, 0.65)); b.rect(x + 2, sy - 7, 1, 2, [120, 140, 150]); b.set(x + 2, sy - 8, CORK);
            b.disc(x + 2, sy - 3, 4, col, 0.07);
            x += 6;
          } else if (t < 0.7) {  // butelka
            b.rect(x, sy - 7, 3, 7, lift(col, -0.35)); b.rect(x, sy - 5, 3, 5, col); b.rect(x, sy - 6, 1, 4, lift(col, 0.5));
            b.rect(x + 1, sy - 9, 1, 2, [120, 140, 150]); b.set(x + 1, sy - 10, CORK);
            x += 5;
          } else if (t < 0.85) { // słoik
            b.rect(x, sy - 4, 4, 4, [138, 100, 64]); b.rect(x, sy - 4, 4, 1, [176, 134, 86]); b.rect(x - 1, sy - 5, 6, 1, [96, 66, 40]); b.set(x, sy - 3, [190, 150, 100]);
            x += 7;
          } else {               // zwój
            b.rect(x, sy - 2, 6, 2, [226, 210, 168]); b.rect(x, sy - 2, 1, 2, [180, 160, 120]); b.rect(x + 5, sy - 2, 1, 2, [180, 160, 120]); b.set(x + 3, sy - 1, [170, 50, 40]);
            x += 8;
          }
        }
      }
      break;
    }
    case 'counter': {
      // Lada: blat z deski, płyciny z przodu; na blacie stosiki monet, waga i klejnot.
      const c = hex(L.c), lit = lift(c, 0.22), dark = lift(c, -0.32), H = 17, top = L.base - H;
      b.rect(L.x, top + 3, L.w, H - 3, c);
      for (let px = L.x + 3; px < L.x + L.w - 9; px += 13) { b.rect(px, top + 6, 10, H - 9, lift(c, -0.12)); b.rect(px, top + 6, 10, 1, dark); b.rect(px, top + 6, 1, H - 9, dark); b.rect(px + 1, top + H - 4, 9, 1, lift(c, 0.06)); }
      b.rect(L.x - 2, top, L.w + 4, 3, lit); b.rect(L.x - 2, top, L.w + 4, 1, lift(lit, 0.18)); b.rect(L.x - 2, top + 3, L.w + 4, 1, dark);
      const gold = hex(L.gold), metal = hex(L.metal);
      for (const [dx, n] of [[5, 5], [10, 3], [15, 1], [L.w - 22, 4]] as const) {
        for (let i = 0; i < n; i++) b.rect(L.x + dx, top - 1 - i, 4, 1, i % 2 ? gold : lift(gold, -0.22));
        b.set(L.x + dx + 1, top - n, lift(gold, 0.55));
      }
      const sx = L.x + Math.round(L.w * 0.46);
      b.rect(sx - 2, top - 1, 5, 1, lift(metal, -0.2)); b.rect(sx, top - 13, 1, 12, metal); b.rect(sx - 8, top - 13, 17, 1, lift(metal, 0.2)); b.set(sx, top - 14, lift(metal, 0.4));
      for (const px of [sx - 7, sx + 7]) { for (let y = top - 12; y < top - 6; y += 2) b.set(px, y, lift(metal, -0.1)); b.rect(px - 3, top - 6, 7, 1, metal); b.rect(px - 2, top - 5, 5, 1, lift(metal, -0.25)); }
      b.rect(sx - 9, top - 8, 3, 2, gold); b.set(sx - 9, top - 8, lift(gold, 0.5));
      if (L.gem) { const g = hex(L.gem); b.disc(L.x + L.w - 9, top - 3, 6, g, 0.12); gem(b, L.x + L.w - 11, top - 5, g); }
      break;
    }
    case 'sacks': {
      // Worki z płótna, przewiązane pod szyjką; w otwartym widać ziarno albo rudę.
      const c = hex(L.c);
      for (let t = 0; t < L.n; t++) {
        const cx = L.x + t * 11 + Math.floor(rng() * 3), h = 10 + Math.floor(rng() * 4), rx = 4.6;
        for (let j = 0; j < h - 3; j++) {
          const dy = (j - (h - 3) * 0.45) / ((h - 3) * 0.6), hw = rx * Math.sqrt(Math.max(0, 1 - dy * dy * 0.7));
          for (let i = -Math.round(hw); i <= Math.round(hw); i++) b.set(cx + i, L.base - j, i < -hw * 0.3 ? lift(c, 0.15) : i > hw * 0.45 ? lift(c, -0.25) : c);
        }
        const ny = L.base - (h - 3);
        b.rect(cx - 1, ny - 1, 3, 2, lift(c, -0.3));
        b.rect(cx - 2, ny - 3, 5, 2, c); b.set(cx - 2, ny - 3, lift(c, 0.15));
        if (L.grain && t % 2 === 0) { b.rect(cx - 1, ny - 3, 3, 1, hex(L.grain)); b.set(cx, ny - 4, lift(hex(L.grain), 0.3)); }
        b.rect(cx - 3, L.base + 1, 7, 1, lift(c, -0.5));
      }
      break;
    }
    case 'lantern': {
      // Latarnia na łańcuchu: daszek, klatka z szybkami, płomień i ciepła poświata.
      const c = hex(L.c), f = hex(L.fire);
      for (let y = 0; y < L.y - 3; y += 2) { b.set(L.x, y, lift(c, 0.35)); b.set(L.x, y + 1, lift(c, 0.1)); }
      for (const [k, m] of [[20, 0.05], [14, 0.08], [9, 0.13]] as const) b.disc(L.x, L.y + 4, k, f, m);
      b.rect(L.x - 1, L.y - 4, 3, 1, c); b.rect(L.x - 3, L.y - 3, 7, 2, c); b.rect(L.x - 3, L.y - 3, 7, 1, lift(c, 0.3));
      b.rect(L.x - 3, L.y - 1, 7, 9, c); b.rect(L.x - 2, L.y, 5, 7, lift(f, -0.25));
      b.rect(L.x - 1, L.y + 2, 3, 4, f); b.set(L.x, L.y + 2, lift(f, 0.6)); b.set(L.x, L.y + 1, lift(f, 0.3));
      b.rect(L.x - 3, L.y + 8, 7, 1, c); b.rect(L.x - 2, L.y + 9, 5, 1, lift(c, -0.2));
      break;
    }
    case 'chest': {
      // Otwarta skrzynia: wieko z tyłu, kopiec zawartości z błyskami, okucia i zamek; poświata ze środka.
      const c = hex(L.c), band = hex(L.band), fills = L.fill.map(hex), w = 26, h = 12, x0 = L.x - w / 2, top = L.base - h;
      for (const [k, m] of [[22, 0.06], [15, 0.1], [9, 0.14]] as const) b.disc(L.x, top - 4, k, fills[0], m);
      b.rect(x0 + 1, top - 10, w - 2, 8, lift(c, -0.3)); b.rect(x0 + 1, top - 10, w - 2, 1, lift(c, -0.05)); b.rect(x0 + 2, top - 9, w - 4, 6, lift(c, -0.45));
      for (const bx of [x0 + 4, x0 + w - 6]) b.rect(bx, top - 10, 2, 8, lift(band, -0.3));
      for (let i = 0; i < w - 2; i++) {
        const hh = Math.round(5 * Math.sin(Math.PI * (i + 0.5) / (w - 2))) + 1;
        for (let j = 0; j < hh; j++) { const col = fills[Math.floor(rng() * fills.length)], r = rng(); b.set(x0 + 1 + i, top - j, r < 0.22 ? lift(col, 0.45) : r < 0.62 ? col : lift(col, -0.28)); }
      }
      for (let k = 0; k < 3; k++) gem(b, x0 + 4 + rng() * (w - 10), top - 4 - rng() * 2, fills[k % fills.length]);
      b.rect(x0, top + 1, w, h - 1, c); b.rect(x0, top + 1, w, 1, lift(c, 0.28)); b.rect(x0, top + 1, 1, h - 1, lift(c, 0.12)); b.rect(x0 + w - 1, top + 1, 1, h - 1, lift(c, -0.32));
      b.rect(x0 + 1, top + 6, w - 2, 1, lift(c, -0.22));
      for (const bx of [x0 + 4, x0 + w - 6]) { b.rect(bx, top + 1, 2, h - 1, band); b.rect(bx, top + 1, 1, h - 1, lift(band, 0.3)); }
      b.rect(L.x - 1, top + 3, 3, 4, band); b.set(L.x, top + 5, lift(c, -0.55)); b.set(L.x - 1, top + 3, lift(band, 0.4));
      for (let k = 0; k < 7; k++) { const col = fills[Math.floor(rng() * fills.length)]; const gx = x0 - 4 + rng() * (w + 8); b.set(gx, L.base, col); b.set(gx + 1, L.base, lift(col, -0.3)); }
      break;
    }
    case 'bigcrystal': {
      // Wielki kryształ: kilka ściętych słupów (jasna lewa ściana, ciemna prawa, ciemny obrys), mocna poświata.
      const c = hex(L.c), g = hex(L.glow);
      for (const [k, m] of [[0.72, 0.05], [0.5, 0.08], [0.3, 0.11]] as const) b.disc(L.x, L.base - L.h * 0.45, Math.round(L.h * k), g, m);
      const shards = [{ dx: -10, h: 0.6, w: 7, tilt: -0.24 }, { dx: 10, h: 0.7, w: 7, tilt: 0.24 }, { dx: -17, h: 0.32, w: 5, tilt: -0.45 }, { dx: 16, h: 0.38, w: 5, tilt: 0.42 }, { dx: 0, h: 1, w: 10, tilt: 0.04 }];
      for (const sd of shards) {
        const H = Math.round(L.h * sd.h), hw0 = sd.w / 2, tip = H * 0.74;
        for (let j = 0; j < H; j++) {
          const cx = L.x + sd.dx + sd.tilt * j, hw = j < tip ? hw0 : hw0 * (H - j) / (H - tip);
          for (let i = -Math.ceil(hw); i <= Math.ceil(hw); i++) {
            if (Math.abs(i) > hw + 0.35) continue;
            const edge = Math.abs(i) >= hw - 0.65;
            const face = i < -hw * 0.15 ? lift(c, 0.34) : i > hw * 0.4 ? lift(c, -0.24) : c;
            b.set(cx + i, L.base - j, edge ? lift(c, -0.45) : face);
          }
          if (j > 2 && j < tip && j % 7 === 3) b.set(cx - Math.round(hw * 0.5), L.base - j, lift(c, 0.7));
        }
      }
      break;
    }
    case 'gempile': {
      // Usypisko klejnotów i monet przed skrzynią.
      const cols = L.colors.map(hex), x0 = L.x - L.w / 2;
      for (let i = 0; i < L.w; i++) {
        const hh = Math.max(1, Math.round(4 * Math.sin(Math.PI * (i + 0.5) / L.w) ** 0.7));
        for (let j = 0; j < hh; j++) { const col = cols[Math.floor(rng() * cols.length)], r = rng(); b.set(x0 + i, L.base - j, r < 0.2 ? lift(col, 0.5) : r < 0.6 ? col : lift(col, -0.3)); }
      }
      for (let k = 0; k < 6; k++) gem(b, x0 + 2 + rng() * (L.w - 7), L.base - 3 - rng() * 2, cols[k % cols.length]);
      break;
    }
  }
}

/* Akademia: regały z księgami, łukowe okno z księżycem, pulpit z otwartą świecącą księgą, świece. */
function drawStudy(b: Buf, L: Layer, rng: () => number): void {
  switch (L.k) {
    case 'books': {
      // Regał: rama z desek i półki pełne grzbietów ksiąg różnej wysokości; czasem księga leży albo stoi pochylona.
      const c = hex(L.c), lit = lift(c, 0.18), dark = lift(c, -0.35);
      b.rect(L.x, L.y, L.w, L.h, dark);
      b.rect(L.x - 1, L.y - 2, L.w + 2, 3, lit);
      b.rect(L.x, L.y, 2, L.h, c); b.rect(L.x + L.w - 2, L.y, 2, L.h, c);
      const rows = Math.max(1, Math.floor((L.h - 2) / 12));
      for (let r = 0; r < rows; r++) {
        const sy = L.y + 2 + (r + 1) * 12;
        b.rect(L.x, sy, L.w, 2, lit); b.rect(L.x, sy + 2, L.w, 1, lift(c, -0.2));
        let x = L.x + 2;
        while (x < L.x + L.w - 3) {
          const w = 2 + Math.floor(rng() * 2), h = 7 + Math.floor(rng() * 4);
          if (x + w > L.x + L.w - 2) break;
          if (rng() < 0.08) { x += 2; continue; } // szczelina
          const bc = hex(L.spines[Math.floor(rng() * L.spines.length)]);
          b.rect(x, sy - h, w, h, bc); b.rect(x, sy - h, 1, h, lift(bc, 0.25));
          if (h > 8) b.rect(x, sy - h + 2, w, 1, lift(bc, 0.5)); // złocony pasek
          x += w;
        }
      }
      break;
    }
    case 'window': {
      // Łukowe okno: kamienna obudowa, nocne niebo z księżycem i gwiazdami, szprosy, smuga światła na podłogę.
      const c = hex(L.c), lit = lift(c, 0.2), sky = hex(L.sky), r = Math.floor(L.w / 2);
      const inside = (i: number, j: number) => { const top = j < r ? r - Math.sqrt(Math.max(0, r * r - (i - r + 0.5) ** 2)) : 0; return j >= top; };
      for (let j = -3; j < L.h + 3; j++) for (let i = -3; i < L.w + 3; i++) {
        const ii = Math.max(0, Math.min(L.w - 1, i)), jj = Math.max(0, j);
        if (inside(ii, jj) || inside(Math.max(0, Math.min(L.w - 1, i + (i < 0 ? 3 : 0))), j + 3)) b.set(L.x + i, L.y + j, i < 0 || j < 2 ? lit : c);
      }
      for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) if (inside(i, j)) b.set(L.x + i, L.y + j, lift(sky, -0.1 + (j / L.h) * 0.25 - dith(i, j) * 0.06));
      for (let k = 0; k < 10; k++) { const i = Math.floor(rng() * L.w), j = Math.floor(rng() * L.h * 0.8); if (inside(i, j)) b.set(L.x + i, L.y + j, [230, 236, 255], 0.9); }
      if (L.moon) { const m = hex(L.moon); b.disc(L.x + Math.floor(L.w * 0.66), L.y + Math.floor(L.h * 0.3), 4, m); b.disc(L.x + Math.floor(L.w * 0.66) + 2, L.y + Math.floor(L.h * 0.3) - 1, 3, lift(sky, -0.1)); b.disc(L.x + Math.floor(L.w * 0.66), L.y + Math.floor(L.h * 0.3), 9, m, 0.12); }
      b.rect(L.x + r - 1, L.y + 2, 2, L.h - 2, c); b.rect(L.x, L.y + Math.floor(L.h * 0.55), L.w, 2, c); // szprosy
      b.rect(L.x - 4, L.y + L.h, L.w + 8, 3, lit); // parapet
      for (let j = 0; j < 30; j++) for (let i = 0; i < L.w + j; i++) b.set(L.x - j * 0.4 + i, L.y + L.h + 3 + j, [200, 214, 255], 0.035);
      break;
    }
    case 'lectern': {
      // Pulpit z otwartą księgą: księga świeci, nad nią unoszą się runy.
      const c = hex(L.c), lit = lift(c, 0.2), dark = lift(c, -0.3), g = hex(L.glow);
      b.rect(L.x - 2, L.base - 22, 4, 22, c); b.rect(L.x - 2, L.base - 22, 1, 22, lit);
      b.rect(L.x - 7, L.base - 2, 14, 2, dark); b.rect(L.x - 6, L.base - 3, 12, 1, c);
      for (let i = 0; i < 20; i++) b.rect(L.x - 10 + i, L.base - 26 + Math.floor(Math.abs(i - 10) / 4), 1, 4, i < 10 ? lit : c); // skośny blat
      for (let i = 0; i < 18; i++) {                                    // otwarta księga
        const y = L.base - 30 + Math.floor(Math.abs(i - 9) / 3);
        b.rect(L.x - 9 + i, y, 1, 3, i === 9 ? lift(g, -0.3) : [244, 232, 200]);
        if (i % 3 === 1 && i !== 9) b.set(L.x - 9 + i, y + 1, lift(g, -0.2));
      }
      for (const [k, m] of [[16, 0.1], [11, 0.14], [7, 0.2], [4, 0.28]] as const) b.disc(L.x, L.base - 32, k, g, m);
      const runes = [[-8, -44], [6, -48], [-1, -54], [11, -40], [-12, -38]];
      for (const [dx, dy] of runes) { b.set(L.x + dx, L.base + dy, lift(g, 0.5)); b.set(L.x + dx + 1, L.base + dy + 1, g); b.set(L.x + dx - 1, L.base + dy + 1, g); b.set(L.x + dx, L.base + dy + 2, lift(g, 0.3)); }
      break;
    }
    case 'gravelights': {
      // Znicze na grobach: kolorowe szkło, płomień i ciepła poświata.
      const fire = hex(L.fire), cols = L.colors.map(hex);
      for (let t = 0; t < L.n; t++) {
        const x = Math.floor(6 + rng() * (CW - 12)), y = L.base + Math.floor(rng() * 8), c = cols[t % cols.length];
        b.disc(x, y - 4, 6, fire, 0.1); b.disc(x, y - 4, 3, fire, 0.18);
        b.rect(x - 1, y - 3, 3, 3, c); b.rect(x - 1, y - 3, 3, 1, lift(c, 0.3)); b.set(x, y - 4, fire); b.set(x, y - 5, lift(fire, 0.5));
      }
      break;
    }
    case 'candles': {
      // Świece różnej wysokości, z płomieniem i małą poświatą.
      const c = hex(L.c), fire = hex(L.fire);
      for (let t = 0; t < L.n; t++) {
        const x = L.x + t * 4, h = 4 + ((t * 7) % 5);
        b.rect(x, L.base - h, 2, h, c); b.set(x, L.base - h, lift(c, 0.3));
        b.set(x, L.base - h - 1, fire); b.set(x, L.base - h - 2, lift(fire, 0.5)); b.set(x + 1, L.base - h - 1, lift(fire, -0.2));
        b.disc(x, L.base - h - 2, 3, lift(fire, 0.2), 0.16);
      }
      break;
    }
  }
}

/* Huta (rafinacja), zbrojownia (ekwipunek) i cztery gałęzie Akademii: warsztat, plac ćwiczeń, skład kopalni, stajnia. */
const HALL_LAYERS = new Set<Layer['k']>(['stonewall', 'torch', 'banner', 'weaponrack', 'armorstand', 'shields', 'crucible', 'molds', 'orepile',
  'barrel', 'blueprint', 'dummy', 'target', 'fence', 'beams', 'minecart', 'keys', 'hay', 'nest', 'saddle', 'fireplace', 'crossed', 'rug']);
const WOOD: RGB = [104, 68, 40];
const IRON: RGB = [84, 86, 96];
const GOLD: RGB = [216, 168, 64];

/** Mały znak z wierszy tekstu ('#' = piksel), np. herb na sztandarze. */
function glyph(b: Buf, x: number, y: number, rows: string[], c: RGB): void {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') b.set(x + i, y + j, c); });
}
const SIGNS: Record<string, string[]> = {
  sword: ['..#..', '..#..', '..#..', '..#..', '#####', '..#..', '.###.'],
  hammer: ['#####', '#####', '..#..', '..#..', '..#..', '..#..', '..#..'],
  coin: ['.###.', '#...#', '#.#.#', '#.#.#', '#.#.#', '#...#', '.###.'],
  paw: ['#.#.#', '.....', '.###.', '#####', '#####', '.###.', '.....'],
};

/** Kopiec bryłek rudy (2×2 z jasnym rogiem), nierówny wierzch. */
function orePile(b: Buf, cx: number, base: number, w: number, h: number, cols: RGB[], rng: () => number): void {
  const x0 = Math.round(cx - w / 2);
  for (let i = 0; i < w; i += 2) {
    const hh = Math.round(h * Math.sin(Math.PI * (i + 1) / w) ** 0.75) + (rng() < 0.35 ? 1 : 0);
    for (let j = 0; j < hh; j += 2) {
      const col = cols[Math.floor(rng() * cols.length)], r = rng();
      b.rect(x0 + i, base - j - 1, 2, 2, r < 0.55 ? col : lift(col, -0.28));
      b.set(x0 + i, base - j - 1, lift(col, r < 0.3 ? 0.5 : 0.25));
    }
  }
}

function drawHall(b: Buf, L: Layer, rng: () => number): void {
  switch (L.k) {
    case 'stonewall': {
      // Mur z ciosanych bloków: każdy w trochę innym odcieniu, fugi, ciemniej przy brzegach.
      const c = hex(L.c), c2 = hex(L.c2);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const row = Math.floor(y / 7), off = row % 2 ? 6 : 0, bx = Math.floor((x + off) / 12);
        const tone = lift(c, (((bx * 73 + row * 151) % 7) - 3) * 0.03);
        const d = Math.hypot((x - CW * 0.6) / (CW * 0.7), (y - CH * 0.5) / (CH * 0.8));
        let col = mix(c2, tone, Math.max(0.15, 1 - Math.min(4, Math.floor(d * 5)) * 0.2));
        const mx = (x + off) % 12, my = y % 7;
        if (my === 6 || mx === 11) col = lift(col, -0.42); else if (my === 0 || mx === 0) col = lift(col, 0.07);
        b.set(x, y, col);
      }
      for (let k = 0; k < 40; k++) { const x = Math.floor(rng() * CW), y = Math.floor(rng() * CH); b.set(x, y, lift(b.get(x, y), -0.16)); }
      break;
    }
    case 'torch': {
      // Pochodnia w uchwycie na ścianie, z płomieniem i ciepłą poświatą.
      const f = hex(L.fire);
      for (const [k, m] of [[24, 0.05], [16, 0.08], [9, 0.13]] as const) b.disc(L.x, L.y - 3, k, f, m);
      b.rect(L.x - 2, L.y + 6, 5, 2, IRON); b.rect(L.x - 1, L.y + 8, 3, 2, lift(IRON, -0.2));
      b.rect(L.x - 1, L.y, 3, 7, WOOD); b.rect(L.x - 1, L.y, 1, 7, lift(WOOD, 0.2));
      b.rect(L.x - 2, L.y - 1, 5, 2, [62, 42, 28]);
      b.rect(L.x - 1, L.y - 4, 3, 3, f); b.set(L.x, L.y - 5, f); b.set(L.x, L.y - 6, lift(f, 0.35)); b.set(L.x, L.y - 3, lift(f, 0.65));
      b.set(L.x - 2, L.y - 3, f, 0.7); b.set(L.x + 2, L.y - 2, f, 0.7);
      break;
    }
    case 'banner': {
      // Sztandar na drążku: wcięty dół, złoty pas, herb.
      const c = hex(L.c), trim = hex(L.trim), mid = (L.w - 1) / 2;
      b.rect(L.x - 2, L.y - 1, L.w + 4, 1, [96, 72, 50]); b.set(L.x - 3, L.y - 1, trim); b.set(L.x + L.w + 2, L.y - 1, trim);
      for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
        if (j >= L.h - 4 && Math.abs(i - mid) <= j - (L.h - 4)) continue;
        b.set(L.x + i, L.y + j, i === 0 ? lift(c, 0.18) : i === L.w - 1 ? lift(c, -0.32) : (i + j) % 9 === 0 ? lift(c, -0.08) : c);
      }
      b.rect(L.x, L.y + 1, L.w, 1, trim); b.rect(L.x, L.y + L.h - 7, L.w, 1, lift(trim, -0.2));
      if (L.sign) glyph(b, L.x + Math.round(mid) - 2, L.y + 5, SIGNS[L.sign], trim);
      break;
    }
    case 'weaponrack': {
      // Stojak z bronią: miecze, topór, włócznia i buława oparte o poprzeczkę.
      const c = hex(L.c), m = hex(L.metal), mL = lift(m, 0.4), mD = lift(m, -0.35), top = L.base - 26;
      b.rect(L.x, top, 2, 26, c); b.rect(L.x + L.w - 2, top, 2, 26, c);
      b.rect(L.x - 1, L.base - 2, L.w + 2, 2, lift(c, -0.2));
      let x = L.x + 4, t = 0;
      while (x < L.x + L.w - 4) {
        const kind = t % 4;
        if (kind === 0) {                       // miecz
          const y0 = L.base - 30;
          b.rect(x, y0, 2, 20, m); b.rect(x, y0, 1, 20, mL); b.set(x, y0 - 1, mL);
          b.rect(x - 2, y0 + 20, 6, 1, lift(GOLD, -0.1)); b.rect(x, y0 + 21, 2, 6, WOOD); b.rect(x, y0 + 27, 2, 1, GOLD);
          x += 7;
        } else if (kind === 1) {                // topór
          const y0 = L.base - 32;
          b.rect(x + 1, y0, 1, 31, WOOD); b.rect(x + 2, y0, 1, 31, lift(WOOD, -0.25));
          for (let j = 0; j < 9; j++) { const hw = 3 - Math.abs(j - 4) * 0.5; for (let i = 0; i <= hw; i++) b.set(x - i, y0 + 1 + j, i >= hw - 0.5 ? mL : m); }
          b.rect(x + 3, y0 + 3, 2, 3, mD);
          x += 8;
        } else if (kind === 2) {                // włócznia
          const y0 = L.base - 40;
          b.rect(x, y0 + 6, 1, 39, WOOD);
          b.set(x, y0, mL); b.rect(x, y0 + 1, 1, 4, m); b.set(x - 1, y0 + 3, m); b.set(x + 1, y0 + 3, mD); b.set(x - 1, y0 + 4, mD); b.set(x + 1, y0 + 4, mD);
          b.rect(x - 1, y0 + 6, 3, 1, [150, 40, 40]);
          x += 6;
        } else {                                // buława
          const y0 = L.base - 27;
          b.rect(x, y0 + 3, 1, 26, WOOD);
          b.disc(x, y0, 2, m); b.set(x - 1, y0 - 1, mL);
          for (const [dx, dy] of [[0, -3], [-3, 0], [3, 0], [-2, -2], [2, -2]]) b.set(x + dx, y0 + dy, mD);
          x += 7;
        }
        t++;
      }
      b.rect(L.x - 1, top + 3, L.w + 2, 2, lift(c, 0.2)); b.rect(L.x - 1, top + 5, L.w + 2, 1, lift(c, -0.3)); // poprzeczka przed bronią
      break;
    }
    case 'armorstand': {
      // Stojak ze zbroją: hełm z pióropuszem, naramienniki, napierśnik z pasem, peleryna z tyłu.
      const m = hex(L.metal), mL = lift(m, 0.38), mD = lift(m, -0.38), cl = hex(L.cloth), cx = L.x, top = L.base - 40;
      b.rect(cx - 6, L.base - 2, 13, 2, lift(WOOD, -0.15)); b.rect(cx, L.base - 18, 1, 16, WOOD);
      for (let j = 0; j < 26; j++) { const hw = 6 + Math.floor(j * 0.14); for (let i = -hw; i <= hw; i++) b.set(cx + i, top + 9 + j, j % 6 === 5 ? lift(cl, -0.22) : i < -hw + 2 ? lift(cl, 0.12) : i > hw - 2 ? lift(cl, -0.3) : cl); }
      for (let j = 0; j < 16; j++) {
        const hw = 7 - Math.floor(j / 5);
        for (let i = -hw; i <= hw; i++) b.set(cx + i, top + 10 + j, i < -hw + 2 ? mL : i > hw - 2 ? mD : m);
      }
      b.rect(cx, top + 11, 1, 11, lift(m, -0.18));
      b.rect(cx - 5, top + 21, 11, 2, [110, 70, 40]); b.rect(cx - 1, top + 21, 3, 2, GOLD);
      for (const sx of [-1, 1]) { b.disc(cx + sx * 8, top + 11, 3, m); b.set(cx + sx * 8 - 1, top + 9, mL); b.rect(cx + sx * 8 - 2, top + 13, 5, 1, mD); }
      b.rect(cx - 1, top + 7, 3, 3, WOOD);
      b.disc(cx, top + 3, 4, m); b.rect(cx - 4, top + 3, 9, 4, m); b.rect(cx - 4, top + 3, 2, 4, mL);
      b.rect(cx - 3, top + 4, 7, 1, [18, 14, 12]); b.rect(cx, top + 5, 1, 2, [18, 14, 12]);
      b.set(cx - 2, top, mL); b.rect(cx, top - 4, 1, 3, cl); b.set(cx + 1, top - 5, cl); b.set(cx + 2, top - 5, lift(cl, -0.2));
      break;
    }
    case 'shields': {
      // Tarcze herbowe na ścianie: obręcz, pola w dwóch kolorach albo krzyż, błysk.
      const cols = L.colors.map(hex), rim: RGB = [168, 156, 140];
      for (let t = 0; t < L.n; t++) {
        const sx = L.x + t * 15, sy = L.y + (t % 2) * 4, c = cols[t % cols.length], alt = lift(c, 0.4);
        for (let j = 0; j < 13; j++) {
          const hw = j < 6 ? 5 : Math.round(5 - (j - 5) * 0.75);
          for (let i = -hw; i <= hw; i++) {
            const edge = Math.abs(i) === hw || j === 0;
            const field = t % 2 ? (Math.abs(i) <= 0 || j === 4) : i < 0;
            b.set(sx + i, sy + j, edge ? rim : field ? alt : c);
          }
        }
        b.set(sx - 3, sy + 2, lift(rim, 0.5)); b.set(sx, sy - 1, [150, 140, 130]);
      }
      break;
    }
    case 'crucible': {
      // Tygiel na łańcuchu przechylony nad formami: strumień płynnego metalu i jasna poświata.
      const c = hex(L.c), mol = hex(L.molten), core = lift(mol, 0.55), chain: RGB = [124, 118, 120];
      for (let y = 0; y < L.y - 7; y += 2) { b.set(L.x, y, chain); b.set(L.x, y + 1, lift(chain, -0.4)); }
      b.rect(L.x - 7, L.y - 7, 15, 1, IRON); b.set(L.x - 7, L.y - 6, IRON); b.set(L.x + 7, L.y - 6, IRON);
      for (let j = 0; j < 10; j++) {
        const hw = Math.round(6 - Math.max(0, j - 5) * 0.9);
        for (let i = -hw; i <= hw; i++) b.set(L.x + i, L.y - 4 + j, i < -hw + 2 ? lift(c, 0.22) : i > hw - 2 ? lift(c, -0.32) : c);
      }
      b.rect(L.x - 7, L.y - 5, 15, 2, lift(c, 0.28)); b.rect(L.x - 5, L.y - 5, 11, 1, mol); b.rect(L.x - 3, L.y - 5, 4, 1, core);
      b.rect(L.x + 7, L.y - 6, 3, 2, lift(c, 0.12)); b.set(L.x + 9, L.y - 6, mol);
      for (let y = L.y - 5; y < L.base - 3; y++) { b.set(L.x + 10, y, y % 3 ? mol : core); if (y % 4 === 1) b.set(L.x + 11, y, mol, 0.6); }
      for (const [k, m] of [[20, 0.05], [12, 0.1], [6, 0.18]] as const) b.disc(L.x + 10, L.base - 4, k, mol, m);
      b.disc(L.x, L.y - 4, 11, mol, 0.07);
      for (let k = 0; k < 6; k++) b.set(L.x + 8 + rng() * 6, L.base - 5 - rng() * 4, core);
      break;
    }
    case 'molds': {
      // Formy na sztaby: pierwsza dopiero napełniona (żarzy się), dalej ostygłe sztaby.
      const c = hex(L.c), mol = hex(L.molten);
      L.bars.forEach((bc, t) => {
        const mx = L.x + t * 12, bar = t === 0 ? mol : hex(bc);
        b.rect(mx, L.base - 4, 10, 4, c); b.rect(mx, L.base - 4, 10, 1, lift(c, 0.22)); b.rect(mx + 9, L.base - 3, 1, 3, lift(c, -0.3));
        b.rect(mx + 1, L.base - 4, 8, 2, bar); b.rect(mx + 2, L.base - 4, 6, 1, lift(bar, 0.4));
        if (t === 0) b.disc(mx + 5, L.base - 4, 6, mol, 0.15);
      });
      break;
    }
    case 'orepile': orePile(b, L.x, L.base, L.w, L.h, L.colors.map(hex), rng); break;
    case 'barrel': {
      // Beczka z wodą do hartowania: klepki, obręcze, para nad lustrem wody.
      const c = hex(L.c), h = 15;
      for (let j = 0; j < h; j++) {
        const hw = 6 + Math.round(Math.sin(Math.PI * (j + 0.5) / h) * 1.5);
        for (let i = -hw; i <= hw; i++) b.set(L.x + i, L.base - h + j, (i + hw) % 4 === 0 ? lift(c, -0.25) : i < -hw + 2 ? lift(c, 0.2) : i > hw - 2 ? lift(c, -0.32) : c);
      }
      for (const jy of [2, h - 4]) { b.rect(L.x - 7, L.base - h + jy, 15, 1, IRON); b.set(L.x - 6, L.base - h + jy, lift(IRON, 0.4)); }
      b.rect(L.x - 6, L.base - h, 13, 1, lift(c, -0.4));
      if (L.water) { b.rect(L.x - 5, L.base - h, 11, 1, hex(L.water)); b.set(L.x - 3, L.base - h, lift(hex(L.water), 0.5)); }
      for (let k = 0; k < 14; k++) b.set(L.x - 3 + Math.sin(k * 0.9) * 2 + (k % 3), L.base - h - 2 - k, [214, 214, 224], 0.28 - k * 0.015);
      break;
    }
    case 'blueprint': {
      // Przypięty pergamin ze szkicem broni i podpisami.
      const p = hex(L.c), ink = hex(L.ink);
      b.rect(L.x, L.y, L.w, L.h, p); b.rect(L.x, L.y + L.h - 1, L.w, 1, lift(p, -0.22)); b.rect(L.x + L.w - 1, L.y, 1, L.h, lift(p, -0.15));
      b.set(L.x + L.w - 1, L.y + L.h - 1, lift(p, -0.45)); b.set(L.x, L.y, lift(p, 0.15));
      b.set(L.x + 1, L.y + 1, [200, 60, 50]); b.set(L.x + L.w - 2, L.y + 1, [200, 60, 50]);
      if (L.draw === 'sword') {
        const n = Math.min(L.w, L.h) - 7;
        for (let k = 0; k < n; k++) b.set(L.x + 3 + k, L.y + L.h - 4 - k, ink);
        for (let k = -2; k <= 2; k++) b.set(L.x + 5 + k, L.y + L.h - 6 + k, ink);
        for (let k = 0; k < L.w - 8; k += 2) b.set(L.x + 4 + k, L.y + 3, lift(ink, 0.3));
      } else {
        b.rect(L.x + 4, L.y + 3, 7, 3, ink); b.rect(L.x + 5, L.y + 4, 5, 1, p); b.rect(L.x + 7, L.y + 6, 1, L.h - 9, ink);
        for (let k = 0; k < L.h - 6; k += 2) b.set(L.x + L.w - 4, L.y + 3 + k, lift(ink, 0.3));
      }
      b.rect(L.x + 3, L.y + L.h - 3, Math.floor(L.w / 3), 1, lift(ink, 0.35));
      break;
    }
    case 'dummy': {
      // Kukła treningowa: słup, ramiona z belki, worek ze słomy przewiązany sznurem, tarcza namalowana na piersi.
      const c = hex(L.c), lit = lift(c, 0.25), dark = lift(c, -0.3), rope: RGB = [140, 100, 56];
      b.rect(L.x, L.base - 36, 2, 36, WOOD); b.rect(L.x - 4, L.base - 2, 10, 2, lift(WOOD, -0.2));
      b.rect(L.x - 10, L.base - 27, 22, 2, WOOD); b.rect(L.x - 10, L.base - 27, 22, 1, lift(WOOD, 0.2));
      for (const [dx, dy] of [[-11, -27], [-12, -26], [12, -27], [13, -26], [-11, -25], [12, -25]]) b.set(L.x + dx, L.base + dy, lit);
      for (let j = 0; j < 15; j++) {
        const hw = j < 2 || j > 12 ? 4 : 5;
        for (let i = -hw; i <= hw + 1; i++) b.set(L.x + i, L.base - 29 + j, i < -hw + 2 ? lit : i > hw - 1 ? dark : rng() < 0.15 ? lit : c);
      }
      b.rect(L.x - 5, L.base - 25, 12, 1, rope); b.rect(L.x - 4, L.base - 17, 10, 1, rope);
      b.disc(L.x + 1, L.base - 21, 2, [192, 58, 48]); b.set(L.x + 1, L.base - 21, [240, 228, 200]);
      b.disc(L.x + 1, L.base - 33, 3, c); b.set(L.x, L.base - 34, lit); b.rect(L.x - 1, L.base - 30, 5, 1, rope);
      b.set(L.x - 1, L.base - 37, lit); b.set(L.x + 2, L.base - 37, lit); b.set(L.x + 3, L.base - 36, lit);
      break;
    }
    case 'target': {
      // Tarcza łucznicza na trójnogu, z wbitymi strzałami.
      const y = L.base - 22;
      for (let j = 0; j < 20; j++) { b.set(L.x - 3 - Math.floor(j / 4), y + 2 + j, WOOD); b.set(L.x + 3 + Math.floor(j / 4), y + 2 + j, WOOD); b.set(L.x, y + 4 + j * 0.9, lift(WOOD, -0.25)); }
      b.disc(L.x, y, 9, [176, 140, 80]); b.disc(L.x, y, 8, [232, 220, 196]); b.disc(L.x, y, 6, [192, 58, 48]); b.disc(L.x, y, 4, [232, 220, 196]); b.disc(L.x, y, 2, [255, 200, 60]);
      for (let a = 0; a < 20; a++) { const t = a / 20 * 6.283; b.set(L.x + Math.round(Math.cos(t) * 9), y + Math.round(Math.sin(t) * 9), [120, 92, 50]); }
      for (const [ax, ay] of [[1, -1], [-3, 2], [3, 3]]) {
        for (let k = 0; k < 7; k++) b.set(L.x + ax - k, y + ay - Math.round(k * 0.7), [120, 84, 50]);
        b.set(L.x + ax - 7, y + ay - 5, [230, 230, 230]); b.set(L.x + ax - 8, y + ay - 5, [200, 60, 50]); b.set(L.x + ax - 7, y + ay - 6, [200, 60, 50]);
      }
      break;
    }
    case 'fence': {
      // Płot z żerdzi wokół placu.
      const c = hex(L.c), lit = lift(c, 0.2), dark = lift(c, -0.3);
      b.rect(0, L.base - 11, CW, 2, c); b.rect(0, L.base - 11, CW, 1, lit);
      b.rect(0, L.base - 5, CW, 2, c); b.rect(0, L.base - 4, CW, 1, dark);
      for (let x = 4; x < CW; x += 15) { b.rect(x, L.base - 14, 3, 14, c); b.rect(x, L.base - 14, 1, 14, lit); b.rect(x + 2, L.base - 14, 1, 14, dark); b.set(x + 1, L.base - 15, c); }
      break;
    }
    case 'beams': {
      // Obudowa chodnika kopalni: dwa stemple, belka i zastrzały.
      const c = hex(L.c), lit = lift(c, 0.2), dark = lift(c, -0.32);
      for (const px of [L.x, L.x + L.w - 4]) { b.rect(px, L.top, 4, L.base - L.top, c); b.rect(px, L.top, 1, L.base - L.top, lit); b.rect(px + 3, L.top, 1, L.base - L.top, dark); }
      b.rect(L.x - 3, L.top - 4, L.w + 6, 5, c); b.rect(L.x - 3, L.top - 4, L.w + 6, 1, lit); b.rect(L.x - 3, L.top + 1, L.w + 6, 1, dark);
      for (let k = 0; k < 7; k++) { b.rect(L.x + 4 + k, L.top + 1 + k, 2, 1, c); b.rect(L.x + L.w - 6 - k, L.top + 1 + k, 2, 1, c); }
      break;
    }
    case 'minecart': {
      // Wózek kopalniany na szynach, z kopcem rudy.
      const c = hex(L.c), w = 22, h = 9, x0 = L.x - w / 2, top = L.base - 4 - h;
      b.rect(0, L.base, CW, 1, [128, 116, 104]); for (let x = 1; x < CW; x += 6) b.rect(x, L.base + 1, 4, 1, lift(WOOD, -0.25));
      orePile(b, L.x, top + 1, w - 2, 6, L.ore.map(hex), rng);
      for (let j = 0; j < h; j++) { const inset = Math.floor(j / 4); b.rect(x0 + inset, top + j, w - 2 * inset, 1, j === 0 ? lift(c, 0.28) : j === h - 1 ? lift(c, -0.3) : c); }
      b.rect(x0, top + 2, w, 1, IRON); b.rect(x0 + 1, top + 6, w - 2, 1, IRON);
      for (const rx of [x0 + 2, x0 + w - 3]) { b.set(rx, top + 2, lift(IRON, 0.5)); b.set(rx, top + 6, lift(IRON, 0.5)); }
      for (const wx of [x0 + 5, x0 + w - 6]) { b.disc(wx, L.base - 2, 2, IRON); b.set(wx, L.base - 2, [34, 34, 38]); b.set(wx - 1, L.base - 3, lift(IRON, 0.4)); }
      break;
    }
    case 'keys': {
      // Pęk kluczy na gwoździu.
      const c = hex(L.c), lit = lift(c, 0.45), dark = lift(c, -0.32);
      b.set(L.x, L.y, [160, 150, 140]); b.set(L.x, L.y + 1, [90, 84, 78]);
      for (let a = 0; a < 18; a++) { const t = a / 18 * 6.283; b.set(L.x + Math.round(Math.cos(t) * 3), L.y + 5 + Math.round(Math.sin(t) * 3), a < 5 ? lit : c); }
      for (const [dx, len, tilt] of [[-3, 7, -0.25], [0, 10, 0], [3, 6, 0.3]] as const) {
        const kx = L.x + dx, ky = L.y + 8;
        b.rect(kx - 1, ky, 3, 3, c); b.set(kx, ky + 1, dark); b.set(kx - 1, ky, lit);
        for (let j = 0; j < len; j++) b.set(kx + Math.round(tilt * j), ky + 3 + j, j % 2 ? c : lift(c, 0.12));
        const ex = kx + Math.round(tilt * (len - 1)), ey = ky + 2 + len;
        b.set(ex + 1, ey, c); b.set(ex + 1, ey - 2, c); b.set(ex + 2, ey, dark);
      }
      break;
    }
    case 'hay': {
      // Bele siana w stosie i luźne źdźbła.
      const c = hex(L.c), lit = lift(c, 0.3), dark = lift(c, -0.3), band: RGB = [120, 76, 36];
      const bale = (x: number, y: number) => {
        b.rect(x, y, 17, 9, c);
        for (let i = 0; i < 17; i++) for (let j = 1; j < 9; j++) if (rng() < 0.28) b.set(x + i, y + j, rng() < 0.5 ? lit : dark);
        b.rect(x, y, 17, 1, lit); b.rect(x + 16, y, 1, 9, dark); b.rect(x, y + 8, 17, 1, dark);
        b.rect(x + 4, y, 1, 9, band); b.rect(x + 12, y, 1, 9, band);
      };
      bale(L.x, L.base - 9); bale(L.x + 17, L.base - 9); bale(L.x + 8, L.base - 18);
      for (let k = 0; k < 34; k++) b.set(L.x - 6 + rng() * 46, L.base - rng() * 2, rng() < 0.5 ? lit : c);
      for (let k = 0; k < 8; k++) { const x = L.x + 8 + rng() * 17; b.set(x, L.base - 19, lit); b.set(x + 1, L.base - 20, c); }
      break;
    }
    case 'nest': {
      // Gniazdo z gałązek, w nim jaja w kolorach rzadkości, lekko świecące.
      const c = hex(L.c), eggs = L.eggs.map(hex);
      for (const [k, m] of [[18, 0.05], [11, 0.09], [6, 0.12]] as const) b.disc(L.x, L.base - 8, k, eggs[0], m);
      eggs.forEach((e, i) => {
        const ex = L.x - 5 + i * 5, ey = L.base - 11 - (i === 1 ? 2 : 0);
        for (let j = 0; j < 7; j++) {
          const hw = j < 1 ? 1 : j < 6 ? 2 : 1;
          for (let q = -hw; q <= hw; q++) b.set(ex + q, ey + j, q < 0 ? lift(e, 0.3) : q > 0 && j > 2 ? lift(e, -0.25) : e);
        }
        b.set(ex - 1, ey + 2, [255, 255, 255]); b.set(ex + 1, ey + 4, lift(e, -0.4));
      });
      for (let j = 0; j < 6; j++) {
        const hw = 11 - j;
        for (let i = -hw; i <= hw; i++) { const r = rng(); b.set(L.x + i, L.base - 5 + j, r < 0.3 ? lift(c, 0.28) : r < 0.65 ? c : lift(c, -0.32)); }
      }
      for (let k = 0; k < 8; k++) { const sx = L.x - 13 + rng() * 26, sy = L.base - 6 + rng() * 4, d = rng() < 0.5 ? 1 : -1; for (let q = 0; q < 4; q++) b.set(sx + q * d, sy - q * 0.4, lift(c, 0.15)); }
      break;
    }
    case 'saddle': {
      // Siodło z boku na belce w ścianie: niski łęk z przodu, wysoki z tyłu, wąski czaprak pod spodem, tybinka i strzemię.
      const c = hex(L.c), lit = lift(c, 0.28), dark = lift(c, -0.38), cl = hex(L.cloth);
      b.rect(L.x - 15, L.y + 5, 30, 3, WOOD); b.rect(L.x - 15, L.y + 5, 30, 1, lift(WOOD, 0.2)); b.rect(L.x - 15, L.y + 8, 30, 1, lift(WOOD, -0.3));
      b.rect(L.x - 12, L.y + 3, 25, 4, cl); b.rect(L.x - 12, L.y + 6, 25, 1, GOLD); b.set(L.x - 12, L.y + 3, lift(cl, 0.25));
      const prof = [-1, -3, -5, -5, -4, -2, 0, 1, 1, 1, 1, 1, 1, 1, 0, -1, -3, -5, -6, -6, -5];
      prof.forEach((p, i) => {
        const x = L.x - 10 + i;
        for (let y = L.y + p; y <= L.y + 4; y++) b.set(x, y, y === L.y + p ? lit : y === L.y + p + 1 ? lift(c, 0.1) : y >= L.y + 3 ? dark : c);
      });
      b.set(L.x - 8, L.y - 5, lift(lit, 0.3)); b.set(L.x + 8, L.y - 6, lift(lit, 0.3));
      for (let j = 0; j < 10; j++) { const hw = j < 8 ? 4 : 3 - (j - 8); for (let i = -hw; i <= hw; i++) b.set(L.x + i, L.y + 5 + j, i === -hw ? lit : i === hw ? dark : c); }
      for (let j = 1; j < 8; j += 2) b.set(L.x - 2, L.y + 5 + j, lift(c, 0.35));
      b.rect(L.x + 1, L.y + 14, 1, 6, dark);
      b.rect(L.x - 1, L.y + 22, 5, 1, IRON); b.set(L.x - 1, L.y + 21, IRON); b.set(L.x + 3, L.y + 21, IRON); b.set(L.x, L.y + 20, IRON); b.set(L.x + 2, L.y + 20, IRON); b.set(L.x + 1, L.y + 19, lift(IRON, 0.4));
      break;
    }
    case 'fireplace': {
      // Kominek z ciosanego kamienia: łukowe palenisko z polanami i ogniem, gzyms ze świecami i złotym pucharem.
      const c = hex(L.c), f = hex(L.fire), x0 = Math.round(L.x - L.w / 2), top = L.base - L.h;
      for (const [k, m] of [[44, 0.05], [30, 0.08], [18, 0.12]] as const) b.disc(L.x, L.base - 10, k, f, m);
      for (let y = top; y < L.base; y++) for (let x = x0; x < x0 + L.w; x++) {
        const row = Math.floor((y - top) / 5), off = row % 2 ? 4 : 0, mx = (x - x0 + off) % 9, my = (y - top) % 5;
        const tone = lift(c, ((((x - x0 + off) / 9 | 0) * 37 + row * 53) % 5 - 2) * 0.04);
        b.set(x, y, my === 4 || mx === 8 ? lift(tone, -0.35) : x === x0 ? lift(tone, 0.18) : x === x0 + L.w - 1 ? lift(tone, -0.25) : tone);
      }
      const ow = L.w - 16, oh = L.h - 16, ox = Math.round(L.x - ow / 2), oy = L.base - oh;
      for (let y = oy - 4; y < L.base; y++) for (let x = ox; x < ox + ow; x++) {
        const dx = (x + 0.5 - L.x) / (ow / 2), dy = (oy - y) / 4;
        if (y < oy && dx * dx + dy * dy > 1) continue;
        b.set(x, y, mix([10, 6, 4], [40, 20, 10], (y - oy + 4) / (oh + 4)));
      }
      b.rect(ox + 3, L.base - 3, ow - 6, 2, [110, 70, 40]); b.rect(ox + 6, L.base - 5, ow - 12, 2, [92, 58, 34]); b.rect(ox + 3, L.base - 3, ow - 6, 1, [140, 92, 52]);
      b.disc(L.x, L.base - 4, Math.round(ow / 2), f, 0.12);
      for (let k = 0; k < ow - 10; k++) {
        const fx = ox + 5 + k, hh = Math.round(3 + 12 * Math.sin(Math.PI * k / (ow - 10)) * (0.45 + 0.55 * rng())) + (k % 4 === 1 ? 2 : 0);
        for (let j = 0; j < hh; j++) { const t = j / hh; b.set(fx, L.base - 5 - j, t < 0.3 ? lift(f, 0.65) : t < 0.7 ? f : lift(f, -0.28)); }
        if (rng() < 0.3) b.set(fx, L.base - 7 - hh, lift(f, -0.3), 0.7);
      }
      b.rect(x0 - 4, top - 3, L.w + 8, 3, lift(c, 0.12)); b.rect(x0 - 4, top - 3, L.w + 8, 1, lift(c, 0.3)); b.rect(x0 - 3, top, L.w + 6, 1, lift(c, -0.4));
      for (const cx of [x0 + 2, x0 + L.w - 3]) { b.rect(cx, top - 7, 1, 4, [236, 226, 200]); b.set(cx, top - 8, [255, 210, 110]); b.set(cx, top - 9, [255, 240, 180], 0.7); b.disc(cx, top - 8, 3, [255, 200, 100], 0.12); }
      b.rect(L.x - 2, top - 8, 5, 3, GOLD); b.rect(L.x - 1, top - 5, 3, 1, lift(GOLD, -0.2)); b.rect(L.x - 2, top - 4, 5, 1, GOLD); b.set(L.x - 2, top - 8, lift(GOLD, 0.4));
      b.set(L.x - 3, top - 7, GOLD); b.set(L.x + 3, top - 7, GOLD);
      break;
    }
    case 'crossed': {
      // Dwa skrzyżowane miecze (pod tarczą nad kominkiem).
      const m = hex(L.metal), mL = lift(m, 0.4);
      for (const d of [-1, 1]) {
        for (let k = 0; k < 22; k++) { const x = L.x + d * (k - 11), y = L.y - 11 + k; b.set(x, y, k < 16 ? (k % 2 ? m : mL) : WOOD); }
        const gx = L.x + d * 5, gy = L.y + 5; b.set(gx - 1, gy + d, GOLD); b.set(gx + 1, gy - d, GOLD); b.set(gx, gy, GOLD);
        b.set(L.x + d * 11, L.y + 11, GOLD);
      }
      break;
    }
    case 'rug': {
      // Dywan przed kominkiem: kolor, złota lamówka, prosty wzór w romby.
      const c = hex(L.c), t = hex(L.trim);
      for (let j = 0; j < L.h; j++) {
        const inset = Math.round((L.h - 1 - j) * 0.6);
        for (let i = inset; i < L.w - inset; i++) {
          const edge = j === 0 || j === L.h - 1 || i === inset || i === L.w - inset - 1;
          const dia = Math.abs(i - L.w / 2) / 3 + Math.abs(j - L.h / 2) === 2;
          b.set(L.x + i, L.y + j, edge ? t : dia ? lift(t, -0.1) : (i + j) % 2 ? c : lift(c, -0.06));
        }
      }
      break;
    }
  }
}

/** Rysuje scenę do bufora RGBA (bez DOM — test i narzędzia też z tego korzystają). */
/** Rozmiar obrazu sceny w pikselach. */
export const sceneSize = (sc: Scene): [number, number] => [sc.w ?? SCENE_W, sc.h ?? SCENE_H];

export function renderScene(sc: Scene): Uint8ClampedArray {
  [CW, CH] = sceneSize(sc);
  try { return paintScene(sc); } finally { CW = SCENE_W; CH = SCENE_H; }
}

function paintScene(sc: Scene): Uint8ClampedArray {
  const rng = mulberry32(sc.seed);
  const r = () => rng.next();
  const b = new Buf();
  const sky = sc.sky.map(hex), H = sc.skyH ?? CH;
  // Niebo: gładkie pasy (po 5 odcieni między kolejnymi kolorami), granice pasów z jednym rzędem szachownicy.
  const STEPS = 5;
  const skyAt = (y: number): RGB => {
    const t = Math.min(0.999, Math.max(0, y / H)) * (sky.length - 1);
    const i = Math.floor(t), q = Math.floor((t - i) * STEPS) / STEPS;
    return mix(sky[i], sky[Math.min(sky.length - 1, i + 1)], q);
  };
  for (let y = 0; y < CH; y++) {
    const c = skyAt(y), next = skyAt(y + 1);
    const edge = c[0] !== next[0] || c[1] !== next[1] || c[2] !== next[2];
    for (let x = 0; x < CW; x++) b.set(x, y, edge && (x + y) % 2 === 0 ? next : c);
  }
  const outdoor = sky.length > 1 && !sc.layers.some(L => L.k === 'cave');
  if (sc.aurora) {
    const a = hex(sc.aurora);
    for (let x = 0; x < CW; x++) { const y0 = 10 + Math.sin(x * 0.07) * 6 + Math.sin(x * 0.19) * 3; for (let j = 0; j < 12; j++) b.set(x, y0 + j, a, 0.35 * (1 - j / 12)); }
  }
  for (let k = 0; k < (sc.stars ?? 0); k++) b.set(r() * CW, r() * (H * 0.6), r() < 0.2 ? [255, 255, 255] : [190, 200, 230]);
  if (sc.sun) {
    const s = sc.sun, c = hex(s.c);
    if (s.glow) { const g = hex(s.glow); for (const [k, a] of [[4.2, 0.07], [3.2, 0.1], [2.3, 0.16], [1.6, 0.24]] as const) b.disc(s.x, s.y, Math.round(s.r * k), g, a); }
    b.disc(s.x, s.y, s.r, c);
    b.disc(s.x - 1, s.y - 1, Math.max(1, s.r - 2), lift(c, 0.25));
    if (s.moon) b.disc(s.x + Math.ceil(s.r * 0.45), s.y - 1, s.r - 1, skyAt(s.y));
  }
  if (outdoor) {
    // Chmury: płaskie od spodu, jaśniejsze od koloru nieba za nimi (własne losowanie — nie zmienia układu warstw).
    const cr = mulberry32(sc.seed + 1000);
    const count = 3 + Math.floor(cr.next() * 3);
    for (let k = 0; k < count; k++) {
      const cx = cr.next() * CW, cy = 6 + cr.next() * H * 0.42, w = 12 + cr.next() * 18;
      const base = skyAt(cy), lit = lift(base, 0.13), top = lift(base, 0.22);
      const puffs = 3 + Math.floor(cr.next() * 3);
      for (let i = 0; i < puffs; i++) {
        const px = cx + (i / (puffs - 1) - 0.5) * w, pr = 2 + cr.next() * 3 * (1 - Math.abs(i / (puffs - 1) - 0.5));
        for (let y = -Math.ceil(pr); y <= 0; y++) for (let x = -Math.ceil(pr * 1.8); x <= Math.ceil(pr * 1.8); x++) {
          if ((x / (pr * 1.8)) ** 2 + (y / pr) ** 2 <= 1) b.set(px + x, cy + y, y <= -pr * 0.55 ? top : lit, 0.85);
        }
      }
      for (let x = -w / 2 - 3; x <= w / 2 + 3; x++) b.set(cx + x, cy + 1, lit, 0.5);
    }
  }
  // Dalekie sylwetki toną w kolorze horyzontu (perspektywa powietrzna): im wcześniej w kolejce, tym mocniej.
  const horizon = skyAt(H - 1);
  const FAR: Partial<Record<Layer['k'], number>> = { mountains: 1, hills: 1, dunes: 1, pines: 1, spires: 1, islands: 1, volcano: 1, castle: 0.5, tower: 0.4, houses: 0.4, deadtrees: 0.4 };
  const cut = sc.layers.findIndex(L => L.k === 'ground' || L.k === 'water');
  const nFar = cut < 0 ? sc.layers.length : cut;
  const toHex = (c: RGB) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  sc.layers.forEach((L, i) => {
    const k = FAR[L.k];
    if (outdoor && k && i < nFar && 'c' in L) {
      const haze = 0.4 * k * (1 - i / Math.max(1, nFar));
      drawLayer(b, { ...L, c: toHex(mix(hex(L.c), horizon, haze)) } as Layer, r);
    } else drawLayer(b, L, r);
  });
  for (const f of sc.fx ?? []) {
    const c = hex(f.c), n = f.n ?? 60;
    switch (f.k) {
      case 'snow': for (let k = 0; k < n; k++) b.set(r() * CW, r() * CH, c, r() < 0.5 ? 1 : 0.6); break;
      case 'ash': for (let k = 0; k < n; k++) b.set(r() * CW, r() * CH, c, 0.7); break;
      case 'leaves': for (let k = 0; k < n; k++) { const x = r() * CW, y = r() * CH; b.set(x, y, c); b.set(x + (r() < 0.5 ? 1 : -1), y + 1, lift(c, -0.2)); } break;
      case 'embers': for (let k = 0; k < n; k++) { const x = r() * CW, y = CH * (0.35 + r() * 0.6); b.set(x, y, c); if (r() < 0.3) b.set(x, y - 1, lift(c, 0.4)); } break;
      case 'spores': for (let k = 0; k < n; k++) { const x = r() * CW, y = r() * CH; b.set(x, y, c); b.disc(x, y, 2, c, 0.15); } break;
      case 'rain': for (let k = 0; k < n; k++) { const x = r() * CW, y = r() * CH; for (let j = 0; j < 4; j++) b.set(x - j * 0.5, y + j, c, 0.6); } break;
      case 'lightning': {
        let x = 30 + r() * 100, y = 0;
        while (y < CH * 0.55) { const nx = x + (r() - 0.5) * 8, ny = y + 3 + r() * 4; for (let j = 0; j <= 6; j++) b.set(x + (nx - x) * (j / 6), y + (ny - y) * (j / 6), c); x = nx; y = ny; }
        break;
      }
    }
  }
  return b.px;
}

/* ---------- 16 krain ---------- */

export const LAND_SCENES: Scene[] = [
  { // Spalona Wioska — zmierzch, dymiące chaty
    seed: 11, sky: ['#2a1d3a', '#6a2f3f', '#c4553a', '#f0a050'], skyH: 70,
    sun: { x: 120, y: 58, r: 7, c: '#ffd27a', glow: '#ff7a3c' },
    layers: [
      { k: 'hills', base: 70, amp: 14, c: '#4a2a33' },
      { k: 'houses', base: 76, c: '#241820', n: 4, burnt: true, smoke: '#5a4a52' },
      { k: 'deadtrees', base: 78, h: 18, c: '#1d1418', n: 3 },
      { k: 'ground', y: 76, c: '#3a2a26', c2: '#241a18' },
    ],
    fx: [{ k: 'embers', c: '#ff9a4a', n: 40 }],
  },
  { // Mroczny Las — gęsty bór we mgle
    seed: 12, sky: ['#0f1a24', '#1e3436', '#3a5a4c'], skyH: 64,
    sun: { x: 36, y: 16, r: 5, c: '#dfe8d0', glow: '#8fb09a', moon: true }, stars: 25,
    layers: [
      { k: 'pines', base: 62, h: 26, c: '#1c3328', gap: 4 },
      { k: 'fog', y: 46, h: 18, c: '#7a9a88', a: 0.45 },
      { k: 'pines', base: 78, h: 34, c: '#0e1c16', gap: 7 },
      { k: 'ground', y: 78, c: '#1a2a1e', c2: '#0e1810', tufts: '#2e4a32' },
    ],
    fx: [{ k: 'spores', c: '#c8f07a', n: 10 }],
  },
  { // Mokradła Wiedźm — bagno, martwe drzewa
    seed: 13, sky: ['#1a2420', '#3a4a30', '#7a8a4a'], skyH: 66,
    sun: { x: 110, y: 20, r: 5, c: '#e8f0b0', glow: '#9ab060', moon: true },
    layers: [
      { k: 'hills', base: 62, amp: 8, c: '#2a3a24' },
      { k: 'deadtrees', base: 70, h: 26, c: '#141c12', n: 5 },
      { k: 'water', y: 70, c: '#2a3a2a', c2: '#18241a', shine: '#6a8a4a' },
      { k: 'fog', y: 58, h: 16, c: '#8aa070', a: 0.5 },
    ],
    fx: [{ k: 'spores', c: '#b8f060', n: 18 }],
  },
  { // Ruiny Twierdzy — zamek w ruinie, chłodny wieczór
    seed: 14, sky: ['#1e1a2e', '#3c3450', '#7a6a7a', '#b09088'], skyH: 70,
    sun: { x: 130, y: 40, r: 6, c: '#f0d8b0', glow: '#c08870' },
    layers: [
      { k: 'mountains', base: 64, amp: 18, c: '#3a3446' },
      { k: 'castle', base: 74, c: '#221e2a', x: 46, w: 64, ruined: true },
      { k: 'ground', y: 74, c: '#3a3436', c2: '#22201f', tufts: '#4a4a3a' },
    ],
  },
  { // Krasnoludzkie Kopalnie — sztolnia z lampami
    seed: 21, sky: ['#000000'],
    layers: [
      { k: 'cave', c: '#2a2018', c2: '#1a140f', lamps: '#ffb04a' },
      { k: 'crystals', base: 80, c: '#7ab8d8', glow: '#9ae0ff', n: 4 },
      { k: 'ground', y: 80, c: '#3a2c20', c2: '#22190f' },
    ],
    fx: [{ k: 'ash', c: '#6a5a4a', n: 30 }],
  },
  { // Lodowe Szczyty — ośnieżone szczyty, śnieżyca
    seed: 22, sky: ['#6a8ab8', '#a8c8e8', '#e0eef8'], skyH: 66,
    sun: { x: 30, y: 18, r: 6, c: '#ffffff', glow: '#d0e8ff' },
    layers: [
      { k: 'mountains', base: 60, amp: 34, c: '#8aa0c0', snow: '#f4f8ff', jag: 3 },
      { k: 'mountains', base: 76, amp: 20, c: '#5a7090', snow: '#e8f0fa', jag: 2, freq: 1.5 },
      { k: 'ground', y: 80, c: '#e8f0f8', c2: '#b8c8e0' },
    ],
    fx: [{ k: 'snow', c: '#ffffff', n: 90 }],
  },
  { // Grzmiące Przełęcze — burza nad przełęczą
    seed: 23, sky: ['#14161e', '#2a2e40', '#4a4e60'], skyH: 66,
    layers: [
      { k: 'mountains', base: 62, amp: 30, c: '#2e3240', jag: 4 },
      { k: 'mountains', base: 78, amp: 22, c: '#1c1f28', jag: 3, freq: 1.4 },
      { k: 'ground', y: 82, c: '#2a2a2e', c2: '#18181c' },
    ],
    fx: [{ k: 'lightning', c: '#e8f0ff' }, { k: 'rain', c: '#8a9ab8', n: 90 }],
  },
  { // Głębiny Podgórza — jaskinia z grzybami
    seed: 24, sky: ['#000000'],
    layers: [
      { k: 'cave', c: '#1a1626', c2: '#100c1a' },
      { k: 'mushrooms', base: 78, c: '#6a3a8a', glow: '#d08aff', n: 9 },
      { k: 'ground', y: 82, c: '#241c30', c2: '#140f1c' },
    ],
    fx: [{ k: 'spores', c: '#e0b0ff', n: 25 }],
  },
  { // Nawiedzone Krypty — cmentarz w księżycową noc
    seed: 31, sky: ['#0a0c18', '#182038', '#2a3450'], skyH: 70,
    sun: { x: 120, y: 20, r: 8, c: '#e8f0ff', glow: '#7a8ab8', moon: true }, stars: 40,
    layers: [
      { k: 'deadtrees', base: 70, h: 24, c: '#0e1220', n: 3 },
      { k: 'arch', base: 72, c: '#161a28', x: 56, w: 34, h: 30, glow: '#6aff9a' },
      { k: 'graves', base: 74, c: '#1c2232', n: 10 },
      { k: 'fog', y: 62, h: 18, c: '#6ac89a', a: 0.35 },
      { k: 'ground', y: 78, c: '#1a2028', c2: '#0e1218' },
    ],
  },
  { // Pustynia Kości — skwar, wydmy, szkielety
    seed: 32, sky: ['#d07a3a', '#f0b060', '#f8e0a0'], skyH: 60,
    sun: { x: 40, y: 22, r: 9, c: '#fff4c8', glow: '#ffd070' },
    layers: [
      { k: 'dunes', base: 66, amp: 12, c: '#c89050' },
      { k: 'bones', base: 74, c: '#f0e6d0', n: 3 },
      { k: 'dunes', base: 84, amp: 8, c: '#a87038' },
    ],
  },
  { // Cytadela Lisza — mroczna cytadela, zielone światła
    seed: 33, sky: ['#0e0a18', '#241838', '#3a2a50'], skyH: 70, stars: 30,
    layers: [
      { k: 'mountains', base: 66, amp: 22, c: '#1e1830', jag: 3 },
      { k: 'tower', base: 74, c: '#100c1a', x: 72, h: 52, w: 14, spire: true, glow: '#7aff9a' },
      { k: 'tower', base: 74, c: '#140f20', x: 52, h: 34, spire: true, glow: '#7aff9a' },
      { k: 'tower', base: 74, c: '#140f20', x: 98, h: 38, spire: true, glow: '#7aff9a' },
      { k: 'glow', x: 79, y: 20, r: 10, c: '#7aff9a', a: 0.18 },
      { k: 'ground', y: 74, c: '#1a1424', c2: '#0e0a14' },
    ],
    fx: [{ k: 'spores', c: '#9affb0', n: 14 }],
  },
  { // Spaczony Klasztor — krwawe niebo, wieże klasztoru
    seed: 34, sky: ['#2a0a14', '#6a1a24', '#b0343a'], skyH: 66,
    sun: { x: 124, y: 26, r: 7, c: '#ffd0b0', glow: '#ff5a4a' },
    layers: [
      { k: 'hills', base: 66, amp: 10, c: '#3a141c' },
      { k: 'tower', base: 76, c: '#1a0a10', x: 40, h: 40, w: 12, spire: true, glow: '#ff6a4a' },
      { k: 'castle', base: 76, c: '#1a0a10', x: 56, w: 50 },
      { k: 'pillars', base: 82, c: '#2a1218', n: 4, h: 18 },
      { k: 'ground', y: 82, c: '#2a141a', c2: '#160a0e' },
    ],
    fx: [{ k: 'ash', c: '#ff8a6a', n: 30 }],
  },
  { // Wulkaniczne Pustkowia — wulkan i lawa
    seed: 41, sky: ['#120806', '#3a120a', '#8a2a10', '#d0501a'], skyH: 70,
    layers: [
      { k: 'volcano', base: 70, c: '#2a1612', x: 96, h: 44, lava: '#ff7a1a' },
      { k: 'hills', base: 80, amp: 10, c: '#1c0e0a', freq: 2 },
      { k: 'water', y: 84, c: '#ff6a1a', c2: '#c03a0a', shine: '#ffd04a' },
    ],
    fx: [{ k: 'embers', c: '#ffb04a', n: 70 }],
  },
  { // Smocze Turnie — skalne iglice w zachodzie słońca
    seed: 42, sky: ['#3a1a3a', '#a04a4a', '#f09a5a', '#ffd8a0'], skyH: 70,
    sun: { x: 80, y: 62, r: 10, c: '#fff0c0', glow: '#ff9a5a' },
    layers: [
      { k: 'spires', base: 74, c: '#4a2630', n: 9, h: 50 },
      { k: 'spires', base: 82, c: '#2a141c', n: 7, h: 40 },
      { k: 'ground', y: 82, c: '#2e1a1c', c2: '#1a0e10' },
    ],
  },
  { // Burzowe Wyspy — morze w burzy
    seed: 43, sky: ['#0c1420', '#1e2c40', '#3a4a60'], skyH: 64,
    layers: [
      { k: 'islands', base: 66, c: '#1a2430', n: 3 },
      { k: 'water', y: 66, c: '#1e3448', c2: '#0e1a28', shine: '#8ab8d8' },
    ],
    fx: [{ k: 'lightning', c: '#ffffff' }, { k: 'rain', c: '#9ab8d8', n: 110 }],
  },
  { // Gwiezdny Krater — gwiezdne niebo i kryształy
    seed: 44, sky: ['#05040e', '#160e30', '#2e1a50'], skyH: 70, stars: 90, aurora: '#6ae0ff',
    layers: [
      { k: 'hills', base: 70, amp: 10, c: '#1a1230' },
      { k: 'crystals', base: 78, c: '#b08aff', glow: '#d0b0ff', n: 7 },
      { k: 'ground', y: 80, c: '#1e1636', c2: '#0e0a1c' },
      { k: 'glow', x: 80, y: 84, r: 22, c: '#6ae0ff', a: 0.1 },
    ],
    fx: [{ k: 'spores', c: '#c0f0ff', n: 20 }],
  },
];

/* ---------- lochy i arena ---------- */

export const DUNGEON_SCENES: Record<string, Scene> = {
  skarbiec: { seed: 51, sky: ['#000000'], layers: [{ k: 'cave', c: '#3a2a14', c2: '#22180a', lamps: '#ffd04a' }, { k: 'crystals', base: 80, c: '#f0c040', glow: '#ffe080', n: 8 }, { k: 'ground', y: 82, c: '#4a361a', c2: '#2a1e0e' }], fx: [{ k: 'spores', c: '#ffe080', n: 20 }] },
  sztolnia: { seed: 52, sky: ['#000000'], layers: [{ k: 'cave', c: '#2a2420', c2: '#161210', lamps: '#ffa040' }, { k: 'ground', y: 82, c: '#342a22', c2: '#1a1410' }], fx: [{ k: 'ash', c: '#5a4a3a', n: 40 }] },
  wieza: { seed: 53, sky: ['#1a2440', '#3a4a7a', '#8a9ac8'], skyH: 80, stars: 20, layers: [{ k: 'hills', base: 80, amp: 8, c: '#2a3050' }, { k: 'tower', base: 90, c: '#14182a', x: 66, h: 72, w: 28, spire: true, glow: '#ffd070' }, { k: 'ground', y: 88, c: '#1e2234', c2: '#10121c' }] },
  leza: { seed: 54, sky: ['#000000'], layers: [{ k: 'cave', c: '#2a1414', c2: '#180a0a' }, { k: 'bones', base: 80, c: '#d8ccb8', n: 4 }, { k: 'glow', x: 80, y: 70, r: 18, c: '#ff4a3a', a: 0.12 }, { k: 'ground', y: 84, c: '#2a1818', c2: '#160c0c' }] },
  oltarze: { seed: 55, sky: ['#120e24', '#2a2050', '#4a3a80'], skyH: 70, stars: 30, layers: [{ k: 'pillars', base: 80, c: '#2a2440', n: 5, h: 34 }, { k: 'glow', x: 80, y: 70, r: 12, c: '#8ab0ff', a: 0.2 }, { k: 'ground', y: 80, c: '#241e38', c2: '#120e1e' }], fx: [{ k: 'spores', c: '#b0c8ff', n: 25 }] },
  kopalnia: { seed: 56, sky: ['#000000'], layers: [{ k: 'cave', c: '#14202a', c2: '#0a1218' }, { k: 'crystals', base: 82, c: '#5ad0e8', glow: '#9af0ff', n: 10 }, { k: 'ground', y: 84, c: '#1a2830', c2: '#0c141a' }], fx: [{ k: 'spores', c: '#9af0ff', n: 15 }] },
  labirynt: { seed: 57, sky: ['#1a1410', '#3a2e22', '#5a4a36'], skyH: 60, layers: [{ k: 'castle', base: 64, c: '#2a2218', x: 10, w: 60 }, { k: 'castle', base: 64, c: '#2a2218', x: 90, w: 60 }, { k: 'arch', base: 82, c: '#1c160f', x: 62, w: 36, h: 40, glow: '#ff9a4a' }, { k: 'ground', y: 82, c: '#3a2e20', c2: '#1e170f' }] },
  zbrojownia: { seed: 58, sky: ['#000000'], layers: [{ k: 'cave', c: '#1e1e24', c2: '#121216', lamps: '#ffc070' }, { k: 'pillars', base: 84, c: '#2a2a32', n: 4, h: 40 }, { k: 'ground', y: 84, c: '#26262c', c2: '#141418' }], fx: [{ k: 'ash', c: '#8a8a9a', n: 20 }] },
  krypta: { seed: 59, sky: ['#000000'], layers: [{ k: 'cave', c: '#14181e', c2: '#0a0c10' }, { k: 'arch', base: 84, c: '#1c2028', x: 54, w: 52, h: 50, glow: '#e8d080' }, { k: 'graves', base: 84, c: '#22262e', n: 6 }, { k: 'ground', y: 86, c: '#1a1e24', c2: '#0c0e12' }], fx: [{ k: 'spores', c: '#f0e0a0', n: 12 }] },
  // akademia (tło nagłówka zakładki Nauka): biblioteka nocą, księga na pulpicie świeci, runy się unoszą
  akademia: {
    seed: 81, sky: ['#000000'],
    layers: [
      { k: 'cave', c: '#231a24', c2: '#120c14' },
      { k: 'books', x: 3, y: 16, w: 40, h: 70, c: '#5a3a26', spines: ['#8a2a2a', '#2a4a7a', '#3a6a3a', '#7a5a2a', '#5a2a6a', '#a8782a', '#2a5a5a'] },
      { k: 'window', x: 96, y: 12, w: 26, h: 44, c: '#3a3040', sky: '#1a2450', moon: '#e8ecff' },
      { k: 'books', x: 130, y: 20, w: 30, h: 66, c: '#5a3a26', spines: ['#8a2a2a', '#2a4a7a', '#3a6a3a', '#7a5a2a', '#5a2a6a', '#a8782a'] },
      { k: 'ground', y: 85, c: '#3a2a22', c2: '#1e1612' },
      { k: 'lectern', x: 70, base: 86, c: '#6a4428', glow: '#6ad8ff' },
      { k: 'candles', x: 48, base: 86, n: 3, c: '#e8dcc0', fire: '#ffb04a' },
      { k: 'candles', x: 86, base: 86, n: 2, c: '#e8dcc0', fire: '#ffb04a' },
      { k: 'glow', x: 70, y: 52, r: 26, c: '#4ab8ff', a: 0.08 },
    ],
    fx: [{ k: 'spores', c: '#8ae8ff', n: 16 }],
  },
  // kuźnia (tło okna wytopu na zakładce Kuźnia)
  ulepszenie: {
    seed: 77, sky: ['#000000'],
    layers: [
      { k: 'cave', c: '#2c1e16', c2: '#160e0a' },
      { k: 'shelf', x: 8, y: 30, w: 58, c: '#6a4428', bars: ['#d9824a', '#9aa1ab', '#cbd6e4', '#6fd0de', '#79b86c', '#5f5180'] },
      { k: 'furnace', x: 136, base: 84, w: 34, h: 46, c: '#6a3a28', fire: '#ff7a1a' },
      { k: 'ground', y: 84, c: '#3a2a1e', c2: '#20160f' },
      { k: 'bellows', x: 100, base: 86, c: '#7a4a2e' },
      { k: 'anvil', x: 48, base: 86, c: '#4a4e5a', hot: '#ffb04a' },
      { k: 'glow', x: 136, y: 70, r: 34, c: '#ff7a1a', a: 0.1 },
    ],
    fx: [{ k: 'embers', c: '#ffb04a', n: 26 }],
  },
  kuznia: { seed: 64, sky: ['#000000'], layers: [{ k: 'cave', c: '#2a1c14', c2: '#170f0a' }, { k: 'tools', x: 14, y: 30, c: '#8a8a96', n: 4 }, { k: 'furnace', x: 118, base: 84, w: 40, h: 50, c: '#6a3a28', fire: '#ff7a1a' }, { k: 'ground', y: 84, c: '#3a2a1e', c2: '#20160f' }, { k: 'anvil', x: 62, base: 86, c: '#4a4e5a', hot: '#ffb04a' }], fx: [{ k: 'embers', c: '#ffb04a', n: 36 }] },
  // sklep: kram kupca (nagłówek zakładki Sklep) i grota klejnotów (nagłówek zakładki Klejnoty)
  kram: {
    seed: 91, sky: ['#000000'],
    layers: [
      { k: 'planks', c: '#4e3220', c2: '#1a100a' },
      { k: 'window', x: 22, y: 18, w: 22, h: 30, c: '#3a2a20', sky: '#2a2456', moon: '#f0e4c0' },
      { k: 'potions', x: 62, y: 32, w: 50, c: '#6a4428', colors: ['#e04a4a', '#4a9ae8', '#5ac85a', '#c88aff', '#ffc040', '#ff7ac8'] },
      { k: 'lantern', x: 128, y: 24, c: '#2a2018', fire: '#ffb04a' },
      { k: 'ground', y: 84, c: '#3e2a1a', c2: '#1e140c' },
      { k: 'sacks', x: 8, base: 86, n: 3, c: '#a08058', grain: '#e0c060' },
      { k: 'counter', x: 58, w: 66, base: 90, c: '#6a4428', gold: '#ffd04a', metal: '#a8a8b4', gem: '#ff5a9a' },
      { k: 'chest', x: 144, base: 90, c: '#7a4a2a', band: '#c8a050', fill: ['#ffd04a', '#ffe680', '#e0a830'] },
    ],
    fx: [{ k: 'spores', c: '#ffe0a0', n: 10 }],
  },
  skarbiec_kl: {
    seed: 92, sky: ['#000000'],
    layers: [
      { k: 'cave', c: '#2c1a3c', c2: '#0e0816' },
      { k: 'bigcrystal', x: 146, base: 88, h: 56, c: '#d0509e', glow: '#ff7ac8' },
      { k: 'bigcrystal', x: 66, base: 86, h: 30, c: '#7a52e0', glow: '#b08aff' },
      { k: 'crystals', base: 78, c: '#e060b0', glow: '#ff9ad8', n: 7 },
      { k: 'ground', y: 84, c: '#30203e', c2: '#140a1c' },
      { k: 'chest', x: 120, base: 91, c: '#5a3420', band: '#e0b050', fill: ['#ff4a8a', '#c88aff', '#5ad0ff', '#ffd04a', '#5ae08a'] },
      { k: 'gempile', x: 120, base: 93, w: 50, colors: ['#ff4a8a', '#c88aff', '#5ad0ff', '#ffd04a', '#ff7ac8'] },
    ],
    fx: [{ k: 'spores', c: '#ff9ad8', n: 22 }],
  },
  // lochy sezonowe (wydarzenia)
  ev_kuznia: { seed: 61, sky: ['#000000'], layers: [{ k: 'cave', c: '#2a120a', c2: '#160806', lamps: '#ff8a2a' }, { k: 'glow', x: 80, y: 74, r: 22, c: '#ff5a1a', a: 0.18 }, { k: 'water', y: 84, c: '#ff6a1a', c2: '#c03a0a', shine: '#ffd04a' }], fx: [{ k: 'embers', c: '#ffb04a', n: 50 }] },
  ev_lowy: { seed: 62, sky: ['#000000'], layers: [{ k: 'cave', c: '#1a2a3a', c2: '#0e1824' }, { k: 'crystals', base: 82, c: '#a8d8f0', glow: '#e0f6ff', n: 9 }, { k: 'ground', y: 82, c: '#d8e8f4', c2: '#9ab0c8' }], fx: [{ k: 'snow', c: '#ffffff', n: 50 }] },
  // nowe wydarzenia (plan na 2027): Wieża Burz, Smocze Gniazdo, Dziki Gaj, Krater Meteoru, Spichlerz Zbójców, Mroźny Jarmark
  ev_wieza: { seed: 64, sky: ['#0c0e1c', '#1e2444', '#3a4672'], skyH: 82, layers: [{ k: 'mountains', base: 78, amp: 12, c: '#161a2e', jag: 1 }, { k: 'tower', base: 90, c: '#0e1020', x: 62, h: 78, w: 32, spire: true, glow: '#9ae0ff' }, { k: 'glow', x: 78, y: 22, r: 16, c: '#9ae0ff', a: 0.16 }, { k: 'ground', y: 88, c: '#181a28', c2: '#0b0c14' }], fx: [{ k: 'lightning', c: '#e8f6ff' }, { k: 'rain', c: '#7a8ab8', n: 70 }] },
  ev_smoki: { seed: 65, sky: ['#160806', '#4a160c', '#8a3416'], skyH: 72, layers: [{ k: 'mountains', base: 70, amp: 16, c: '#2a120e', jag: 1 }, { k: 'volcano', base: 76, c: '#30160f', x: 118, h: 46, lava: '#ff6a1a' }, { k: 'glow', x: 118, y: 32, r: 20, c: '#ff6a1a', a: 0.2 }, { k: 'nest', x: 44, base: 86, c: '#5a3a22', eggs: ['#d8b04a', '#3aa85a', '#c8402a'] }, { k: 'bones', base: 88, c: '#d8ccb8', n: 3 }, { k: 'ground', y: 86, c: '#2a1712', c2: '#140b08' }], fx: [{ k: 'embers', c: '#ffb04a', n: 40 }, { k: 'ash', c: '#5a3a30', n: 20 }] },
  ev_wiosna: { seed: 66, sky: ['#5a8ac8', '#9ac8e8', '#e0f4e8'], skyH: 66, sun: { x: 128, y: 18, r: 7, c: '#fff8d0', glow: '#ffe8a0' }, layers: [{ k: 'hills', base: 66, amp: 8, c: '#5a9a5a' }, { k: 'pines', base: 78, h: 28, c: '#2a6036', gap: 3 }, { k: 'mushrooms', base: 86, c: '#f07aa0', glow: '#ffe0ec', n: 7 }, { k: 'ground', y: 84, c: '#4e9e3e', c2: '#2c6a2a', tufts: '#9ae06a' }], fx: [{ k: 'spores', c: '#ffe4f0', n: 34 }] },
  ev_gwiazdy: { seed: 67, sky: ['#03050c', '#0c1230', '#20285a'], skyH: 80, stars: 70, aurora: '#5a6aff', layers: [{ k: 'dunes', base: 76, amp: 6, c: '#151a30' }, { k: 'glow', x: 80, y: 74, r: 28, c: '#8a9aff', a: 0.22 }, { k: 'bigcrystal', x: 80, base: 86, h: 28, c: '#6a7aff', glow: '#d0d6ff' }, { k: 'crystals', base: 88, c: '#9aa8ff', glow: '#e4e8ff', n: 6 }, { k: 'ground', y: 86, c: '#1a1d30', c2: '#0b0d18' }], fx: [{ k: 'spores', c: '#fff4c0', n: 28 }] },
  ev_zniwa: { seed: 68, sky: ['#6a3a5a', '#e08a4a', '#f8d890'], skyH: 62, sun: { x: 28, y: 46, r: 9, c: '#fff0b0', glow: '#ffb050' }, layers: [{ k: 'hills', base: 64, amp: 6, c: '#9a6e34' }, { k: 'houses', base: 72, c: '#4a2e1c', n: 3, smoke: '#a08070' }, { k: 'fence', base: 82, c: '#5a3c22' }, { k: 'hay', x: 34, base: 88, c: '#e8b440' }, { k: 'hay', x: 124, base: 88, c: '#d8a432' }, { k: 'sacks', x: 78, base: 88, n: 3, c: '#c8a870', grain: '#f0d070' }, { k: 'ground', y: 84, c: '#c8a040', c2: '#8a6a28', tufts: '#f0d068' }], fx: [{ k: 'spores', c: '#fff0b0', n: 16 }] },
  ev_jarmark: { seed: 69, sky: ['#070c1a', '#162444', '#34507e'], skyH: 66, stars: 34, sun: { x: 26, y: 16, r: 6, c: '#eef4ff', glow: '#9ab8ff', moon: true }, layers: [{ k: 'mountains', base: 58, amp: 12, c: '#24304c', snow: '#e8f0ff' }, { k: 'pines', base: 72, h: 22, c: '#173226' }, { k: 'houses', base: 80, c: '#3a2622', n: 4, smoke: '#8a9ab0' }, { k: 'lantern', x: 22, y: 60, c: '#2a1a10', fire: '#ffd060' }, { k: 'lantern', x: 138, y: 58, c: '#2a1a10', fire: '#ffd060' }, { k: 'glow', x: 80, y: 74, r: 24, c: '#ffb050', a: 0.14 }, { k: 'ground', y: 82, c: '#e6eef8', c2: '#a4b6d0' }], fx: [{ k: 'snow', c: '#ffffff', n: 46 }] },
  // tło sezonu Rycerski Turniej: plac turniejowy (zamek w oddali, chorągwie, szranki, tarcza i manekin)
  turniej: { seed: 70, sky: ['#4a80c8', '#8ab8e8', '#dcecf8'], skyH: 64, sun: { x: 132, y: 16, r: 7, c: '#fff8d8', glow: '#ffe0a0' }, layers: [{ k: 'hills', base: 64, amp: 6, c: '#6a9a5a' }, { k: 'castle', base: 62, c: '#8a8478', x: 96, w: 56 }, { k: 'banner', x: 18, y: 40, w: 12, h: 22, c: '#b02a2a', trim: '#f2c14e', sign: 'sword' }, { k: 'banner', x: 50, y: 42, w: 12, h: 20, c: '#2e4a84', trim: '#f2c14e', sign: 'hammer' }, { k: 'banner', x: 82, y: 40, w: 12, h: 22, c: '#d8a432', trim: '#fff1b8', sign: 'coin' }, { k: 'fence', base: 82, c: '#6a4a2a' }, { k: 'dummy', x: 30, base: 88, c: '#8a6a44' }, { k: 'target', x: 134, base: 88 }, { k: 'ground', y: 84, c: '#5e9a46', c2: '#3a6a2e', tufts: '#9ae06a' }], fx: [{ k: 'spores', c: '#ffe08a', n: 14 }] },
  // tło sezonu Noc Kupały: letnia noc w lesie, ognisko nad rzeką, świetliki i świecący kwiat paproci
  kupala: { seed: 71, sky: ['#05081a', '#121a3a', '#28285a'], skyH: 70, stars: 56, sun: { x: 30, y: 16, r: 6, c: '#f4f0ff', glow: '#a8a0ff', moon: true }, layers: [{ k: 'hills', base: 62, amp: 8, c: '#121a28' }, { k: 'pines', base: 74, h: 30, c: '#0b1712' }, { k: 'ground', y: 80, c: '#16261c', c2: '#0a140e', tufts: '#3a6a3a' }, { k: 'ferns', base: 84, c: '#1e4a2a', n: 9, flower: { x: 40, c: '#ff5aa0' } }, { k: 'bonfire', x: 116, base: 85, fire: '#ff8a2a', wood: '#6a4026' }, { k: 'water', y: 88, c: '#18284a', c2: '#0c162e', shine: '#ffb050' }], fx: [{ k: 'spores', c: '#d8ff6a', n: 30 }, { k: 'embers', c: '#ffb04a', n: 16 }] },
  // tło sezonu Złota Jesień: las liściasty w złocie i czerwieni, niskie słońce, spadające liście
  jesien: { seed: 74, sky: ['#3e4a7a', '#c88050', '#f4c88a'], skyH: 64, sun: { x: 120, y: 40, r: 8, c: '#fff0c0', glow: '#ffb060' }, layers: [{ k: 'hills', base: 60, amp: 7, c: '#8a5a3a' }, { k: 'autumntrees', base: 72, h: 24, c: '#4a2e1c', n: 8, colors: ['#c8642a', '#e0a030', '#a83a22'] }, { k: 'autumntrees', base: 87, h: 34, c: '#3a2214', n: 4, colors: ['#e07a24', '#f0b830', '#b83a20'] }, { k: 'ground', y: 84, c: '#8a5a2a', c2: '#5a3a1a', tufts: '#e08a2a' }], fx: [{ k: 'leaves', c: '#f0a030', n: 14 }, { k: 'leaves', c: '#d0502a', n: 10 }] },
  // tło sezonu Mgły Zaduszek: cmentarz o zmierzchu we mgle, znicze na grobach, nagie brzozy
  zaduszki: { seed: 77, sky: ['#161a28', '#363c54', '#6a6a80'], skyH: 66, sun: { x: 40, y: 50, r: 5, c: '#d8ccb8', glow: '#6a6470' }, layers: [{ k: 'hills', base: 62, amp: 5, c: '#2a2e3c' }, { k: 'deadtrees', base: 78, h: 34, c: '#3a3a46', n: 4 }, { k: 'fog', y: 60, h: 18, c: '#b0b4c8', a: 0.3 }, { k: 'graves', base: 80, c: '#5a5c6e', n: 12 }, { k: 'ground', y: 84, c: '#2a2a36', c2: '#181822', tufts: '#3a4a3a' }, { k: 'gravelights', base: 80, n: 11, colors: ['#c8241e', '#e05a1a', '#a8181a'], fire: '#ffc050' }, { k: 'fog', y: 82, h: 14, c: '#9aa0b8', a: 0.22 }] },
  // tło sezonu Pierwszy Śnieg: zaśnieżone świerki nad jeziorem o różowym zmierzchu, pierwszy gęsty śnieg
  snieg: { seed: 78, sky: ['#34386a', '#8a86b8', '#e0d0e0'], skyH: 60, sun: { x: 118, y: 44, r: 7, c: '#fff0dc', glow: '#e8a8b8' }, layers: [{ k: 'mountains', base: 54, amp: 10, c: '#6a6c9c', snow: '#f4f4ff' }, { k: 'pines', base: 70, h: 20, c: '#1e3a36', snow: '#e8f0ff' }, { k: 'water', y: 76, c: '#56669a', c2: '#3e4c80', shine: '#ffe4dc' }, { k: 'ground', y: 86, c: '#eef2fa', c2: '#c4d0e4' }, { k: 'pines', base: 92, h: 34, c: '#163028', snow: '#f4f8ff', gap: 30 }], fx: [{ k: 'snow', c: '#ffffff', n: 90 }] },
  // tło sezonu Zimowe Przesilenie: najdłuższa noc, zorza nad kręgiem kamieni, ognisko w środku, śnieg
  przesilenie: { seed: 79, sky: ['#040814', '#0c1a34', '#1c3050'], skyH: 72, stars: 70, layers: [{ k: 'aurora', y: 34, amp: 5, colors: ['#3af0a0', '#2ad8d0', '#8a6aff'] }, { k: 'mountains', base: 62, amp: 12, c: '#1a2440', snow: '#d8e4f8' }, { k: 'hills', base: 74, amp: 4, c: '#c8d4ea' }, { k: 'ground', y: 84, c: '#e4ecf8', c2: '#b8c6de' }, { k: 'menhirs', x: 80, base: 86, w: 120, c: '#5a6070', snow: '#f4f8ff' }, { k: 'bonfire', x: 82, base: 88, fire: '#ff9a3a', wood: '#5a3a22' }], fx: [{ k: 'snow', c: '#ffffff', n: 40 }] },
  ev_upiory: { seed: 63, sky: ['#08060e', '#1a1030', '#2a1a48'], skyH: 70, stars: 24, sun: { x: 124, y: 16, r: 7, c: '#e8e8ff', glow: '#9a8aff', moon: true }, layers: [{ k: 'deadtrees', base: 76, h: 30, c: '#120c1c', n: 3 }, { k: 'graves', base: 82, c: '#2a2438', n: 7 }, { k: 'fog', y: 70, h: 16, c: '#8a7ac8', a: 0.35 }, { k: 'ground', y: 82, c: '#1c1626', c2: '#0e0a14' }], fx: [{ k: 'spores', c: '#9ad8ff', n: 18 }] },
  arena: { seed: 60, sky: ['#2a3a5a', '#6a7aa0', '#c0b8b0'], skyH: 60, sun: { x: 130, y: 18, r: 6, c: '#fff4d0', glow: '#ffd090' }, layers: [{ k: 'castle', base: 70, c: '#4a4040', x: 4, w: 152 }, { k: 'ground', y: 72, c: '#b09060', c2: '#806040' }] },
};

/**
 * Pionowe tła kart (120 × 240): scena za całą kartą, a na wierzchu zwykła treść.
 * Na wysokiej karcie tło trzyma się ekranu przy przewijaniu, na niskiej widać jego dół, więc najważniejsze stoi na podłodze.
 */
export const CARD_SCENES: Record<string, Scene> = {
  // Rafinacja rud: huta. Tygiel leje płynny metal do form, kopce rudy, wysoki piec.
  huta: {
    seed: 93, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'cave', c: '#2c1d16', c2: '#140d0a' },
      { k: 'torch', x: 14, y: 128, fire: '#ffb04a' },
      { k: 'furnace', x: 98, base: 224, w: 34, h: 96, c: '#5e3626', fire: '#ff7a1a' },
      { k: 'ground', y: 224, c: '#3a2a1e', c2: '#1e150f' },
      { k: 'crucible', x: 50, y: 168, base: 230, c: '#4a4448', molten: '#ff9a2a' },
      { k: 'molds', x: 55, base: 231, c: '#3a3036', molten: '#ffb040', bars: ['#ffb040', '#cbd6e4', '#6fd0de'] },
      { k: 'orepile', x: 18, base: 233, w: 30, h: 14, colors: ['#d9824a', '#b0623a', '#e8a070'] },
      { k: 'orepile', x: 104, base: 236, w: 24, h: 8, colors: ['#9aa1ab', '#6e747e', '#c0c6ce'] },
      { k: 'glow', x: 98, y: 200, r: 40, c: '#ff7a1a', a: 0.1 },
    ],
    fx: [{ k: 'embers', c: '#ffb04a', n: 40 }],
  },
  // Ekwipunek: zbrojownia. Sztandary i tarcze na murze, pochodnie, zbroja na stojaku i stojak z bronią.
  ekwipunek: {
    seed: 94, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'stonewall', c: '#3c3842', c2: '#121016' },
      { k: 'banner', x: 8, y: 10, w: 14, h: 46, c: '#7a1e26', trim: '#d8a840', sign: 'sword' },
      { k: 'banner', x: 98, y: 10, w: 14, h: 46, c: '#24407a', trim: '#d8a840', sign: 'hammer' },
      { k: 'shields', x: 52, y: 26, n: 2, colors: ['#8a2a2a', '#2a4a8a'] },
      { k: 'torch', x: 36, y: 84, fire: '#ffb04a' },
      { k: 'torch', x: 84, y: 84, fire: '#ffb04a' },
      { k: 'shields', x: 18, y: 130, n: 1, colors: ['#3a6a3a'] },
      { k: 'shields', x: 102, y: 130, n: 1, colors: ['#6a3a7a'] },
      { k: 'torch', x: 60, y: 160, fire: '#ffb04a' },
      { k: 'ground', y: 224, c: '#2e2a30', c2: '#16141a' },
      { k: 'armorstand', x: 28, base: 230, metal: '#a2acbc', cloth: '#8a1e2a' },
      { k: 'weaponrack', x: 58, base: 230, w: 52, c: '#6a4428', metal: '#c0c8d4' },
    ],
    fx: [{ k: 'ash', c: '#8a8a9a', n: 20 }],
  },
  // Karta Bohatera: sala kowala z kominkiem, sztandarami, mieczami pod tarczą i dywanem.
  bohater: {
    seed: 99, sky: ['#000000'], w: 128, h: 150,
    layers: [
      { k: 'stonewall', c: '#3e3430', c2: '#120e0c' },
      { k: 'banner', x: 6, y: 6, w: 14, h: 46, c: '#7a1e26', trim: '#d8a840', sign: 'sword' },
      { k: 'banner', x: 108, y: 6, w: 14, h: 46, c: '#24407a', trim: '#d8a840', sign: 'hammer' },
      { k: 'crossed', x: 64, y: 50, metal: '#c0c8d4' },
      { k: 'shields', x: 64, y: 43, n: 1, colors: ['#8a2a2a'] },
      { k: 'torch', x: 30, y: 74, fire: '#ffb04a' },
      { k: 'torch', x: 98, y: 74, fire: '#ffb04a' },
      { k: 'ground', y: 134, c: '#3a302a', c2: '#181210' },
      { k: 'fireplace', x: 64, base: 134, w: 54, h: 44, c: '#6a625c', fire: '#ff8a2a' },
      { k: 'rug', x: 34, y: 137, w: 60, h: 10, c: '#7a1e26', trim: '#d8a840' },
      { k: 'armorstand', x: 14, base: 146, metal: '#a2acbc', cloth: '#24407a' },
      { k: 'weaponrack', x: 100, base: 146, w: 24, c: '#6a4428', metal: '#c0c8d4' },
    ],
    fx: [{ k: 'embers', c: '#ffb04a', n: 16 }],
  },
  // Akademia, cztery gałęzie (tło drzewka badań)
  // Runy bohatera: kamienna komnata z wyrytymi runami, świecący krąg run, kryształy i świece.
  runy: {
    seed: 97, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'stonewall', c: '#2e2c3c', c2: '#100e18' },
      { k: 'runeglyphs', n: 16, c: '#7ff0ff', glow: '#3ac8e8', y0: 12, y1: 200 },
      { k: 'runecircle', x: 60, y: 64, r: 34, c: '#8af4ff', glow: '#3ac8e8' },
      { k: 'glow', x: 60, y: 160, r: 50, c: '#6a4aff', a: 0.12 },
      { k: 'ground', y: 222, c: '#24222e', c2: '#121018' },
      { k: 'crystals', base: 230, c: '#7ad8f0', glow: '#d0f8ff', n: 5 },
      { k: 'candles', x: 8, base: 232, n: 3, c: '#d8c8a8', fire: '#ffc060' },
      { k: 'candles', x: 100, base: 232, n: 3, c: '#d8c8a8', fire: '#ffc060' },
    ],
  },
  nauka_kucie: {
    seed: 95, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'cave', c: '#2c1e16', c2: '#160e0a' },
      { k: 'blueprint', x: 6, y: 28, w: 28, h: 20, c: '#d8c8a0', ink: '#34467a', draw: 'sword' },
      { k: 'blueprint', x: 44, y: 38, w: 22, h: 18, c: '#cdbc92', ink: '#34467a', draw: 'hammer' },
      { k: 'tools', x: 14, y: 84, c: '#8a8a96', n: 3 },
      { k: 'shelf', x: 18, y: 134, w: 44, c: '#5a3a24', bars: ['#cbd6e4', '#ffb040', '#9aa1ab', '#6fd0de'] },
      { k: 'blueprint', x: 50, y: 82, w: 20, h: 16, c: '#d2c298', ink: '#34467a', draw: 'sword' },
      { k: 'furnace', x: 96, base: 224, w: 34, h: 70, c: '#6a3a28', fire: '#ff7a1a' },
      { k: 'ground', y: 224, c: '#3a2a1e', c2: '#20160f' },
      { k: 'barrel', x: 16, base: 231, c: '#6a4428', water: '#3a6a8a' },
      { k: 'anvil', x: 52, base: 232, c: '#4a4e5a', hot: '#ffb04a' },
      { k: 'glow', x: 96, y: 210, r: 36, c: '#ff7a1a', a: 0.1 },
    ],
    fx: [{ k: 'embers', c: '#ffb04a', n: 36 }],
  },
  nauka_walka: {
    seed: 96, sky: ['#1c1430', '#3a1a3a', '#6a2a36', '#b84a36', '#e8904a'], skyH: 184, stars: 18, w: 120, h: 240,
    sun: { x: 34, y: 172, r: 8, c: '#ffd27a', glow: '#ff7a3c' },
    layers: [
      { k: 'castle', base: 184, c: '#3a2230', x: 56, w: 60 },
      { k: 'banner', x: 82, y: 146, w: 9, h: 20, c: '#8a1e26', trim: '#d8a840', sign: 'sword' },
      { k: 'ground', y: 186, c: '#6a4a30', c2: '#3a2818' },
      { k: 'fence', base: 192, c: '#5a3a22' },
      { k: 'weaponrack', x: 46, base: 230, w: 24, c: '#6a4428', metal: '#c0c8d4' },
      { k: 'target', x: 96, base: 232 },
      { k: 'dummy', x: 22, base: 234, c: '#c8a060' },
    ],
  },
  nauka_ekonomia: {
    seed: 97, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'cave', c: '#2a2418', c2: '#14100a' },
      { k: 'banner', x: 94, y: 14, w: 14, h: 40, c: '#2a5a32', trim: '#d8a840', sign: 'coin' },
      { k: 'keys', x: 22, y: 40, c: '#e0b050' },
      { k: 'beams', x: 10, w: 100, top: 128, base: 226, c: '#6a4a2a' },
      { k: 'lantern', x: 60, y: 150, c: '#2a2018', fire: '#ffb04a' },
      { k: 'ground', y: 224, c: '#3a3022', c2: '#1e1810' },
      { k: 'sacks', x: 100, base: 226, n: 1, c: '#a08058', grain: '#ffd04a' },
      { k: 'minecart', x: 82, base: 231, c: '#6a4428', ore: ['#cbd6e4', '#9aa1ab', '#6fd0de'] },
      { k: 'chest', x: 32, base: 233, c: '#7a4a2a', band: '#c8a050', fill: ['#ffd04a', '#ffe680', '#e0a830'] },
      { k: 'gempile', x: 32, base: 235, w: 34, colors: ['#ffd04a', '#ffe680', '#e0a830', '#c89020'] },
    ],
    fx: [{ k: 'spores', c: '#ffe080', n: 20 }],
  },
  nauka_towarzysze: {
    seed: 98, sky: ['#000000'], w: 120, h: 240,
    layers: [
      { k: 'planks', c: '#4a3424', c2: '#1a100a', beam: 110 },
      { k: 'window', x: 14, y: 34, w: 24, h: 32, c: '#3a2a20', sky: '#2a2456', moon: '#f0e4c0' },
      { k: 'banner', x: 92, y: 14, w: 14, h: 40, c: '#4a2a6a', trim: '#d8a840', sign: 'paw' },
      { k: 'saddle', x: 70, y: 150, c: '#8a4a28', cloth: '#5a2a7a' },
      { k: 'lantern', x: 30, y: 140, c: '#2a2018', fire: '#ffb04a' },
      { k: 'ground', y: 224, c: '#5a4228', c2: '#2a1e12' },
      { k: 'hay', x: 72, base: 231, c: '#d8b050' },
      { k: 'nest', x: 36, base: 234, c: '#8a6a3a', eggs: ['#c88aff', '#6ad8ff', '#ffd04a'] },
    ],
    fx: [{ k: 'spores', c: '#ffe0a0', n: 20 }],
  },
};
