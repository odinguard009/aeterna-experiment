#!/usr/bin/env node
// B3: turn a port record (a saved fuzz case, G.prec, or a playHeadless result) into a frozen regression replay.
//   node tools/replay_scaffold.mjs <record.json> --name <slug> [--note "what it guards"] [--expect-error <regex>]
// Writes tests/replays/<slug>.json = { name, note, expect, port }. tests/unit/replays.test.mjs replays every file there and
// compares with `expect`. Default expect = the replay today: ok, same result and log hash, the final result. With --expect-error
// the file records a bug that is still open: the test then requires that error to keep showing up (flip it to a normal
// replay with `--update` once the bug is fixed). A record from another build that diverges is refused, not written.
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { replayPort } from '../packages/engine/headless.mjs';

export const REPLAY_DIR = fileURLToPath(new URL('../tests/replays/', import.meta.url));

export function expectOf(r, errorRx) {
  if (errorRx) return { error: errorRx };
  return { ok: true, same: r.same !== false, over: !!r.over, final: r.final === undefined ? null : r.final };
}

/** Does the replay result r meet `expect`? Returns '' when it does, else the reason. */
export function checkExpect(r, expect) {
  if (expect.error) {
    const msg = String(r.reason || (r.errors && r.errors[0]) || '');
    return new RegExp(expect.error).test(msg) ? '' : `expected an error matching /${expect.error}/, got "${msg}"`;
  }
  if (!r.ok) return 'replay failed: ' + r.reason;
  if (expect.same && r.same === false) return 'result or log hash differs from the record';
  if (!!r.over !== expect.over) return `over is ${!!r.over}, expected ${expect.over}`;
  if (JSON.stringify(r.final === undefined ? null : r.final) !== JSON.stringify(expect.final)) return 'final result differs';
  return '';
}

export function portOf(rec) { return rec && rec.port && rec.port.v === 2 ? rec.port : rec; }

export async function scaffold(rec, { name, note = '', errorRx = null, replay = replayPort } = {}) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name || '')) return { ok: false, why: 'name must be a lowercase slug (a-z, 0-9, -)' };
  const port = portOf(rec);
  if (!port || port.v !== 2) return { ok: false, why: 'not a port record (v 2)' };
  const r = await replay({ port });
  if (!errorRx && !r.ok) return { ok: false, why: 'the record does not replay on this build: ' + r.reason };
  const expect = expectOf(r, errorRx);
  const miss = checkExpect(r, expect);
  if (miss) return { ok: false, why: miss };
  return { ok: true, file: { name, note, expect, port } };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
  if (!a[0] || !arg('name')) { console.error('usage: node tools/replay_scaffold.mjs <record.json> --name <slug> [--note text] [--expect-error regex]'); process.exit(2); }
  const r = await scaffold(JSON.parse(readFileSync(a[0], 'utf8')), { name: arg('name'), note: arg('note', ''), errorRx: arg('expect-error', null) });
  if (!r.ok) { console.error('refused: ' + r.why); process.exit(1); }
  mkdirSync(REPLAY_DIR, { recursive: true });
  writeFileSync(REPLAY_DIR + r.file.name + '.json', JSON.stringify(r.file) + '\n');
  console.log(`wrote tests/replays/${r.file.name}.json (${(portOf(r.file).answers || []).length} answers, expect ${JSON.stringify(r.file.expect)})`);
}
