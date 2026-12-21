#!/usr/bin/env python3
"""I0 baseline (docs/ai/engine-and-bot-plan.md, section 3b): complete cards per release, read from CHANGELOG.md.

Each release note states its complete count (for example "complete 3,213"). This script lists the count per release, the
release-to-release gain, and the top residual blockers from docs/reports/residual-blockers.md. It measures no time per card:
the repo keeps no per-card timing, so that number stays unknown (the plan's I0 gate asks for it and it is recorded as missing).

    python3 tools/i0_baseline.py [--last 30]
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def releases(text):
    """(version, complete count or None) for each '## vX.Y.Z' section, newest first."""
    out = []
    parts = re.split(r'^## (v\d+\.\d+\.\d+)[^\n]*$', text, flags=re.M)
    for ver, body in zip(parts[1::2], parts[2::2]):
        m = re.findall(r'[Cc]omplete(?: cards)?[ :]+([\d,]{4,6})', body)
        out.append((ver, int(m[-1].replace(',', '')) if m else None))
    return out


def blockers(path, top=8):
    rows = []
    for line in path.read_text(encoding='utf8').splitlines():
        m = re.match(r'\|\s*(\w+)\s*\|\s*partial\s*\|\s*(\d+)\s*\|', line)
        if m:
            rows.append((m.group(1), int(m.group(2))))
    return rows[:top]


def main():
    last = int(sys.argv[sys.argv.index('--last') + 1]) if '--last' in sys.argv else 60
    rel = [(v, n) for v, n in releases((ROOT / 'CHANGELOG.md').read_text(encoding='utf8'))[:last] if n is not None]
    print('| Release (notes state a complete count) | Complete | Gain to the next newer stated point |')
    print('|---|---|---|')
    for i, (ver, n) in enumerate(rel):
        step = f'{rel[i - 1][1] - n:+,d}' if i else ''   # older point is below this row
        print(f'| {ver} | {n:,} | {step} |')
    print()
    print('| Residual blocker (partial) | Cards |')
    print('|---|---|')
    for tag, n in blockers(ROOT / 'docs/reports/residual-blockers.md'):
        print(f'| {tag} | {n:,} |')
    print()
    print('Time per card: not recorded in the repo (I0 gate: unknown until measured).')


if __name__ == '__main__':
    main()
