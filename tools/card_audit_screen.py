"""Heuristic screen for 'complete' cards (task C): numbers and quantifiers in the printed text that the effect JSON does not carry. Prints flagged cards; a human reads those."""
import json, glob, re, sys
W = {'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10}
cards = {}
for f in glob.glob('data/cards/*.json'):
    for c in json.load(open(f, encoding='utf-8')): cards[c['id']] = c
ids = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'build/audit_ids.json'))
def nums(t):
    t = re.sub(r'\[LV\d\]|\(.*?\)|"[^"]*"', ' ', t)
    out = set()
    for m in re.finditer(r'(\d[\d,]*)|\b(one|two|three|four|five|six|seven|eight|nine|ten)\b', t, re.I):
        v = int(m.group(1).replace(',', '')) if m.group(1) else W[m.group(2).lower()]
        if v > 1 or m.group(2) and v == 1 and False: out.add(v)
    return out
flags = []
for i in ids:
    c = cards[i]; t = c['text']; js = json.dumps(c['effects'])
    have = set(int(x) for x in re.findall(r'\b\d+\b', js))
    miss = sorted(n for n in nums(t) if n not in have and n * 1000 not in have and n % 1000 and True)
    q = []
    if re.search(r'\b(each|every|all)\b', t, re.I) and not re.search(r'"(all|per\w*|each\w*|every)"', js) and 'STATIC' not in js: q.append('quantifier(each/all)')
    if re.search(r'up to', t, re.I) and not re.search(r'upTo|pick|max|"n"', js): q.append('up to')
    if miss or q: flags.append((i, c['name'], miss, q))
print(len(ids), 'checked', len(flags), 'flagged')
for f in flags: print(*f, sep=' | ')
