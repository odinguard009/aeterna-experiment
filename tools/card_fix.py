"""Edit one card's JSON in data/cards (task C helper): python3 tools/card_fix.py ID 'python expr using c (the card dict)'. Keeps the file format (tools/cardstore.py)."""
import glob, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore
cid, code = sys.argv[1], sys.argv[2]
for p in glob.glob(os.path.join(cardstore.CARD_DIR, '*.json')):
    d = cardstore.load(p)
    for c in d:
        if c['id'] == cid:
            exec(code)
            cardstore.save(p, d); print('fixed', cid, p); sys.exit(0)
sys.exit('not found')
