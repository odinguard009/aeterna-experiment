#!/usr/bin/env python3
"""Official Standard sets that are on sale but not in the library (26RSD11, 26RSD12 and 26RCB02 were missing for days before anyone noticed).
  python3 tools/missing_sets.py            offline: data/sources/product-dates.json against data/cards
  python3 tools/missing_sets.py --online   also reads the official product index (read-only) for set codes that product-dates.json does not list
Prints one line per missing set; exit code 1 when there is one."""
import datetime, json, os, re, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CODE = re.compile(r'26R[A-Z]{2}\d\d')


def missing(products, ids, today):
    """Set codes with a sale date up to `today` and no card in the library."""
    have = {i.split('-')[0] for i in ids}
    return sorted((v['date'], k) for k, v in products.items() if CODE.fullmatch(k) and v.get('date') and v['date'] <= today and k not in have)


def main():
    products = json.load(open(os.path.join(ROOT, 'data/sources/product-dates.json'), encoding='utf-8'))['products']
    out = [f'MISSING SET {k} (on sale since {d})' for d, k in missing(products, [c['id'] for c in cardstore.all_cards()], datetime.date.today().isoformat())]
    if '--online' in sys.argv:
        r = urllib.request.Request('https://www.battlespirits.com/product/index.php', headers={'User-Agent': 'Mozilla/5.0'})
        page = urllib.request.urlopen(r, timeout=40).read().decode('utf-8', 'replace').upper()
        out += [f'NEW SET {k}: on the official product index, not in product-dates.json' for k in sorted(set(CODE.findall(page)) - set(products))]
    print('\n'.join(out) or 'every official Standard set on sale is in the library')
    return 1 if out else 0


def selfcheck():
    p = {'26RSD11': {'date': '2026-12-19'}, '26RSD13': {'date': '2027-02-27'}, 'BS77': {'date': '2020-01-01'}}
    assert missing(p, ['26RSD10-001'], '2026-12-24') == [('2026-12-19', '26RSD11')]
    assert missing(p, ['26RSD11-001'], '2026-12-24') == []


if __name__ == '__main__':
    selfcheck()
    sys.exit(main())
