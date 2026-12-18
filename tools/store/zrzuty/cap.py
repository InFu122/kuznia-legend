# Zrzuty ekranów gry do kart Google Play: 8 kadrów 360×550 (CSS) w skali 3×, po polsku albo po angielsku.
import os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORK = os.environ.get('STORE_WORK', '/tmp/store')
sys.path.insert(0, os.path.dirname(__file__))
import json, sys, time, os
from playwright.sync_api import sync_playwright
from PIL import Image
from mock import make
lang = sys.argv[1]
only = sys.argv[2:] 
OUT = f'{WORK}/cap-{lang}'; os.makedirs(OUT, exist_ok=True)
W, H, DPR = 360, 550, 3
HIDE = '.toasts,.toast,.tabs,.goal,.chatpop{display:none!important}'
def closeall(pg):
    for _ in range(8):
        if pg.locator('.modal').count() == 0: break
        try: pg.locator('.modal .btn').last.click(timeout=1200)
        except Exception: pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
def page(p, state, vh=780, vw=None):
    pg = p.chromium.new_page() if False else None
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': vw or W, 'height': vh}, device_scale_factor=DPR)
    STATE = open(state).read()
    pg.route('https://mock.kl/**', make(STATE, lang))
    st = json.loads(STATE); st['savedAt'] = st['lastSeen'] = int(time.time() * 1000)
    pg.add_init_script("if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x','1'); localStorage.setItem('kuznia-legend-save-v1', %s) }" % json.dumps(json.dumps(st)))
    pg.goto(f'http://localhost:4174/?lang={lang}'); pg.wait_for_timeout(3500); closeall(pg)
    pg.add_style_tag(content=HIDE)
    return b, pg
def crop_at(pg, name, sel, nth=0, dy=-8, fitx=False):
    """Kadr od górnej krawędzi elementu `sel` (cała strona, potem wycinek W×H). `fitx` — szerokość samego elementu."""
    pg.wait_for_timeout(1200)
    box = [0, 0, W] if sel is None else pg.evaluate("([s, n]) => { const r = document.querySelectorAll(s)[n].getBoundingClientRect(); return [r.top + scrollY, r.left, r.width]; }", [sel, nth])
    top, x0, w = box[0], (box[1] if fitx else 0), (box[2] if fitx else W)
    pg.screenshot(path=f'{OUT}/full-{name}.png', full_page=True)
    im = Image.open(f'{OUT}/full-{name}.png')
    y = max(0, int((top + dy) * DPR))
    h = w * H / W
    im.crop((int(x0 * DPR), y, int((x0 + w) * DPR), int(y + h * DPR))).resize((W * DPR, H * DPR), Image.LANCZOS).save(f'{OUT}/{name}.png')
    print(name, 'od', round(top), 'px')
def tab(pg, t):
    pg.evaluate("(t) => document.querySelector(`.tabs [data-tab=\"${t}\"]`).click()", t); pg.wait_for_timeout(800)
def want(n): return not only or n in only
with sync_playwright() as p:
    if want('1'):
        b, pg = page(p, f'{WORK}/show-{lang}-dec.json', vh=860, vw=400)
        pg.locator('.card.last .btn.primary').first.click(); pg.wait_for_timeout(2500)
        skip = pg.locator('.dec-skip')
        if skip.count(): skip.first.click(); pg.wait_for_timeout(1500)
        pg.wait_for_timeout(1500)
        crop_at(pg, '1', '.modal .modal-box', dy=0, fitx=True)
        b.close()
    if want('2'):
        b, pg = page(p, f'{WORK}/show-{lang}.json')
        pg.locator('.arena-actions .btn.primary').first.click()
        for _ in range(60):  # walka z bossem zaczyna się po obecnej fali
            if not pg.locator('.arena-actions .btn.primary').count(): break
            pg.wait_for_timeout(250)
        for i, t in enumerate([700, 600, 600, 600]):
            pg.wait_for_timeout(t)
            pg.screenshot(path=f'{OUT}/full-2-{i}.png', clip={'x': 0, 'y': 0, 'width': W, 'height': H})
        import shutil; shutil.copy(f'{OUT}/full-2-1.png', f'{OUT}/2.png')
        b.close(); print('2 seria')
    b, pg = page(p, f'{WORK}/show-{lang}.json')
    tab(pg, 'bohater'); closeall(pg)
    if want('3'): crop_at(pg, '3', 'section.card:has(.hero-head)')
    if want('8'):
        pg.locator('[data-sub="pets"]').click(); pg.wait_for_timeout(800); closeall(pg)
        crop_at(pg, '8', 'section.card.comphead')
    tab(pg, 'przygoda'); closeall(pg)
    if want('4'):
        pg.locator('.adv-seg [data-tab="krainy"]').click(); closeall(pg)
        crop_at(pg, '4', 'section.act', nth=0)  # rozwinięty jest tylko akt z frontem (IV)
    if want('5'):
        pg.locator('.adv-seg [data-tab="lochy"]').click(); closeall(pg)
        crop_at(pg, '5', 'section.card.dstrip')
    if want('6') or want('7'):
        tab(pg, 'menu')
        pg.locator('[data-tab="klan"]').first.click(); pg.wait_for_timeout(1800)
        if want('6'): crop_at(pg, '6', 'section.ch-hero')
        if want('7'):
            pg.locator('.ctabs.cmain button').nth(1).click(); pg.wait_for_timeout(1200)  # Walki
            pg.locator('.csub button').nth(1).click(); pg.wait_for_timeout(1500)  # Smocze Leże
            crop_at(pg, '7', 'section.rd-arena')
    b.close()
