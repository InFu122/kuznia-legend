// Czerwone kropki: tylko gdy gracz ma coś do odebrania albo do otwarcia (zwoje, siodła, jaja, znaleziska, darmowy wybór cechy).
// Same nowości (świeżo odblokowane funkcje) kropek nie dostają — zapowiada je ogłoszenie i wskazówka palcem.
import type { Game } from '../engine/game';
import { hatchReady } from '../engine/companions';
import { DUNGEONS } from '../data';
import type { DungId } from '../engine/types';
import { dungKeys, dungUnlocked } from '../engine/dungeon';
import { arenaLeft } from './arenaLeft';

export type HeroSub = 'eq' | 'runes' | 'skills' | 'pets' | 'mounts';

/** Co czeka w podzakładkach Bohatera. */
export function heroTodo(game: Game): Partial<Record<HeroSub, boolean>> {
  const s = game.s;
  return {
    eq: Object.values(s.eq).some(it => !!it?.aw && !it.awc), // przebudzony przedmiot: darmowy wybór cechy
    skills: game.unlocked('umiejetnosci') && s.scrolls > 0, // Zwoje zaklęć do otwarcia
    pets: game.unlocked('chowance') && ((!s.hatch && s.eggs.some(n => n > 0)) || hatchReady(s)), // jajo do włożenia albo wyklute do odebrania
    mounts: game.unlocked('wierzchowce') && s.saddles > 0, // Siodła do otwarcia
  };
}
export const heroAny = (game: Game) => Object.values(heroTodo(game)).some(Boolean);

/** Lochy: w otwartym lochu zostały dziś klucze (Wieża Wyzwań jest bez kluczy, więc się nie liczy). */
export const dungTodo = (game: Game) =>
  game.unlocked('lochy') && (Object.keys(DUNGEONS) as DungId[]).some(id => DUNGEONS[id].keys > 0 && dungUnlocked(game.ctx, id) && dungKeys(game.ctx, id) > 0);

/** Ile kluczy do lochów zostało dziś razem (otwarte lochy z kluczami). */
export const dungKeysLeft = (game: Game) => (Object.keys(DUNGEONS) as DungId[])
  .reduce((n, id) => n + (DUNGEONS[id].keys > 0 && dungUnlocked(game.ctx, id) ? dungKeys(game.ctx, id) : 0), 0);

/** Arena (tylko z serwerem): zostały dziś walki. */
export const arenaTodo = (game: Game, online: boolean) => online && game.unlocked('arena') && arenaLeft() > 0;

/** Kuźnia: znaleziska ze skrzyń czekają na decyzję. */
export const forgeTodo = (game: Game) => game.s.found.length > 0;
