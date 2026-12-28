#!/usr/bin/env python3
"""A1/A2 (next-update plan): ties every effect of a card to the printed clause it came from.
  python3 tools/effect_raw.py            -> summary of the mapping (no write)
  python3 tools/effect_raw.py --write    -> fills `raw` (the printed paragraph) where a mapped effect has none, in data/cards/saga-*.json
  python3 tools/effect_raw.py --report   -> writes docs/reports/effect-clauses.md (cards whose printed clauses no effect covers)
How: the card text is cut into paragraphs (tools/compile_effects.paragraphs). Each effect is scored against each paragraph by
(1) the trigger the paragraph's head normally maps to (learned from cards that have exactly one effect and one head), (2) the
level markers, (3) the numbers the effect and the paragraph share, (4) the words of the action names. The best paragraph at or above
a threshold is the effect's `raw`, but only when no second paragraph fits nearly as well (a wrong tie would make the audit blame a good card). A paragraph that no effect took and that carries game text is an UNMATCHED clause. The mapping
is a heuristic: `raw` is a reading aid and an audit input, never read by the engine (the build strips it)."""
import json, glob, re, os, sys, collections
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from compile_effects import paragraphs
import cardstore      # D1: the one way to read and write data/cards

VERSION = re.compile(r'(?m)^\s*(Original \(Jap Version\)|Original|Jap Version|Japanese Ver\.|After Errata|Before Errata|Standard|Eng Version|Eternal)\s*=\s*')
THRESHOLD = 2.0
POSITIONAL = True      # the in-order fallback in map_card

def norm(t): return VERSION.sub('', (t or '').replace('\r', '')).strip()

def split_lv(p):
    m = re.match(r'^((?:\[LV[\d\-]+\]\s*)+)', p)
    if not m: return set(), p
    s = set()
    for x in re.findall(r'\[LV([\d\-]+)\]', m.group(1)):
        a = [int(y) for y in x.split('-') if y]
        if x.count('-') == 1 and len(a) == 2 and a[1] > a[0]: s |= set(range(a[0], a[1] + 1))
        else: s |= set(a)
    return s, p[m.end():].strip()

def heads_of(body):
    """Every timing head near the start: bracketed ("(When Attacks)") and the first "When ..." clause."""
    out = [m.group(1) for m in re.finditer(r'(\([^)]{2,60}\))', body[:90]) if not re.match(r'\((?:Can.t Stack|Once per Turn[^)]*|Soul Core)\)$', m.group(1))]
    m = re.search(r'((?:When|While|At|During)[^,.:]{0,50})[,:]', body[:140])
    if m and m.group(1) not in out: out.append(m.group(1))
    return out

def nums(t):
    t = re.sub(r'\{\{[^}]*\}\}', ' ', t)
    return {int(x.replace(',', '')) for x in re.findall(r'\b\d[\d,]*\b', t)}

def leaf_nums(o, acc):
    if isinstance(o, bool) or o is None: return
    if isinstance(o, (int, float)):
        if o == int(o): acc.add(int(o))
    elif isinstance(o, str): acc.update(int(x) for x in re.findall(r'\d+', o))
    elif isinstance(o, list): [leaf_nums(x, acc) for x in o]
    elif isinstance(o, dict): [leaf_nums(x, acc) for x in o.values()]

def load():
    return cardstore.load_sagas()

def parse(card):
    ps = []
    for p in paragraphs(norm(card.get('text'))):
        lv, body = split_lv(p)
        hs = heads_of(body); ps.append(dict(raw=p, lv=lv, body=body, head=hs[0] if hs else '', heads=hs, nums=nums(body)))
    return ps

def learn(files):
    H = collections.defaultdict(collections.Counter)
    for cards in files.values():
        for c in cards:
            es = [e for e in c.get('effects') or [] if e.get('trigger') != 'STATIC']
            ps_ = [p for p in parse(c) if p['heads']]
            if len(es) == 1 and len(ps_) == 1:
                for h in ps_[0]['heads']: H[h][es[0]['trigger']] += 1
    ok = {}
    for h, cn in H.items():
        tot = sum(cn.values())
        ok[h] = {t for t, n in cn.items() if n >= 2 and n / tot >= 0.15} or ({cn.most_common(1)[0][0]} if tot == 1 else set())
    return ok

def score(e, p, ok):
    s = 0.0
    if e.get('trigger') == 'STATIC':
        s += 0.8 if not p['heads'] else -1.0
    elif any(e['trigger'] in ok.get(h, ()) for h in p['heads']): s += 2.5
    if ('{{Invoke|' in p['raw']) != bool(e.get('invoke')): s -= 3.0      # an Invoke clause and an Invoke effect belong together
    lv = set(e.get('lv') or [])
    if lv and p['lv']: s += 1.0 if lv & p['lv'] else -2.0
    ne = set(); leaf_nums({k: v for k, v in e.items() if k != 'raw'}, ne)
    common = (p['nums'] & ne) - {0, 1}
    s += 0.8 * len(common)
    if p['nums'] - ne - {0, 1}: s -= 0.4 * len(p['nums'] - ne - {0, 1})
    return s

def map_card(c, ok):
    ps = parse(c); es = c.get('effects') or []
    taken = set(); pairs = {}
    sc = [[score(e, p, ok) for p in ps] for e in es]
    for i, row in enumerate(sc):
        best = max(row, default=0)
        top = [j for j, v in enumerate(row) if v >= THRESHOLD and v >= best - 0.5]
        if len(top) == 1:                         # a clause tied to an effect only when no other paragraph fits about as well
            pairs[i] = top[0]; taken.add(top[0])
    # positional fallback: the compiler writes effects in paragraph order, so when the effects and the game-text paragraphs left over
    # are exactly one each (timed effects only) they pair up, unless the level markers disagree
    for static in ((False,) if POSITIONAL else ()):      # timed effects only: a static paired by position took keyword clauses such as F Change
        ue = [i for i, e in enumerate(es) if i not in pairs and (e.get('trigger') == 'STATIC') == static]
        up = [j for j, p in enumerate(ps) if j not in taken and game_text(p) and bool(p['heads']) != static and not re.match(r'^\{\{Burst', p['body'])]
        if len(ue) == 1 and len(up) == 1:      # exactly one of each: with more, a wrong order would pair the wrong clauses (seen: statics paired with trigger clauses)
            for i, j in zip(ue, up):
                lv = set(es[i].get('lv') or [])
                if lv and ps[j]['lv'] and not (lv & ps[j]['lv']): continue
                pairs[i] = j; taken.add(j)
    return ps, pairs, taken

REMINDER = re.compile(r'^\(.*\)$')
def game_text(p):
    b = re.sub(r'\([^)]*\)', ' ', re.sub(r'\{\{[^}]*\}\}', ' ', p['body'])).strip()
    return len(b) > 12 and not REMINDER.match(p['body'])

def main(a):
    files = load(); ok = learn(files)
    tot = mapped = 0; unmatched = {}; cardsn = 0
    for f, cards in files.items():
        for c in cards:
            if not c.get('effects'): continue
            cardsn += 1
            ps, pairs, taken = map_card(c, ok)
            tot += len(c['effects']); mapped += len(pairs)
            if '--write' in a:
                for i, e in enumerate(c['effects']):
                    if i in pairs and not e.get('raw'): e['raw'] = ps[pairs[i]]['raw']      # a clause that is there was read by a person: never replaced, never dropped
            if c.get('fxComplete') is not False:
                miss = [p['raw'] for j, p in enumerate(ps) if j not in taken and game_text(p)]
                if miss: unmatched[c['id']] = miss
    print(f'{cardsn} cards with effects, {mapped}/{tot} effects tied to a clause ({100*mapped/max(tot,1):.1f}%), {len(unmatched)} complete cards with an unmatched clause')
    if '--write' in a:
        for f, cards in files.items(): cardstore.save(f, cards)
    if '--report' in a:
        L = ['# Unmatched printed clauses (generated by tools/effect_raw.py --report; do not edit)', '',
             f'{len(unmatched)} complete cards have a printed paragraph that no effect was tied to. Most are false alarms of the heuristic; each needs a look.', '', '| Card | Clause |', '|---|---|']
        for i, m in sorted(unmatched.items())[:400]: L.append(f'| {i} | {m[0][:150].replace("|", "/")} |')
        open(os.path.join(ROOT, 'docs/reports/effect-clauses.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    return unmatched

if __name__ == '__main__': main(sys.argv[1:])
