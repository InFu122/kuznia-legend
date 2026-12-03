// Angielski słownik: polski tekst → angielski. Klucze wyciąga tools/i18n-extract.ts, test i18n pilnuje kompletności.
// Nazwy przedmiotów (przymiotnik rudy + rodzaj) i imiona Boskich przedmiotów składa się tu z części.
import { ORES, SLOTS } from '../../data';
import { DIV_A, DIV_B } from '../../engine/formulas';
import type { Dict } from '../core';
import { data1 } from './data1';
import { data2 } from './data2';
import { data3 } from './data3';
import { engine } from './engine';
import { generic } from './generic';
import { ui1 } from './ui1';
import { ui2 } from './ui2';
import { ui3 } from './ui3';
import { ui4 } from './ui4';
import { ui5 } from './ui5';
import { ui6 } from './ui6';
import { ui7 } from './ui7';
import { ui8 } from './ui8';
import { server } from './server';
import { extra } from './extra';

const base: Dict = { ...generic, ...data1, ...data2, ...data3, ...engine, ...ui1, ...ui2, ...ui3, ...ui4, ...ui5, ...ui6, ...ui7, ...ui8, ...server, ...extra };

/** Boskie imiona: „Gniew Peruna” → „Wrath of Perun”. */
const DIV_A_EN: Record<string, string> = {
  Gniew: 'Wrath', Łza: 'Tear', Serce: 'Heart', Pieśń: 'Song', Oddech: 'Breath', Tchnienie: 'Whisper', Szept: 'Murmur', Blask: 'Radiance',
  Furia: 'Fury', Duma: 'Pride', Wola: 'Will', Gromowładztwo: 'Thunderlord', Przysięga: 'Oath', Iskra: 'Spark', Korona: 'Crown', Sąd: 'Judgment',
};
const DIV_B_EN: Record<string, string> = {
  Peruna: 'Perun', Świtu: 'Dawn', Gwiazd: 'the Stars', Burzy: 'the Storm', Smoka: 'the Dragon', Bogów: 'the Gods', Wieczności: 'Eternity',
  Jutrzenki: 'the Morning Star', Swarożyca: 'Svarozhich', Tytanów: 'the Titans', Niebios: 'the Heavens', Welesa: 'Veles', Słońca: 'the Sun',
  Otchłani: 'the Abyss', Świętowita: 'Svantevit', Zorzy: 'the Aurora',
};

function names(d: Dict): Dict {
  const out: Dict = {};
  for (const ore of ORES) {
    for (const slot of Object.values(SLOTS)) {
      for (const [kind, g] of slot.kinds) {
        const adj = ore.adj[g === 'm' ? 0 : g === 'f' ? 1 : 2];
        const a = d[adj], k = d[kind];
        if (a && k) out[`${adj} ${kind}`] = `${a} ${k}`;
      }
    }
  }
  for (const a of DIV_A) for (const b of DIV_B) {
    const x = DIV_A_EN[a], y = DIV_B_EN[b];
    if (x && y) out[`${a} ${b}`] = `${x} of ${y}`;
  }
  return out;
}

const en: Dict = { ...base, ...names(base) };

export default en;
