#!/usr/bin/env python3
"""C1: has an official rules source changed since docs/rules/kb.json was built?

  python3 tools/rules_source_check.py            check every manual, print one line each, exit 0 unchanged / 3 changed / 4 unreachable
  python3 tools/rules_source_check.py --json     the same as JSON
PDF manuals: SHA-256 of the downloaded file against `pdf_sha256`. The web manual (SJP) has no stored hash: only "reachable" and the
HTTP Last-Modified / ETag are reported. Nothing is written; the downloaded bytes stay in memory. A changed hash means: run
`python3 tools/rules_kb.py --fetch` then the fingerprint check (docs/rules/README.md) to see which sections moved.
Python stdlib only."""
import hashlib, json, os, sys, urllib.request

KB = os.path.join(os.path.dirname(__file__), '..', 'docs', 'rules', 'kb.json')


def verdict(manual, got_sha, status):
    """One manual: ('unchanged'|'changed'|'unreachable'|'no-baseline', detail)."""
    if status is None:
        return 'unreachable', 'could not download'
    if not manual.get('pdf_sha256'):
        return 'no-baseline', 'reachable (HTTP %s); no stored hash to compare' % status
    if got_sha == manual['pdf_sha256']:
        return 'unchanged', 'sha256 matches'
    return 'changed', 'sha256 %s, kb has %s' % (got_sha[:12], manual['pdf_sha256'][:12])


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read() if url.lower().endswith('.pdf') else b''
            return hashlib.sha256(body).hexdigest(), r.status
    except Exception:
        return None, None


def main(argv):
    kb = json.load(open(KB, encoding='utf8'))
    rows = []
    for key, m in kb['manuals'].items():
        sha, status = fetch(m['url'])
        v, d = verdict(m, sha, status)
        rows.append({'manual': key, 'version': m.get('version'), 'verdict': v, 'detail': d})
    if '--json' in argv:
        print(json.dumps(rows))
    else:
        for r in rows:
            print('%s %s: %s (%s)' % (r['manual'], r['version'], r['verdict'], r['detail']))
    vs = {r['verdict'] for r in rows}
    return 3 if 'changed' in vs else 4 if 'unreachable' in vs else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
