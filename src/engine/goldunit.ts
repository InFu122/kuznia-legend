// Jednostka ulepszenia: część kosztu następnego ulepszenia kuźni. Skarbiec i aktywności (pierwszy boss krainy, Wieża,
// Arena, przepustka, wydarzenia) płacą w niej, żeby przez całą grę dawały odczuwalną część ulepszenia, a nie stałą liczbę fal.
// Grudzień 2026: dawniej tylko Skarbiec liczył się od kosztu ulepszenia i od 2. miesiąca dawał 30–75% całego złota.
import { B } from '../data';
import { gAtForge, goldWave, goldWaveOf, upCost } from './formulas';
import { allMods } from './mods';
import type { GameState } from './types';

/**
 * Tempo gracza w krainach względem kuźni (najwyżej 1): złoto z fali na jego najdalszym etapie podzielone przez złoto
 * z fali na etapie, którego gra oczekuje przy jego poziomie kuźni. Gdy kuźnia ucieka kampanii, jednostka maleje —
 * Skarbiec nie finansuje już kuźni sam z siebie.
 */
export const goldPace = (s: Pick<GameState, 'bestG' | 'forge'>): number =>
  Math.min(1, goldWaveOf(s) / goldWave(gAtForge(Math.max(1, s.forge.lvl))));

/** Jednostka ulepszenia: 1/500 kosztu następnego ulepszenia kuźni (z badaniem Cech kowali), razy tempo gracza. */
export const goldUnit = (s: GameState): number =>
  (upCost(Math.min(B.FORGE_MAX, s.forge.lvl + 1)) * (1 - allMods(s).forgeCost / 100) / B.VAULT_UPGRADE_DIV) * goldPace(s);
