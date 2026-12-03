// Oferty specjalne: pojawiają się raz, gdy gracz osiąga kamień milowy (nowa ruda w kuźni, nowy akt, Otchłań),
// i trwają kilka dni. Każdą kupuje się tylko raz, po czasie znika na zawsze. Cena z Google Play (produkt `play`).
// Zawartość podaje silnik (src/engine/offers.ts: złoto liczy się z najdalszego etapu, ruda unikalna z kompletów).

export type OfferId =
  | 'r_srebro' | 'r_mithril' | 'r_adamantyt' | 'r_obsydian' | 'r_smocza' | 'r_eteryt' | 'r_gwiezdny' | 'r_boska'
  | 'akt2' | 'akt3' | 'akt4' | 'otchlan';

export interface OfferDef {
  n: string;
  /** Podpis pod nazwą: co się właśnie stało. */
  why: string;
  /** Produkt w Google Play (cena). */
  play: string;
  /** Ile dni trwa. */
  days: number;
  /** Kiedy się pojawia: poziom kuźni i/lub najdalsza kraina (indeks w LANDS; 16 = Otchłań). */
  forge?: number;
  land?: number;
  /** Ikona oferty (nazwa z resUrl albo ruda: 'ore:N'). */
  ic: string;
  /** Kolor motywu (poświata, ramka). */
  col: string;
  /** Zawartość: rudy, Klejnoty, złoto w falach z najdalszego etapu i reszta. */
  ores?: Record<number, number>;
  gems: number;
  goldWaves: number;
  eggs?: Record<number, number>;
  stones?: number;
  saddles?: number;
  seals?: number;
  /** Ile rud unikalnych (z najdalszego ukończonego kompletu). */
  uniq?: number;
}

/** Skrzynia nowej rudy: 200 tej rudy, złoto i Klejnoty. */
const oreOffer = (n: string, ore: number, forge: number, col: string): OfferDef => ({
  n, why: 'Nowa ruda w kuźni!', play: 'oferta_399', days: 3, forge, ic: `ore:${ore}`, col, ores: { [ore]: 200 }, gems: 200, goldWaves: 1000,
});

export const OFFERS: Record<OfferId, OfferDef> = {
  r_srebro: oreOffer('Skrzynia Srebra', 2, 5, '#dfe5ec'),
  r_mithril: oreOffer('Skrzynia Mithrilu', 3, 12, '#7cd3df'),
  r_adamantyt: oreOffer('Skrzynia Adamantytu', 4, 25, '#86b874'),
  r_obsydian: oreOffer('Skrzynia Obsydianu', 7, 40, '#9a86c8'),
  r_smocza: oreOffer('Skrzynia Smoczej Stali', 5, 60, '#e0574b'),
  r_eteryt: oreOffer('Skrzynia Eterytu', 8, 85, '#8fd8f0'),
  r_gwiezdny: oreOffer('Skrzynia Gwiezdnego Kruszcu', 6, 100, '#f3e3a1'),
  // Boska Ruda wypada tylko z bossów (1%) i daje Boski w co czwartym wytopie, więc tu tylko trzy sztuki.
  r_boska: { ...oreOffer('Skrzynia Boskiej Rudy', 9, 120, '#ffd76a'), ores: { 6: 200, 9: 3 } },
  akt2: {
    n: 'Pakiet Opiekuna', why: 'Akt II: chowańce!', play: 'oferta_799', days: 5, land: 4, ic: 'jajo3', col: '#b07cff',
    eggs: { 3: 3 }, stones: 100, gems: 300, goldWaves: 2000,
  },
  akt3: {
    n: 'Pakiet Jeźdźca', why: 'Akt III: wierzchowce!', play: 'oferta_999', days: 5, land: 8, ic: 'siodlo', col: '#e8a04a',
    saddles: 6, stones: 200, gems: 400, goldWaves: 2000,
  },
  akt4: {
    n: 'Pakiet Legendy', why: 'Akt IV: ostatnie krainy!', play: 'oferta_1799', days: 7, land: 12, ic: 'pieczec', col: '#ffb347',
    seals: 4, uniq: 3, gems: 600, goldWaves: 4000,
  },
  otchlan: {
    n: 'Pakiet Otchłani', why: 'Otchłań stoi otworem!', play: 'oferta_1999', days: 7, land: 16, forge: 120, ic: 'ore:9', col: '#ff6a4a',
    ores: { 9: 5 }, seals: 6, gems: 800, goldWaves: 5000,
  },
};

export const OFFER_IDS = Object.keys(OFFERS) as OfferId[];
/** Produkty ofert w Google Play (po jednym na cenę). */
export const OFFER_PRODUCTS = [...new Set(OFFER_IDS.map(id => OFFERS[id].play))];
