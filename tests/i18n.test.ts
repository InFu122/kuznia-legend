// Tłumaczenia: każdy polski tekst z kodu ma odpowiednik w słowniku, zmienne się zgadzają, mechanizm tłumaczy wzorce.
import { describe, expect, it, afterEach } from 'vitest';
import { extract } from '../tools/i18n-extract';
import en from '../src/i18n/en';
import { IGNORE } from '../src/i18n/ignore';
import { plural, setLang, tr } from '../src/i18n/core';
import { shortNum } from '../src/engine/num';

describe('i18n', () => {
  afterEach(() => setLang('pl'));

  it('każdy tekst z kodu ma tłumaczenie angielskie', () => {
    const missing = [...extract().values()].map(k => k.k).filter(k => !(k in en) && !IGNORE.has(k));
    expect(missing).toEqual([]);
  }, 60000);

  it('zmienne {n} w tłumaczeniu istnieją w kluczu', () => {
    const bad = Object.entries(en).filter(([k, v]) => {
      const have = new Set(k.match(/\{\d+\}/g) ?? []);
      return (v.match(/\{\d+\}/g) ?? []).some(x => !have.has(x));
    });
    expect(bad).toEqual([]);
  });

  it('teksty dla gracza bez długiego myślnika', () => {
    expect(Object.entries(en).filter(([, v]) => v.includes('—'))).toEqual([]);
  });

  it('wzorce, odmiana i liczby', () => {
    setLang('en', en);
    expect(tr('Fala 12')).toBe('Wave 12');
    expect(tr('Mithrilowy Miecz')).toBe('Mithril Sword');
    expect(tr('Pokonano: Wilkołak Alfa · +120 złota, 3 × Żelazo')).toBe('Defeated: Alpha Werewolf · +120 gold, 3 × Iron');
    expect(plural(1, 'Księga', 'Księgi', 'Ksiąg')).toBe('Tome');
    expect(plural(5, 'Księga', 'Księgi', 'Ksiąg')).toBe('Tomes');
    expect(shortNum(1_540_000_000_000)).toBe('1.54T');
    expect(shortNum(123_456)).toBe('123K');
    expect(tr('  Wytop ')).toBe('  Smelt ');
    setLang('pl');
    expect(tr('Fala 12')).toBe('Fala 12');
    expect(shortNum(1_540_000_000_000)).toBe('1,54 bln');
  });
});
