#!/usr/bin/env python3
"""Official Standard sets that are on sale but not in the library (26RSD11, 26RSD12 and 26RCB02 were missing for days before anyone noticed).
  python3 tools/missing_sets.py            offline: data/sources/product-dates.json against data/cards
  python3 tools/missing_sets.py --online   also reads the official product index (read-only) for set codes that product-dates.json does not list,
                                           and asks the official card list for the next promo numbers (RP, RPX, P, PX; RP26-06 and four more were missing for weeks)
Prints one line per missing set or promo card; exit code 1 when there is one."""
import datetime, json, os, re, sys, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CODE = re.compile(r'26R[A-Z]{2}\d\d')


def missing(products, ids, today):
    """Set codes with a sale date up to `today` and no card in the library."""
    have = {i.split('-')[0] for i in ids}
    return sorted((v['date'], k) for k, v in products.items() if CODE.fullmatch(k) and v.get('date') and v['date'] <= today and k not in have)


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read().decode('utf-8', 'replace')


def new_promos(ids, year, on_list):
    """Promo numbers of `year` (two digits) after the last one in the library; three gaps in a row end a series."""
    out = []
    for pre in ('RP', 'RPX', 'P', 'PX'):
        n = max([int(i.split('-')[1]) for i in ids if re.fullmatch(rf'{pre}{year}-\d\d', i)] or [0])
        miss = 0
        while miss < 3:
            n += 1; i = f'{pre}{year}-{n:02d}'
            if on_list(i): out.append(i); miss = 0
            else: miss += 1
    return out


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None


def on_card_list(i):
    """A known number has its own page; an unknown one is redirected to the card list."""
    url = f'https://www.battlespirits.com/cardlist/detail_iframe.php?card_no={i}&card_no2={i}'
    try:
        with urllib.request.build_opener(NoRedirect).open(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40): return True
    except urllib.error.HTTPError as e:
        if e.code in (301, 302): return False
        raise


def main():
    products = json.load(open(os.path.join(ROOT, 'data/sources/product-dates.json'), encoding='utf-8'))['products']
    out = [f'MISSING SET {k} (on sale since {d})' for d, k in missing(products, [c['id'] for c in cardstore.all_cards()], datetime.date.today().isoformat())]
    if '--online' in sys.argv:
        page = get('https://www.battlespirits.com/product/index.php').upper()
        out += [f'NEW SET {k}: on the official product index, not in product-dates.json' for k in sorted(set(CODE.findall(page)) - set(products))]
        ids, y = [c['id'] for c in cardstore.all_cards()], datetime.date.today().year
        out += [f'NEW PROMO {i}: on the official card list, not in the library' for yy in (y, y + 1) for i in new_promos(ids, yy % 100, on_card_list)]
    print('\n'.join(out) or 'every official Standard set on sale' + (' and every promo card' if '--online' in sys.argv else '') + ' is in the library')
    return 1 if out else 0


def selfcheck():
    p = {'26RSD11': {'date': '2026-12-19'}, '26RSD13': {'date': '2027-02-27'}, 'BS77': {'date': '2020-01-01'}}
    assert missing(p, ['26RSD10-001'], '2026-12-24') == [('2026-12-19', '26RSD11')]
    assert missing(p, ['26RSD11-001'], '2026-12-24') == []
    assert new_promos(['RP26-05'], 26, {'RP26-06', 'RP26-08', 'P26-01'}.__contains__) == ['RP26-06', 'RP26-08', 'P26-01']


if __name__ == '__main__':
    selfcheck()
    sys.exit(main())
