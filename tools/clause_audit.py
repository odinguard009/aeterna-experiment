#!/usr/bin/env python3
"""Clause audit (2026-11-30): looks for complete cards whose executable data disagrees with the clause printed on the effect (`raw`).
  python3 tools/clause_audit.py                 report: counts per check, provenance, first findings
  python3 tools/clause_audit.py --write         rewrite tests/clause-audit.json (shrink-only baseline: flagged card ids per check)
  python3 tools/clause_audit.py --check         exit 1 when a card is flagged that is not in the baseline
Checks (both use the effect's own `raw`; a `raw` tied to the wrong effect would give a false flag, so read before fixing)
  BATTLE     a BP_MINUS / BP_PLUS / BP_TARGET effect whose own `raw` says "During this battle" but has no `battle:true` (the BP change then lasts the turn)
  OPTIONAL   an effect whose own `raw` says "You can ..." (or "..., you can ...") but is not optional, so a human cannot decline it
  NUMBER     a BP-sized number (1000 or more) in an effect that is printed nowhere on the card (round trip, plan step I4). Values of 90000 and
             up mean "no limit", and one above or below a printed number is a >/>= boundary; both are accepted.
  ONCE       the text says "once per turn" but no limit is in the card data (the baseline cards were checked: their engine handler limits them)
  SAMENAME   the printed limit is by card name but the data limits each copy separately
  LEVEL      an effect's `lv` matches no level heading of the card text
  ULTIMATE   the card names an Ultimate, a clause names only Spirits, and an effect that picks Spirits has no Spirit-only mark (`spiritOnly`,
             `noUlt`, type Spirit): the engine then lets it reach Ultimates (v0.279: 52 such effects). Baseline cards were read and are right.
  TREATED    the card says it is also treated as a colour but neither `colors` nor an ALSO_TREATED effect gives it (checked on every card
             not marked partial, because such a card can lack all effect data).
Tried and NOT shipped: a text-verb check (a printed verb no action can perform, an action family no printed word mentions). On a sample of 12 of
its 240 flags none was a real defect (verbs inside trigger text such as "is destroyed", "Curse", "Return any remaining cards", state words such
as "exhausted"), so it would only add noise. Findings are leads for `bs-card-verify`, not verdicts: read the card, then fix the data or set the
card partial with the clause as its residual.
Provenance (from the card note): compiler = compiled by tools/compile_effects.py / compile_v2.py, hand = completed in a Lane K sweep, other."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cardstore
from card_counts import complete as is_complete

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BASE = os.path.join(ROOT, 'tests', 'clause-audit.json')

PAREN = re.compile(r'\([^)]*\)')
TEMPL = re.compile(r'\{\{[^}]*\}\}')

def provenance(c):
    n = c.get('note') or ''
    if 'Lane K sweep' in n or 'Completed by hand' in n or 'by hand' in n: return 'hand'
    if 'compile_effects' in n or 'compile_v2' in n: return 'compiler'
    return 'other'

TREATED = re.compile(r"This (?:Spirit|Ultimate|Nexus|Brave|card)(?:'s colou?r(?: and symbols?)? (?:is|are)| is) (?:also )?treated as (?:a )?(red|purple|green|white|yellow|blue)", re.I)

def treated_missing(c):
    have = set(c.get('colors') or [c.get('color')])
    for e in c.get('effects') or []:
        if isinstance(e, dict) and e.get('flag') == 'ALSO_TREATED': have |= set(e.get('colors') or [])
    return [('TREATED', x.lower()) for x in TREATED.findall(c.get('text') or '') if x.lower() not in have]

def numbers(x):
    if isinstance(x, dict):
        for k, v in x.items():
            if k != 'raw': yield from numbers(v)
    elif isinstance(x, list):
        for v in x: yield from numbers(v)
    elif isinstance(x, int) and not isinstance(x, bool): yield x

def audit_card(c):
    """-> list of (check, detail)"""
    out = []
    printed = json.dumps([c.get(k) for k in ('text', 'magic', 'brave', 'burst')], ensure_ascii=False).replace(',', '')
    known = {int(n) for n in re.findall(r'\d{3,}', printed)}
    for e in c.get('effects') or []:
        if c.get('text') and isinstance(e, dict) and any(1000 <= v < 90000 and not {v, v - 1, v + 1} & known for v in numbers(e)): out.append(('NUMBER', e.get('trigger')))
        if not isinstance(e, dict) or not e.get('raw'): continue
        raw = re.sub(r'\s+', ' ', PAREN.sub(' ', TEMPL.sub(' ', e['raw'])))
        body = re.sub(r'\[LV[\d\-]+\]', '', raw).strip()
        bp_acts = [x for x in e.get('actions') or [] if isinstance(x, dict) and x.get('do') in ('BP_MINUS', 'BP_PLUS', 'BP_TARGET')]
        if bp_acts and re.search(r'During this battle', body) and not any(x.get('battle') for x in bp_acts):      # only the BP actions have a `battle` option; CANT_BLOCK_OPP is battle-scoped by its own mark (noBlockB / G.battleNo); other actions were not checked
            out.append(('BATTLE', e.get('trigger')))
        if (e.get('trigger') not in ('STATIC', 'ACTIVATE') and not e.get('invoke') and not e.get('optional')
                and not any(x.get('may') or x.get('ask') for x in e.get('actions') or [] if isinstance(x, dict))
                and re.match(r'(?:If [^.]*?, )?[Yy]ou can\b', body)):
            out.append(('OPTIONAL', e.get('trigger')))
    out += once_missing(c) + level_unheaded(c) + ultimate_reach(c)
    return out

ONCE_TEXT = re.compile(r'once per turn|same card name once per turn', re.I)
def once_missing(c):
    """card level, because an effect's `raw` often carries the whole paragraph: ONCE = no limit anywhere in the data; SAMENAME = every printed
    limit is by name but a limited effect counts per card (two copies could both use it)"""
    text = c.get('text') or ''
    n = len(ONCE_TEXT.findall(text))
    if not n: return []
    data = [{k: v for k, v in e.items() if k != 'raw'} for e in c.get('effects') or []]
    blob = json.dumps([data, {k: v for k, v in c.items() if k not in ('text', 'effects', 'note')}])      # card keys such as highSpeedOnce count
    by_name = len(re.findall(r'once per turn\s*:\s*same name|same card name once per turn', text, re.I))
    if by_name == n and any(e.get('once') and not e.get('sameName') for e in data): return [('SAMENAME', 'once')]
    return [] if re.search(r'once"|"once|Once"|"freeTrashGe"', blob) or '"ONCE"' in blob or any(e.get('trigger') == 'ACTIVATE' for e in data) else [('ONCE', 'card')]

def level_set(s):
    out = set()
    for tok in re.findall(r'\[LV([\d\-]+)\]', s):
        n = [int(x) for x in tok.split('-') if x]
        out |= set(range(n[0], n[-1] + 1))
    return out

def level_unheaded(c):
    """LEVEL: an effect works at a set of levels that no level heading of the card text gives (compared with the text, not with `raw`)."""
    heads = {frozenset(level_set(h)) for h in re.findall(r'(?:\[LV[\d\-]+\])+', c.get('text') or '')}
    if not heads: return []
    allowed, effects = heads | {a | b for a in heads for b in heads}, c.get('effects') or []
    split = lambda e, s: len(s) == 1 and any(s <= h for h in heads) and sum(f.get('trigger') == e.get('trigger') for f in effects) > 1      # "cores equal to this Spirit's LV": one effect per level
    return [('LEVEL', e.get('trigger')) for e in effects if e.get('lv') and e.get('trigger') != 'BRAVE' and frozenset(e['lv']) not in allowed and not split(e, frozenset(e['lv']))]

U_OPP = re.compile(r"\b(?:opposing|opponent's) (?:[\w<>=≤≥/'\"-]+ ){0,7}?Spirits?\b(?!/| or| Magic| card| effect|'s effect)", re.I)
U_OWN = re.compile(r"\b(?:of your|your|you control|all) (?:[\w<>=≤≥/'\"-]+ ){0,6}?Spirits?\b(?!/| or| Magic| card| effect| Step)|\bSpirits? you control\b", re.I)
A_OPP = re.compile(r'^(DESTROY|DESTROY_ANY|BOUNCE_OPP|EXHAUST_OPP|HEAVY_EXHAUST_OPP|BP_MINUS|OPP_CORES_TO_(RESERVE|TRASH|VOID)|CANT_BLOCK_OPP|MUST_BLOCK_OPP|TREAT_LV1|TARGET_OPP|DESTROY_TOTAL|OPP_\w*CORES\w*|CANT_ATTACK_BLOCK)$')
A_OWN = re.compile(r'^(BP_PLUS|BP_TARGET|REFRESH_SPIRIT|VOID_TO_CARD|SYMBOL_TARGET|CORE_GIVE_ANY|VOID_TO_MATCHING|SYMBOL_PLUS|AWAKEN)$')
U_SAFE = re.compile(r'"Spirit"|"noUlt"|"ultimate"|"nexus": true|"spiritOnly"|"to": "self"|"to": "subject"|Nexus"')

def flat(x):
    if isinstance(x, dict):
        if 'do' in x: yield x
        for v in x.values(): yield from flat(v)
    elif isinstance(x, list):
        for v in x: yield from flat(v)

def ultimate_reach(c):
    """ULTIMATE: the engine makes a card Spirit-only by itself only when its text names no Ultimate at all."""
    text = re.sub(r'\s+', ' ', TEMPL.sub(' ', c.get('text') or '').replace("'" * 3, ''))
    if not re.search(r'\bUltimates?\b', text): return []
    lone = [x for x in re.split(r'\. |, |\[LV|\]|: ', re.sub(r'Ultimate Trigger', 'UT', text)) if 'Ultimate' not in x]
    opp, own, out = any(U_OPP.search(x) for x in lone), any(U_OWN.search(x) for x in lone), []
    mg = c.get('magic') or {}
    for e in (c.get('effects') or []) + [c.get('burst') or {}] + (list(mg['by'].values()) if mg.get('by') else [mg]):
        if not isinstance(e, dict) or e.get('spiritOnly') or (e.get('match') or {}).get('noUlt'): continue
        raw = TEMPL.sub(' ', e.get('raw') or '')      # an effect whose own sentence names Ultimates and no lone Spirit reaches both
        if re.search(r'\bUltimates?\b', raw) and not any(r.search(x) for x in re.split(r'\. |, |\[LV|\]|: ', raw) if 'Ultimate' not in x for r in (U_OPP, U_OWN)): continue
        if own and (e.get('trigger') == 'STATIC' and e.get('to') in ('own', 'all') or str(e.get('trigger')).startswith('ALLY_') and not e.get('self') and e.get('trigger') != 'ALLY_LIFE_HIT') and not U_SAFE.search(json.dumps(e.get('match') or {})): out.append(('ULTIMATE', e['trigger']))
        for a in flat({k: v for k, v in e.items() if k != 'raw'}):
            if not U_SAFE.search(json.dumps(a)) and (opp and A_OPP.match(a['do']) or own and A_OWN.match(a['do'])): out.append(('ULTIMATE', a['do']))
    return out

def run():
    found = {}
    prov = {}
    for c in cardstore.all_cards():
        if c.get('fxComplete') is False: continue
        for chk, d in (audit_card(c) if is_complete(c) else []) + treated_missing(c):
            found.setdefault(chk, {}).setdefault(c['id'], []).append(d)
            prov.setdefault(chk, {}).setdefault(provenance(c), set()).add(c['id'])
    return found, prov

if __name__ == '__main__':
    found, prov = run()
    base = json.load(open(BASE, encoding='utf-8')) if os.path.exists(BASE) else {}
    if '--write' in sys.argv:
        out = {chk: sorted(ids) for chk, ids in sorted(found.items())}
        with open(BASE, 'w', encoding='utf-8', newline='') as f: f.write(json.dumps(out, indent=1) + '\n')
        print('baseline written:', {k: len(v) for k, v in out.items()}); sys.exit(0)
    new = {chk: sorted(set(ids) - set(base.get(chk, []))) for chk, ids in found.items()}
    new = {k: v for k, v in new.items() if v}
    if '--check' in sys.argv:
        if new: print('clause audit: new flagged cards', json.dumps(new)); sys.exit(1)
        print('clause audit: no new flags'); sys.exit(0)
    for chk, ids in sorted(found.items()):
        pv = {p: len(s) for p, s in prov[chk].items()}
        print(f'{chk}: {len(ids)} cards (provenance {pv})', ' '.join(sorted(ids)[:10]))
