// Każda ikona wołana w interfejsie po nazwie (resUrl('…'), techUrl('…'), skillUrl('…')) musi istnieć.
// Zła nazwa dawała obrazek o szerokości 0 i wywracała całe okno (Zadania, zadanie „boss klanu”, 19.12.2026).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RES_ICONS, SKILL_ICONS, TECH_ICONS } from '../src/art/icons-data';

const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
});

describe('nazwy ikon w interfejsie', () => {
  it('resUrl, techUrl i skillUrl wskazują istniejące ikony', () => {
    const sets: Record<string, Record<string, unknown>> = { resUrl: RES_ICONS, techUrl: TECH_ICONS, skillUrl: SKILL_ICONS };
    const bad: string[] = [];
    for (const f of files('src/ui')) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\b(resUrl|techUrl|skillUrl)\('([a-z0-9_]+)'\)/g)) {
        if (!(m[2] in sets[m[1]])) bad.push(`${f}: ${m[1]}('${m[2]}')`);
      }
    }
    expect(bad).toEqual([]);
  });
});
