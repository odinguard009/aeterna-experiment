#!/usr/bin/env python3
"""Collab name per collaboration product, for cards the official card list does not cover (PF9 item 8, 2026-11-15).
The official list (tools/apply_official.py) gives `collab` only for the Rebirth products; CB01-CB34, CBX01 and the
collab starter decks had none, so the Library / Deck Builder "Collab" filter offered two names.
Source per set: the official product page slug in data/sources/product-dates.json (only rows with their own date, so a
"before" bound that borrows another product's page is never used); CB01-CB03 have no page and are named from their cards
(CB01: Zetton, Gomora, Red King = Ultraman; CB02 / CB03: Agumon, Zubamon = Digimon). Mixed products (BSC dream boosters,
promos) hold both collab and original cards and are left alone: absent means "not known", never "not collab".
  python3 tools/collab_sets.py           dry run: cards per set
  python3 tools/collab_sets.py --apply   write data/cards (idempotent; a card that already has `collab` is kept)"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore      # D1: the one way to write data/cards
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SLUG = [('rider', 'Kamen Rider'), ('digimon', 'Digimon'), ('gundam', 'Gundam'), ('ultraman', 'Ultraman'), ('evangelion', 'Evangelion'),
        ('aikatsu', 'Aikatsu!'), ('tigerandbunny', 'Tiger & Bunny'), ('godzilla', 'Godzilla'), ('persona', 'Persona')]
BY_CARDS = {'CB01': 'Ultraman', 'CB02': 'Digimon', 'CB03': 'Digimon'}


def sets():
    out = dict(BY_CARDS)
    for k, v in json.load(open(os.path.join(ROOT, 'data/sources/product-dates.json'), encoding='utf-8'))['products'].items():
        src = (v or {}).get('source') or ''
        if not (v or {}).get('date') or 'battlespirits.com/product/' not in src or not re.match(r'(CBX?|SD)\d', k): continue
        page = src.rsplit('/', 1)[-1]
        if 'collabo' not in page and not page.startswith('booster_cb'): continue
        name = next((n for s, n in SLUG if s in page), None)
        if name: out.setdefault(k, name)
    return out


if __name__ == '__main__':
    S, n, per = sets(), 0, {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'data/cards/saga-*.json'))):
        d, ch = cardstore.load(f), False
        for c in d:
            name = S.get(c['id'].split('-')[0])
            if name and not c.get('collab'):
                c['collab'] = [name]; ch = True; n += 1; per[name] = per.get(name, 0) + 1
        if ch and '--apply' in sys.argv:
            cardstore.save(f, d)
    print(len(S), 'sets;', n, 'cards', 'written' if '--apply' in sys.argv else '(dry run)', per)
