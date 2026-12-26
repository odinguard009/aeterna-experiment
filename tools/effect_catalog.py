#!/usr/bin/env python3
"""Effect catalogue: printed sentence pattern -> effect data ("formula") -> cards that prove it (owner idea 2026-12-26).

  python3 tools/effect_catalog.py draft ID [ID ...]   draft the effects of a card from complete cards with the same paragraphs
  python3 tools/effect_catalog.py coverage            partial cards by number of paragraphs without a formula (default scope: all)
  python3 tools/effect_catalog.py audit               complete cards whose data differs from other complete cards with the same paragraph
  python3 tools/effect_catalog.py write               docs/reports/effect-catalog.md (patterns in English)

A paragraph is a head (levels, timing) and its sentences. Numbers, names, families and colours are slots: the catalogue stores the pattern, a draft
puts the values of the new card in. A draft is a proposal: it is read against the text twice and run in the engine before a card is marked complete.
Japanese text: --text FILE (default build/pilot/pages.json, git-ignored). It is only read; the report uses the English texts of data/cards."""
import collections, glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(ROOT)
ARG = sys.argv[1:]
TEXT = ARG.pop(ARG.index('--text') + 1) if '--text' in ARG else 'build/pilot/pages.json'
load = lambda p: json.load(open(p, encoding='utf8'))
C = {c['id']: c for f in sorted(glob.glob('data/cards/saga-*.json')) for c in load(f)}
R = load(TEXT) if os.path.exists(TEXT) else {}
FAM = load('data/glossary/family-names-jp-en.json')
COL = {'赤': 'red', '紫': 'purple', '緑': 'green', '白': 'white', '黄': 'yellow', '青': 'blue'}
NAME = collections.defaultdict(set)
for k, r in R.items():
    if k in C and r.get('nameJp'): NAME[r['nameJp']].add(C[k]['name'])
SPLIT = re.compile(r'(?=［(?:Lv|フラッシュ|メイン|バースト|セット中)|【(?:合体中|契約域|神域|OC中|煌臨中)|《OC条件)')
SLOT = re.compile(r'「([^」]*)」|(\d+)|((?:赤|紫|緑|白|黄|青)(?:/(?:赤|紫|緑|白|黄|青))*)(?=の|1色|シンボル|/)')
FIELDS = ('manifest', 'mirage', 'contractAdvent', 'highSpeed', 'highSpeedIf', 'costAlt', 'costPer', 'handCost', 'accel', 'overCount', 'brave')

def paragraphs(k):
    t = re.sub(r'\s+', '', ''.join(R[k]['textJp']).replace('(', '（').replace(')', '）'))
    return [x for x in SPLIT.split(t) if x]

def shape(p):
    """(pattern, levels, slots). The levels of the head are taken from the new card itself, never from the example."""
    m = re.match(r'［((?:Lv\d[-ｰ]?)+)(：[^］]*)?］', p); lv = [int(x) for x in re.findall(r'Lv(\d)', m[1])] if m else None
    body = ('［Lv' + (m[2] or '') + '］' + p[m.end():]) if m else p
    slots = []
    def sub(q):
        slots.append(('name', q[1]) if q[1] is not None else ('n', int(q[2])) if q[2] else ('color', q[3])); return '「N」' if q[1] is not None else '#' if q[2] else '色'
    return SLOT.sub(sub, body), lv, slots

def strip(e): return {k: v for k, v in e.items() if k != 'raw'}
def english(k): return [x.strip() for x in re.split(r'\n\s*\n|\n(?=\[LV|\{\{)', C[k].get('text') or '') if x.strip()]

TIMING = [('召喚', ('SUMMONED',)), ('アタック時', ('ATTACKS',)), ('アタック/', ('ATTACKS',)), ('ブロック', ('BLOCKS', 'ATTACKS')), ('破壊', ('DESTROYED', 'LEAVES')), ('煌臨', ('ADVENT',)), ('バトル時', ('ATTACKS',)), ('エンドステップ', ('END_STEP',)), ('配置', ('SUMMONED',))]
def align(k):
    """effects of a complete card per paragraph: by level + trigger of the head; None when it is not certain"""
    P = paragraphs(k); eff = [strip(e) for e in C[k].get('effects') or []]; en = english(k); sq = lambda s: re.sub(r'\W+', '', s).lower()
    if len(P) == 1: return [eff]
    out = [[] for _ in P]; heads = [(shape(p)[1], [T for w, T in TIMING if w in p.split('』')[0]] if '『' in p else []) for p in P]
    for e in C[k].get('effects') or []:
        raw = sq(e.get('raw') or ''); hit = [i for i, x in enumerate(en) if raw and (raw in sq(x) or sq(x) in raw)] if len(en) == len(P) else []
        if len(hit) != 1:      # by the levels and the timing of the head
            hit = [i for i, (lv, T) in enumerate(heads) if lv == e.get('lv')]
            if len(hit) != 1: hit = [i for i in hit if any(e['trigger'] in x for x in heads[i][1])]
        if len(hit) != 1: return None
        out[hit[0]].append(strip(e))
    return out

def catalogue(skip=None):
    cat = collections.defaultdict(list)
    for k, c in C.items():
        if c.get('fxComplete') is not True or k not in R or not R[k].get('textJp') or k == skip or c.get('type') == 'Magic': continue
        A = align(k)
        if not A: continue
        for p, e in zip(paragraphs(k), A):
            s, lv, sl = shape(p); cat[s].append((k, lv, sl, e))
    return cat

def en_of(kind, v):
    if kind == 'color': return [COL[x] for x in v.split('/')]
    return sorted(NAME.get(v, [])) + ([FAM[v]] if v in FAM else [])

def fill(effects, old, new, lv0, lv1):
    """put the new card's values in; returns (effects, notes)"""
    notes = []; num = {}; txt = {}
    for (k, a), (_, b) in zip(old, new):
        if a == b: continue
        if k == 'n':
            if num.get(a, b) != b: notes.append(f'number {a} -> {num[a]} or {b}?')
            num[a] = b
        elif k == 'color' and '/' not in a + b: txt[COL[a]] = COL[b]
        else:
            x, y = en_of(k, a), en_of(k, b)
            if len(x) >= 1 and len(y) >= 1:
                for q in x: txt[q] = y[0]
            else: notes.append(f'"{b}" has no English name here')
    keep = {a for (k, a), (_, b) in zip(old, new) if k == 'n' and a == b}
    for a in num:
        if a in keep: notes.append(f'number {a} stands for two values')
    used = set()
    def w(o, key=None):
        if isinstance(o, dict): return {k: (lv1 if k == 'lv' and lv1 and v == lv0 else w(v, k)) for k, v in o.items()}
        if isinstance(o, list): return [w(x, key) for x in o]
        if isinstance(o, bool): return o
        if isinstance(o, int) and o in num: used.add(o); return num[o]
        if isinstance(o, str) and o in txt: used.add(o); return txt[o]
        return o
    out = w(effects)
    for a in list(num) + list(txt):
        if a not in used: notes.append(f'{a} -> {num.get(a, txt.get(a))} not found in the example')
    return out, notes

def pick(cat, s, slots):
    L = cat.get(s) or []
    return max(L, key=lambda x: sum(a == b for a, b in zip(x[2], slots))) if L else None

def draft(k, cat):
    out = []
    for p in paragraphs(k):
        s, lv, sl = shape(p); ex = pick(cat, s, sl)
        if not ex: out.append((p, None, None, [])); continue
        e, notes = fill(ex[3], ex[2], sl, ex[1], lv); out.append((p, e, ex[0], notes))
    return out

J = lambda o: json.dumps(o, ensure_ascii=False, sort_keys=True)
def partial(): return [k for k, c in C.items() if c.get('fxComplete') is not True and k in R and R[k].get('textJp') and c.get('type') != 'Magic']

if __name__ == '__main__':
    cmd = ARG[0] if ARG else ''
    if cmd == 'draft':
        cat = catalogue()
        for k in ARG[1:]:
            print('##', k, C[k]['name'], C[k]['type'], {f: C[k][f] for f in FIELDS if C[k].get(f)})
            for p, e, ex, notes in draft(k, cat): print(' ', p, '\n    =>', 'NO FORMULA' if e is None else f'{J(e)}  [{ex}]' + (f'  CHECK: {"; ".join(notes)}' if notes else ''))
    elif cmd == 'coverage':
        cat = catalogue(); n = collections.defaultdict(list)
        for k in partial(): n[sum(e is None for _, e, _, _ in draft(k, cat))].append(k)
        print(len(cat), 'patterns;', {a: len(b) for a, b in sorted(n.items())}); print(' '.join(n[0]))
    elif cmd == 'audit':
        cat = catalogue(); same = diff = 0
        for s, L in cat.items():
            if len(L) < 2: continue
            for x in L:
                rest = [y for y in L if y[0] != x[0]]; ex = max(rest, key=lambda y: sum(a == b for a, b in zip(y[2], x[2])), default=None)
                if not ex: continue
                e, notes = fill(ex[3], ex[2], x[2], ex[1], x[1])
                if J(e) == J(x[3]): same += 1
                elif not notes: diff += 1; print(x[0], 'vs', ex[0], '|', s[:150], '\n   ', J(x[3])[:420], '\n   ', J(e)[:420])
        print(same, 'agree;', diff, 'differ')
