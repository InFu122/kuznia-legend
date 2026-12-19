// Typy stanu gry. Silnik nie używa DOM ani zegara przeglądarki, więc da się go
// później uruchomić także na serwerze (Nakama, środowisko TypeScript).
import type { ClanEmb, ClanShopId } from '../data/clan';
import type { StoneShopId } from '../data/companions';
import type { AdKind, BuffId, GemItemId } from '../data/shop';
import type { AchId } from '../data/achievements';
import type { FrameId, NickId, SkinId } from '../data/cosmetics';
import type { FeatureId } from '../data/unlocks';
import type { OfferId } from '../data/offers';

export type SlotId = 'bron' | 'helm' | 'zbroja' | 'rekawice' | 'buty' | 'pas' | 'pierscien' | 'amulet';
export type ElemKey = 'zar' | 'szron' | 'burz' | 'jad' | 'cien' | 'jasn';
export type FoeType = 'Bestie' | 'Nieumarli' | 'Demony' | 'Smoki';
export type SubId = 'crit' | 'critd' | 'spd' | 'ls' | 'dodge' | 'regen' | 'boss';
export type Gender = 'm' | 'f' | 'p';
/** Badanie w kolejce Akademii: opłacone przy dodaniu (anulowanie zwraca Księgi i złoto). */
export interface TechQueued { id: TechId; books: number; gold: number; ms: number }

export type TechId =
  | 'k_hart' | 'k_miech' | 'k_auto' | 'k_oszcz' | 'k_tanie'
  | 'w_ostrze' | 'w_pancerz' | 'w_precyzja' | 'w_pogromca'
  | 'e_kupiec' | 'e_gornik' | 'e_noc' | 'e_poszuk'
  | 't_hodowca' | 't_wylegarnia' | 't_wiez' | 't_stajnia'
  | 'k_runy' | 'w_otchlan' | 'e_klucz' | 'e_zyla' | 't_gniazdo'
  | 'm_kucie' | 'm_walka' | 'm_ekonomia' | 'm_towarzysze';
export type DungId = 'skarbiec' | 'sztolnia' | 'wieza' | 'leza' | 'oltarze' | 'kopalnia' | 'labirynt' | 'zbrojownia' | 'krypta' | 'sezon';
export type SetId = 'lowca' | 'straz' | 'wicher' | 'nekro' | 'smok' | 'gwiazda';
export type SkillId = 'deszcz' | 'tarcza' | 'okrzyk' | 'eliksir' | 'kula' | 'nova' | 'jad' | 'krwawe' | 'burza' | 'skora' | 'oddech' | 'meteor'
  | 'siec' | 'ciecie' | 'znak';
export type PetId = 'wilczek' | 'kruk' | 'zolw' | 'salamandra' | 'sowa' | 'gryfiatko' | 'wilkor' | 'skarabeusz' | 'feniks' | 'smoczek';
export type MountId = 'kon' | 'dzik' | 'wilk' | 'ogar' | 'niedzwiedz' | 'jaszczur' | 'jednorozec' | 'gryf' | 'smok' | 'wywerna';
export type LabDoorKind = 'walka' | 'elita' | 'skarb' | 'zrodlo' | 'oltarz';
export type KryptaRuleId = 'zywioly' | 'szybkosc' | 'krew' | 'giganci';
export type MissionKind =
  | 'smelt' | 'jump' | 'refine' | 'mix' | 'bossTry' | 'stage' | 'boss' | 'dung' | 'dungEv' | 'dungMix' | 'arena' | 'arenaWin'
  | 'donate' | 'cboss' | 'dragon' | 'war' | 'join' | 'clanPts' | 'rune' | 'scroll' | 'pet' | 'saddle' | 'research' | 'evpts';
/**
 * Zadanie. `part` — część gry, `pts` — punkty aktywności, `fill` — zastępuje część gry jeszcze zamkniętą (miejsce na „Nowość”),
 * `nw` — zadanie „Nowość”, `base` — punkty wydarzenia na starcie (zadanie liczone z różnicy), `ids` — lochy już zaliczone.
 */
export interface Mission {
  kind: MissionKind; goal: number; n: number; claimed: boolean;
  part?: string; pts?: number; fill?: string; nw?: boolean; base?: number; ids?: string[];
}
export type SfxKind = 'smelt' | 'jump' | 'hit' | 'crit' | 'hurt' | 'dodge' | 'block' | 'kill' | 'skill' | 'boss' | 'win' | 'lose' | 'levelup' | 'claim' | 'rare' | 'alert';

/** Nagroda do przyznania i pokazania w podsumowaniu. */
export interface Reward {
  gold?: number;
  books?: number;
  ores?: Partial<Record<number, number>>;
  els?: Partial<Record<ElemKey, number>>;
  uniq?: Partial<Record<SetId, number>>;
  scrolls?: number;
  eggs?: Partial<Record<number, number>>;   // jaja według rzadkości
  saddles?: number;
  stones?: number;
  seals?: number;
  coins?: number;                           // Monety klanowe
  gems?: number;                            // Klejnoty (z serwerem — tylko przez portfel serwera)
  skins?: SkinId[];                         // peleryny do odblokowania (pole jak dawne stroje)
  frames?: FrameId[];                       // ramki awatara do odblokowania
}

export interface LabDoorOpt { kind: LabDoorKind; bless?: number }

export interface DungRun {
  id: DungId;
  floor: number;
  loot: Reward;        // zebrane w trakcie (przyznawane na końcu)
  tier: number;        // Sztolnia: indeks rudy
  timeLeft: number;    // Skarbiec: pozostały czas w ms
  kills: number;
  el: ElemKey | null;  // Ołtarze: żywioł dnia
  bossLand: number;    // Leża Bossów
  bless: { dmg: number; hp: number; ls: number };  // Labirynt: błogosławieństwa biegu
  doors: LabDoorOpt[] | null;                       // Labirynt: drzwi do wyboru
  elite: boolean;                                   // Labirynt: trwa walka z elitą
  items: Item[];                                    // Zbrojownia: zdobyte przedmioty
  rule: KryptaRuleId | null;                        // Krypta: zasada tygodnia
  ghost?: string;                                   // Zbrojownia: duch, który strzeże skrzyni
  evp?: number;                                     // loch sezonowy: zdobyte punkty wydarzenia
}

export interface Sub { id: SubId; v: number }

/** Cecha przebudzenia: dodatkowa statystyka (★) — `s` jak w statystykach dodatkowych, `v` z tabeli AW_V. */
export interface Awakening { s: 'crit' | 'critd' | 'spd' | 'ls' | 'dodge' | 'regen'; v: number }

export interface Item {
  id: number;
  slot: SlotId;
  kind: string;
  g: Gender;
  ore: number;          // indeks rudy, z której powstał
  r: number;            // rzadkość 0–6
  lvl: number;          // poziom przedmiotu
  subs: Sub[];
  el: ElemKey | null;   // domieszka żywiołu
  jump: number;         // o ile rzadkości przeskoczył ponad minimum rudy
  flvl: number;         // poziom kuźni w chwili wytopu (0 = nieznany, np. przedmiot dawnego kowala)
  forced: '' | 'tut' | 'pity' | 'set';
  jv?: number;          // wersja zasad przeskoku (brak = 1, przedmioty sprzed października 2026)
  q?: number;           // jakość 1–5 (I–V; brak = I, przedmioty sprzed jakości — wersja zasad 7)
  smith: string;        // Piętno Kowala
  land: string;         // kraina wykucia
  fame: number;         // Sława Czynów
  kills: Partial<Record<FoeType, number>>;
  bosses: number;
  ls: number;           // osiągnięty próg legendy 0–3
  aw: Awakening | null;
  /** Ile razy gracz wybrał/zmienił cechę przebudzenia (0 — pierwszy wybór jeszcze darmowy). */
  awc?: number;
  owners: string[];
  obieg: boolean;       // przedmiot dawnego kowala (Zbrojownia; dawniej też Wielki Obieg)
  ts?: 1;               // samouczek: miejsce wybrane spośród pustych (serwer przyjmuje każde miejsce do B.TUT_SLOT_FLVL)
  set: SetId | null;    // ruda unikalna, z której wykuto przedmiot (od wersji 7 — pewna jakość IV–V; wcześniej pewny przeskok)
  sx?: number;          // numer wytopu z ziarnem serwera (serwer może odtworzyć losowanie)
  sig?: string;         // podpis serwera (przedmiot dawnego kowala ze Zbrojowni)
  npc?: boolean;        // wykuł go kowal-widmo (przedmiot Zbrojowni od serwera)
}


export interface Companion { lvl: number; stars: number }

/** Liczniki, od których liczą się punkty Przepustki Kowala w danym dniu. */
export interface PassBase { sm: number; k: number; b: number; keys: number; tw: number }
/** Przepustka Kowala: sezon, punkty sprzed dzisiaj (`xp`) i z dzisiaj (`dxp`), złota ścieżka, odebrane poziomy. */
export interface PassTrack { season: number; xp: number; d: string; base: PassBase; dxp: number; prem: boolean; cf: number; cp: number }
/** Wydarzenie: numer, punkty sprzed dzisiaj i z lochu (`pts`), z dzisiejszej gry (`dpts`), odebrane progi, rekord lochu sezonowego. */
export interface EventTrack { ev: number; pts: number; d: string; base: PassBase; dpts: number; got: number; best: number }

export interface GameState {
  v: number;
  name: string;
  gold: number;
  ores: number[];
  els: Partial<Record<ElemKey, number>>;
  forge: { lvl: number; up: number; left: number };
  pity: number;
  eq: Partial<Record<SlotId, Item>>;
  pending: Item | null;
  cur: { land: number; stage: number; wave: number };
  maxLand: number;
  frontStage: number;
  holdBack?: number;                                  // kraina, do której bohater wróci sam po wycofaniu (przetrwa restart gry)
  cleared: boolean[];
  bestG: number;
  auto: boolean;
  autoStop: number;                                    // auto-wytop zatrzymuje się na tej rzadkości (albo wyższej)
  oreSel: number;
  elSel: ElemKey | null;
  autoEl: ElemKey | null;                              // domieszka używana przez auto-wytop (osobno od ręcznego wytopu)
  smith: { fame: number; sent: { n: string; r: number }[]; log: { t: string; m: string; k?: 'sent'; n?: number }[]; v?: number }; // v: 1 — Sława za dawniej odebrane progi osiągnięć już doliczona
  dungeons: Record<DungId, { day: string; keys: number; best: number }>;
  books: number;                              // Księgi Wiedzy
  uniq: Partial<Record<SetId, number>>;       // rudy unikalne
  uniqSel: SetId | null;
  /** Badania: poziomy, trwające badanie i kolejka (opłacona przy dodaniu: Księgi, złoto i czas badania). */
  tech: { lv: Partial<Record<TechId, number>>; cur: { id: TechId; left: number; total: number } | null; q: TechQueued[] };
  scrolls: number;                                     // Zwoje zaklęć
  /** Jednorazowe prezenty po aktualizacji, które gracz już dostał (np. Zwoje po przeróbce umiejętności). */
  gifts: string[];
  skills: { lv: Partial<Record<SkillId, number>>; cards: Partial<Record<SkillId, number>>; eq: (SkillId | null)[] };
  eggs: number[];                                      // jaja według rzadkości 0–4
  hatch: { r: number; left: number; total: number } | null;
  pets: Partial<Record<PetId, Companion>>;
  petSel: PetId | null;
  saddles: number;                                     // Siodła
  mounts: Partial<Record<MountId, Companion>>;
  mountSel: MountId | null;
  stones: number;                                      // Kamienie
  /** Kramik za Kamienie: towar → dzień albo tydzień ostatniego zakupu (raz na okres). */
  stoneShop: Partial<Record<StoneShopId, string>>;
  seals: number;                                       // Pieczęcie Legendy
  found: Item[];                                       // znaleziska ze Zbrojowni czekające na decyzję
  /**
   * Zadania. `v: 2` — zadania z punktami aktywności (grudzień 2026; starsze zapisy przechodzą w `ensureMissions`).
   * `pts`/`wpts` — punkty dnia i tygodnia, `box`/`wbox` — otwarte skrzynie paska (bity), `rr` — dzień użytej wymiany,
   * `intro` — funkcje, które już dostały zadanie „Nowość”, `joined` — zadanie „Dołącz do klanu” już było,
   * `hint` — ile zadań z części gry gracz odebrał (podpis o funkcji przy pierwszych). `chest`/`wchest` — dawne skrzynie za komplet.
   */
  missions: {
    day: string; daily: Mission[]; chest: boolean; week: string; weekly: Mission[]; wchest?: boolean;
    v?: number; pts?: number; wpts?: number; box?: number; wbox?: number; rr?: string; intro?: string[]; joined?: boolean;
    hint?: Record<string, number>;
  };
  login: { last: string; idx: number };                // kalendarz logowania: ostatni odbiór, następny dzień 0–6
  /** Oferty specjalne: początek (ms); `skip` — kamień milowy osiągnięty przed wprowadzeniem ofert. Kupione: `shop.once`. */
  offers?: Partial<Record<OfferId, { t: number; skip?: boolean }>>;
  tut: number;                                         // krok samouczka (TUTORIAL.length = ukończony)
  unl: string[];                                       // odblokowane funkcje, które gra już ogłosiła (FeatureId)
  unlNew: string[];                                    // nowe funkcje ze znaczkiem „nowe” do pierwszego otwarcia
  opts: { sound: boolean; vol: number; music: boolean; mvol: number; notify: boolean; vibe?: boolean; awake?: boolean; dim?: boolean; scroll?: boolean; track?: string | null; logSeen?: string; gAsk?: boolean; nAsk?: boolean; cAsk?: boolean; holdN?: number; rTut?: boolean };
  // vibe: wibracje przy rzadkich wytopach; awake: ekran nie gaśnie w czasie gry; dim: po minucie bez dotyku gra się przyciemnia (brak = włączone); track: wybrany utwór (brak/null = automatycznie); logSeen: wpis „Co nowego”, którego gracz nie chce już oglądać; gAsk: gra już raz poprosiła o połączenie z Google; nAsk: gra już raz przypomniała o powiadomieniach (po pierwszej krainie); rTut: samouczek Run pokazany albo ukryty
  stats: { smelted: number; jumps: number; kills: number; bosses: number; keys: number; bestR: number; leg: number; missions: number; days: number }; // keys: klucze zużyte w lochach (dzień lochów w wojnie klanów); leg: wytopy Legendarne+; missions: odebrane zadania; days: odebrane prezenty za logowanie
  sx: number;                                          // numer następnego wytopu z ziarnem serwera (nie cofa się przy resecie)
  seeds: number[];                                     // ziarna serwera dla wytopów sx, sx+1, …
  obIn: Item[];                                        // przedmioty dawnych kowali od serwera, czekające na skrzynie Zbrojowni
  obOut: Item[];                                       // nieużywane (dawny Wielki Obieg); zostaje dla zgodności zapisów
  clanLvl: number;                                     // poziom klanu (ustawia serwer przy zapisie; 0 = bez klanu)
  clanCoins: number;                                   // Monety klanowe
  clanShop: { week: string; n: Partial<Record<ClanShopId, number>> }; // zakupy w sklepie klanowym w tym tygodniu
  clanHelp: { lvl: number; n: number };                // pomoc klanu już wliczona do ulepszenia kuźni na poziom `lvl`
  clanHelpT: { tk: string; n: number };                // pomoc klanu już wliczona do badania `tk` (id:poziom)
  adUp: { forge: number; tech: string };               // przyspieszone reklamą: ulepszenie kuźni na poziom / badanie (id:poziom)
  clanGot: string[];                                   // numery odebranych nagród od serwera (żeby żadnej nie wziąć dwa razy)
  gems: number;                                        // Klejnoty (z serwerem: kopia portfela serwera)
  shop: { day: string; n: Partial<Record<GemItemId, number>>; ads: Partial<Record<AdKind, number>>; gift: string; once: string[] }; // dzienne limity sklepu (UTC)
  buffs: Partial<Record<BuffId, number>>;              // wzmocnienia z reklam: do kiedy działają (ms)
  pass: PassTrack | null;                              // Przepustka Kowala (z serwerem: kopia stanu serwera)
  event: EventTrack | null;                            // wydarzenie co 2 tygodnie (liczy gra)
  look: { skin: SkinId; frame: FrameId; nick: NickId; skins: SkinId[]; frames: FrameId[]; nicks: NickId[] }; // wygląd: wybrana peleryna (skin), ramka i styl nicku, zdobyte
  boost: { lvl: number; ms: number };                  // przyspieszenie Klejnotami już wliczone do ulepszenia kuźni na poziom `lvl`
  runes: Partial<Record<SlotId, number>>;              // poziomy run slotów (0–30)
  codex: string[];                                     // Kolekcja Kowala: odkryte modele „rodzaj|ruda”
  ach: Partial<Record<AchId, number>>;                 // osiągnięcia: odebrane progi
  legacy: { gen: number; stars: number; item: Item | null }; // Dziedzictwo: pokolenie, Gwiazdy Mistrza, Pamiątka Rodu (z serwerem — kopia serwera)
  speed: number;
  savedAt: number;
  lastSeen: number;
  nid: number;
}

export interface Enemy {
  name: string;
  count: number;
  type: FoeType;
  max: number;
  hp: number;
  atk: number;
  boss: boolean;
  int: number;          // odstęp między atakami w ms
  /** Limit trafienia umiejętności jako część zdrowia (bossowie i strażnicy, B.BOSS_SKILL_CAP). */
  cap?: number;
  /** Bohater już się odrodził w walce z tym przeciwnikiem (Feniks: raz na przeciwnika). */
  revived?: boolean;
  /** Jadowy Pocisk: pozostały czas zatrucia (ms), obrażenia na sekundę i licznik do pokazywania liczb co sekundę. */
  poisonT?: number; poisonDps?: number; poisonAcc?: number; poisonTick?: number;
}

/** Stan umiejętności i efektów w trakcie walki (nie trafia do zapisu). */
export interface Fx {
  cd: number[];        // pozostałe odnowienie każdego slotu umiejętności (ms)
  dmgT: number; dmgV: number;
  spdT: number; spdV: number;
  lsT: number; lsV: number;
  shield: number; shieldT: number;
  stunT: number;
  defT: number; defV: number;   // Kamienna Skóra: mniej otrzymywanych obrażeń (%)
  /** Gniew Burzy: dodatkowa szansa na krytyk; Znak Łowcy: wróg otrzymuje więcej obrażeń; Rzut Sieci: wróg atakuje wolniej. */
  critT?: number; critV?: number; markT?: number; markV?: number; slowT?: number; slowV?: number;
}

export interface Battle {
  mode: 'camp' | 'dung';
  enemy: Enemy | null;
  heroHp: number;
  heroMax: number;
  ht: number;
  et: number;
  pt: number;          // licznik ataku chowańca
  pause: number;
  dung: DungRun | null;
  autoT: number;
  fx: Fx;
  /** Kraina, w której bohater padł na 1. etapie (nie ma gdzie się cofnąć) — ekran walki proponuje łatwiejszą krainę. */
  stuck?: number;
  /** Ostatnia śmierć na etapie (indeks g) i ile razy z rzędu — do wykrywania ściany. */
  wall?: { g: number; n: number };
  /**
   * Ściana: bohater zbiera siły zamiast ginąć w kółko. Nie wchodzi na etap `g` (albo wrócił z krainy `back`
   * do poprzedniej) i rusza sam, gdy Moc przekroczy `pow` × HOLD_RELEASE.
   */
  hold?: { g: number; pow: number; back?: number };
  /** Kraina, której boss właśnie pokonał bohatera (samouczek: najpierw wzmocnij ekwipunek, potem znowu wyzwij). */
  bossLost?: number;
}

export interface Stats {
  dmg: number; hp: number; crit: number; critd: number; spd: number; ls: number; dodge: number; regen: number;
  boss: number; eldmg: number; slow: number; holy: number;
  abyss: number;       // premia do obrażeń wobec wrogów Otchłani (Zew Otchłani)
  aura: number;        // Boska aura: ile założonych przedmiotów Boskich (każdy daje B.DIVINE_AURA % obrażeń i zdrowia)
  petAtk: number;      // obrażenia chowańca na trafienie (wartość)
  petInt: number;      // odstęp ataków chowańca (ms), 0 = brak
  revive: number;      // Odrodzenie: raz na walkę wstaje z tylu % zdrowia (0 = brak)
  dbl: number;         // szansa (%) na podwójny cios
  power: number;
}

/** Zsumowane efekty technologii, chowańca i wierzchowca. */
export interface Mods {
  jumpRel: number; saveOre: number; forgeTime: number; forgeCost: number; autoSpeed: number;
  dmgPct: number; hpPct: number; crit: number; bossPct: number;
  goldPct: number; extraOre: number; offlineMin: number; rarePct: number;
  spd: number; ls: number; regen: number; eldmg: number;
  eggPct: number; hatchTime: number; compPct: number; compCost: number;
  runeCost: number; abyssPct: number; keys: number; bossLoot: number; eggUp: number;
  revive: number; dbl: number;   // cechy chowańców: Odrodzenie (% zdrowia) i podwójny cios (% szansy)
  dodge: number; critd: number;  // cechy wierzchowców (unik, obrażenia krytyczne)
}

/** Co wypadło z pokonanej fali — pokazywane na chwilę nad wrogiem. */
export type LootDrop =
  | { k: 'gold'; n: number }
  | { k: 'ore'; ore: number; n: number; rare: boolean }
  | { k: 'el'; el: ElemKey }
  | { k: 'book'; n: number }
  | { k: 'scroll'; n: number }
  | { k: 'uniq'; set: SetId; n: number };

export interface OfflineReport {
  /** ms — czas, za który naliczono łupy (najwyżej limit); away — cały czas nieobecności. */
  ms: number; away?: number; capped: boolean; land: number; gold: number; ores: number[]; el: number; books: number;
  fame: number; forgeUp: number; tech: TechId | null; hatched: boolean; chest: { item: Item; equipped: boolean; stop?: boolean }[]; chestCount: number;
  /** Prezent na powrót po długiej nieobecności (już dodany). */
  comeback?: Reward;
}

export type ModalData =
  | { kind: 'intro' }
  /** Koniec samouczka: nagroda i lista funkcji odblokowanych po drodze. */
  | { kind: 'tutDone' }
  /** Polecany klan (raz, po odblokowaniu klanu): dołączenie jednym dotknięciem. */
  | { kind: 'clanSuggest'; clan: { id: string; name: string; tag: string; desc: string; members: number; max: number; active: number; emb?: ClanEmb | null } }
  | { kind: 'unlocked'; ids: FeatureId[] }
  /** „Skąd wziąć złoto?”: źródła złota; `need` — ile kosztuje to, na co brakuje (kuźnia, badanie). */
  | { kind: 'gold'; need?: number; what?: 'kuznia' | 'badanie' | 'runa' | 'przekucie' | 'cecha' | 'datek' }
  | { kind: 'locked'; id: FeatureId }
  | { kind: 'boss'; land: number; gold: number; n: number; books: number; uniq: number; extra: Reward }
  | { kind: 'awaken'; item: Item }
  | { kind: 'dungChoice'; floor: number; loot: Reward }
  | { kind: 'dungEnd'; id: DungId; lost: boolean; floor: number; reward: Reward; items: number; evp?: number }
  | { kind: 'labChoice'; room: number; doors: LabDoorOpt[]; loot: Reward }
  | { kind: 'found' }
  | { kind: 'decide' }
  | { kind: 'mix'; what: 'el' | 'set' }
  | { kind: 'landinfo'; land: number }
  | { kind: 'dunginfo'; id: DungId }
  | { kind: 'feedback' }
  | { kind: 'missions'; tab?: 'daily' | 'weekly' | 'login' | 'ach' }
  | { kind: 'event' }
  | { kind: 'notifyAsk' }
  | { kind: 'look' }
  | { kind: 'ranking'; board?: 'moc' | 'wieza' | 'postep' | 'arena' | 'klany' }
  | { kind: 'arena' }
  | { kind: 'chat'; ch?: 'global' | 'clan' }
  | { kind: 'draw'; what: 'skill' | 'mount' | 'pet'; id: string; dupe: boolean; from?: number; to?: number; cards?: number; need?: number; stones?: number; books?: number;
      /** Nagroda 7. dnia kalendarza: losowanie Zwoju z epicką umiejętnością, a po odsłonięciu złoto i Klejnoty dnia. */
      gift?: { day: number; reward: Reward } }
  /** `again` — ta sama nieobecność była już podsumowana (np. nowszy zapis z serwera policzył ją od nowa). */
  | { kind: 'offline'; report: OfflineReport; again?: boolean }
  | { kind: 'item'; item: Item }
  | { kind: 'info'; k: 'forge' | 'level' | 'runes' | 'pets' | 'mounts' | 'skills' }
  | { kind: 'reset' }
  | { kind: 'shop'; tab?: 'sklep' | 'wyglad' | 'przepustka' | 'klejnoty' }
  /** Zakup kolejnego miejsca w kolejce badań za Klejnoty. */
  | { kind: 'techSlot' }
  | { kind: 'rate' }                                   // prośba o opinię w Google Play (ui/rate.ts)
  | { kind: 'lookBuy'; key: string }                   // potwierdzenie zakupu ramki albo stylu nicku i efekt zakupu
  | { kind: 'adOffer'; what: BuffId | 'gems' }
  | { kind: 'menu' }
  | { kind: 'ores' }
  | { kind: 'auto' }
  | { kind: 'music' }
  | { kind: 'compUp'; what: 'pet' | 'mount'; id: string }
  | { kind: 'skill'; id: SkillId }                    // okno umiejętności: opis, poziomy, założenie w wybrany slot
  | { kind: 'stoneBuy'; id: StoneShopId }
  | { kind: 'changelog'; all?: boolean }
  | { kind: 'google' }
  /** `top` — otwarta przez gracza (na wierzch, nad sklepem); bez — pojawia się po kamieniu milowym, w kolejce. */
  | { kind: 'offer'; id: OfferId; top?: boolean }
  /**
   * Wynik zakupu: udany (animacja), płatność w toku albo nieudany (z powodem; `paid` — pieniądze mogły zostać pobrane).
   * `pack` — pakiet Klejnotów albo oferta specjalna (`offer`); `r` — co dostał gracz z oferty.
   */
  | { kind: 'purchase'; res: 'ok' | 'pending' | 'fail'; pack: string; offer?: boolean; r?: Reward; msg?: string; paid?: boolean }

export type GameEvent =
  | { t: 'toast'; msg: string; kind?: 'good' | 'bad' }
  | { t: 'float'; side: 'hero' | 'foe'; text: string; cls: 'crit' | 'dmg' | 'hurt' | 'loot' | 'miss' | 'pet' | 'poison' | 'ctl'; force?: boolean }
  | { t: 'bump'; who: 'hero' | 'foe'; cls: 'lunge' | 'hit' }
  | { t: 'modal'; m: ModalData }
  | { t: 'drop'; ore: number; n: number; rare: boolean }
  | { t: 'loot'; drops: LootDrop[]; boss?: boolean }
  | { t: 'sfx'; k: SfxKind; r?: number }
  | { t: 'forged'; item: Item }                       // wykuty przedmiot (do wpisu na czacie klanu)
  | { t: 'first'; id: number; r: number }             // pierwszy w historii przedmiot tej rzadkości (odznaka w oknie decyzji)
  | { t: 'change' };
