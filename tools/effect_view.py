#!/usr/bin/env python3
"""S1 (structure plan, docs/ai/aegis-structure-compare.md): generated per-set view of the card EFFECT data.
  python3 tools/effect_view.py          -> writes data/effects/<SET>.json (one file per set code, e.g. BS43, 26RBS01)
  python3 tools/effect_view.py --check  -> exit 1 when data/effects differs from data/cards/saga-*.json
The source of truth stays data/cards/saga-NN.json (31 tools read and write it). This view is generated from it (like
fx-schema.json), never edited by hand: it holds, for every card with an executable effect, only the effect fields
(effects, burst, magic, keywords, mechanics, fxComplete, residual, summonIf ...) keyed by id, so an effect can be reviewed
and diffed on its own, apart from the printed facts. Cards with no effect data (vanilla and not yet compiled) are not listed."""
import json, glob, os, sys, collections
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data', 'effects')
# printed facts and source metadata: not effect data
PRINTED = {'id', 'name', 'name_jp', 'type', 'color', 'colors', 'cost', 'reduction', 'reductionAlso', 'reductionAllColors', 'symbols', 'ex_symbols',
           'symbolColors', 'levels', 'families', 'text', 'text_partial', 'image', 'block', 'saga', 'rcode', 'bicon', 'collab', 'note',
           'icons_verified', 'text_verified_web'}
STATUS = {'fxComplete', 'residual'}

def build():
    sets = collections.defaultdict(list)
    for f in sorted(glob.glob(os.path.join(ROOT, 'data/cards/saga-[0-9][0-9].json'))):
        for c in json.load(open(f, encoding='utf-8')):
            fx = {k: v for k, v in c.items() if k not in PRINTED}
            if set(fx) - STATUS: sets[c['id'].split('-')[0]].append(dict(id=c['id'], **fx))
    return {s: sorted(L, key=lambda c: c['id']) for s, L in sorted(sets.items())}

def text(L): return json.dumps(L, indent=1, ensure_ascii=False) + '\n'

if __name__ == '__main__':
    want = {s + '.json': text(L) for s, L in build().items()}
    have = {os.path.basename(p): open(p, encoding='utf-8', newline='').read() for p in glob.glob(os.path.join(OUT, '*.json'))}
    if '--check' in sys.argv:
        bad = sorted(k for k in set(want) | set(have) if want.get(k) != have.get(k))
        print('effect_view:', 'up to date' if not bad else f'{len(bad)} file(s) out of date: {", ".join(bad[:6])} (run python3 tools/effect_view.py)')
        sys.exit(1 if bad else 0)
    os.makedirs(OUT, exist_ok=True)
    for k in set(have) - set(want): os.remove(os.path.join(OUT, k))
    for k, t in want.items():
        if have.get(k) != t: open(os.path.join(OUT, k), 'w', encoding='utf-8', newline='').write(t)
    print(f'effect_view: {sum(len(json.loads(t)) for t in want.values())} cards with effect data in {len(want)} set files -> data/effects/')
