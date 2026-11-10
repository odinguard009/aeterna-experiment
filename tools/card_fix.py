"""Edit one card's JSON in data/cards (task C helper): python3 tools/card_fix.py ID 'python expr using c (the card dict)'. Keeps the file format (indent 1 + newline)."""
import json, glob, sys
cid, code = sys.argv[1], sys.argv[2]
for p in glob.glob('data/cards/*.json'):
    d = json.load(open(p, encoding='utf-8'))
    for c in d:
        if c['id'] == cid:
            exec(code)
            open(p, 'w', encoding='utf-8', newline='').write(json.dumps(d, indent=1, ensure_ascii=False) + '\n'); print('fixed', cid, p); sys.exit(0)
sys.exit('not found')
