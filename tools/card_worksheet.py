#!/usr/bin/env python3
"""Worksheet for hand-writing a card: each open sentence with the closest sentences on complete cards and their effect JSON.
`card_worksheet.py ID...`; `card_worksheet.py --draft ID...` prints a patch for k_sweep apply with every
sentence filled into "raw" (the effect is copied from a complete card only when the wording matches, else TODO); ` `card_worksheet.py --pick N` lists the N open Lane K cards whose sentences are closest to proven ones."""
import json, re, sys
sys.path.insert(0, 'tools')
import card_heads as h
import k_sweep

SPLIT = re.compile(r'(?<=\.)\s+(?=[A-Z(\[{])')
TRIG = re.compile(r'^(\[[^\]]*\]\s*)+')

def words(s):
    s = re.sub(r'"[^"]*"', ' NAME ', s)
    s = re.sub(r'\b(Red|Purple|Green|White|Yellow|Blue)\b', 'COL', s)
    s = re.sub(r'\b(\d[\d,]*|one|two|three|four|five|six|seven|eight|nine|ten)\b', 'NUM', s, flags=re.I)
    w = re.findall(r'[a-z]+', s.lower())
    return frozenset(w) | frozenset(a + '_' + b for a, b in zip(w, w[1:]))

def sentences(c):
    """(header, sentence): the header ('[LV1] (When Attacks)') is kept for the reader, the sentence is what gets matched"""
    head = ''
    for line in (c.get('residual') or (c.get('text') or '').split('\n')):
        line = line.strip()
        if not line: continue
        if (TRIG.match(line) or line.startswith('During ')) and len(TRIG.sub('', line).strip('() ')) < 45 and not line.endswith('.'): head = line; continue
        for s in SPLIT.split(TRIG.sub('', line)):
            yield head, s

def proven(cards):
    """printed sentence -> (id, the effects whose raw text holds it, or all of the card's effects)"""
    out = []
    for c in cards:
        if not c.get('fxComplete'): continue
        eff = (c.get('effects') or []) + [c[k] for k in ('magic', 'burst') if c.get(k)]
        if not eff: continue
        for _, s in sentences(dict(c, residual=None)):
            hit = [e for e in c.get('effects') or [] if s in (e.get('raw') or '')]
            out.append((words(s), s, c['id'], hit or eff))
    return out

def best(bank, s, n=2):
    a = words(s)
    scored = sorted(((len(a & w) / len(a | w), -len(json.dumps(e)), i, t, e) for w, t, i, e in bank if a & w), reverse=True)
    seen, out = set(), []
    for sc, _, i, t, e in scored:
        if t in seen: continue
        seen.add(t); out.append((sc, i, t, e))
        if len(out) == n: break
    return out

def draft(c, bank):
    """one effect per printed sentence; the copy is a starting point, numbers and names still have to be read"""
    add = []
    for head, s in sentences(c):
        top = best(bank, s, 1)
        if top and top[0][0] >= 0.6 and len(top[0][3]) == 1 and 'trigger' in top[0][3][0]:      # magic / burst blocks have their own keys
            sc, i, t, e = top[0]
            lv = [int(x) for x in re.findall(r'\[LV(\d)\]', head)]
            add.append(dict({k: v for k, v in e[0].items() if k != 'lv'}, **({'lv': lv} if lv else {}), raw=s, _from=f'{i} {sc:.2f} differs={sorted(w for w in words(s) ^ words(t) if "_" not in w)}', _header=head))
        else:
            add.append({'trigger': 'TODO', 'actions': [], 'raw': s, '_header': head})
    return {'add': add}

def main(argv):
    cards = h.cards(); bank = proven(cards); by = {c['id']: c for c in cards}
    if argv[:1] == ['--pick']:
        S = k_sweep.scope(); skip = k_sweep.ledger()['skip']
        rank = []
        for c in cards:
            if c.get('fxComplete') or c['id'] not in S or c['id'] in skip: continue
            ss = [s for _, s in sentences(c)]
            if not 1 <= len(ss) <= 3: continue
            rank.append((min((b[0][0] if b else 0) for b in (best(bank, s, 1) for s in ss)), c['id']))
        for sc, i in sorted(rank, reverse=True)[:int(argv[1])]: print(i, round(sc, 2))
        return
    if argv[:1] == ['--draft']:
        print(json.dumps({i: draft(by[i], bank) for i in argv[1:]}, ensure_ascii=False, indent=1)); return
    for i in argv:
        c = by[i]
        print(f"\n######## {i} {c['name']} [{c['type']}] cost {c.get('cost')} {c.get('families')}")
        for k in ('effects', 'magic', 'burst'):
            if c.get(k): print('  has', k, json.dumps(c[k], ensure_ascii=False)[:600])
        print('  TEXT', c['text'].replace('\n', ' / '))
        for head, s in sentences(c):
            print(f'> {head} {s}')
            for sc, j, t, e in best(bank, s):
                e = [{k: v for k, v in x.items() if k != 'raw'} for x in e]
                differ = sorted(w for w in words(s) ^ words(t) if '_' not in w)
                print(f'    {sc:.2f} {j} differs={differ}: {t[:200]}\n         {json.dumps(e, ensure_ascii=False)[:420]}')

if __name__ == '__main__':
    main(sys.argv[1:])
