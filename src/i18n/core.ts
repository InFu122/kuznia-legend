// Tłumaczenia: polski tekst w kodzie jest kluczem, słownik języka podaje jego odpowiednik.
// Silnik i serwer nie znają słownika (zawsze po polsku). Gra wczytuje słownik przy starcie, gdy język nie jest polski,
// a tłumaczenie dzieje się przy wyświetlaniu (src/i18n/vnode.ts), więc polskie nazwy dalej służą w kodzie za identyfikatory.
//
// Klucze ze zmiennymi: „Fala {0}” pasuje do „Fala 12”; zmienne tłumaczą się osobno („Moc: {0}” → „Power: {0}”).
// Odmiana po liczbie: klucz „przedmiot|przedmioty|przedmiotów” → „item|items” (zob. plural()).

export type Lang = 'pl' | 'en';
export const LANGS: Lang[] = ['pl', 'en'];

let lang: Lang = 'pl';
export const getLang = (): Lang => lang;
export const isPl = (): boolean => lang === 'pl';
/** Format liczb i dat dla Intl / toLocaleString. */
export const locale = (): string => (lang === 'en' ? 'en-US' : 'pl-PL');

export type Dict = Record<string, string>;

interface Pat { re: RegExp; out: string; lit: number }

let exact: Map<string, string> | null = null;
const head = new Map<string, Pat[]>();
const tail = new Map<string, Pat[]>();
let rest: Pat[] = [];
const cache = new Map<string, string>();
/** Imiona graczy i nazwy klanów (z odpowiedzi serwera i czatu): jako zmienne w komunikatach („{0} dołącza do klanu.”) się nie
 * tłumaczą, nawet gdy brzmią jak słowo ze słownika. Same imiona na ekranie chroni translate={false} przy elemencie. */
const names = new Set<string>();
const misses = new Set<string>();
let track = false;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PH = /\{(\d+)\}/g;
const HAS_LETTER = /\p{L}/u;

function push(m: Map<string, Pat[]>, k: string, p: Pat): void {
  const a = m.get(k);
  if (a) a.push(p); else m.set(k, [p]);
}

/** Ustawia język i słownik (dla polskiego bez słownika). Wołane raz przy starcie gry. */
export function setLang(l: Lang, dict?: Dict): void {
  lang = l;
  cache.clear(); head.clear(); tail.clear(); rest = []; misses.clear(); names.clear();
  if (l === 'pl' || !dict) { exact = null; return; }
  exact = new Map();
  for (const [k, v] of Object.entries(dict)) {
    if (!v) continue;
    if (!/\{\d+\}/.test(k)) { exact.set(k, v); continue; }
    const parts = k.split(PH);
    // parts: tekst, nr, tekst, nr, ..., tekst. Zmienne stojące tuż obok siebie („{3}{4}”) to jedna grupa —
    // inaczej nie da się ich rozdzielić; w tłumaczeniu pierwsza dostaje całość, kolejne nic.
    let src = '^';
    let lit = 0;
    const group = new Map<number, number>();
    let g = 0;
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) { src += esc(parts[i]); lit += parts[i].length; continue; }
      const n = Number(parts[i]);
      if (i > 1 && parts[i - 1] === '') { group.set(n, -1); continue; }
      group.set(n, g++);
      src += '([\\s\\S]*?)';
    }
    const out = v.replace(PH, (_, n: string) => { const x = group.get(Number(n)); return x === undefined || x < 0 ? '' : `{${x}}`; });
    const p: Pat = { re: new RegExp(src + '$', 'u'), out, lit };
    const pre = parts[0], suf = parts[parts.length - 1];
    if (pre.length >= 3) push(head, pre.slice(0, 3), p);
    else if (suf.length >= 3) push(tail, suf.slice(-3), p);
    else rest.push(p);
  }
  const byLit = (a: Pat, b: Pat) => b.lit - a.lit;
  for (const a of head.values()) a.sort(byLit);
  for (const a of tail.values()) a.sort(byLit);
  rest.sort(byLit);
}

/** Zapamiętuje imiona graczy i nazwy klanów (tylko te, które pokrywają się ze słownikiem, mają znaczenie). */
export function addNames(list: Iterable<string | undefined | null>): void {
  if (!exact) return;
  for (const n of list) {
    const v = n?.trim();
    if (v && !names.has(v) && (exact.has(v) || /\s/.test(v))) { names.add(v); cache.clear(); }
  }
}

/** Imiona z odpowiedzi serwera: pola z imieniem gracza lub nazwą klanu (np. members[].name, top[].n, log[].a). */
export function collectNames(data: unknown): void {
  if (!exact) return;
  const out: string[] = [];
  const walk = (x: unknown, depth: number) => {
    if (depth > 6 || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) walk(y, depth + 1); return; }
    const o = x as Record<string, unknown>;
    const str = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : null);
    for (const k of ['name', 'who', 'a', 'annBy', 'by', 'smith', 'leader']) { const v = str(k); if (v) out.push(v); }
    if (typeof o.d === 'string') out.push(o.d);
    const person = ['me', 'uid', 'pts', 'ghost', 'atk', 'online', 'role', 'tag'].some(k => k in o) && !('hp' in o) && !('pal' in o);
    if (person && str('n')) out.push(str('n')!);
    if (Array.isArray(o.owners)) for (const v of o.owners) if (typeof v === 'string') out.push(v);
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  walk(data, 0);
  addNames(out);
}

/** Zbieranie nieprzetłumaczonych tekstów (narzędzie do sprawdzania tłumaczeń). */
export function trackMisses(on: boolean): Set<string> { track = on; return misses; }

function lookup(core: string, depth = 0): string | null {
  const e = exact!.get(core);
  if (e !== undefined) return e;
  if (depth > 3) return null;
  const cands = [head.get(core.slice(0, 3)), tail.get(core.slice(-3)), rest];
  for (const list of cands) {
    if (!list) continue;
    for (const p of list) {
      const m = p.re.exec(core);
      if (!m) continue;
      const r = p.out.replace(PH, (_, n: string) => part(m[Number(n) + 1], depth + 1));
      // Ogólny wzorzec, który niczego nie przetłumaczył („{0}.” na „Pn · Dzień kucia.”): szukaj dalej.
      if (r !== core || p.lit > 3) return r;
    }
  }
  return depth < 3 ? seps(core, depth) : null;
}

const SEPS = [' · ', '\n'];

/** Teksty sklejane z kawałków („Moc: 12K · Fala 5”): każdy kawałek osobno. */
function seps(core: string, depth: number): string | null {
  for (const sep of SEPS) {
    if (!core.includes(sep)) continue;
    const bits = core.split(sep);
    const t = bits.map(b => part(b, depth + 1));
    if (t.some((x, i) => x !== bits[i])) return t.join(sep);
  }
  return null;
}

/** Zmienna wewnątrz klucza: tłumaczy się, jeśli jest w słowniku, inaczej zostaje (liczby, imiona). */
function part(x: string, depth: number): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(x)!;
  if (!HAS_LETTER.test(m[2]) || names.has(m[2])) return x;
  const r = lookup(m[2], depth);
  return r === null ? x : m[1] + r + m[3];
}

/** Tłumaczy gotowy (polski) tekst do wyświetlenia. Bez słownika zwraca tekst bez zmian. */
export function tr(s: string): string {
  if (!exact || !s) return s;
  const c = cache.get(s);
  if (c !== undefined) return c;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  let out = s;
  if (HAS_LETTER.test(m[2])) {
    const r = lookup(m[2]);
    if (r !== null) out = m[1] + r + m[3];
    if (track && (r === null || (out === s && !exact.has(m[2])))) misses.add(m[2]);
  }
  if (cache.size > 20000) cache.clear();
  cache.set(s, out);
  return out;
}

/** Odmiana po liczbie. Po polsku: 1 → one, 2–4 (bez 12–14) → few, reszta → many. W słowniku: „one|few|many” → „one|other”. */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(Math.round(n));
  if (exact) {
    const v = exact.get(`${one}|${few}|${many}`);
    if (v !== undefined) { const [o, x] = v.split('|'); return a === 1 ? o : (x ?? o); }
  }
  const m10 = a % 10, m100 = a % 100;
  return a === 1 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
}

/** Przecinek dziesiętny po polsku, kropka po angielsku. */
export const dec = (s: string): string => (lang === 'pl' ? s.replace('.', ',') : s);

/** Liczebnik porządkowy: po polsku „4.”, po angielsku „4th”. */
export function ord(n: number): string {
  if (lang === 'pl') return `${n}.`;
  const t = n % 100, u = n % 10;
  return n + (t >= 11 && t <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
}
