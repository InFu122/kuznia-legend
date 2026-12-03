// Lista kluczy bez tłumaczenia (według pliku źródłowego). Uruchom: npx tsx tools/i18n-missing.ts [lang]
import { extract } from './i18n-extract';
import en from '../src/i18n/en';
import { IGNORE } from '../src/i18n/ignore';

const dicts: Record<string, Record<string, string>> = { en };
const lang = process.argv[2] ?? 'en';
const d = dicts[lang];
const keys = extract();
const byFile = new Map<string, string[]>();
for (const k of keys.values()) {
  if (k.k in d || IGNORE.has(k.k)) continue;
  const f = [...k.files][0];
  if (!byFile.has(f)) byFile.set(f, []);
  byFile.get(f)!.push(k.k);
}
let n = 0;
for (const [f, ks] of byFile) { console.log('//', f); for (const k of ks) { console.log(JSON.stringify(k)); n++; } }
console.log(`brak: ${n} z ${keys.size}`);
