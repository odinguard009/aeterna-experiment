#!/usr/bin/env python3
"""Compares the official Japanese text of every complete card with its effect data, one kind of wording at a time (audit of December 2026,
docs/reports/card-sample-2026-12.md). Findings are leads: read the card before changing it.
  python3 tools/text_data_sweep.py            counts per check
  python3 tools/text_data_sweep.py CHECK      the cards of one check, with text and data"""
import collections, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
load = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))
OFF = load('data/sources/official-fields.json'); OFF = OFF.get('cards', OFF)
COL = {'赤': 'red', '紫': 'purple', '緑': 'green', '白': 'white', '黄': 'yellow', '青': 'blue'}
TRIG = {'召喚時': 'SUMMONED', 'アタック時': 'ATTACKS', 'ブロック時': 'BLOCKS', '破壊時': 'DESTROYED', '配置時': 'SUMMONED', '煌臨時': 'ADVENT', '顕現時': 'MANIFEST'}

def walk(x, f):
    if isinstance(x, dict):
        f(x)
        for v in x.values(): walk(v, f)
    elif isinstance(x, list):
        for v in x: walk(v, f)
def clean(x):
    if isinstance(x, dict): return {k: clean(v) for k, v in x.items() if k not in ('raw', 'text')}
    return [clean(v) for v in x] if isinstance(x, list) else x

def checks(c, j):
    d = {k: clean(c[k]) for k in ('effects', 'burst', 'magic', 'brave', 'trashTrigger', 'mirage') if c.get(k)}
    s = json.dumps(d, ensure_ascii=False); body = re.sub(r'（[^）]*）', '', j)
    acts = []; walk(d, lambda x: acts.append(x) if 'do' in x else None)
    # the opposing card must be exhausted / refreshed
    if re.search(r'疲労状態の(?:コスト\d+以下の|BP\d+以下の)?相手の', body) and not re.search(r'exhausted|Exhausted|EXHAUSTED', s): yield 'EXHAUSTED'
    if re.search(r'回復状態の相手の', body) and not re.search(r'refreshed|Refreshed|state', s): yield 'REFRESHED'
    # "other than this card"
    if re.search(r'このスピリット以外の|このアルティメット以外の|このネクサス以外の', body) and not re.search(r'"other"|Other|besides|OTHER|others', s): yield 'OTHER'
    # combined with a Brave
    if re.search(r'【合体(?:中|時)】|［?合体(?:中|時)［?', body) and c['type'] != 'Brave' and '"brave' not in s and 'hasBrave' not in s: yield 'BRAVED'
    # colour named for a card that is not a core symbol
    named = {COL[x] for x in re.findall(r'(赤|紫|緑|白|黄|青)(?:1色)?の(?:相手の|自分の)?(?:スピリット|アルティメット|ネクサス|マジック|カード|創界神|ブレイヴ|シンボル)', body)}
    lack = {x for x in named if x not in s}
    if lack: yield 'COLOUR ' + ','.join(sorted(lack))
    # own timing heads
    for t, e in TRIG.items():
        if re.search(r'『(?:このスピリットの|このアルティメットの|このネクサスの|自分の)?(?:[^』の]{0,8}/)?' + t + '』', body) and e not in s and not (e == 'BLOCKS' and 'alsoBlocks' in s) and not (e == 'ADVENT' and 'alsoAdvent' in s) and not (e == 'ATTACKS' and re.search('attack|Attack|ALLY_LIFE_HIT|BATTLE|UNBLOCK|MUST_BLOCK', s)): yield 'TRIGGER ' + e
    # all / any number
    if re.search(r'相手の(?:スピリット|スピリット/アルティメット|ネクサス)すべてを(?:破壊|疲労|手札|デッキ)', body) and not re.search(r'"all": true|ALL|_EACH|every|"n": (?:99|[1-9]0)|eachOpp', s): yield 'ALL'
    # the owner's own turn only / the opponent's turn only
    st = re.findall(r'『(自分|相手|お互い)の([^』]{2,8}ステップ)』', body)
    if any(w == '相手' for w, _ in st) and not re.search(r'"oppTurn": true|oppAttack|OPP_|opp[A-Z]|EITHER', s): yield 'OPP_STEP'
    if any(w == '自分' for w, _ in st) and not re.search(r'"oppTurn": false|ownAttack|"when": "own|START_STEP|END_STEP|_STEP|MAIN|ALLY_ATTACKS|yourAttack|DRAW_STEP|own[A-Z]', s): yield 'OWN_STEP'
    # card type of a card that is not on the Field
    for typ, en in (('スピリット', 'Spirit'), ('ネクサス', 'Nexus'), ('マジック', 'Magic'), ('ブレイヴ', 'Brave'), ('アルティメット', 'Ultimate')):
        if typ != 'スピリット' and re.search(r'(?:トラッシュ|手札|デッキ|オープン)[^。]{0,40}' + typ + r'カード', body) and en not in s and en.upper() not in s: yield 'ZONE_TYPE ' + en
    # one single colour
    if re.search(r'1色の', body) and not re.search(r'mono|only|Only|"color"|gwColor|single', s): yield 'MONO'
    # "effects of the destroyed cards don't run"
    if re.search(r'効果で(?:破壊した|消滅/破壊した|消滅した)[^。]{0,40}効果[^。]{0,12}(?:発揮させない|発揮しない|発揮できない)', body) and 'noFx' not in s: yield 'NO_FX'
    if '防げない' in body and not re.search(r'ignoreImmune|UNPREVENT|noPrevent|unprevent', s): yield 'UNPREVENTABLE'

def main():
    out = collections.defaultdict(list)
    for c in load('build/all-cards.json'):
        if not c.get('fxComplete') or c.get('residual'): continue
        j = ' / '.join((OFF.get(c['id']) or {}).get('textJp') or [])
        if j:
            for k in checks(c, j): out[k].append((c, j))
    if len(sys.argv) < 2:
        for k, v in sorted(out.items(), key=lambda x: -len(x[1])): print(len(v), k, ' '.join(c['id'] for c, _ in v[:6]))
        return
    for k, v in out.items():
        if k.startswith(' '.join(sys.argv[1:])):
            for c, j in v: print('\n##', k, c['id'], c['type'], j[:600], '\n  ', json.dumps(clean({x: c[x] for x in ('effects', 'burst', 'magic', 'brave') if c.get(x)}), ensure_ascii=False)[:900])
if __name__ == '__main__': main()
