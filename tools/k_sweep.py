#!/usr/bin/env python3
"""Lane K sweep (2026-11 upgrade run): finish partial cards whose missing text is short and needs no new engine code.

  python3 tools/k_sweep.py list [--n 40] [--chars 170] [--clauses 2] [--types Spirit,Brave] [--grep REGEX]
      prints the next candidates (not yet in the ledger), one block per card: id, stats, compiled effects, printed text.
  python3 tools/k_sweep.py apply PATCH.json
      PATCH = { id: {"add": [effects appended], "set": [effects replaced], "magic": {...}, "burst": {...},
                     "engine": ["printed sentence a keyword already runs"], "skip": "why it needs engine work" } }
      Every printed sentence must be inside some effect's "raw" or listed in "engine", or nothing is applied.
      A card with add/set/magic/burst becomes complete (fxComplete true, residual removed); a card with "skip" goes to the
      ledger data/kb/k-sweep.json so it is not listed again and its reason counts as demand for a mechanic.
  python3 tools/k_sweep.py apply PATCH.fx      (short form, card-input I3) one line per clause, lines of one card are appended:
      ID TRIGGER [lv=1,2] [once] [optional] : ACTION key=value ... [; ACTION ...]      # values are JSON, or a plain word
  python3 tools/k_sweep.py demand      the skip reasons by count (what to build next)
  --scope s0528 (list / twins / demand): only the active wave of the release-date order (tools/release_order.py);
  --scope s0528all (default): every post-BS60 wave at once (owner 2026-11-15: post-BS60 cards first, easiest first across waves);
  --scope all: every partial card (the order before 2026-11-12).
  python3 tools/k_sweep.py twins [--apply]
      partial cards whose printed text is the same (case, spaces and line breaks aside) as a complete card of the same type
      with the same number of levels: the effect fields are copied from that twin (reprints). Twins that disagree with each
      other are left alone.

Every card is read in full against its printed text by the session before it is patched; `node tools/k_sweep_check.mjs ID...`
then shows how the engine parses and words each patched card. The format of the data files is kept (indent 1, no final newline)."""
import sys, json, glob, re, os, collections, shlex, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LEDGER = os.path.join(ROOT, 'data/kb/k-sweep.json')

def load():
    return cardstore.load_sagas()
def ledger():
    try: return json.load(open(LEDGER, encoding='utf-8'))
    except FileNotFoundError: return {'skip': {}, 'done': []}
def save_ledger(L):
    open(LEDGER, 'w', encoding='utf-8', newline='').write(json.dumps(L, ensure_ascii=False, indent=1, sort_keys=True) + '\n')
def arg(k, d):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
def scope():
    """None = no limit; else the ids of the active release-date wave (owner order S-0528, 2026-11-12)"""
    sc = arg('--scope', 's0528all')
    if sc == 'all': return None
    if sc not in ('s0528', 's0528all'): sys.exit('--scope must be s0528, s0528all or all')
    import release_order
    d = release_order.build()
    if sc == 's0528all':      # owner 2026-11-15: every post-BS60 card before any older card; easiest first across all waves
        print('-- scope s0528all: every wave from BS60 on', file=sys.stderr); return release_order.scope_ids(d, 'all')
    print(f"-- scope s0528: {d['activeWave'] or 'scope complete'} wave", file=sys.stderr)
    return release_order.scope_ids(d)

def cmd_list():
    n, chars, cl = int(arg('--n', 40)), int(arg('--chars', 170)), int(arg('--clauses', 2))
    types = set(arg('--types', 'Spirit,Brave,Nexus,Magic,Ultimate').split(',')); rx = re.compile(arg('--grep', '.'), re.I)
    L = ledger(); seen = set(L['skip']) | set(L['done']) | set(L.get('blocked', {})); out = 0; total = 0; S = scope()
    for p, cards in load().items():
        for c in cards:
            r = c.get('residual')
            if c.get('fxComplete') is not False or not isinstance(r, list) or c['id'] in seen or c['type'] not in types or (S is not None and c['id'] not in S): continue
            if len(r) > cl or sum(len(x) for x in r) > chars or not rx.search(' '.join(r)): continue
            total += 1
            if out >= n: continue
            out += 1
            lv = '/'.join(f"{l.get('cores')}c{l.get('bp') or ''}" for l in c.get('levels') or [])
            fx = {k: c[k] for k in ('effects', 'magic', 'burst') if c.get(k)}
            print(f"## {c['id']} {c['type']} {c.get('color')} cost{c.get('cost')} LV {lv} fam {','.join(c.get('families') or [])}")
            if fx: print('  HAS ' + json.dumps(fx, ensure_ascii=False, separators=(',', ':')))
            print('  TEXT ' + re.sub(r'\s*\n\s*', ' / ', (c.get('text') or '').strip()))
            print('  LEFT ' + ' // '.join(r))
    print(f'-- listed {out} of {total} open candidates (chars<={chars}, clauses<={cl})')

def short_value(v):
    try: return json.loads(v)
    except ValueError: return v

def short_words(text):
    out = {}
    for w in shlex.split(text, posix=False):      # posix=False keeps the quotes of a JSON value
        k, eq, v = w.partition('=')
        out[k] = short_value(v) if eq else True
    return out

def parse_short(text):
    patch = {}
    for n, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.lstrip().startswith('#'): continue
        head, sep, body = line.partition(' : ')
        h = head.split(None, 2)
        if not sep or len(h) < 2: sys.exit(f'line {n}: expected "ID TRIGGER [fields] : ACTION ..."')
        e = {'trigger': h[1], **short_words(h[2] if len(h) > 2 else '')}
        if 'lv' in e: e['lv'] = [int(x) for x in str(e['lv']).strip('[]').split(',')]
        e['actions'] = []
        for part in body.split(' ; '):
            do, _, rest = part.strip().partition(' ')
            e['actions'].append({'do': do, **short_words(rest)})
        patch.setdefault(h[0], {'add': []})['add'].append(e)
    return patch

def schema_errors(patch):
    js = ("import('./tools/fx_validate.mjs').then(async v=>{const s=(await import('./tools/fx_schema.mjs')).buildSchema();"
          "const p=JSON.parse(require('fs').readFileSync(0,'utf8'));"
          "console.log(JSON.stringify(Object.entries(p).flatMap(([id,q])=>v.cardErrors({effects:q.add},s).map(e=>id+' '+e))))})")
    r = subprocess.run(['node', '-e', js], input=json.dumps(patch), capture_output=True, text=True, encoding='utf-8', cwd=ROOT, check=True)
    return json.loads(r.stdout.strip().splitlines()[-1])

def gate_errors(card, q, families, names):
    """why this patch may not mark the card complete: a printed sentence without an effect, or a family / name no card has"""
    import card_worksheet      # here, not on top: card_worksheet imports this module
    flat = lambda t: re.sub(r'\s+', ' ', t or '').strip()
    after = dict(card, effects=q.get('set', card.get('effects') or []) + q.get('add', []))
    for k in ('magic', 'burst'):
        if k in q: after[k] = q[k]
    raws = [flat(e.get('raw')) for e in (after.get('effects') or []) + [after[k] for k in ('magic', 'burst') if after.get(k)]]
    said = ' '.join(raws + [flat(x) for x in q.get('engine', [])])      # "engine": sentences a keyword or rule already runs
    out = [f'no effect "raw" (or "engine" entry) holds: {s}' for _, s in card_worksheet.sentences(dict(card, residual=None)) if flat(s) not in said]
    def walk(v, k=''):
        if isinstance(v, dict):
            for a, b in v.items(): walk(b, a)
        elif isinstance(v, list):
            for b in v: walk(b, k)
        elif isinstance(v, str):
            if k in ('family', 'families', 'fam') and v not in families: out.append(f'no card has the family "{v}"')
            if k in ('name', 'names', 'nameHas') and not any(v in n for n in names): out.append(f'no card name holds "{v}"')
    walk([q.get(k) for k in ('set', 'add', 'magic', 'burst')])
    return out

def cmd_apply(path):
    raw = open(path, encoding='utf-8').read()
    if path.endswith('.json'): patch = json.loads(raw)
    else:
        patch = parse_short(raw)
    bad = schema_errors({i: {'add': q.get('set', []) + q.get('add', [])} for i, q in patch.items()})
    if bad: sys.exit('\n'.join(bad))
    todo = [i for i, q in patch.items() if any(e.get('trigger') == 'TODO' or any(k.startswith('_') for k in e) for e in q.get('add', []) + q.get('set', []))]
    if todo: sys.exit('draft not finished (remove "_from"/"_header" after reading each effect, no TODO): ' + ' '.join(todo))
    L = ledger(); files = load(); done = []; missing = set(patch)
    every = [c for cards in files.values() for c in cards]
    families = {f for c in every for f in c.get('families') or []}; names = {c.get('name') or '' for c in every}
    bad = [f"{c['id']}: {e}" for c in every if c['id'] in patch and 'skip' not in patch[c['id']] for e in gate_errors(c, patch[c['id']], families, names)]
    if bad: sys.exit('\n'.join(bad))      # nothing is written when one card fails
    for p, cards in files.items():
        dirty = False
        for c in cards:
            q = patch.get(c['id'])
            if q is None: continue
            missing.discard(c['id'])
            if 'skip' in q: L['skip'][c['id']] = q['skip']; continue
            if c.get('fxComplete') is not False: sys.exit(f"{c['id']} is not a partial card")
            if 'set' in q: c['effects'] = q['set']
            if 'add' in q: c['effects'] = (c.get('effects') or []) + q['add']
            for k in ('magic', 'burst'):
                if k in q: c[k] = q[k]
            for k, v in (q.get('fields') or {}).items():
                if cardstore.group_of(k) == 'printed': sys.exit(f'{c["id"]}: the sweep never changes a printed field ({k}); fix it through the data import')
                c[k] = v
            c['fxComplete'] = True; c.pop('residual', None)
            c['note'] = (c.get('note') or '').split(' Partial card (')[0].rstrip() + ' Completed by hand in the Lane K sweep (2026-11): every printed clause read against the effect JSON.'
            done.append(c['id']); dirty = True
        if dirty: cardstore.save(p, cards)      # the Saga files end without a newline
    if missing: sys.exit('unknown ids: ' + ' '.join(sorted(missing)))
    L['done'] = sorted(set(L['done']) | set(done)); save_ledger(L)
    print(f"completed {len(done)}: {' '.join(done)}"); print(f"skipped {sum(1 for q in patch.values() if 'skip' in q)}")

def norm_text(t):
    t = re.sub(r'^\s*(original \(jap version\)|jap version)\s*=\s*', '', (t or '').lower())
    t = re.sub(r'[\s/]+', ' ', t)
    return re.sub(r'\s*([\[\]\(\)\.,:;])\s*', r'\1', t).strip()
TWIN_FIELDS = ('effects', 'magic', 'burst', 'highSpeed', 'mechanics')      # what a reprint shares with its twin; stats, families and combine data stay the card's own
def cmd_twins(apply):
    files = load(); comp = collections.defaultdict(list)
    for cards in files.values():
        for c in cards:
            if c.get('fxComplete') and (c.get('text') or '').strip(): comp[(c['type'], norm_text(c['text']))].append(c)
    L = ledger(); done = []; held = []; S = scope()
    for p, cards in files.items():
        dirty = False
        for c in cards:
            if c.get('fxComplete') is not False or not (c.get('text') or '').strip() or (S is not None and c['id'] not in S): continue
            T = comp.get((c['type'], norm_text(c['text'])))
            if not T: continue
            if len({json.dumps({k: t.get(k) for k in TWIN_FIELDS}, sort_keys=True) for t in T}) > 1: held.append((c['id'], 'twins disagree')); continue
            t = T[0]
            if t.get('colors') and c.get('colors') != t['colors'] and 'treated as' in norm_text(c['text']): held.append((c['id'], f"{t['id']} treats colours through its own colors field")); continue
            if len(c.get('levels') or []) != len(t.get('levels') or []): held.append((c['id'], f"levels differ from {t['id']}")); continue
            done.append((c['id'], t['id']))
            if not apply: continue
            for k in TWIN_FIELDS:
                if k in t: c[k] = json.loads(json.dumps(t[k]))
                else: c.pop(k, None)
            c['fxComplete'] = True; c.pop('residual', None)
            c['note'] = (c.get('note') or '').split(' Partial card (')[0].rstrip() + f" Completed in the Lane K sweep (2026-11): same printed text as {t['id']}, effects copied from it."
            dirty = True
        if dirty: cardstore.save(p, cards)
    if apply: L['done'] = sorted(set(L['done']) | {a for a, _ in done}); save_ledger(L)
    print(('completed ' if apply else 'would complete ') + str(len(done)) + ': ' + ' '.join(f'{a}<={b}' for a, b in done))
    for a, why in held: print('held', a, why)

def cmd_demand():
    S = scope(); c = collections.Counter(v for k, v in ledger()['skip'].items() if S is None or k in S)
    for k, v in c.most_common(60): print(v, k)

if __name__ == '__main__':
    a = sys.argv[1] if len(sys.argv) > 1 else ''
    if a == 'list': cmd_list()
    elif a == 'apply': cmd_apply(sys.argv[2])
    elif a == 'demand': cmd_demand()
    elif a == 'twins': cmd_twins('--apply' in sys.argv)
    else: print(__doc__)
