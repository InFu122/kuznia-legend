# Atrapa serwera gry do zrzutów: klan, Smocze Leże, wojna, arena (imiona po polsku albo po angielsku).
import os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORK = os.environ.get('STORE_WORK', '/tmp/store')
sys.path.insert(0, os.path.dirname(__file__))
import json, re, time, base64
NOW = lambda: int(time.time() * 1000)
JWT = 'e30.' + base64.urlsafe_b64encode(json.dumps({'uid': 'me', 'exp': 9999999999}).encode()).decode().rstrip('=') + '.x'
NAMES = {
  'pl': {'clan': 'Bractwo Kowadła', 'tag': 'BKW', 'desc': 'Kujemy razem.', 'enemy': 'Smocza Straż', 'members': ['Topór', 'Iskra', 'Sowa', 'Mruk', 'Grzmot', 'Bystra', 'Wilk', 'Kruk', 'Lis', 'Dąb', 'Żar', 'Kowalówna']},
  'en': {'clan': 'Anvil Brotherhood', 'tag': 'ANV', 'desc': 'We forge together.', 'enemy': 'Dragon Guard', 'members': ['Ironhand', 'Ember', 'Raven', 'Thorn', 'Thunder', 'Swift', 'Wolf', 'Ash', 'Fox', 'Oak', 'Blaze', 'Smithy']},
}
def make(state_json, lang):
    N = NAMES[lang]
    CLAN = {'id': 'c1', 'name': N['clan'], 'tag': N['tag'], 'desc': N['desc'], 'members': 12, 'max': 30, 'minPower': 0, 'mode': 'open', 'lang': lang,
            'ann': '', 'annBy': '', 'annT': 0, 'emb': {'c': 0, 'i': 0}}
    MEMBERS = [{'id': 'u%d' % i, 'name': n, 'role': 'czlonek' if i else 'lider', 'power': 6130000 - i * 290000, 'online': i < 4, 'me': i == 0} for i, n in enumerate(N['members'])]
    def life():
        return {'clan': {'id': 'c1', 'name': CLAN['name'], 'tag': N['tag'], 'emb': {'c': 0, 'i': 0}}, 'lvl': 6, 'xp': 7640, 'cur': 5500, 'next': 8500,
                'week': {'pts': 1380, 'mine': 86, 'goals': [240, 600, 1200, 1920, 2880], 'got': [0], 'open': 3, 'ends': NOW() + 3 * 86400000 + 6 * 3600000, 'lead': None, 'top': None},
                'boss': {'n': 'Upiór Kuźni', 'pal': 'upior', 'lvl': 4, 'hp': 1820000, 'max': 4200000, 'kills': 4, 'mine': 640000, 'rank': 2, 'fighters': 9, 'top': []},
                'left': {'don': 2, 'atk': 3, 'deed': 4}, 'oreNext': 0, 'helps': [], 'myHelp': None, 'helped': None, 'ores': [], 'myOre': None, 'log': [],
                'rewards': [], 'war': {'day': 3, 'atk': 2}, 'raid': {'left': 1, 'done': False}, 'serverTime': NOW()}
    def raid():
        return {'week': '2026-W49', 'ends': NOW() + 3 * 86400000 + 23 * 3600000, 'lvl': 3, 'ph': 2, 'hp': 5_400_000, 'max': 9_000_000, 'done': False, 'mine': 1_320_000, 'phase': 2,
                'rank': 1, 'fighters': 8, 'top': [{'n': n, 'd': 1_320_000 - i * 140000, 'me': i == 0} for i, n in enumerate(N['members'][:8])], 'left': 1,
                'weak': {'el': 'zar', 'n': 2, 'bonus': 0.2}, 'log': [], 'rewards': [], 'serverTime': NOW()}
    def war():
        side = lambda n, t, p: {'n': n, 'tag': t, 'power': 52000000, 'total': p, 'days': [0, 180, 220, 160, 0, 0, 0], 'emb': {'c': 1, 'i': 2}}
        return {'week': '2026-W49', 'day': 3, 'ends': NOW() + 86400000, 'test': False, 'us': side(N['clan'], N['tag'], 820), 'them': side(N['enemy'], 'SMOK', 760),
                'me': {'in': True, 'pts': 120, 'today': 40, 'cap': 120, 'atkLeft': 2},
                'members': [{'n': m['name'], 'pts': 100 - i * 7, 'atk': 3 - i % 4, 'me': m['me']} for i, m in enumerate(MEMBERS)],
                'def': [], 'log': [], 'res': None, 'rewards': [], 'serverTime': NOW(), 'season': None}
    def handler(route, request):
        path = request.url.split('mock.kl', 1)[1]
        if path.startswith('/v2/account/authenticate'):
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'token': JWT, 'refresh_token': 'r'}))
        m = re.match(r'/v2/rpc/([a-z_]+)', path)
        rid = m.group(1) if m else ''
        body = {}
        if rid == 'save_get': body = {'state': json.loads(state_json), 'version': 'v1'}
        elif rid == 'save_put': body = {'version': 'v' + str(NOW()), 'power': 6130000, 'name': N['members'][0]}
        elif rid == 'clan_info': body = {'clan': CLAN, 'role': 'lider', 'members': MEMBERS, 'requests': [], 'unlocked': True}
        elif rid.startswith('clan_'): body = life()
        elif rid == 'war_state': body = war()
        elif rid == 'raid_state': body = raid()
        if isinstance(body, dict): body.setdefault('serverTime', NOW())
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    return handler
