# Grafika promocyjna 1024×500: tło Smoczych Turni, złoty bohater, Czerwony Smok, nazwa gry i hasło.
import os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORK = os.environ.get('STORE_WORK', '/tmp/store')
sys.path.insert(0, os.path.dirname(__file__))
import base64, glob, os, random, sys
from playwright.sync_api import sync_playwright
sys.argv += []
A = ROOT + '/dist/assets/'
font = lambda pat: 'http://localhost:4173/assets/' + os.path.basename(glob.glob(A + pat)[0])
b64 = lambda f: 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
TXT = {'pl': ('Kuźnia<br>Legend', 'Wykuwaj · walcz · zostań legendą'), 'en': ('Legend<br>Forge', 'Forge · fight · become a legend')}
def html(lang):
    t, sub = TXT[lang]
    rnd = random.Random(5)
    parts = ''.join(f'<i style="left:{rnd.randint(0, 1020)}px; top:{rnd.randint(0, 496)}px; width:{s}px; height:{s}px; opacity:{rnd.uniform(.3, .9):.2f}"></i>'
                    for s in [rnd.choice([3, 4, 5, 6]) for _ in range(40)])
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:G; font-weight:700; src:url({font('grenze-gotisch-latin-700-normal-*.woff2')}); unicode-range:U+0000-00FF,U+2000-206F}}
@font-face{{font-family:G; font-weight:700; src:url({font('grenze-gotisch-latin-ext-700-normal-*.woff2')}); unicode-range:U+0100-024F,U+1E00-1EFF}}
@font-face{{font-family:B; font-weight:700; src:url({font('barlow-latin-700-normal-*.woff2')}); unicode-range:U+0000-00FF,U+2000-206F}}
@font-face{{font-family:B; font-weight:700; src:url({font('barlow-latin-ext-700-normal-*.woff2')}); unicode-range:U+0100-024F,U+1E00-1EFF}}
*{{margin:0; box-sizing:border-box}}
body{{width:1024px; height:500px; overflow:hidden; position:relative; background:#2a140c}}
.bg{{position:absolute; inset:0; background:url({b64(WORK + '/art/land13.png')}) center 78% / 1300px auto no-repeat; image-rendering:pixelated; filter:brightness(1.02) saturate(1.08)}}
.tint{{position:absolute; inset:0; background:radial-gradient(ellipse 40% 55% at 50% 45%, rgba(40,16,8,.32), transparent 75%)}}
.parts i{{position:absolute; background:#ffcf6a; box-shadow:0 0 8px #ffb347}}
img{{position:absolute; image-rendering:pixelated}}
.hero{{left:44px; bottom:22px; width:230px}}
.drag{{right:-14px; bottom:-4px; width:350px}}
h1{{position:absolute; left:0; right:0; top:62px; text-align:center; font:700 132px/0.86 G;
  background:linear-gradient(180deg,#fff6d2 0%,#ffd77a 50%,#f0a23a 100%); -webkit-background-clip:text; background-clip:text; color:transparent;
  filter:drop-shadow(0 5px 0 #4a2a10) drop-shadow(0 0 22px rgba(255,170,60,.55))}}
.sub{{position:absolute; left:0; right:0; top:302px; text-align:center; font:700 25px/1 B; letter-spacing:1.5px; text-transform:uppercase; color:#fff3dc; text-shadow:0 2px 6px rgba(0,0,0,.85)}}
</style></head><body><div class="bg"></div><div class="tint"></div><div class="parts">{parts}</div>
<img class="hero" src="{b64(WORK + '/art/hero_6_zloty.png')}"><img class="drag" src="{b64(WORK + '/art/boss13.png')}">
<h1>{t}</h1><div class="sub">{sub}</div></body></html>"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1024, 'height': 500})
    for lang in ['pl', 'en']:
        pg.set_content(html(lang)); pg.wait_for_timeout(700); pg.evaluate('document.fonts.ready')
        pg.screenshot(path=f'{WORK}/out-{lang}/grafika-1024x500.png'); print('gotowe', lang)
    b.close()
