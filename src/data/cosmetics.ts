// Wygląd: peleryny bohatera, ramki awatara i style nicku.
// Wyłącznie ozdoby — nie zmieniają statystyk. Zdobywa się je w przepustce, wydarzeniach, ligach i za kuźnię;
// część peleryn, animowane ramki i style nicku kupuje się za Klejnoty w sklepie (zakładka Wygląd).
//
// Peleryna to dawny „strój”: w zapisie i między serwerem a grą nadal pole `skin` / `sk` i te same identyfikatory,
// więc zdobyte stroje zostały zdobytymi pelerynami (np. Strój Festiwalu → Płaszcz Feniksa).

/** Kosmetyk sezonu albo wydarzenia, który gracz już ma: zamiast niego tyle Klejnotów. */
export const LOOK_DUP = { cape: 50, frame: 25 } as const;

/** Złoty Płaszcz za ten poziom kuźni. */
export const GOLD_SKIN_FORGE = 100;

export type SkinId = 'zwykly' | 'nocny' | 'szkarlat' | 'ognisty' | 'lowca' | 'upiorny' | 'mistrz' | 'zloty'
  | 'krolewski' | 'gwiezdny' | 'lodowy' | 'zorza' | 'mrozny' | 'burza' | 'obleznik' | 'smokobojca' | 'wiosna' | 'wianki' | 'turniejowy' | 'skrzydlaty' | 'kupalny' | 'kowalski' | 'pylowy' | 'meteorowy' | 'jesienny' | 'cienisty' | 'zniwiarski' | 'zaduszny' | 'sniezny' | 'przesilenia' | 'jarmarczny';
export type FrameId = 'prosta' | 'przepustka' | 'braz' | 'srebro' | 'zloto' | 'platyna' | 'diament' | 'iskra' | 'szron' | 'widmo' | 'puchar'
  | 'plomienna' | 'runiczny' | 'krolewska' | 'smocza' | 'burzowa' | 'gwiezdna' | 'lodowiec' | 'grom' | 'blanki' | 'smocze_oko' | 'pierwiosnek' | 'wianek' | 'herbowa' | 'smoczy_zar' | 'kwiat_paproci' | 'kowadlo' | 'konstelacja' | 'smuga' | 'liscie' | 'kosciana' | 'klosowa' | 'znicze' | 'zasniezona' | 'najdluzsza_noc' | 'piernikowa';

/** Peleryna: nazwa, skąd ją mieć, krótki opis wyglądu, cena w sklepie (wtedy tylko z zakupu). Grafika: src/art/capes-data.ts. */
export interface SkinDef { n: string; src: string; d: string; gems?: number }

/** Źródło kosmetyków ze sklepu. */
export const LOOK_SHOP_SRC = 'sklep: zakładka Wygląd';

export const SKINS: Record<SkinId, SkinDef> = {
  zwykly: { n: 'Bez peleryny', src: 'na start', d: 'zwykły strój kowala' },
  nocny: { n: 'Płaszcz Wędrowca', src: 'Przepustka Kowala, jednorazowo: 25. poziom darmowej ścieżki', d: 'granatowy płaszcz ze srebrnym obszyciem' },
  szkarlat: { n: 'Szkarłatny Płaszcz', src: 'Przepustka Kowala, jednorazowo: 25. poziom złotej ścieżki', d: 'szkarłatny płaszcz ze złotym obszyciem' },
  ognisty: { n: 'Płaszcz Feniksa', src: 'wydarzenie Festiwal Kuźni: ostatni próg', d: 'pióra, płonący dół i iskry lecące z wiatrem' },
  lowca: { n: 'Płaszcz Łowcy', src: 'wydarzenie Wielkie Łowy: ostatni próg', d: 'skórzany płaszcz z futrzanym brzegiem' },
  upiorny: { n: 'Płaszcz Widma', src: 'wydarzenie Noc Upiorów: ostatni próg', d: 'ciemny dym, który się rozpada, i płynące runy' },
  mistrz: { n: 'Płaszcz Mistrza Areny', src: 'awans do ligi Diament III na arenie', d: 'złoty płaszcz z granatowym wzorem' },
  zloty: { n: 'Złoty Płaszcz', src: `Kuźnia: ${GOLD_SKIN_FORGE}. poziom`, d: 'złoty płaszcz z przesuwającym się blaskiem' },
  krolewski: { n: 'Płaszcz Królewski', src: LOOK_SHOP_SRC, d: 'karmazynowy aksamit w złote lilie, gronostaj i złote obszycie', gems: 600 },
  gwiezdny: { n: 'Gwiezdny Płaszcz', src: LOOK_SHOP_SRC, d: 'nocne niebo z migoczącymi gwiazdami', gems: 700 },
  lodowy: { n: 'Lodowy Płaszcz', src: LOOK_SHOP_SRC, d: 'lód ze śnieżynkami, sople i błyski szronu', gems: 600 },
  zorza: { n: 'Płaszcz Zorzy', src: LOOK_SHOP_SRC, d: 'pasy zorzy przesuwające się po materiale', gems: 700 },
  mrozny: { n: 'Płaszcz Mroźnego Szczytu', src: 'Przepustka Kowala, sezon Szron Gór: 30. poziom złotej ścieżki', d: 'granat nocnych gór, białe futro i padający śnieg' },
  burza: { n: 'Płaszcz Burzy', src: 'Przepustka Kowala, sezon Burza Przełęczy: 30. poziom złotej ścieżki', d: 'grafit burzowego nieba, żółta błyskawica i deszcz' },
  obleznik: { n: 'Płaszcz Oblężnika', src: 'wydarzenie Oblężenie Wieży: ostatni próg', d: 'herbowy błękit, kamienne blanki u dołu, złoty brzeg' },
  wiosna: { n: 'Płaszcz Wiosny', src: 'Przepustka Kowala, sezon Wiosenne Przebudzenie: 30. poziom złotej ścieżki', d: 'świeża zieleń, kwiaty pierwiosnka i spadające płatki' },
  wianki: { n: 'Płaszcz z Wianków', src: 'wydarzenie Święto Wiosny: ostatni próg', d: 'jasny len i girlanda kwiatów' },
  turniejowy: { n: 'Płaszcz Turniejowy', src: 'Przepustka Kowala, sezon Rycerski Turniej: 30. poziom złotej ścieżki', d: 'czerwono-biała szachownica i złoty brzeg' },
  skrzydlaty: { n: 'Płaszcz Smoczego Skrzydła', src: 'Przepustka Kowala, sezon Smocze Ognie: 30. poziom złotej ścieżki', d: 'błona smoczego skrzydła z kośćmi, żarzący się brzeg i iskry' },
  kupalny: { n: 'Płaszcz Nocy Kupały', src: 'Przepustka Kowala, sezon Noc Kupały: 30. poziom złotej ścieżki', d: 'granat letniej nocy, liść paproci i świetliki' },
  kowalski: { n: 'Płaszcz Kuźni', src: 'Przepustka Kowala, sezon Żar Kuźni: 30. poziom złotej ścieżki', d: 'skóra kowala, żelazne okucia z rozżarzonymi nitami i iskry' },
  pylowy: { n: 'Płaszcz Gwiezdnego Pyłu', src: 'Przepustka Kowala, sezon Gwiezdny Pył: 30. poziom złotej ścieżki', d: 'fiolet mgławicy i migoczący złoty pył' },
  meteorowy: { n: 'Płaszcz Meteorów', src: 'wydarzenie Gwiezdny Deszcz: ostatni próg', d: 'nocny granat i spadające po skosie meteory' },
  jesienny: { n: 'Płaszcz Złotej Jesieni', src: 'Przepustka Kowala, sezon Złota Jesień: 30. poziom złotej ścieżki', d: 'rdzawy płaszcz z liśćmi klonu i spadające liście' },
  cienisty: { n: 'Płaszcz Cienia Krypt', src: 'Przepustka Kowala, sezon Cień Krypt: 30. poziom złotej ścieżki', d: 'grafit, zardzewiały łańcuch i zielone ogniki' },
  zniwiarski: { n: 'Płaszcz Żniwiarza', src: 'wydarzenie Złote Żniwa: ostatni próg', d: 'słomiany splot z czerwoną wstążką i lecące plewy' },
  zaduszny: { n: 'Płaszcz Zaduszek', src: 'Przepustka Kowala, sezon Mgły Zaduszek: 30. poziom złotej ścieżki', d: 'łupkowa szarość, przez którą płyną pasma mgły' },
  sniezny: { n: 'Płaszcz Pierwszego Śniegu', src: 'Przepustka Kowala, sezon Pierwszy Śnieg: 30. poziom złotej ścieżki', d: 'bordowa wełna z płatkami śniegu jak na swetrze i padający śnieg' },
  przesilenia: { n: 'Płaszcz Przesilenia', src: 'Przepustka Kowala, sezon Zimowe Przesilenie: 30. poziom złotej ścieżki', d: 'u góry noc z gwiazdami, u dołu świt i wschodzące słońce' },
  jarmarczny: { n: 'Płaszcz Jarmarczny', src: 'wydarzenie Zimowy Jarmark: ostatni próg', d: 'ciemna zieleń ze złotymi gwiazdkami i girlandą migających lampek' },
  smokobojca: { n: 'Płaszcz Smokobójcy', src: 'wydarzenie Smocze Polowanie: ostatni próg', d: 'czerwień smoczych łusek, złoty brzeg i iskry' },
};
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];

/**
 * Ramka awatara: dwa kolory obramowania (gradient) i opcjonalna poświata. Animowana ramka (`anim`) to arkusz klatek
 * pixel artu (src/art/frames-data.ts) z ozdobami poza obrysem; `gems` — cena w sklepie (taką ramkę ma się tylko z zakupu).
 */
export interface FrameDef { n: string; src: string; c1: string; c2: string; glow?: string; anim?: { n: number; ms: number }; gems?: number }
export const FRAMES: Record<FrameId, FrameDef> = {
  prosta: { n: 'Prosta', src: 'na start', c1: '#6a5a4a', c2: '#3a2e24' },
  przepustka: { n: 'Proporzec', src: 'Przepustka Kowala, jednorazowo: 10. poziom złotej ścieżki', c1: '#f07a5a', c2: '#8e2420' },
  braz: { n: 'Brązowa', src: 'pierwszy awans w lidze areny', c1: '#e0a070', c2: '#7a4a24' },
  srebro: { n: 'Srebrna', src: 'awans do ligi Srebro', c1: '#f0f4f8', c2: '#8a96a4' },
  zloto: { n: 'Złota', src: 'awans do ligi Złoto', c1: '#fff1b8', c2: '#c8922a', glow: '#f2c94c' },
  platyna: { n: 'Platynowa', src: 'awans do ligi Platyna', c1: '#d8fff6', c2: '#4aa894', glow: '#8fe0d0' },
  diament: { n: 'Diamentowa', src: 'awans do ligi Diament', c1: '#e0f0ff', c2: '#7a5ae0', glow: '#a98bff' },
  iskra: { n: 'Iskry', src: 'wydarzenie Festiwal Kuźni: ostatni próg', c1: '#ffd060', c2: '#c8381a', glow: '#ff7a1a' },
  szron: { n: 'Szron', src: 'wydarzenie Wielkie Łowy: ostatni próg', c1: '#f0faff', c2: '#5a9ac8', glow: '#9ae0ff' },
  widmo: { n: 'Widmo', src: 'wydarzenie Noc Upiorów: ostatni próg', c1: '#e0d8ff', c2: '#5a4a9a', glow: '#9a8ae0' },
  puchar: { n: 'Pucharowa', src: 'sezon wojen: klan w pierwszej trójce', c1: '#fff1b8', c2: '#8a5a32', glow: '#f2c14e' },
  plomienna: { n: 'Płomienna', src: LOOK_SHOP_SRC, c1: '#ff8a2a', c2: '#8a1e0e', glow: '#ff6a1a', anim: { n: 6, ms: 800 }, gems: 500 },
  runiczny: { n: 'Runiczny Krąg', src: LOOK_SHOP_SRC, c1: '#5ae0ff', c2: '#232833', glow: '#2a8aa8', anim: { n: 8, ms: 1600 }, gems: 600 },
  krolewska: { n: 'Królewska', src: LOOK_SHOP_SRC, c1: '#fff1b8', c2: '#c8922a', glow: '#f2c14e', anim: { n: 8, ms: 1600 }, gems: 700 },
  smocza: { n: 'Smocza', src: LOOK_SHOP_SRC, c1: '#3aa85a', c2: '#0e2a1a', glow: '#3aa85a', anim: { n: 8, ms: 1600 }, gems: 700 },
  burzowa: { n: 'Burzowa', src: LOOK_SHOP_SRC, c1: '#7a8ad8', c2: '#141a2e', glow: '#7ae8ff', anim: { n: 8, ms: 1200 }, gems: 600 },
  gwiezdna: { n: 'Gwiaździsta', src: LOOK_SHOP_SRC, c1: '#9aa8ff', c2: '#080a24', glow: '#9aa8ff', anim: { n: 12, ms: 1800 }, gems: 500 },
  lodowiec: { n: 'Lodowiec', src: 'Przepustka Kowala, sezon Szron Gór: 20. poziom', c1: '#d8f4ff', c2: '#3a78b0', glow: '#6ab0e0', anim: { n: 4, ms: 1600 } },
  grom: { n: 'Grom', src: 'Przepustka Kowala, sezon Burza Przełęczy: 20. poziom', c1: '#9a9488', c2: '#3a3630', glow: '#ffe04a', anim: { n: 4, ms: 1400 } },
  pierwiosnek: { n: 'Pierwiosnek', src: 'Przepustka Kowala, sezon Wiosenne Przebudzenie: 20. poziom', c1: '#9ad870', c2: '#2e5e26', glow: '#ffe45a', anim: { n: 4, ms: 1800 } },
  herbowa: { n: 'Herbowa', src: 'Przepustka Kowala, sezon Rycerski Turniej: 20. poziom', c1: '#fff1b8', c2: '#b07a1c', glow: '#f2c14e', anim: { n: 4, ms: 1000 } },
  smoczy_zar: { n: 'Smoczy Żar', src: 'Przepustka Kowala, sezon Smocze Ognie: 20. poziom', c1: '#ff8a2a', c2: '#2a1a2e', glow: '#ff6a1a', anim: { n: 4, ms: 900 } },
  kowadlo: { n: 'Kowadło', src: 'Przepustka Kowala, sezon Żar Kuźni: 20. poziom', c1: '#ff8a2a', c2: '#4a4e54', glow: '#ff8a2a', anim: { n: 4, ms: 700 } },
  konstelacja: { n: 'Konstelacja', src: 'Przepustka Kowala, sezon Gwiezdny Pył: 20. poziom', c1: '#ffd86a', c2: '#3a1e5a', glow: '#ffd86a', anim: { n: 4, ms: 1200 } },
  smuga: { n: 'Gwiezdna Smuga', src: 'wydarzenie Gwiezdny Deszcz: ostatni próg', c1: '#ffe9a8', c2: '#2a3a8a', glow: '#ff9a4a' },
  liscie: { n: 'Jesienne Liście', src: 'Przepustka Kowala, sezon Złota Jesień: 20. poziom', c1: '#f0b830', c2: '#6a4428', glow: '#e07a24', anim: { n: 4, ms: 900 } },
  kosciana: { n: 'Kościana', src: 'Przepustka Kowala, sezon Cień Krypt: 20. poziom', c1: '#e8e0c8', c2: '#2a241c', glow: '#6aff8a', anim: { n: 4, ms: 1100 } },
  klosowa: { n: 'Kłosowa', src: 'wydarzenie Złote Żniwa: ostatni próg', c1: '#ffe08a', c2: '#8a5a1e', glow: '#ffc040' },
  znicze: { n: 'Znicze', src: 'Przepustka Kowala, sezon Mgły Zaduszek: 20. poziom', c1: '#ffc050', c2: '#43444f', glow: '#e05a1a', anim: { n: 4, ms: 700 } },
  zasniezona: { n: 'Zaśnieżona', src: 'Przepustka Kowala, sezon Pierwszy Śnieg: 20. poziom', c1: '#f4f8ff', c2: '#7a5434', glow: '#bfe4ff', anim: { n: 4, ms: 900 } },
  najdluzsza_noc: { n: 'Najdłuższa Noc', src: 'Przepustka Kowala, sezon Zimowe Przesilenie: 20. poziom', c1: '#3af0a0', c2: '#1a2450', glow: '#8a6aff', anim: { n: 4, ms: 800 } },
  piernikowa: { n: 'Piernikowa', src: 'wydarzenie Zimowy Jarmark: ostatni próg', c1: '#f0d0a0', c2: '#8a4a24', glow: '#ff6a5a' },
  kwiat_paproci: { n: 'Kwiat Paproci', src: 'Przepustka Kowala, sezon Noc Kupały: 20. poziom', c1: '#8ad86a', c2: '#2e5e26', glow: '#ff5aa0', anim: { n: 4, ms: 1400 } },
  wianek: { n: 'Wianek', src: 'wydarzenie Święto Wiosny: ostatni próg', c1: '#ffb0c8', c2: '#3a8a3a', glow: '#ffd84a' },
  blanki: { n: 'Blanki', src: 'wydarzenie Oblężenie Wieży: ostatni próg', c1: '#d8d0c0', c2: '#2e4a84', glow: '#9ab8ff' },
  smocze_oko: { n: 'Smocze Oko', src: 'wydarzenie Smocze Polowanie: ostatni próg', c1: '#f0d050', c2: '#1c5a30', glow: '#c8f070' },
};
export const FRAME_IDS = Object.keys(FRAMES) as FrameId[];

/** Styl nicku: animowany kolor imienia (klasa CSS `n-<id>`), widoczny dla innych graczy. */
export type NickId = 'zwykly' | 'zloty' | 'zar' | 'szron' | 'zorza' | 'runiczny' | 'krolewski';
export interface NickDef { n: string; src: string; d: string; gems?: number }
export const NICKS: Record<NickId, NickDef> = {
  zwykly: { n: 'Zwykły', src: 'na start', d: 'zwykłe litery' },
  zloty: { n: 'Złoty Połysk', src: LOOK_SHOP_SRC, d: 'złote litery z przesuwającym się błyskiem', gems: 300 },
  zar: { n: 'Żar', src: LOOK_SHOP_SRC, d: 'ogniste litery, które migoczą', gems: 350 },
  szron: { n: 'Szron', src: LOOK_SHOP_SRC, d: 'lodowe litery z pulsującą poświatą', gems: 350 },
  zorza: { n: 'Zorza', src: LOOK_SHOP_SRC, d: 'litery mieniące się kolorami zorzy', gems: 400 },
  runiczny: { n: 'Runiczny', src: LOOK_SHOP_SRC, d: 'litery jak z kamienia, przez które przechodzi błysk run', gems: 350 },
  krolewski: { n: 'Królewski', src: LOOK_SHOP_SRC, d: 'złote litery z koroną przed nickiem', gems: 400 },
};
export const NICK_IDS = Object.keys(NICKS) as NickId[];

/** Towar zakładki Wygląd (peleryna, ramka, styl nicku): klucz zakupu (lista kupionych na serwerze, `shop.once`), rodzaj, id i cena. */
export interface LookWare { key: string; kind: 'cape' | 'frame' | 'nick'; id: SkinId | FrameId | NickId; gems: number }
export const lookKey = (kind: LookWare['kind'], id: string) => `${kind === 'cape' ? 'peleryna' : kind === 'frame' ? 'ramka' : 'nick'}:${id}`;
export const LOOK_SHOP: LookWare[] = [
  ...SKIN_IDS.filter(id => SKINS[id].gems).map(id => ({ key: lookKey('cape', id), kind: 'cape' as const, id, gems: SKINS[id].gems! })),
  ...FRAME_IDS.filter(id => FRAMES[id].gems).map(id => ({ key: lookKey('frame', id), kind: 'frame' as const, id, gems: FRAMES[id].gems! })),
  ...NICK_IDS.filter(id => NICKS[id].gems).map(id => ({ key: lookKey('nick', id), kind: 'nick' as const, id, gems: NICKS[id].gems! })),
];
export const lookWare = (key: string): LookWare | undefined => LOOK_SHOP.find(w => w.key === key);

/** Ramka za ligę areny (indeks ligi → ramka; Diament III–I mają jedną). */
export const LEAGUE_FRAMES: FrameId[] = ['braz', 'srebro', 'zloto', 'platyna', 'diament', 'diament', 'diament'];
/** Od tej ligi Płaszcz Mistrza Areny. */
export const MASTER_SKIN_TIER = 4;
