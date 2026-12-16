"""Prototypy interfejsu: zrzuty ekranu i nagrania gry w Playwright (telefon 390 × 844, skala 2).

Jak używać (szczegóły w CLAUDE.md, sekcja „Prototypy”):

    npx vite build --outDir /tmp/dist-loc
    (cd /tmp/dist-loc && python3 -m http.server 4175 >/dev/null 2>&1 &)
    python3 tools/proto/proto.py 4175 /tmp/zrzut.png bohater pets

We własnym skrypcie:

    import sys; sys.path.insert(0, 'tools/proto')
    from proto import stan, otworz, zakladka, menu, nagraj, sync_playwright
    with sync_playwright() as p:
        S = stan(gems=900, stones=4000)          # stan gracza ze średniej gry, pola do nadpisania
        b, ctx, pg = otworz(p, S)                # gra bez serwera
        zakladka(pg, 'bohater', 'pets')
        pg.screenshot(path='/tmp/po.png')
        b.close()

Gra z udawanym serwerem (klan, ranking, arena, profile): zbuduj z
VITE_SERVER_URL=https://mock.kl VITE_SERVER_KEY=x i podaj mock={'nazwa_rpc': odpowiedź albo funkcja(dane) -> odpowiedź}.
"""
import base64
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright  # noqa: F401  (do importu w skryptach)

TU = pathlib.Path(__file__).resolve().parent
REPO = TU.parents[1]
SAVE_KEY = 'kuznia-legend-save-v1'
OFERTY = ['r_srebro', 'r_mithril', 'r_adamantyt', 'r_obsydian', 'r_smocza', 'r_eteryt', 'r_gwiezdny', 'r_boska', 'akt2', 'akt3', 'akt4', 'otchlan']


def teraz() -> int:
    return int(time.time() * 1000)


def stan(**zmiany):
    """Zapis gracza w połowie gry: kuźnia 18, kraina 7, samouczek ukończony, okna ofert i „Co nowego” już widziane."""
    S = json.loads((TU / 'stan-sredni.json').read_text())
    S['tut'] = 8
    S['speed'] = 1
    S['unlNew'] = []
    S['unl'] = ['bohater', 'zadania', 'nauka', 'sklep', 'auto', 'umiejetnosci', 'krainy', 'lochy', 'klan', 'czat', 'runy', 'arena', 'chowance', 'wierzchowce']
    S['offers'] = {k: {'t': 1} for k in OFERTY}
    S['forge'] = {'lvl': 18, 'up': 0, 'left': 0}
    S['gold'] = 141000
    S['maxLand'] = 6
    S['cleared'] = [True] * 6 + [False] * 10
    S['cur'] = {'land': 0, 'stage': 1, 'wave': 1}
    S['frontStage'] = 1
    S['bestG'] = 62
    S['dungeons']['skarbiec']['best'] = 14
    S['dungeons']['wieza']['best'] = 11
    S['books'] = 40
    S['gems'] = 120
    log = (REPO / 'src/data/changelog.ts').read_text()
    S['opts']['logSeen'] = re.search(r"id: '([^']+)'", log).group(1)
    S.update(zmiany)
    return S


# Wstawia zapis do localStorage tylko przy pierwszym wczytaniu karty (przeładowanie zachowuje zmiany z gry).
# Czas zapisu i ostatniego logowania = teraz, więc nie wyskakują nagrody za nieobecność ani kalendarz.
_INIT = """(() => { if (sessionStorage.getItem('proto')) return; sessionStorage.setItem('proto', '1');
  const s = %s; const d = new Date();
  s.savedAt = s.lastSeen = Date.now(); if (s.login) s.login.last = d.toISOString().slice(0, 10);
  localStorage.setItem('%s', JSON.stringify(s)); })()"""


def _jwt() -> str:
    body = base64.urlsafe_b64encode(json.dumps({'uid': 'me', 'exp': 9999999999}).encode()).decode().rstrip('=')
    return 'e30.' + body + '.x'


def _mock_route(S, mock):
    def handler(route, request):
        path = request.url.split('mock.kl', 1)[1]
        if path.startswith('/v2/account/authenticate'):
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'token': _jwt(), 'refresh_token': 'r'}))
        if path.startswith('/v2/channel/'):
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'messages': []}))
        m = re.match(r'/v2/rpc/([a-z0-9_]+)', path)
        rid = m.group(1) if m else ''
        if rid in mock:
            body = mock[rid]
            if callable(body):
                raw = request.post_data or '""'
                try:
                    data = json.loads(json.loads(raw)) if raw.startswith('"') else json.loads(raw)
                except Exception:
                    data = None
                body = body(data)
        elif rid == 'save_get':
            body = {'state': S, 'version': 'v1'}
        elif rid == 'save_put':
            body = {'version': 'v' + str(teraz()), 'power': 9000, 'name': S.get('name', 'Kowal'), 'gems': S.get('gems', 0), 'shop': S.get('shop'), 'clanLvl': S.get('clanLvl', 0), 'items': []}
        elif rid == 'shop_state':
            body = {'gems': S.get('gems', 0), 'shop': S.get('shop'), 'pass': None, 'buffs': {}, 'rewards': []}
        else:
            body = {}
        if isinstance(body, dict):
            body.setdefault('serverTime', teraz())
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    return handler


def _mock_ws(ws):
    def on(msg):
        m = json.loads(msg)
        if 'channel_join' in m:
            ws.send(json.dumps({'cid': m['cid'], 'channel': {'id': 'g'}}))
        elif 'cid' in m:
            ws.send(json.dumps({'cid': m['cid']}))
    ws.on_message(on)


def zamknij_okna(pg, razy=6):
    """Zamyka okna, które gra pokazuje po starcie (powitanie, nagrody, nowości)."""
    for _ in range(razy):
        if not pg.locator('.modal').count():
            return
        try:
            pg.locator('.modal-back').last.click(timeout=800)
        except Exception:
            pg.keyboard.press('Escape')
        pg.wait_for_timeout(400)


def otworz(p, S, port=4175, mock=None, jezyk='pl-PL', szer=390, wys=844):
    """Uruchamia przeglądarkę z grą i zapisem S. Zwraca (przeglądarka, kontekst, strona)."""
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': szer, 'height': wys}, device_scale_factor=2, locale=jezyk)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: print('BŁĄD STRONY:', str(e)[:300]))
    if mock is not None:
        pg.route('https://mock.kl/**', _mock_route(S, mock))
        pg.route_web_socket(re.compile(r'wss://mock\.kl/.*'), _mock_ws)
    pg.add_init_script(_INIT % (json.dumps(S), SAVE_KEY))
    pg.goto(f'http://localhost:{port}/')
    pg.wait_for_timeout(3000 if mock is not None else 2500)
    zamknij_okna(pg)
    return b, ctx, pg


def zakladka(pg, tab, sub=None):
    """Dolny pasek: 'bohater', 'przygoda', 'menu'; podzakładka bohatera np. 'eq', 'skills', 'pets', 'mounts'."""
    pg.locator(f'.tabs [data-tab="{tab}"]').first.click()
    pg.wait_for_timeout(500)
    if sub:
        pg.locator(f'[data-sub="{sub}"]').first.click()
        pg.wait_for_timeout(600)


def menu(pg, cel):
    """Pozycja z Menu: data-menu ('sklep', 'przepustka', 'ranking', 'look', 'wydarzenie') albo data-tab ('klan', 'kodeks')."""
    pg.locator('.tabs [data-tab="menu"]').first.click()
    pg.wait_for_timeout(600)
    pg.locator(f'.modal [data-menu="{cel}"], .modal [data-tab="{cel}"]').first.click()
    pg.wait_for_timeout(1200)


class nagraj:
    """Nagranie mp4 z ekranu (zrzuty CDP → ffmpeg).

        with nagraj(ctx, pg, '/tmp/film.mp4'):
            ... klikanie ...
    """

    def __init__(self, ctx, pg, plik):
        self.ctx, self.pg, self.plik, self.klatki = ctx, pg, plik, []

    def __enter__(self):
        self.cdp = self.ctx.new_cdp_session(self.pg)

        def on(ev):
            self.klatki.append((ev['metadata']['timestamp'], ev['data']))
            try:
                self.cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']})
            except Exception:
                pass
        self.cdp.on('Page.screencastFrame', on)
        self.cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 88, 'maxWidth': 780, 'maxHeight': 1688, 'everyNthFrame': 1})
        self.pg.wait_for_timeout(500)
        return self

    def __exit__(self, *exc):
        self.cdp.send('Page.stopScreencast')
        self.pg.wait_for_timeout(200)
        if not self.klatki:
            return False
        d = self.plik + '.klatki'
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
        lista = []
        for i, (ts, dane) in enumerate(self.klatki):
            f = f'{d}/{i:05d}.jpg'
            with open(f, 'wb') as out:
                out.write(base64.b64decode(dane))
            lista.append((f, ts))
        with open(f'{d}/lista.txt', 'w') as L:
            for i, (f, ts) in enumerate(lista):
                dl = (lista[i + 1][1] - ts) if i + 1 < len(lista) else 0.1
                L.write(f"file '{f}'\nduration {max(dl, 0.001):.4f}\n")
            L.write(f"file '{lista[-1][0]}'\n")
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{d}/lista.txt',
                        '-vf', 'scale=780:-2:flags=lanczos,fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast',
                        '-crf', '21', '-movflags', '+faststart', self.plik], check=True)
        shutil.rmtree(d, ignore_errors=True)
        return False


if __name__ == '__main__':
    # python3 tools/proto/proto.py PORT PLIK.png [zakladka] [podzakladka]
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4175
    plik = sys.argv[2] if len(sys.argv) > 2 else '/tmp/proto.png'
    with sync_playwright() as p:
        b, ctx, pg = otworz(p, stan(), port)
        if len(sys.argv) > 3:
            zakladka(pg, sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
        pg.screenshot(path=plik)
        b.close()
    print(plik)
