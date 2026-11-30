#!/usr/bin/env python3
"""S2 (structure plan): a text-versus-effect audit of every card marked complete.
  python3 tools/card_text_audit.py            -> prints the summary and the first findings
  python3 tools/card_text_audit.py --write    -> rewrites tests/card-text-audit.json (the ratchet baseline: flagged ids, may only shrink)
  python3 tools/card_text_audit.py --check    -> exit 1 when a card is flagged that is not in the baseline
The check is a heuristic on numbers: every number printed in the effect text ("three cards", "BP 5000", "Cost 7") must
appear as a number in the card's executable data (effects, burst, magic, keywords). A number in the text that the data never
mentions means a clause is missing or has the wrong amount. It cannot prove a card right (a number can be present and used
wrongly), so it finds one class of error, the cheapest to find. Numbers inside reminder text in parentheses and the
level / cost / BP of the card itself (they are printed data) are ignored."""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from card_counts import complete as is_complete   # the same definition the progress counts use
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WORDS = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10}
PRINTED = {'id', 'name', 'name_jp', 'type', 'color', 'colors', 'cost', 'reduction', 'reductionAlso', 'reductionAllColors', 'symbols', 'ex_symbols', 'symbolColors', 'levels', 'families', 'text', 'text_partial', 'image', 'block', 'saga', 'rcode', 'bicon', 'collab', 'note', 'icons_verified', 'text_verified_web', 'residual', 'mechanics', 'fxComplete'}
BASE = os.path.join(ROOT, 'tests', 'card-text-audit.json')

def nums_of(text):
    t = re.sub(r'\([^)]*\)', ' ', text)                   # reminder text
    t = re.sub(r'\{\{[^}]*\}\}', ' ', t)                  # wiki templates
    t = re.sub(r'\[LV\d\]|\[Lv\d\]', ' ', t)             # level markers
    out = set()
    for m in re.finditer(r'\b\d[\d,]*\b', t):
        v = int(m.group().replace(',', ''))
        out.add(v)
    for w, v in WORDS.items():
        if re.search(r'\b' + w + r'\b', t): out.add(v)   # lower case only: "Ten Crown" and "Six Heaven" are names
    return out

def leaves(o, acc):
    if isinstance(o, bool) or o is None: return
    if isinstance(o, (int, float)): acc.add(int(o)) if o == int(o) else None
    elif isinstance(o, str):
        for m in re.findall(r'\d+', o): acc.add(int(m))
    elif isinstance(o, list):
        for x in o: leaves(x, acc)
    elif isinstance(o, dict):
        for x in o.values(): leaves(x, acc)

def audit():
    cards = json.load(open(os.path.join(ROOT, 'build', 'all-cards.json'), encoding='utf-8'))
    bad = {}; n = 0
    for c in cards:
        if not is_complete(c) or not (c.get('effects') or c.get('magic') or c.get('burst') or c.get('keywords')): continue
        n += 1
        have = set(); leaves({k: v for k, v in c.items() if k not in PRINTED}, have)
        printed = {c.get('cost')} | {l.get('cores') for l in c.get('levels', [])} | {l.get('bp') for l in c.get('levels', [])}
        miss = sorted(x for x in nums_of(c.get('text', '')) if x not in have and x not in printed and x not in (0, 1))
        # a bare 1 is "one of / a" in too many sentences; BP and costs are already in `printed`
        if miss: bad[c['id']] = miss
    for c in cards:   # class E: a number printed in the clause an effect is tied to (`raw`) that this effect's data never mentions
        if not is_complete(c): continue
        card_level = set(); leaves({k: v for k, v in c.items() if k not in PRINTED and k != 'effects'}, card_level)
        by_raw = {}
        for i, e in enumerate(c.get('effects') or []):
            if e.get('raw'): by_raw.setdefault(e['raw'], []).append(i)
        for raw, idx in by_raw.items():   # one printed clause can feed several effects (a level split, a then-part): count them together
            have = set(card_level)
            for i in idx:
                leaves({k: v for k, v in c['effects'][i].items() if k != 'raw'}, have)
                have.add(len(c['effects'][i].get('actions') or []))
            miss = sorted(x for x in nums_of(raw) if x not in have and x not in (0, 1))
            if miss: bad[f"{c['id']}#{idx[0]}"] = miss
    for c in cards:   # class B: complete, but no executable data at all while the text has an effect clause
        if not is_complete(c) or any(k not in PRINTED for k in c): continue
        t = re.sub(r'\{\{[^}]*\}\}', '', re.sub(r'\([^)]*\)', '', c.get('text', ''))).strip()
        if len(t) > 15 and re.search(r"\[LV|When |Flash|Burst|Main|Destroy|Draw|Discard|BP|core|Soul|can't|unaffected", t, re.I) and not re.search(r'also treated as|as well as', t):
            bad.setdefault(c['id'], ['no effect data'])
    for c in cards:   # class C: the text prints a Burst but the card has no burst data
        if is_complete(c) and re.search(r'\{\{Burst\|', c.get('text', '')) and not c.get('burst'):
            bad.setdefault(c['id'], ['burst'])
    return n, bad

if __name__ == '__main__':
    n, bad = audit()
    if '--write' in sys.argv:
        json.dump(dict(sorted(bad.items())), open(BASE, 'w', encoding='utf-8', newline=''), indent=0); print(f'wrote {len(bad)} flagged ids')
    elif '--check' in sys.argv:
        base = json.load(open(BASE, encoding='utf-8'))
        new = sorted(i for i in bad if i not in base)
        gone = sorted(i for i in base if i not in bad)
        print(f'card_text_audit: {len(bad)} flagged of {n} complete cards; baseline {len(base)}; new {len(new)}; fixed {len(gone)}')
        for i in new[:10]: print('  NEW', i, bad[i])
        if gone: print('  baseline can shrink: python3 tools/card_text_audit.py --write')
        sys.exit(1 if new else 0)
    else:
        print(f'{len(bad)} of {n} complete cards have a text number the effect data never mentions')
        for i, m in list(bad.items())[:25]: print(' ', i, m)
