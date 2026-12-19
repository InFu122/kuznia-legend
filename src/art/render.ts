// Rysowanie pixel artu w przeglądarce: sprite + paleta → obrazek (data URL), z pamięcią podręczną.
import type { SkinId } from '../data/cosmetics';
import { ABYSS_FROM, abyssBase } from '../data/world';
import { ELEM_ICONS, ORE_ICONS, RES_ICONS, SET_ORE_ICONS, SKILL_ICONS, TECH_ICONS, type IconData } from './icons-data';
import { AVATAR, CLAN_BOSS_SIZE, HERO_H, HERO_W, avatarPixels, clanBossPixels, companionPixels, companionSize, foeKey, foePixels, foeSize, capePixels, heroFrames, heroKey, heroPixels, type HeroGear } from './actors';
import { itemPalette, itemSprite, tierOf } from './items';
import { rgba, sprite, type Palette, type Sprite } from './pixel';
import { halo } from './rarity';
import { CARD_SCENES, DUNGEON_SCENES, LAND_SCENES, SCENE_H, SCENE_W, renderScene, sceneSize } from './scenes';

const cache = new Map<string, string>();

function pxUrl(px: Uint8ClampedArray, w: number, h: number): string {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0);
  return c.toDataURL('image/png');
}
const toUrl = (s: Sprite, pal: Palette) => pxUrl(rgba(s, pal), s.w, s.h);

function cached(key: string, make: () => string): string {
  let u = cache.get(key);
  if (u === undefined) { u = make(); cache.set(key, u); }
  return u;
}
const once = (key: string, make: () => [Sprite, Palette]) => cached(key, () => { const [s, p] = make(); return toUrl(s, p); });

// Brak ikony (zła nazwa) daje pusty piksel zamiast wyjątku: obrazek o szerokości 0 wywracał całe okno.
const icon = (d: IconData | undefined): [Sprite, Palette] => (d ? [sprite(d.rows), d.pal] : [sprite(['.']), {}]);

/**
 * Przedmiot: rodzaj (np. „Miecz”) z rudy `ore`. Z rzadkością `r` dostaje margines 1 px i obwódkę w kolorze
 * rzadkości (18×18); bez — goły sprite 16×16.
 */
export function itemUrl(kind: string, ore: number, r = -1): string {
  return cached(`i:${kind}:${ore}:${r}`, () => {
    const s = itemSprite(kind, tierOf(ore));
    const base = rgba(s, itemPalette(ore));
    if (r < 0) return pxUrl(base, s.w, s.h);
    const h = halo(base, s.w, s.h, r);
    return pxUrl(h.px, h.w, h.h);
  });
}
export const oreUrl = (ore: number) => once(`o:${ore}`, () => icon(ORE_ICONS[String(ore)]));
export const elemUrl = (k: string) => once(`e:${k}`, () => icon(ELEM_ICONS[k]));
export const setOreUrl = (k: string) => once(`s:${k}`, () => icon(SET_ORE_ICONS[k]));
export const resUrl = (k: string) => once(`r:${k}`, () => icon(RES_ICONS[k]));
export const skillUrl = (k: string) => once(`k:${k}`, () => icon(SKILL_ICONS[k]));
export const techUrl = (k: string) => once(`t:${k}`, () => icon(TECH_ICONS[k]));
/** Boss klanowy 64×64 (klucz: golem, kamien, ogien, lod, upior). */
export const bossUrl = (k: string, frame = 0) => cached(`b:${k}:${frame % 2}`, () => pxUrl(clanBossPixels(k, frame), CLAN_BOSS_SIZE, CLAN_BOSS_SIZE));
/** Otchłań: ta sama scena co kraina-wzór, ale ciemna i fioletowa, z żarzącymi się szczelinami. */
function abyssTint(px: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(px);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i + 1], b = out[i + 2];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    out[i] = Math.min(255, l * 0.55 + r * 0.2 + 18);
    out[i + 1] = Math.min(255, l * 0.35 + g * 0.1 + 6);
    out[i + 2] = Math.min(255, l * 0.75 + b * 0.25 + 30);
  }
  return out;
}
/** Tło krainy (160×96, pixel art) jako obrazek; kręgi Otchłani — przyciemniona scena krainy-wzoru. */
export const landBgUrl = (land: number) => (land >= ABYSS_FROM
  ? cached(`bg:a${abyssBase(land)}`, () => pxUrl(abyssTint(renderScene(LAND_SCENES[abyssBase(land)])), SCENE_W, SCENE_H))
  : cached(`bg:l${land}`, () => pxUrl(renderScene(LAND_SCENES[Math.max(0, Math.min(LAND_SCENES.length - 1, land))]), SCENE_W, SCENE_H)));
/** Tło lochu albo areny (klucz jak w DUNGEON_SCENES). */
export const dungeonBgUrl = (id: string) => cached(`bg:d${id}`, () => pxUrl(renderScene(DUNGEON_SCENES[id] ?? DUNGEON_SCENES.arena), SCENE_W, SCENE_H));
/** Pionowe tło karty (klucz jak w CARD_SCENES: huta, ekwipunek, nauka_kucie…). */
export const cardBgUrl = (id: string) => cached(`bg:c${id}`, () => { const sc = CARD_SCENES[id]; return pxUrl(renderScene(sc), ...sceneSize(sc)); });
/** Bohater w założonym ekwipunku (48×48, patrzy w prawo). `frame` — oddech (0/1), z peleryną 0..5 (zob. heroFrames). */
export const heroUrl = (g: HeroGear, skin: SkinId = 'zwykly', frame = 0) => {
  const f = frame % heroFrames(skin);
  return cached(`h:${heroKey(g, skin)}:${f}`, () => pxUrl(heroPixels(g, skin, f), HERO_W, HERO_H));
};
/** Wszystkie klatki bohatera obok siebie (pasek do animacji CSS) — dla bohatera w pelerynie. */
export const heroSheetUrl = (g: HeroGear, skin: SkinId = 'zwykly') => cached(`hs:${heroKey(g, skin)}`, () => {
  const n = heroFrames(skin);
  const out = new Uint8ClampedArray(HERO_W * n * HERO_H * 4);
  for (let f = 0; f < n; f++) {
    const px = heroPixels(g, skin, f);
    for (let y = 0; y < HERO_H; y++) out.set(px.subarray(y * HERO_W * 4, (y + 1) * HERO_W * 4), (y * HERO_W * n + f * HERO_W) * 4);
  }
  return pxUrl(out, HERO_W * n, HERO_H);
});
/** Sama peleryna (ikonka nagrody); bez peleryny — awatar. */
export const capeUrl = (skin: SkinId) => cached(`cape:${skin}`, () => { const c = capePixels(skin); return c ? pxUrl(c.px, c.w, c.h) : pxUrl(avatarPixels(skin), AVATAR, AVATAR); });
/** Awatar (głowa bohatera). */
export const avatarUrl = (skin: SkinId = 'zwykly') => cached(`av:${skin}`, () => pxUrl(avatarPixels(skin), AVATAR, AVATAR));
/** Chowaniec albo wierzchowiec (48×48, patrzy w lewo). */
export const companionUrl = (id: string, frame = 0) => cached(`c:${id}:${frame % 2}`, () => { const n = companionSize(id); return pxUrl(companionPixels(id, frame), n, n); });
/** Wróg z pola walki (48×48, boss krainy 64×64; patrzy w lewo). `frame` 0/1 — klatka ruchu. */
export const foeUrl = (name: string, type?: string, frame = 0) => cached(`f:${foeKey(name, type)}:${frame % 2}`, () => { const n = foeSize(name, type); return pxUrl(foePixels(name, type, frame), n, n); });
export { foeSize };
/** Klatka ruchu postaci (0/1) dla czasu `t` ms; `ms` — długość klatki. */
export const frameAt = (t: number, ms = 460) => Math.floor(t / ms) % 2;
