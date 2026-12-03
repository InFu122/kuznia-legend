# Grafiki do Google Play 1080×1920: tło z pixel artu gry, hasło, podpis i zrzut ekranu w świecącej ramce.
import os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORK = os.environ.get('STORE_WORK', '/tmp/store')
sys.path.insert(0, os.path.dirname(__file__))
import base64, glob, json, os, random, sys
from playwright.sync_api import sync_playwright
lang = sys.argv[1]
only = sys.argv[2:]
A = ROOT + '/dist/assets/'
font = lambda pat: 'http://localhost:4173/assets/' + os.path.basename(glob.glob(A + pat)[0])
FONTS = f"""
@font-face{{font-family:G; font-weight:700; src:url({font('grenze-gotisch-latin-700-normal-*.woff2')}) format('woff2'); unicode-range:U+0000-00FF,U+2000-206F}}
@font-face{{font-family:G; font-weight:700; src:url({font('grenze-gotisch-latin-ext-700-normal-*.woff2')}) format('woff2'); unicode-range:U+0100-024F,U+1E00-1EFF}}
@font-face{{font-family:B; font-weight:600; src:url({font('barlow-latin-600-normal-*.woff2')}) format('woff2'); unicode-range:U+0000-00FF,U+2000-206F}}
@font-face{{font-family:B; font-weight:600; src:url({font('barlow-latin-ext-600-normal-*.woff2')}) format('woff2'); unicode-range:U+0100-024F,U+1E00-1EFF}}
"""
SHOTS = {
  # nr: (plik, tło, kolor, (hasło PL, podpis PL), (hasło EN, podpis EN))
  1: ('wytop', 'd_kuznia', '#ff5a7a', ('Wykuj legendarny ekwipunek', '10 rzadkości, przeskoki i jakość I–V'), ('Forge legendary gear', '10 rarities, rarity jumps and quality I–V')),
  2: ('boss', 'land13', '#ff9a3c', ('Ty kujesz, bohater walczy', 'Bossowie, fale wrogów i łupy także wtedy, gdy nie grasz'), ('You forge,\nyour hero fights', "Bosses, enemy waves and loot, even while you're away")),
  3: ('bohater', 'land12', '#f2c94c', ('Zbuduj potęgę bohatera', 'Ekwipunek, runy, umiejętności i Moc w milionach'), ("Build your hero's might", 'Gear, runes, skills and Power in the millions')),
  4: ('krainy', 'land15', '#a88bff', ('16 krain i bezdenna Otchłań', 'Od Spalonej Wioski po Gwiezdny Krater'), ('16 realms and the endless Abyss', 'From the Burned Village to the Star Crater')),
  5: ('lochy', 'd_skarbiec', '#f2b33d', ('Lochy pełne łupów', 'Skarbiec Złota, Wieża Wyzwań, Leża Bossów i więcej'), ('Dungeons full of loot', "Gold Vault, Tower of Trials, Bosses' Lairs and more")),
  6: ('klan', 'd_ev_kuznia', '#5ab0ff', ('Kuj razem z klanem', 'Herb klanu, Wspólna Kuźnia i Skrzynia tygodnia'), ('Forge together with your clan', 'Clan crest, Clan Forge and the Weekly Chest')),
  7: ('smok', 'd_leza', '#58d3ff', ('Pokonaj smoka całym klanem', 'Smocze Leże, boss klanowy i wojny klanów'), ("Slay the dragon as a clan", "Dragon's Lair, clan boss and clan wars")),
  8: ('chowance', 'land1', '#6dd27b', ('Wykluwaj chowańce', 'Feniks, Smoczek i inni walczą u boku bohatera'), ('Hatch pets', 'Phoenix, Dragonling and more fight beside your hero')),
}
b64 = lambda f: 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
def html(n):
    name, bg, col, pl, en = SHOTS[n]
    title, sub = pl if lang == 'pl' else en
    rnd = random.Random(n * 7 + 3)
    parts = ''.join(
        f'<i style="left:{rnd.randint(10, 1060)}px; top:{rnd.randint(10, 1900)}px; width:{s}px; height:{s}px; opacity:{rnd.uniform(.35, .95):.2f}"></i>'
        for s in [rnd.choice([6, 8, 10, 12, 14, 16]) for _ in range(46)])
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{FONTS}
*{{box-sizing:border-box; margin:0}}
body{{width:1080px; height:1920px; overflow:hidden; background:#140f0c; position:relative; --c:{col}}}
.bg{{position:absolute; inset:0; background:url({b64(f'{WORK}/art/{bg}.png')}) center top / auto 1920px no-repeat; image-rendering:pixelated; filter:saturate(1.1) brightness(.62)}}
.tint{{position:absolute; inset:0; background:
  radial-gradient(ellipse 120% 40% at 50% 12%, color-mix(in srgb, var(--c) 26%, transparent), transparent 70%),
  linear-gradient(180deg, rgba(20,14,10,.25) 0%, rgba(20,14,10,.55) 30%, rgba(20,14,10,.85) 100%)}}
.parts i{{position:absolute; background:var(--c); box-shadow:0 0 14px var(--c)}}
h1{{position:absolute; left:40px; right:40px; top:70px; height:250px; display:flex; align-items:center; justify-content:center; text-align:center;
  font:700 112px/0.98 G; letter-spacing:.5px; text-wrap:balance;
  background:linear-gradient(180deg,#fff6d2 0%,#ffd77a 45%,#f0a23a 100%); -webkit-background-clip:text; background-clip:text; color:transparent;
  filter:drop-shadow(0 4px 0 #4a2a10) drop-shadow(0 0 26px color-mix(in srgb, var(--c) 55%, transparent))}}
.sub{{position:absolute; left:50px; right:50px; top:326px; text-align:center; font:600 40px/1.2 B; color:#f6ecd9; text-shadow:0 2px 8px rgba(0,0,0,.8); text-wrap:balance}}
.frame{{position:absolute; left:60px; top:432px; width:960px; height:1440px; border-radius:46px; padding:7px;
  background:linear-gradient(160deg, color-mix(in srgb, var(--c) 100%, white 25%), var(--c) 40%, color-mix(in srgb, var(--c) 70%, black));
  box-shadow:0 0 0 2px rgba(0,0,0,.5), 0 0 60px color-mix(in srgb, var(--c) 60%, transparent), 0 30px 60px rgba(0,0,0,.6)}}
.frame div{{width:100%; height:100%; border-radius:40px; overflow:hidden; background:#140f0c url({b64(f'{WORK}/cap-{lang}/{n}.png')}) center top / 100% auto no-repeat}}
</style></head><body><div class="bg"></div><div class="tint"></div><div class="parts">{parts}</div>
<h1>{title.replace(chr(10), '<br>')}</h1><div class="sub">{sub}</div><div class="frame"><div></div></div></body></html>"""
os.makedirs(f'{WORK}/out-{lang}', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    for n in SHOTS:
        if only and str(n) not in only: continue
        if not os.path.exists(f'{WORK}/cap-{lang}/{n}.png'): print('brak zrzutu', n); continue
        pg.set_content(html(n)); pg.wait_for_timeout(600)
        pg.evaluate('document.fonts.ready')
        pg.screenshot(path=f'{WORK}/out-{lang}/zrzut-{n}-{SHOTS[n][0]}.png')
        print('gotowe', n)
    b.close()
