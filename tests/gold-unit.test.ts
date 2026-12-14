// Jednostka ulepszenia: Skarbiec i aktywności płacą częścią kosztu następnego ulepszenia kuźni (grudzień 2026).
import { describe, expect, it } from 'vitest';
import { B } from '../src/data';
import { gAtForge, upCost } from '../src/engine/formulas';
import { goldPace, goldUnit } from '../src/engine/goldunit';
import { makeGame } from './helpers';

describe('jednostka ulepszenia', () => {
  it('przy kampanii na bieżąco to 1/500 kosztu następnego ulepszenia', () => {
    const { s } = makeGame(3);
    s.forge.lvl = 25;
    s.bestG = gAtForge(25);
    expect(goldPace(s)).toBeCloseTo(1, 5);
    expect(goldUnit(s)).toBeCloseTo(upCost(26) / B.VAULT_UPGRADE_DIV, 0);
  });

  it('gdy kuźnia ucieka kampanii, jednostka maleje', () => {
    const { s } = makeGame(3);
    s.forge.lvl = 60;
    s.bestG = gAtForge(30);
    expect(goldPace(s)).toBeLessThan(0.5);
    expect(goldUnit(s)).toBeLessThan(upCost(61) / B.VAULT_UPGRADE_DIV / 2);
  });

  it('kampania przed kuźnią nie podnosi jednostki ponad 1/500 kosztu', () => {
    const { s } = makeGame(3);
    s.forge.lvl = 20;
    s.bestG = gAtForge(40);
    expect(goldPace(s)).toBe(1);
  });
});
