#!/usr/bin/env node
// B1: shrink a saved fuzz case or port record: removes recorded answers while the replay still fails the same way.
//   node tools/fuzz_min.mjs <case.json> --error <regex> [--out min.json] [--attempts 64]
// A candidate counts as "still failing" only when the replay ran (no divergence earlier than the answer list can explain) and its first
// error matches --error, or with --not-over when the match does not end. A case from another build may diverge: the tool says so and stops.
import { readFileSync, writeFileSync } from 'node:fs';
import { replayPort } from '../packages/engine/headless.mjs';
import { minimizeSequence } from './lib/minimize.mjs';

export async function minimizeCase(rec, still, { attempts = 64, replay = replayPort } = {}) {
  const port = rec.port && rec.port.v === 2 ? rec.port : rec;
  const answers = port.answers || [];
  if (!(await still(await replay(rec)))) return { ok: false, why: 'the full record does not fail that way (other build, or the failure is gone)' };
  const min = await minimizeSequence(answers, async (cand) => {
    const next = rec.port ? { ...rec, port: { ...port, answers: cand } } : { ...port, answers: cand };
    try { return await still(await replay(next)); } catch { return false; }
  }, attempts);
  return { ok: true, before: answers.length, after: min.length, answers: min };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
  if (!a[0] || (!arg('error') && !a.includes('--not-over'))) { console.error('usage: node tools/fuzz_min.mjs <case.json> --error <regex> | --not-over [--out min.json] [--attempts 64]'); process.exit(2); }
  const rec = JSON.parse(readFileSync(a[0], 'utf8')), rx = arg('error') ? new RegExp(arg('error')) : null;
  const still = async (r) => (rx ? !!(r && rx.test(String(r.reason || (r.errors && r.errors[0]) || ''))) : !!(r && r.over === false));
  const r = await minimizeCase(rec, still, { attempts: Number(arg('attempts', 64)) });
  console.log(JSON.stringify({ ok: r.ok, why: r.why, before: r.before, after: r.after }));
  if (r.ok && arg('out')) writeFileSync(arg('out'), JSON.stringify({ ...rec, port: { ...(rec.port || rec), answers: r.answers } }) + '\n');
  process.exit(r.ok ? 0 : 1);
}
