#!/usr/bin/env python3
"""Printed symbols, colours and reduction icons of every card, read from the Fandom wiki infoboxes.

The first export read only "[[File:" icons and missed "[[file: Red core.png]]", so about 1,500 cards had 0 symbols
(they removed no Life and reduced no cost), and cards of two or more colours were stored with one (found 2026-12-24).
  python3 tools/card_symbols.py fetch   read the wiki (read-only, about 330 requests) into data/sources/fandom-symbols.tsv
  python3 tools/card_symbols.py check   list the cards of data/cards that differ from that table (exit 1 when any does)
  python3 tools/card_symbols.py apply   write the differences into data/cards
Colours: official-fields.json first, then the wiki. A text "its symbol is also treated as X" is an effect
(STATIC ALSO_TREATED), never part of the printed symbols. A card with several wiki entries that disagree is left alone and listed."""
import collections, json, os, re, sys, time, urllib.parse, urllib.request
import cardstore
API = 'https://battle-spirits.fandom.com/api.php?'
SRC = os.path.join(cardstore.ROOT, 'data', 'sources', '')
TSV = SRC + 'fandom-symbols.tsv'
COLORS = ['red', 'purple', 'green', 'white', 'yellow', 'blue']


def get(p):
    for k in range(5):
        try:
            req = urllib.request.Request(API + urllib.parse.urlencode(dict(p, format='json')), headers={'User-Agent': 'card-data-check/1.0'})
            return json.load(urllib.request.urlopen(req, timeout=90))
        except OSError as e:
            err = e; time.sleep(3 + 5 * k)
    raise err


def icons(s):
    out = []
    for m in re.findall(r'\[\[\s*(?:file|image)\s*:\s*([^|\]]+)', s or '', re.I):
        k = re.sub(r'[\s_]', '', m).lower().rsplit('.', 1)[0]
        c = re.match('|'.join(COLORS), k)
        if k == 'goldcore': out.append('ultimate')
        elif k == 'godcore': out.append('god')
        elif 'six' in k: out.append('all')
        elif c and re.search('gcore|godcore', k): out.append('god-' + c.group())
        elif c and re.search('core|exsymbol', k): out.append(c.group())
        else: out.append('?' + k)
    return sorted(out)


def rows_of(page, text):
    for b in re.split(r'(?=\{\{\s*CardTable)', text)[1:]:
        g = lambda k: (re.search(r'\n\s*\|\s*' + k + r'\s*=[ \t]*(.*)', b) or [None, ''])[1]
        cols = []
        for k in ['color'] + [f'color{i}' for i in range(2, 7)]:
            cols += [x for x in re.findall('|'.join(COLORS), g(k).lower()) if x not in cols]
        yield [page, re.sub(r'\.\w+$', '', g('image').strip()).replace(' ', ''), re.sub(r'\D', '', g('cost')), ' '.join(cols), ' '.join(icons(g('symbols'))), ' '.join(icons(g('reductions')))]


def fetch():
    pages = {}
    for t in ('Template:CardTable', 'Template:CardTable2', 'Template:CardTable3'):
        c = {}
        while True:
            r = get({'action': 'query', 'generator': 'embeddedin', 'geititle': t, 'geilimit': 50, 'geinamespace': 0, 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', **c})
            for p in r.get('query', {}).get('pages', {}).values():
                x = p.get('revisions', [{}])[0].get('slots', {}).get('main', {}).get('*')
                if x: pages[p['title']] = x
            if 'continue' not in r: break
            c = r['continue']; time.sleep(.25)
    write(pages)


def write(pages):
    rows = sorted({'\t'.join(r) for p, x in pages.items() for r in rows_of(p, x) if r[4] or len(r[3].split()) > 1 or r[5]})
    open(TSV, 'w', encoding='utf-8', newline='\n').write('page\timage\tcost\tcolors\tsymbols\treductions\n' + '\n'.join(rows) + '\n')
    print(f'{len(pages)} pages, {len(rows)} rows -> {TSV}')


norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\(.*?\)', '', s or '').lower())


def tables():
    img, page, name = (collections.defaultdict(list) for _ in range(3))
    for l in open(TSV, encoding='utf-8').read().split('\n')[1:]:
        if not l: continue
        p, i, cost, cols, sym, red = l.split('\t'); r = (cols.split(), sym.split(), red.split())
        if i: img[i].append(r)
        page[p].append(r)
        if norm(p): name[norm(p), cost].append(r)
    src = {}
    for f in ('fandom-cards-bs01-bs77', 'fandom-cards-26r', 'fandom-saga60-en'):
        d = json.load(open(f'{SRC}{f}.json', encoding='utf-8'))
        for c in (d['cards'] if 'cards' in d else [dict(v, id=k) for k, v in d.items() if isinstance(v, dict)]) if isinstance(d, dict) else d:
            if c.get('source'): src[c['id']] = urllib.parse.unquote(c['source'].split('/wiki/')[-1]).replace('_', ' ')
    off = json.load(open(SRC + 'official-fields.json', encoding='utf-8'))
    extra = json.load(open(SRC + 'official-extra.json', encoding='utf-8'))['cards']      # a two-sided card (id with a T) is its BACK side there
    return img, page, name, src, {**{k: v for k, v in extra.items() if '-T' not in k}, **off}


# read from the card picture: the wiki infobox has no symbol for these
PICTURE = {'BS46-074': ['blue'], 'BS15-062': ['red'], 'SD48-X03': ['god']}


def pick(c, t, col):
    """the wiki rows of a card that carry the wanted column: by picture name (the card id), by source page, by name + cost"""
    img, page, name, src, _ = t
    for l in (img.get(c['id'], []), page.get(src.get(c['id']), []), name.get((norm(c['name']), str(c.get('cost'))), [])):
        l = [r for r in l if r[col]]
        if l: return l
    return []


def default_symbols(c, cols, n):
    """what the engine derives without symbolColors (symbolAttrs in 06-rules.js)"""
    if c['type'] == 'Ultimate': return ['ultimate'] * n
    if c['type'] == 'Nexus' and 'Grandwalker' in (c.get('families') or []): return ['god-' + c['color'] if re.search('Contractor', c['name'], re.I) else 'god'] * n
    return None if len(cols) > 1 else [c['color']] * n


def change(c, t):
    """({field: value} that differs, reason it was left alone)"""
    p, why, off = {}, '', t[4].get(c['id'], {})
    cols = c.get('colors') or [c['color']]
    want = off.get('colors') or max((r[0] for r in pick(c, t, 0)), key=len, default=[])
    if c['color'] in want and set(want) - set(cols): cols = cols + [x for x in COLORS if x in want and x not in cols]; p['colors'] = cols
    if c['type'] != 'Magic':
        S = {tuple(PICTURE[c['id']])} if c['id'] in PICTURE else {tuple(r[1]) for r in pick(c, t, 1)}
        if len(S) > 1: why = 'wiki entries disagree'
        elif S:
            s = list(S.pop()); cur = c.get('symbolColors'); n = len(cur) if cur else c.get('symbols', 1)
            if any(x[0] == '?' for x in s): return p, 'unknown icon'
            if n != len(s): p['symbols'] = len(s)
            if cur: p.update({'symbolColors': s} if sorted(cur) != s else {})
            elif default_symbols(c, cols, len(s)) != s: p['symbolColors'] = s
    R = {tuple(r[2]) for r in pick(c, t, 2)}
    if len(R) == 1 and not c.get('reductionAllColors') and not c.get('reductionAlso'):
        r = dict(collections.Counter(R.pop())); have = {k: v for k, v in (c.get('reduction') or {}).items() if v}; o = off.get('reductionBy')
        if not any(k[0] == '?' for k in r) and r != have and (o is None or all(r.get(k, 0) == v for k, v in o.items())): p['reduction'] = r
    return p, why


def main(mode):
    t = tables(); n = collections.Counter(); left = []
    for f, d in cardstore.load_sagas().items():
        hit = False
        for c in d:
            if c.get('token') or not c.get('color'): continue
            p, why = change(c, t)
            if why: left.append(c['id'])
            if not p: continue
            hit = True; n['cards'] += 1; n.update(p.keys())
            if mode == 'check': print(c['id'], c['name'], {k: (c.get(k), v) for k, v in p.items()})
            new = {}
            for k, v in c.items():
                new[k] = p.pop(k) if k in p else v
                if k == 'color' and 'colors' in p: new['colors'] = p.pop('colors')
                if k == 'symbols' and 'symbolColors' in p: new['symbolColors'] = p.pop('symbolColors')
            new.update(p); c.clear(); c.update(new)
        if hit and mode == 'apply': cardstore.save(f, d)
    print(dict(n) or 'every card agrees with the table', '| left alone:', len(left), ' '.join(left))
    return 1 if mode == 'check' and n else 0


if __name__ == '__main__':
    a = sys.argv[1] if len(sys.argv) > 1 else 'check'
    sys.exit(fetch() if a == 'fetch' else main(a))
