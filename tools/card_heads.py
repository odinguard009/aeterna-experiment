#!/usr/bin/env python3
"""Card-level heads read from the printed text by code, not by a model. Only wording it fully knows; anything else prints nothing.
`card_heads.py ID...` prints {id: {"fields": {...}}} to merge into a k_sweep patch; `--check` compares with every complete card."""
import glob, json, re, sys

HEAD = re.compile(r'\{\{Contract Advent\|([^|{}"&]+?)(?: & C(\d+) or more)?\|\((Either Attack Step|Your Turn)\)\}\}')

def heads(card):
    m = HEAD.findall(card.get('text') or '')
    if len(m) != 1: return {}                     # none, or two heads: leave it to the reader
    fam, c, turn = m[0]
    if 'Cost' in fam: return {}
    out = {'family': fam.split('/'), 'turn': 'EITHER' if turn.startswith('Either') else 'YOURS'}
    if c: out['counterGe'] = int(c)
    return {'contractAdvent': out}

def norm(a):
    a = {k: v for k, v in a.items() if k not in ('freeGe', 'freeTrashGe')}      # a sentence of its own, not part of the head
    c = a.pop('orContract', None)
    if isinstance(a.get('family'), str): a['family'] = [a['family']]
    if c: a['family'] = a['family'] + [f'{c.title()} Contract Spirit']
    if not a.get('counterGe'): a.pop('counterGe', None)
    return a

def cards():
    return [c for f in glob.glob('data/cards/saga-*.json') for c in json.load(open(f, encoding='utf-8'))]

if __name__ == '__main__':
    if sys.argv[1:] == ['--check']:
        seen = 0; bad = []
        for c in cards():
            got = heads(c)
            if not (c.get('fxComplete') and got): continue
            seen += 1; have = c.get('contractAdvent')
            if not have or norm(have) != norm(got['contractAdvent']): bad.append(f"{c['id']} parsed {got['contractAdvent']} shipped {have}")
        print(f'card_heads: {seen} complete cards with the head, {len(bad)} differ'); print('\n'.join(bad)); sys.exit(1 if bad else 0)
    want = set(sys.argv[1:])
    print(json.dumps({c['id']: {'fields': heads(c)} for c in cards() if c['id'] in want and heads(c)}, indent=1))
