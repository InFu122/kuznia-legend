
import os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORK = os.environ.get('STORE_WORK', '/tmp/store')
sys.path.insert(0, os.path.dirname(__file__))
import json, base64, os
from playwright.sync_api import sync_playwright
os.makedirs(WORK + '/art', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto('http://localhost:5199/tools/store/art.html'); pg.wait_for_function('document.title === "ok"', timeout=60000)
    art = pg.evaluate('window.ART')
    for k, v in art.items():
        if v.startswith('data:image/png;base64,'):
            open(f'{WORK}/art/{k}.png', 'wb').write(base64.b64decode(v.split(',', 1)[1]))
    print(len(art))
    b.close()
