// Wyciąga z kodu wszystkie polskie teksty, które gracz może zobaczyć, jako klucze słownika (src/i18n/*.ts).
// Uruchom: npx tsx tools/i18n-extract.ts [--json plik] — wypisuje liczbę kluczy; test i18n sprawdza, czy każdy ma tłumaczenie.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = join(import.meta.dirname ?? __dirname, '..');
const DIRS = ['src/ui', 'src/engine', 'src/data', 'src/save', 'src/main.tsx', 'server/src'];
const SKIP_FILES = /(\.test\.|\/i18n\/|changelog\.ts$|\/build\/|server\/src\/filter\.ts$)/;

/** Atrybuty JSX, w których nie ma tekstu dla gracza. */
const NO_ATTR = new Set(['class', 'className', 'key', 'id', 'style', 'href', 'src', 'type', 'role', 'd', 'viewBox', 'fill', 'stroke',
  'for', 'htmlFor', 'name', 'rel', 'target', 'kind', 'tab', 'slot', 'icon', 'ic', 'img', 'ore', 'res', 'state', 'mode', 'size', 'variant',
  'inputMode', 'autoComplete', 'autocomplete', 'enterKeyHint', 'lang', 'dir', 'loading', 'decoding', 'translate', 'pattern', 'accept',
  'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'xmlns', 'width', 'height', 'fit', 'tone', 'cls', 'anim', 'pose', 'side', 'sfx']);
/** Pola obiektów z identyfikatorami, nie tekstem. */
const NO_PROP = new Set(['id', 'key', 'kind', 'k', 'type', 'cls', 'ic', 'img', 'icon', 'res', 'slot', 'stat', 'tab', 'sfx', 'anim',
  'col', 'color', 'bg', 'pal', 'elem', 'land', 'set', 'tag', 'need', 'pid', 'sku', 'url', 'path', 'file', 'code', 'mode', 'side',
  'unit', 'tone', 'theme', 'look', 'skin', 'frame', 'pose', 'class', 'style', 'which', 'what2', 'reason', 'mod', 'via']);
/** Funkcje, których argumenty nie są tekstem dla gracza. */
const NO_CALL = /^(console\.\w+|localStorage\.\w+|sessionStorage\.\w+|\w+\.(startsWith|endsWith|includes|indexOf|split|match|test|querySelector|querySelectorAll|getItem|setItem|removeItem|addEventListener|removeEventListener|classList\.\w+|getElementById|get|has|delete|setAttribute|getAttribute)|require|import|new RegExp|RegExp|resUrl|skillUrl|oreUrl|elemUrl|foeUrl|foeSize|bossUrl|dungeonBgUrl|avatarUrl|setOreUrl|mountUrl|petUrl|eggUrl|pageUrl|sfx|play|playSfx|ev|emitSfx|logger\.\w+|nk\.\w+|storageRead|storageWrite|registerRpc|initializer\.\w+|track|bumpRecord|cached|Symbol|nick\.\w+)$/;

const POLISH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const LETTERS = /\p{L}{2}/u;

/** Czy literał wygląda na tekst dla gracza (a nie identyfikator, klasę CSS, ścieżkę). */
function texty(s: string, displayProp = false): boolean {
  const v = s.trim();
  if (!LETTERS.test(v)) return false;
  if (/^https?:|^\.{0,2}\/|\.(png|svg|mp3|ogg|woff2?|json|html|css)$/.test(v)) return false;
  if (/^</.test(v.trim())) return false; // znaczniki SVG/HTML
  if (/^#[0-9a-f]{3,8}$/i.test(v) || /^[.\[]/.test(v) || /^[a-z-]+\(/.test(v) || /^kl-/.test(v)) return false; // kolory, selektory, pikselowe obrazki, css
  if (/^[a-zA-Z0-9.]+$/.test(v) && v.includes('.') ) return false;
  if (/^[a-z][a-z0-9]*([-_:.][a-z0-9]+)+$/i.test(v)) return false; // klasy-css, klucze_id, a.b
  if (/^[a-z][a-zA-Z0-9]*$/.test(v) && !POLISH.test(v)) return displayProp; // identyfikator jednowyrazowy
  if (/^[a-z][a-z0-9 -]*$/.test(v) && v.includes(' ') && !POLISH.test(v) && /^[a-z]+(-[a-z]+)* [a-z]+(-[a-z]+)*( [a-z-]+)*$/.test(v) && v.split(' ').every(w => w.includes('-') || w.length < 3)) return false; // „btn small primary”
  return true;
}

export interface Key { k: string; files: Set<string> }

function files(p: string): string[] {
  const abs = join(ROOT, p);
  if (statSync(abs).isFile()) return [abs];
  return readdirSync(abs, { recursive: true }).map(f => join(abs, String(f))).filter(f => /\.tsx?$/.test(f) && !SKIP_FILES.test(f));
}

/** Tekst JSX po zasadach białych znaków JSX (linie przycinane, puste usuwane). */
function jsxText(raw: string): string {
  if (!raw.includes('\n')) return raw;
  const lines = raw.split('\n');
  const out: string[] = [];
  lines.forEach((l, i) => {
    let x = l.replace(/\t/g, ' ');
    if (i > 0) x = x.replace(/^ +/, '');
    if (i < lines.length - 1) x = x.replace(/ +$/, '');
    if (x) out.push(x);
  });
  return out.join(' ');
}

const isJsxish = (e: ts.Expression | undefined): boolean => {
  if (!e) return false;
  if (ts.isParenthesizedExpression(e)) return isJsxish(e.expression);
  if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e)) return true;
  if (ts.isConditionalExpression(e)) return isJsxish(e.whenTrue) || isJsxish(e.whenFalse);
  if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken)) return isJsxish(e.right);
  if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'map') return true;
  return false;
};

function callName(c: ts.CallExpression | ts.NewExpression, sf: ts.SourceFile): string {
  const e = c.expression;
  const t = e.getText(sf);
  return ts.isNewExpression(c) ? 'new ' + t : t;
}

export function extract(): Map<string, Key> {
  const keys = new Map<string, Key>();
  const add = (k: string, file: string) => {
    k = k.replace(/\s+/g, ' ').trim();
    if (/^</.test(k)) return; // znaczniki SVG/HTML
    // Wzorce z danych („Pokonaj {n} bossów”) gra wypełnia sama: w słowniku zmienne są numerowane.
    if (/\{[a-z]\w*\}/.test(k) && !/\{\d+\}/.test(k)) { let i = 0; const seen = new Map<string, number>(); k = k.replace(/\{([a-z]\w*)\}/g, (_, nm: string) => { if (!seen.has(nm)) seen.set(nm, i++); return `{${seen.get(nm)}}`; }); }
    if (!k || !LETTERS.test(k.replace(/\{\d+\}/g, ''))) return;
    const e = keys.get(k);
    if (e) e.files.add(file); else keys.set(k, { k, files: new Set([file]) });
  };

  for (const f of DIRS.flatMap(files)) {
    const rel = relative(ROOT, f);
    const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const done = new Set<ts.Node>();

    /** Szablon `a ${x} b` albo „a” + x + „b” jako klucz z {0}, {1}. */
    const tpl = (parts: (string | null)[]): string => {
      let n = 0;
      return parts.map(p => (p === null ? `{${n++}}` : p)).join('');
    };

    const concatParts = (e: ts.Expression, out: (string | null)[]): boolean => {
      if (ts.isParenthesizedExpression(e)) return concatParts(e.expression, out);
      if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return concatParts(e.left, out) && concatParts(e.right, out);
      }
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) { out.push(e.text); done.add(e); return true; }
      if (ts.isTemplateExpression(e)) { tplParts(e, out); done.add(e); return true; }
      out.push(null);
      return true;
    };
    const tplParts = (e: ts.TemplateExpression, out: (string | null)[]) => {
      out.push(e.head.text);
      for (const s of e.templateSpans) {
        const x = s.expression;
        if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) out.push(x.text);
        else out.push(null);
        out.push(s.literal.text);
      }
    };

    const excluded = (n: ts.Node): boolean => {
      let c: ts.Node = n;
      let p = n.parent;
      while (p) {
        if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isTypeNode(p)) return true;
        if (ts.isCaseClause(p) && p.expression === c) return true;
        if (ts.isElementAccessExpression(p) && p.argumentExpression === c) return true;
        if (ts.isPropertyAssignment(p) && p.name === c) return true;
        if (ts.isPropertyAssignment(p) && p.initializer === c) {
          const nm = p.name.getText(sf).replace(/['"]/g, '');
          if (NO_PROP.has(nm)) return true;
        }
        if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
          ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
        if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && c !== p.expression) {
          const nm = callName(p, sf);
          if (NO_CALL.test(nm)) {
            // .replace('{n}', tekst) — pierwszy argument to wzorzec, drugi może być tekstem
            return true;
          }
          if (/\.replace(All)?$/.test(nm) && p.arguments?.[0] === c) return true;
        }
        if (ts.isJsxAttribute(p)) {
          const nm = p.name.getText(sf);
          // „d” to ścieżka tylko w <path>; w komponentach (np. <Opt d="…">) to opis
          if (nm === 'd') { const el = p.parent.parent; return !(ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el)) || /^[a-z]/.test(el.tagName.getText(sf)); }
          return NO_ATTR.has(nm) || nm.startsWith('on') || nm.startsWith('data-');
        }
        if (ts.isBlock(p) || ts.isSourceFile(p) || ts.isJsxElement(p) || ts.isJsxFragment(p)) return false;
        c = p;
        p = p.parent;
      }
      return false;
    };

    const displayProp = (n: ts.Node): boolean => {
      // {on ? 'wybrana' : 'wybierz'} — słowo w JSX (także w warunku) to tekst dla gracza
      let up: ts.Node = n.parent;
      while (up && (ts.isConditionalExpression(up) || ts.isParenthesizedExpression(up) || (ts.isBinaryExpression(up) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.QuestionQuestionToken].includes(up.operatorToken.kind)))) {
        if (ts.isConditionalExpression(up) && up.condition === n) return false;
        n = up; up = up.parent;
      }
      if (up && ts.isJsxExpression(up) && !ts.isJsxAttribute(up.parent)) return true;
      const p = n.parent;
      if (p && ts.isPropertyAssignment(p) && p.initializer === n) return /^(n|nm|d|desc|w|txt|text|msg|label|title|why|name|hint|sub|tip|ng|na|nom|gen|acc|inst|loc|short|long|one|few|many|ok|no|yes|q|a|word|what|lbl|head|body|note|info|pl|unitN)$/.test(p.name.getText(sf));
      if (p && ts.isArrayLiteralExpression(p)) return /^[A-ZĄĆĘŁŃÓŚŹŻ]/.test((n as ts.StringLiteral).text) || POLISH.test((n as ts.StringLiteral).text); // listy nazw (rodzaje przedmiotów itd.)
      return false;
    };

    const visit = (n: ts.Node) => {
      // Odmiana: pl(n, 'a', 'b', 'c') / plural(...)
      if (ts.isCallExpression(n) && /^(pl|plural)$/.test(n.expression.getText(sf)) && n.arguments.length === 4) {
        const a = n.arguments.slice(1);
        if (a.every(x => ts.isStringLiteral(x))) {
          add(a.map(x => (x as ts.StringLiteral).text).join('|'), rel);
          a.forEach(x => done.add(x));
        }
      }
      // JSX: ciągi tekstu i wyrażeń między elementami
      if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
        let run: (string | null)[] = [];
        let hasText = false;
        const flush = () => {
          if (hasText) add(tpl(run), rel);
          run = []; hasText = false;
        };
        for (const ch of n.children) {
          if (ts.isJsxText(ch)) {
            const t = jsxText(ch.text);
            if (t.trim() || (t && run.length)) { run.push(t); if (LETTERS.test(t)) hasText = true; }
          } else if (ts.isJsxExpression(ch)) {
            const e = ch.expression;
            if (!e) continue;
            if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) { run.push(e.text); if (LETTERS.test(e.text)) hasText = true; done.add(e); }
            else if (isJsxish(e)) flush();
            else run.push(null);
          } else flush();
        }
        flush();
      }
      if (ts.isTemplateExpression(n) && !done.has(n)) {
        if (!excluded(n)) {
          const out: (string | null)[] = [];
          tplParts(n, out);
          const lit = out.filter((x): x is string => x !== null).join(' ');
          // „${n} nowych”: pojedyncze słowo obok zmiennej to też tekst (w przeciwieństwie do klas „rt${r}”)
          if (texty(lit) || (/ /.test(tpl(out)) && /\p{L}{3}/u.test(lit) && !/^[a-z-]+$/.test(tpl(out).replace(/\{\d+\}/g, '')))) add(tpl(out), rel);
        }
        done.add(n);
      }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken && !done.has(n)
        && !(ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
        const out: (string | null)[] = [];
        concatParts(n, out);
        const lits = out.filter((x): x is string => x !== null);
        if (lits.length && !excluded(n)) {
          const lit = lits.join(' ');
          if (texty(lit) || (/ /.test(tpl(out)) && /\p{L}{3}/u.test(lit))) add(tpl(out), rel);
        }
      }
      if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !done.has(n)) {
        if (!ts.isJsxAttribute(n.parent) || !excluded(n)) {
          if (!excluded(n) && texty(n.text, displayProp(n))) add(n.text, rel);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return keys;
}

if (process.argv[1]?.endsWith('i18n-extract.ts')) {
  const keys = extract();
  const i = process.argv.indexOf('--json');
  if (i > 0) {
    const out = [...keys.values()].map(x => ({ k: x.k, f: [...x.files].sort() }));
    writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 1));
  }
  console.log(`${keys.size} kluczy`);
}
