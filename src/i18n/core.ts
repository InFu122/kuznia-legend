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
const misses = new Set<string>();
let track = false;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PH = /\{(\d+)\}/g;
const HAS_LETTER = /\p{L}{2}/u;

function push(m: Map<string, Pat[]>, k: string, p: Pat): void {
  const a = m.get(k);
  if (a) a.push(p); else m.set(k, [p]);
}

/** Ustawia język i słownik (dla polskiego bez słownika). Wołane raz przy starcie gry. */
export function setLang(l: Lang, dict?: Dict): void {
  lang = l;
  cache.clear(); head.clear(); tail.clear(); rest = []; misses.clear();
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
      if (m) return p.out.replace(PH, (_, n: string) => part(m[Number(n) + 1], depth + 1));
    }
  }
  return null;
}

/** Zmienna wewnątrz klucza: tłumaczy się, jeśli jest w słowniku, inaczej zostaje (liczby, imiona). */
function part(x: string, depth: number): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(x)!;
  if (!HAS_LETTER.test(m[2])) return x;
  const r = lookup(m[2], depth);
  return r === null ? x : m[1] + r + m[3];
}

const SEPS = [' · ', '\n'];

/** Tłumaczy gotowy (polski) tekst do wyświetlenia. Bez słownika zwraca tekst bez zmian. */
export function tr(s: string): string {
  if (!exact || !s) return s;
  const c = cache.get(s);
  if (c !== undefined) return c;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  let out = s;
  if (HAS_LETTER.test(m[2])) {
    let r = lookup(m[2]);
    if (r === null) {
      // Teksty sklejane z kawałków („Moc: 12K · Fala 5”): każdy kawałek osobno.
      for (const sep of SEPS) {
        if (!m[2].includes(sep)) continue;
        const bits = m[2].split(sep);
        const t = bits.map(b => part(b, 0));
        if (t.some((x, i) => x !== bits[i])) { r = t.join(sep); break; }
      }
    }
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
