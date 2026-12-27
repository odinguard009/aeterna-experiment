#!/usr/bin/env python3
"""Timing audit: compares the head of every printed clause of a complete card (step, whose turn, Once Per Turn, CSOPT, Can't Stack, "you can")
with its effect data. It reads build/all-cards.json, so build first.

  python3 tools/timing_audit.py            print every flag
  python3 tools/timing_audit.py --check    exit 1 on a flag that is not in tests/timing-audit.json (reviewed by hand)
  python3 tools/timing_audit.py --write    rewrite that list after reading each new flag

A flag is a question, not a proof: a clause kept in a card field (High Speed, colours) or a step that the trigger already implies is flagged too.
"""
import collections, json, os, re, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
BASE = 'tests/timing-audit.json'
cards = json.load(open('build/all-cards.json', encoding='utf-8'))
if isinstance(cards, dict):
    cards = cards.get('cards') or list(cards.values())
out = collections.defaultdict(list)


def lv_set(text):
    s = set()
    for a, b in re.findall(r'\[LV(\d)(?:-(\d))?\]', text):
        s |= set(range(int(a), int(b or a) + 1))
    return s


def lv_of(e):
    s = set(e.get('lv') or [])
    for a in e.get('actions') or []:
        s |= set(a.get('duringLv') or [])
    return s


for c in cards:
    if not c.get('fxComplete') or c.get('residual'):
        continue
    fx = [{k: v for k, v in e.items() if k != 'raw'} for e in c.get('effects') or []]
    dumps = [json.dumps(e, sort_keys=True) for e in fx]
    if len(set(dumps)) < len(dumps):
        out['the same effect twice'].append(c['id'])
    if not fx and not any(c.get(k) for k in ('magic', 'burst')) and re.search(r'\[LV', c.get('text') or '') and not re.search(r'also treated|as well as|High Speed|Lightning Speed', c['text']):
        out['text without any effect'].append(c['id'])
    for p in re.split(r'\n\s*\n', c.get('text') or ''):
        m = re.match(r'\s*(?:\(Legacy\)\s*)?((?:\[LV[\d\-/]+\])+)', p)
        if not m:
            continue
        group = [e for e in fx if lv_of(e) == lv_set(m.group(1))]
        if not group:
            out['no effect at this level'].append(c['id'])
            continue
        txt = [json.dumps(e) for e in group]
        has = lambda rx: any(re.search(rx, s) for s in txt)
        need = lambda name, ok: ok or out[name].append(c['id'])
        if re.search(r'once per turn|CSOPT|once per battle', p, re.I):
            need('once per turn', has(r'"once": true|[Oo]nce[A-Z]|_ONCE|"ONCE"|ASSAULT'))
        if re.search(r"CSOPT|same card name once|Same Name", p):
            need('once per turn for the card name', has('sameName') or has('CORES_DRAW'))
        elif "Can't Stack" in p:
            need("Can't Stack", has('noStack'))
        w = re.search(r'\((?:Start of )?(Your|Opposing|Either) Attack Step\)', p)
        if w:
            need('Attack Step limit', has(r'ttackStep|"ATTACK"|Attack"|ATTACK|BLOCK|LIFE_HIT|BATTLE|attackingOnly|fighting|AMPLIFY|"zone"'))
        if 'uring this turn' in p and 'uring this battle' not in p and has('"battle": true'):
            out['turn written as battle'].append(c['id'])
        body = re.sub(r"can't|cannot", '', p)
        if all(e.get('optional') for e in group) and not re.search(r'\b(can|may|by|up to|if you pay)\b|\u25b6', body, re.I):
            out['mandatory effect can be skipped'].append(c['id'])

got = {k: sorted(set(v)) for k, v in sorted(out.items())}
if '--write' in sys.argv:
    json.dump(got, open(BASE, 'w', encoding='utf-8', newline='\n'), indent=1)
elif '--check' in sys.argv:
    old = json.load(open(BASE, encoding='utf-8'))
    new = {k: [i for i in v if i not in old.get(k, [])] for k, v in got.items()}
    new = {k: v for k, v in new.items() if v}
    print(json.dumps(new) if new else 'timing audit: no new flag')
    sys.exit(1 if new else 0)
else:
    for k, v in got.items():
        print(len(v), k, '|', ', '.join(v))
