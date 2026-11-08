#!/usr/bin/env python3
"""Find (and repair) words that the card import lost from English card text.

The wiki writes cores and some symbols as images ([[File:Soul Core.png|20px]], [[file:Red core.png|20px]]); the 2026-10-14
export and the 26R fetch removed the images, which left gaps such as "Send your  to the Trash" and empty cost brackets
"{{Accel|Cost 4 ()}}" (owner review 2026-11-08). This tool lists every gap and, with --fix, fills it:
  - an empty cost bracket "Cost N ()" from the official card text icons (data/sources/official-fields.json, textJp
    "コストN {white} {white}") in the house form "( (White Core) (White Core))";
  - any gap from a saved wiki dump (build/wiki-cache/*.json, MediaWiki revisions JSON) by reading the image that stands
    after the same words on the card's wiki page.
Usage: python3 tools/text_gaps.py [--fix] [--check] [--names]   (--check exits 1 on any gap; it runs in pre_release_check.sh)
"""
import glob, json, re, sys, html
ROOT = __file__.rsplit('/tools/', 1)[0]
ARTICLE_GAP = re.compile(r"\b(?:(?:[Yy]our|[Tt]he|[Ii]ts|[Tt]heir|having the|with the)(?: \u00a0|\u00a0| {2,}| (?=(?:to|onto|from|on|as)\b(?!-)))|(?:any|a|of)(?: \u00a0|\u00a0| {2,}))(?!one to|\s*$)")
EMPTY = re.compile(r"\(\s*\)")
ICON = {'soulcore': 'Soul Core', 'red': 'Red Core', 'blue': 'Blue Core', 'green': 'Green Core', 'white': 'White Core',
        'yellow': 'Yellow Core', 'purple': 'Purple Core', 'pup': 'Purple Core', 'god': 'God Core', 'all': 'Six-Color Core', 'ultimate': 'Gold Core'}   # 'Gold Core' = the wiki name of the Ultimate symbol

def load_cards():
    out = {}
    for f in sorted(glob.glob(f'{ROOT}/data/cards/*.json')):
        for c in json.load(open(f, encoding='utf-8')):
            out[c['id']] = (f, c)
    return out

def gaps(text):
    res = []
    for m in EMPTY.finditer(text):
        res.append(('empty', m.start(), m.end()))
    for m in ARTICLE_GAP.finditer(text):
        nxt = text[m.end():m.end() + 12]
        if nxt.lstrip(' \u00a0').startswith('('): continue          # "the  (Soul Core)" is only a double space
        if re.match(r'(one|two|three|\d|core|cores|Core|Spirit|card)\b', nxt.strip()) and '  ' not in m.group(0) and ' ' not in m.group(0):
            continue
        res.append(('word', m.start(), m.end()))
    return res

def wiki_pages():
    pages = {}
    for f in glob.glob(f'{ROOT}/build/wiki-cache/*.json'):
        raw = open(f, encoding='utf-8').read()
        raw = raw[raw.index('{'):raw.rindex('}') + 1]
        d = json.loads(raw)
        if 'answer' in d and isinstance(d['answer'], str):
            a = d['answer']; d = json.loads(a[a.index('{'):a.rindex('}') + 1])
        q = d.get('query', {})
        norm = {n['to']: n['from'] for n in q.get('normalized', [])}
        ps = q.get('pages', {}); ps = ps.values() if isinstance(ps, dict) else ps
        for p in ps:
            if 'revisions' not in p: continue
            r = p['revisions'][0]; t = r.get('slots', {}).get('main', {}).get('*') or r.get('*') or r.get('slots', {}).get('main', {}).get('content') or ''
            pages[p['title'].replace('\u00a0', ' ')] = t
    return pages

def wiki_effect_words(t):
    """English effect of a wiki page as plain words, images kept as (Name)."""
    e = t                                   # the whole page: one page can hold several printings (effect, effect2, RV fields)
    def img(mm):
        n = mm.group(1).replace('\u00a0', ' ').replace('_', ' ').rsplit('.', 1)[0].strip()
        n = ' '.join(w[:1].upper() + w[1:] for w in n.split(' '))   # red_core -> Red Core, Soul Core stays
        return f' ({n}) '
    e = re.sub(r'\[\[[Ff]ile:([^|\]]+)[^\]]*\]\]', img, e)
    e = re.sub(r"'''?|<[^>]+>|\{\{[^{}|]*\|?|\}\}|\[\[|\]\]", ' ', e)
    return re.sub(r'\s+', ' ', html.unescape(e)).strip()

def fill_from_wiki(text, g, eff):
    kind, a, b = g
    left = re.sub(r'\s+', ' ', re.sub(r'\{\{[^{}|]*\||\}\}', ' ', text[max(0, a - 60):b])).strip().split(' ')
    for k in (4, 3, 2):
        ws = [w for w in left[-k:] if w]
        if len(ws) < 2: continue
        m = re.search(r'\s+'.join(re.escape(w) for w in ws) + r'\s*\(([^()]{2,30})\)', eff)
        if m: return m.group(1)
    return None

def no_icon_on_wiki(text, a, b, eff):
    """True when the wiki has the same words with nothing between them (a plain double space, not a lost icon)."""
    l = re.findall(r"[\w'-]+", text[max(0, a - 40):b])[-2:]
    r = re.findall(r"[\w'-]+", text[b:b + 30])[:2]
    if len(l) < 2 or len(r) < 1: return False
    flat = ' '.join(re.findall(r"[\w'-]+|\([^()]*\)", eff))
    return re.search(r'\b' + r'\s+'.join(map(re.escape, l + r)) + r'\b', flat) is not None

def fill_empty_wiki(text, a, eff):
    n = re.search(r'(\d+)\s*$', text[max(0, a - 6):a])
    if not n: return None
    order = len(re.findall(r'(?:Cost )?' + n.group(1) + r' \(\s*\)', text[:a]))
    hits = re.findall(r'(?:Cost )?' + n.group(1) + r' \(\s*((?:\([A-Za-z -]+\)\s*)+)\)', eff)
    if not hits: return None
    icons = re.findall(r'\(([A-Za-z -]+)\)', hits[min(order, len(hits) - 1)])
    return '( ' + ' '.join(f'({i})' for i in icons) + ')'

def fill_empty_official(text, a, cid, of):
    o = of.get(cid)
    if not o: return None
    jp = ' '.join(o.get('textJp') or [])
    n = re.search(r'Cost\s*(\d+)\s*$', text[max(0, a - 12):a].strip()) or re.search(r'(\d+)\s*$', text[max(0, a - 6):a].strip())
    if not n: return None
    hits = [m for m in re.finditer(r'コスト' + n.group(1) + r'\s*((?:\{[a-z]+\}\s*)+)', jp)]
    if not hits: return None
    order = len(EMPTY.findall(text[:a]))           # the k-th empty bracket of the card takes the k-th match (same cost first)
    m = hits[min(order, len(hits) - 1)]
    icons = re.findall(r'\{([a-z]+)\}', m.group(1))
    if not all(i in ICON for i in icons): return None
    return '( ' + ' '.join(f'({ICON[i]})' for i in icons) + ')'

def main():
    fix, check, names = '--fix' in sys.argv, '--check' in sys.argv, '--names' in sys.argv
    cards = load_cards()
    of = json.load(open(f'{ROOT}/data/sources/official-fields.json', encoding='utf-8')) if fix else {}
    pages = wiki_pages() if fix else {}
    left, fixed, files = [], 0, {}
    for cid, (f, c) in cards.items():
        t = c.get('text') or ''
        gs = gaps(t)
        if not gs: continue
        if not fix:
            left.append((cid, c['name'], [t[max(0, a - 25):b + 15].replace('\n', ' ') for _, a, b in gs])); continue
        nm = c['name'].replace('\u00a0', ' ')
        eff = wiki_effect_words(pages[nm]) if nm in pages else ''
        new = t
        for kind, a, b in sorted(gs, key=lambda g: -g[1]):
            if kind == 'empty':
                rep = fill_empty_official(new, a, cid, of)
                if rep is None and eff:
                    rep = fill_empty_wiki(new, a, eff)
                if rep: new = new[:a] + rep + new[b:]
            else:
                w = fill_from_wiki(new, (kind, a, b), eff) if eff else None
                if w: new = new[:b].rstrip(' \u00a0') + f' ({w}) ' + new[b:].lstrip(' \u00a0')
                elif eff and no_icon_on_wiki(new, a, b, eff): new = new[:b].rstrip(' \u00a0') + ' ' + new[b:].lstrip(' \u00a0')   # the wiki has no icon here: only a double space
        new = re.sub(r'\) {2,}', ') ', new)
        if new != t:
            c['text'] = new; files[f] = True; fixed += 1
        if gaps(new): left.append((cid, c['name'], [new[max(0, a - 25):b + 15].replace('\n', ' ') for _, a, b in gaps(new)]))
    if fix:
        for f in files:
            data = [cards[k][1] for k in cards if cards[k][0] == f]
            json.dump(data, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(f, 'a', encoding='utf-8').write('\n')
        print(f'text_gaps: fixed {fixed} card(s)')
    if names:
        print('|'.join(sorted({n for _, n, _ in left})))
    else:
        for cid, n, ctx in left[:400]: print(cid, '|', n, '|', ' ;; '.join(ctx[:3]))
    print(f'text_gaps: {len(left)} card(s) with a gap')
    if check and left: sys.exit(1)

if __name__ == '__main__':
    main()
