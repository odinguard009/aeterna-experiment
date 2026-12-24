"""Release a PR: wait for its CI, merge, wait for main CI and the release asset, start Regression and wait for its result.
Usage: python3 -u tools/ship.py <PR> <head SHA> <tag>. Exit code 1 when any step is not a success."""
import json, subprocess, sys, time

R = 'odinguard009/aeterna-experiment'
PR, SHA, TAG = sys.argv[1], sys.argv[2], sys.argv[3]


def gh(*a):
    p = subprocess.run(['gh', *a], capture_output=True, encoding='utf-8', errors='replace')
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def ci(sha):
    for _ in range(80):
        _, out, _ = gh('run', 'list', '-R', R, '--commit', sha, '--workflow', 'CI', '-L', '1', '--json', 'status,conclusion')
        runs = json.loads(out or '[]')
        if runs and runs[0]['status'] == 'completed':
            return runs[0]['conclusion']
        time.sleep(30)
    return 'timeout'


c = ci(SHA)
print('PR CI', c, flush=True)
if c != 'success':
    sys.exit(1)
code, out, err = gh('pr', 'merge', PR, '-R', R, '--merge', '--match-head-commit', SHA)
print('merge', code, out, err, flush=True)
if code:
    sys.exit(1)
_, merge, _ = gh('pr', 'view', PR, '-R', R, '--json', 'mergeCommit', '-q', '.mergeCommit.oid')
m = ci(merge)
print('main CI', m, merge[:8], flush=True)
if m != 'success':
    sys.exit(1)
for _ in range(30):
    _, assets, _ = gh('release', 'view', TAG, '-R', R, '--json', 'assets', '-q', '.assets[].name')
    if assets.endswith('.html'):
        break
    time.sleep(30)
print('asset', assets, flush=True)
if not assets.endswith('.html'):
    sys.exit(1)
code, _, err = gh('api', '-X', 'POST', f'repos/{R}/actions/workflows/regression.yml/dispatches', '-f', 'ref=main', '-f', 'inputs[sims]=30')
print('regression dispatched', code, err, flush=True)
if code:
    sys.exit(1)
time.sleep(45)
r = {}
for _ in range(100):
    _, out, _ = gh('run', 'list', '-R', R, '--workflow', 'regression.yml', '--event', 'workflow_dispatch', '-L', '1', '--json', 'status,conclusion,headSha')
    r = (json.loads(out or '[]') or [{}])[0]
    if r.get('status') == 'completed' and r.get('headSha') == merge:
        break
    time.sleep(30)
ok = r.get('status') == 'completed' and r.get('headSha') == merge and r.get('conclusion') == 'success'
print('regression', r.get('conclusion'), (r.get('headSha') or '')[:8], 'OK' if ok else 'NOT OK', flush=True)
sys.exit(0 if ok else 1)
