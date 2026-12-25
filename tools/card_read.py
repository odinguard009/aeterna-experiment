"""Full read of the complete cards against their text (December 2026 audit, docs/reports/card-sample-2026-12.md).
  python3 tools/card_read.py next [chars] [page]   print the next unread cards (text, then the effect data in short form)
  python3 tools/card_read.py done ID        mark every card up to and including ID (in reading order) as read
  python3 tools/card_read.py status
Progress is in data/kb/card-read.json (the last card read). Order: newest sets first."""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = ROOT / 'data/kb/card-read.json'
HIDE = {'raw', 'id', 'name', 'name_jp', 'text', 'desc', 'levels', 'type', 'image', 'img', 'block', 'saga', 'rcode', 'bicon', 'color', 'colors', 'symbol', 'collab', 'fxComplete', 'cost', 'families', 'family', 'note',
        'source', 'reduction', 'symbols', 'ex_symbols', 'set', 'rarity', 'notes', 'text_src'}


def short(o):
    if isinstance(o, dict): return '{' + ' '.join(f'{k}:{short(v)}' for k, v in o.items() if k != 'raw') + '}'
    if isinstance(o, list): return '[' + ','.join(short(v) for v in o) + ']'
    return str(o).replace('True', 'y').replace('False', 'n') if isinstance(o, bool) else str(o)


def cards():
    L = {c['id']: c for c in json.load(open(ROOT / 'build/all-cards.json', encoding='utf-8'))}
    L.update({c['id']: c for c in json.load(open(ROOT / 'data/cards/rebirth-b.json', encoding='utf-8'))})
    seen = set(json.load(open(ROOT / 'data/kb/card-sample.json'))['ids'])
    def key(i):
        std = i.startswith('26R'); m = re.match(r'BS(\d+)', i)
        return (0 if std else 1 if m and int(m[1]) >= 60 else 2, -(int(m[1]) if m else 0), i)
    return [L[i] for i in sorted(L, key=key) if i not in seen and (i.endswith('B') and L[i].get('rebirthSide') or L[i].get('fxComplete')) and (L[i].get('effects') or L[i].get('magic') or L[i].get('burst') or L[i].get('text'))]


L = cards(); ids = [c['id'] for c in L]
last = json.load(open(P))['last'] if P.exists() else None
at = ids.index(last) + 1 if last else 0
cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
if cmd == 'done':
    assert sys.argv[2] in ids; P.write_text(json.dumps({'last': sys.argv[2], 'read': ids.index(sys.argv[2]) + 1, 'of': len(ids)}) + '\n')
elif cmd == 'status': print(f'{at} of {len(ids)} read, last {last}')
else:
    size, page = int(sys.argv[2]) if len(sys.argv) > 2 else 28000, int(sys.argv[3]) if len(sys.argv) > 3 else 1
    left, k = size, 1
    for c in L[at:]:
        t = re.sub(r'\n+', '\n', (c.get('text') or '').strip())
        s = f"## {c['id']} {c['type'][0]}{c.get('cost', '')} {','.join(c.get('colors') or [c.get('color') or ''])} {c['name']}\n{t}\n> " + ' '.join(f'{k}={short(v)}' for k, v in c.items() if k not in HIDE and v not in (None, [], {}, False, ''))
        if left < len(s): left, k = size, k + 1
        left -= len(s)
        if k > page: break
        if k == page: print(s)
