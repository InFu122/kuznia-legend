/// <reference types="vitest" />
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:single` składa całą grę w jeden plik HTML (do szybkiego testowania na telefonie).
// `npm run dev` z VITE_SERVER_URL=/ przekierowuje API Nakamy (/v2) na lokalny serwer (NAKAMA_PROXY, domyślnie :7350).
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const built = new Date();
const BUILD_ID = built.getTime().toString(36);
const APP_VERSION = `${pkg.version} · ${built.toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;

/** version.json obok gry — otwarta gra sprawdza go co jakiś czas i proponuje odświeżenie po aktualizacji serwera. */
const versionFile = (): Plugin => ({
  name: 'kuznia-version',
  apply: 'build',
  writeBundle(opts) { writeFileSync(`${opts.dir}/version.json`, JSON.stringify({ id: BUILD_ID, version: APP_VERSION })); },
});

/**
 * Strony dla Google Play obok gry (polityka prywatności, regulamin, usuwanie konta, po polsku i po angielsku; szablony
 * w deploy/strony) i app-ads.txt
 * dla AdMob. Dane z .env albo zmiennych builda: OWNER_NAME (administrator danych), OWNER_ADDRESS (adres w regulaminie),
 * CONTACT_EMAIL, ADMOB_PUBLISHER_ID.
 */
const legalPages = (env: Record<string, string>): Plugin => ({
  name: 'kuznia-legal',
  apply: 'build',
  writeBundle(opts) {
    const esc = (v: string) => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
    const mail = (env.CONTACT_EMAIL || '').trim();
    const kontakt = mail ? `<a href="mailto:${esc(mail)}">${esc(mail)}</a>` : 'adres e-mail twórcy podany w karcie gry w Sklepie Google Play';
    const admin = esc((env.OWNER_NAME || '').trim() || 'twórca gry Kuźnia Legend');
    const adres = esc((env.OWNER_ADDRESS || '').trim()) || 'adres podany w karcie gry w Sklepie Google Play';
    // Wersje angielskie (terms.html, privacy-policy.html, delete-account.html): te same dane, angielskie zastępstwa.
    const kontaktEn = mail ? kontakt : "the developer's e-mail address shown on the game's Google Play listing";
    const adminEn = esc((env.OWNER_NAME || '').trim() || 'the developer of Legend Forge');
    const adresEn = esc((env.OWNER_ADDRESS || '').trim()) || "the address shown on the game's Google Play listing";
    const fill = (html: string, pairs: [string, string][]) => pairs.reduce((h, [k, v]) => h.split(k).join(v), html);
    for (const f of readdirSync('deploy/strony')) {
      if (!f.endsWith('.html')) continue;
      const html = fill(readFileSync(`deploy/strony/${f}`, 'utf8'), [['{{KONTAKT_EN}}', kontaktEn], ['{{ADMIN_EN}}', adminEn], ['{{ADRES_EN}}', adresEn],
        ['{{KONTAKT}}', kontakt], ['{{ADMIN}}', admin], ['{{ADRES}}', adres]]);
      writeFileSync(`${opts.dir}/${f}`, html);
    }
    const pub = (env.ADMOB_PUBLISHER_ID || '').trim();
    if (/^pub-\d{10,20}$/.test(pub)) writeFileSync(`${opts.dir}/app-ads.txt`, `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: mode === 'single' ? [preact(), viteSingleFile()] : [preact(), versionFile(), legalPages(env)],
    define: { __APP_VERSION__: JSON.stringify(APP_VERSION), __BUILD_ID__: JSON.stringify(BUILD_ID) },
    build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
    server: {
      proxy: {
        '/v2': env.NAKAMA_PROXY || 'http://127.0.0.1:7350',
        '/ws': { target: env.NAKAMA_PROXY || 'http://127.0.0.1:7350', ws: true },
      },
    },
    test: { environment: 'node', include: ['tests/**/*.test.ts', 'server/tests/**/*.test.ts'] },
  };
});
