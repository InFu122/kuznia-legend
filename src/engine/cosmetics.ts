// Wygląd: odblokowane peleryny (pole `skin` — dawne stroje), ramki i style nicku oraz wybór (tylko ozdoby).
import { FRAMES, LOOK_SHOP, NICKS, SKINS, lookKey, lookWare, type FrameId, type LookWare, type NickId, type SkinId } from '../data';
import type { Ctx } from './context';
import type { GameState } from './types';

/** Dopisuje zdobyte peleryny i ramki (bez powtórzeń, tylko znane). Zwraca, czy coś przybyło. */
export function unlockLook(s: GameState, skins: readonly string[] = [], frames: readonly string[] = []): boolean {
  const l = s.look;
  const ns = skins.filter((x): x is SkinId => x in SKINS && !l.skins.includes(x as SkinId));
  const nf = frames.filter((x): x is FrameId => x in FRAMES && !l.frames.includes(x as FrameId));
  if (!ns.length && !nf.length) return false;
  s.look = { ...l, skins: [...l.skins, ...new Set(ns)], frames: [...l.frames, ...new Set(nf)] };
  return true;
}

export function setSkin(ctx: Ctx, id: SkinId): boolean {
  if (!ctx.s.look.skins.includes(id) || ctx.s.look.skin === id) return false;
  ctx.s.look = { ...ctx.s.look, skin: id };
  ctx.dirty = true;
  return true;
}

export function setFrame(ctx: Ctx, id: FrameId): boolean {
  if (!ctx.s.look.frames.includes(id) || ctx.s.look.frame === id) return false;
  ctx.s.look = { ...ctx.s.look, frame: id };
  ctx.dirty = true;
  return true;
}

export function setNick(ctx: Ctx, id: NickId): boolean {
  if (!ctx.s.look.nicks.includes(id) || ctx.s.look.nick === id) return false;
  ctx.s.look = { ...ctx.s.look, nick: id };
  ctx.dirty = true;
  return true;
}

/** Czy towar zakładki Wygląd jest już kupiony (lista `shop.once`, z serwerem prowadzi ją serwer). */
export const lookOwned = (s: GameState, w: LookWare): boolean => (s.shop.once ?? []).includes(w.key);

/**
 * Wygląd ze sklepu zgodny z listą kupionych: kupione ramki i style nicku są odblokowane, a z `strip` te tylko ze sklepu,
 * których nie kupiono, znikają (serwer przy zapisie: zapis nie przemyci ramki bez zakupu). Gra z serwerem tylko
 * odblokowuje: odpowiedź na zapis wysłany przed zakupem niesie starą listę i zdjęłaby świeżo kupioną, założoną ramkę.
 * Zwraca, czy coś się zmieniło.
 */
export function syncShopLook(s: GameState, strip = true): boolean {
  const l = s.look;
  const bought = (kind: LookWare['kind'], id: string) => (s.shop.once ?? []).includes(lookKey(kind, id));
  const skins = l.skins.filter(id => !strip || !SKINS[id].gems || bought('cape', id));
  const frames = l.frames.filter(id => !strip || !FRAMES[id].gems || bought('frame', id));
  const nicks = l.nicks.filter(id => !strip || !NICKS[id].gems || bought('nick', id));
  for (const w of LOOK_SHOP) {
    if (!lookOwned(s, w)) continue;
    if (w.kind === 'cape' && !skins.includes(w.id as SkinId)) skins.push(w.id as SkinId);
    if (w.kind === 'frame' && !frames.includes(w.id as FrameId)) frames.push(w.id as FrameId);
    if (w.kind === 'nick' && !nicks.includes(w.id as NickId)) nicks.push(w.id as NickId);
  }
  const skin = skins.includes(l.skin) ? l.skin : 'zwykly';
  const frame = frames.includes(l.frame) ? l.frame : 'prosta';
  const nick = nicks.includes(l.nick) ? l.nick : 'zwykly';
  const same = skins.length === l.skins.length && skins.every((x, i) => x === l.skins[i]) && skin === l.skin
    && frames.length === l.frames.length && frames.every((x, i) => x === l.frames[i])
    && nicks.length === l.nicks.length && nicks.every((x, i) => x === l.nicks[i]) && frame === l.frame && nick === l.nick;
  if (same) return false;
  s.look = { ...l, skins, frames, nicks, skin, frame, nick };
  return true;
}

/** Dlaczego nie da się kupić towaru zakładki Wygląd (albo null). */
export function lookBlock(s: GameState, key: string): string | null {
  const w = lookWare(key);
  if (!w) return 'nie ma takiego towaru';
  if (lookOwned(s, w)) return 'już kupione';
  if (s.gems < w.gems) return 'za mało Klejnotów';
  return null;
}

/** Załóż towar zakładki Wygląd (już kupiony). */
export function wearLook(ctx: Ctx, w: LookWare): boolean {
  return w.kind === 'cape' ? setSkin(ctx, w.id as SkinId) : w.kind === 'frame' ? setFrame(ctx, w.id as FrameId) : setNick(ctx, w.id as NickId);
}
/** Czy towar jest założony. */
export const lookWorn = (s: GameState, w: LookWare): boolean => (w.kind === 'cape' ? s.look.skin : w.kind === 'frame' ? s.look.frame : s.look.nick) === w.id;

/** Zakup za Klejnoty w grze bez serwera (z serwerem kupuje serwer, look_buy). Kupione od razu się zakłada. */
export function buyLook(ctx: Ctx, key: string): boolean {
  const s = ctx.s;
  const w = lookWare(key);
  if (!w || lookBlock(s, key)) return false;
  s.gems -= w.gems;
  s.shop = { ...s.shop, once: [...(s.shop.once ?? []), w.key] };
  syncShopLook(s);
  s.look = w.kind === 'cape' ? { ...s.look, skin: w.id as SkinId } : w.kind === 'frame' ? { ...s.look, frame: w.id as FrameId } : { ...s.look, nick: w.id as NickId };
  ctx.dirty = true;
  return true;
}

/** Znana peleryna albo żadna (dane od serwera, np. przeciwnik na arenie). */
export const skinOr = (x: unknown): SkinId => (typeof x === 'string' && x in SKINS ? x as SkinId : 'zwykly');
export const frameOr = (x: unknown): FrameId => (typeof x === 'string' && x in FRAMES ? x as FrameId : 'prosta');
export const nickOr = (x: unknown): NickId => (typeof x === 'string' && x in NICKS ? x as NickId : 'zwykly');
