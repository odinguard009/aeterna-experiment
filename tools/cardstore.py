"""D1: the one way tools read and write the card files in data/cards (the Saga files and the other card lists there).
  import cardstore                      (tools/ is on sys.path when a tool runs from the repo)
  cardstore.load(path)                  -> list of cards of one file
  cardstore.load_sagas()                -> {path: cards} for data/cards/saga-NN.json, sorted
  cardstore.all_cards()                 -> every card of the Saga files in file order
  cardstore.save(path, cards)           -> writes the file in the layout it already has (data/cards: indent 1; data/import staging: one
                                           card per line), UTF-8, no CRLF churn, and keeps the file's own trailing newline
  cardstore.dumps(cards, final_newline) -> the text save() writes
  cardstore.split(card)                 -> {'printed': {...}, 'effect': {...}, 'meta': {...}} by data/kb/card-field-groups.json (D2)
  cardstore.join(parts)                 -> the card again (same fields; key order follows the groups)
  cardstore.group_of(field)             -> 'printed' | 'effect' | 'meta' (KeyError for a field no group names)
Every file in data/cards uses this one format (checked by tests/unit/cardstore.test.mjs); a tool that writes there by hand can drift."""
import glob, json, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARD_DIR = os.path.join(ROOT, 'data', 'cards')


def dumps(cards, final_newline=False, style='indent'):
    """style 'indent' = the format of data/cards; 'line' = one card per line (the staging files in data/import)."""
    if style == 'line':
        body = '[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in cards) + '\n]'
    else:
        body = json.dumps(cards, indent=1, ensure_ascii=False)
    return body + ('\n' if final_newline else '')


_GROUPS = None


def groups():
    global _GROUPS
    if _GROUPS is None:
        with open(os.path.join(ROOT, 'data', 'kb', 'card-field-groups.json'), encoding='utf-8') as f:
            j = json.load(f)
        _GROUPS = {g: j[g] for g in ('printed', 'effect', 'meta')}
    return _GROUPS


def group_of(field):
    for g, fields in groups().items():
        if field in fields:
            return g
    raise KeyError('card field in no group (data/kb/card-field-groups.json): ' + field)


def split(card):
    out = {g: {} for g in groups()}
    for k, v in card.items():
        out[group_of(k)][k] = v
    return out


def join(parts):
    card = {}
    for g in ('printed', 'effect', 'meta'):
        card.update(parts.get(g) or {})
    return card


def style_of(raw):
    """'indent' or 'line': the layout a card file's text was written in (a file that matches neither counts as 'indent')."""
    try:
        return 'indent' if json.dumps(json.loads(raw), ensure_ascii=False, indent=1) == raw.rstrip('\n') else 'line'
    except ValueError:
        return 'indent'


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def load_sagas():
    return {f: load(f) for f in sorted(glob.glob(os.path.join(CARD_DIR, 'saga-[0-9][0-9].json')))}


def all_cards():
    return [c for cards in load_sagas().values() for c in cards]


def save(path, cards, style=None, final_newline=None):
    """style / final_newline default to what the file already has; pass them to override (a file that was just regenerated)."""
    keep_nl, keep_style = False, 'indent'
    if os.path.exists(path):
        with open(path, encoding='utf-8', newline='') as f:
            raw = f.read()
        keep_nl, keep_style = raw.endswith('\n'), style_of(raw)
    style = style or keep_style
    final_newline = keep_nl if final_newline is None else final_newline
    with open(path, 'w', encoding='utf-8', newline='') as f:   # newline='': no CRLF churn on Windows
        f.write(dumps(cards, final_newline, style))
