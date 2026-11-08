#!/usr/bin/env python3
"""Lore data per card (v0.131.0 U14g flavor; 2026-11-08 illustrator + family, ID based): reads the card pages of the Fandom wiki
(battle-spirits.fandom.com) through its MediaWiki API and writes
  data/index/flavor.json     = { card id: "English flavor text" }
  data/index/card-meta.json  = { card id: [illustrator, family] }          (empty string when the source has none)
  docs/reports/lore-coverage.md                                            (filled vs empty, pages not found)

  python3 tools/fetch_flavor.py            -> fetch the missing pages (cached in build/flavor-cache.json), write the indexes
  python3 tools/fetch_flavor.py --offline  -> re-parse the cache only, no network

Read-only GET requests, one at a time, 50 titles per call, 1 s apart, redirects followed (polite use of the wiki API); idempotent: cached pages are
never fetched again. A page lists one `setN` per printing with `enflavorN` / `flavorN`, `artistN` / `illustN`, `familyN`: the printing whose set equals
the set prefix of our card id is used (same-name cards of different sets differ), else the first printing that has the field.
Flavor text is card text, so it stays data (data/index), never code. Nothing is invented: a field the page does not have stays empty."""
import json, os, re, sys, time, urllib.parse, urllib.request, glob

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data/index/flavor.json')
META = os.path.join(ROOT, 'data/index/card-meta.json')
CACHE = os.path.join(ROOT, 'build/flavor-cache.json')
API = 'https://battle-spirits.fandom.com/api.php'
UA = 'aeterna-card-data/1.0 (read-only, batched)'
CJK = re.compile('[぀-ヿ㐀-鿿]')


def api(params):
    q = urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    req = urllib.request.Request(API + '?' + q, headers={'User-Agent': UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2 + attempt * 3)


def clean(t):
    t = re.sub(r'<br\s*/?>', ' ', t, flags=re.I)
    if '|-|' in t: t = re.sub(r'^\s*(<tabber>)?\s*[A-Za-z ]{1,20}=\s*', '', t.split('|-|')[0])   # tabber of versions (Normal / Secret): the first tab (2026-11-08: the Secret tab leaked into the text)
    t = re.split(r'\|\s*(?:jp|en)?flavor\d*\s*=', t, flags=re.I)[0]      # a parameter that leaked into the text
    if CJK.search(t): return ''                                          # Japanese text: the Lore tab is English only
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r'\{\{[^{}|]*\|([^{}|]*)[^{}]*\}\}', r'\1', t)
    t = t.replace("'''", '').replace("''", '')
    t = re.sub(r'^\s*<tabber>\s*[^=<]{1,20}=\s*', '', t)                 # a tabber wrapped around the field: keep the first tab's text
    t = re.sub(r'<br\s*(?=[^\w/>])', ' ', t); t = re.sub(r'</?[a-z]+>', '', t, flags=re.I)   # stray <br—, <i>..</i>
    if '{{' in t or '}}' in t or '<' in t: return ''                       # unresolved template or markup: leave it out rather than show it
    return re.sub(r'\s+', ' ', t).strip()


PARAM = re.compile(r'(?:^|\n|\s)\|\s*([A-Za-z]+?)(\d*)\s*=')


def params(wikitext):
    """-> [(name lower, index '1'.., raw value)] for every `| name[N] = value` of the page, in order (same-line parameters split too)"""
    ms = list(PARAM.finditer(wikitext))
    return [(m.group(1).lower(), m.group(2) or '1', wikitext[m.end():(ms[i + 1].start() if i + 1 < len(ms) else len(wikitext))].split('\n}}')[0].strip())
            for i, m in enumerate(ms)]


def plain(t):
    """link / template / markup stripped to one line ('' when nothing readable is left): illustrator and family"""
    t = re.sub(r'<br\s*/?>', ', ', t, flags=re.I)
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r"<[^>]+>|\{\{[^{}]*\}\}|''+", '', t)
    t = t.split('}}')[0].split('|')[0]                                    # the table ended or another parameter follows on the same line (2026-11-08: Gallery text leaked)
    t = re.sub(r'\s*,\s*(,\s*)*', ', ', t)
    return re.sub(r'\s+', ' ', t).strip(' ,')


def printings(wikitext):
    """-> {index: {'set','flavor','illustrator','family'}}; enflavorN wins over the plain `flavorN` (2026-11-08: 905 cards had only `flavor`, never read)"""
    out = {}
    for name, n, v in params(wikitext):
        d = out.setdefault(n, {})
        if name == 'set': d['set'] = v.upper().strip()
        elif name == 'enflavor': d['flavor'] = clean(v)
        elif name == 'flavor' and not d.get('flavor'): d['flavor'] = clean(v)
        elif name in ('artist', 'illust'): d['illustrator'] = plain(v)
        elif name == 'family': d['family'] = plain(v)
    return out


def pick(pr, prefix):
    """-> (fields, matched by set): the printing whose set equals the card's set prefix, a missing field falls back to the first printing that has it"""
    keys = sorted(pr, key=int)
    own = next((pr[k] for k in keys if pr[k].get('set') == prefix), None)
    res = {}
    for f in ('flavor', 'illustrator', 'family'):
        v = (own or {}).get(f) or next((pr[k][f] for k in keys if pr[k].get(f)), '')
        if v: res[f] = v
    return res, own is not None


def our_cards():
    cards = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'data/cards/saga-*.json'))):
        d = json.load(open(f, encoding='utf8'))
        cards += d if isinstance(d, list) else d.get('cards', [])
    return [(c['id'], c['name']) for c in cards if not c.get('token')]


def report(cards, index, meta, stats, cache):
    ill = sum(1 for v in meta.values() if v[0]); fam = sum(1 for v in meta.values() if v[1]); n = len(cards)
    nopage = [c for c, nm in cards if not cache.get(nm)]
    lines = ['# Lore data coverage (generated by tools/fetch_flavor.py, do not edit)', '',
             'Source: Fandom wiki MediaWiki API (https://battle-spirits.fandom.com/api.php, read-only, batched, 1 s between calls); page = card name, printing chosen by the set prefix of the card number.', '',
             '| field | cards filled | cards empty |', '|---|---|---|',
             f'| flavor text (English) | {len(index)} | {n - len(index)} |',
             f'| illustrator | {ill} | {n - ill} |',
             f'| family | {fam} | {n - fam} |', '',
             f'Printing match: {stats["matched_set"]} cards by set prefix, {stats["fallback_first"]} fell back to the first printing, {len(nopage)} have no wiki page.', '',
             f'Cards without a wiki page ({len(nopage)}): ' + ', '.join(nopage[:400]) + (' ...' if len(nopage) > 400 else ''), '']
    open(os.path.join(ROOT, 'docs/reports/lore-coverage.md'), 'w', encoding='utf8', newline='\n').write('\n'.join(lines))


def main():
    offline = '--offline' in sys.argv
    cards = our_cards()
    names = sorted({n for _, n in cards})
    cache = json.load(open(CACHE, encoding='utf8')) if os.path.exists(CACHE) else {}
    todo = [n for n in names if n not in cache]
    if offline:
        todo = []
    print(f'{len(cards)} cards, {len(names)} names, {len(todo)} to fetch', flush=True)
    for i in range(0, len(todo), 50):
        batch = todo[i:i + 50]
        r = api({'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1, 'titles': '|'.join(batch)})
        q = r.get('query', {})
        back = {}
        for k in ('normalized', 'redirects'):
            for x in q.get(k, []):
                back[x['to']] = x['from']
        found = {}
        for p in q.get('pages', []):
            revs = p.get('revisions')
            if not revs:
                continue
            title = p['title']; src = back.get(title, title); src = back.get(src, src)
            found[src] = found[title] = revs[0]['slots']['main']['content']
        for n in batch:
            cache[n] = found.get(n, '')
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        json.dump(cache, open(CACHE, 'w', encoding='utf8'), ensure_ascii=False)
        print(f'  {min(i + 50, len(todo))}/{len(todo)}', flush=True)
        time.sleep(1)
    prev = json.load(open(OUT, encoding='utf8')) if os.path.exists(OUT) else {}
    index, meta, stats = {}, {}, {'matched_set': 0, 'fallback_first': 0}
    for cid, name in cards:
        txt = cache.get(name, '')
        if not txt:
            if cid in prev: index[cid] = prev[cid]
            continue
        res, hit = pick(printings(txt), cid.split('-')[0].upper())
        stats['matched_set' if hit else 'fallback_first'] += 1
        if res.get('flavor') and (hit or cid not in prev): index[cid] = res['flavor']
        elif cid in prev: index[cid] = prev[cid]       # an older entry stays unless the page has this exact printing (set prefix) with a text
        if res.get('illustrator') or res.get('family'): meta[cid] = [res.get('illustrator', ''), res.get('family', '')]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for path, data in ((OUT, index), (META, meta)):
        with open(path, 'w', encoding='utf8', newline='\n') as f:
            json.dump(dict(sorted(data.items())), f, ensure_ascii=False, indent=0, separators=(',', ':'))
    print(f'flavor {len(index)}, illustrator {sum(1 for v in meta.values() if v[0])}, family {sum(1 for v in meta.values() if v[1])} of {len(cards)} cards; set-matched {stats["matched_set"]}, first-printing fallback {stats["fallback_first"]}')
    report(cards, index, meta, stats, cache)


if __name__ == '__main__':
    main()
