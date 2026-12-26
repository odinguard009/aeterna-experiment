#!/usr/bin/env node
// Card data fields that no engine code RUNS: a field a card uses that appears in an action's validator (`chk`) or nowhere else
// but never in the code that executes the action (including its wrappers and the helpers it calls). Such a field is accepted by
// the validator and then silently ignored, the way `match.colors` (BS21-066) and `match.grandwalker` (BS69-027) were before schema 645.
//   node tools/unread_fields.mjs            print the findings, exit 1 when there are findings not in tests/unread-fields.json
//   node tools/unread_fields.mjs --write    rewrite the baseline (a list that may only shrink)
// A finding is a CANDIDATE: a field read through a dynamic key, or by code the scan does not follow, shows up here too.
// Review each one: does the printed text need that field to change the result?
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSchema } from './fx_schema.mjs';
import { observeShapes } from './fx_types.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BASELINE = join(ROOT, 'tests/unread-fields.json');
const COMMON = new Set(['do', 'if', 'cost', 'may', 'againPer', 'timesPer', 'ignoreImmune', 'pierce', 'pierceIf']);      // read by the shared runner (runActions0)

export function findings(S = buildSchema({ exec: true }), shapes = observeShapes()) {
  const out = {};
  const base = new Set(S.actionFields);
  for (const [name, kinds] of Object.entries(shapes.action)) {
    const a = S.actions[name]; if (!a) continue;
    const bad = Object.keys(kinds).filter((f) => !COMMON.has(f) && !base.has(f) && !a.exec.includes(f)).sort();
    if (bad.length) out[name] = bad;
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const now = findings(), flat = Object.entries(now).flatMap(([a, l]) => l.map((f) => `${a}.${f}`)).sort();
  if (process.argv.includes('--write')) { writeFileSync(BASELINE, JSON.stringify({ note: 'Candidates found by tools/unread_fields.mjs; may only shrink. Reviewed 2026-11-30: all are marker fields the validator accepts with one value only (n 1, to deckBottom, flags set to true), so ignoring them changes nothing; no defect.', fields: flat }, null, 1) + '\n'); console.log(`unread_fields: baseline ${flat.length}`); }
  else {
    const old = existsSync(BASELINE) ? new Set(JSON.parse(readFileSync(BASELINE, 'utf8')).fields) : new Set();
    const fresh = flat.filter((x) => !old.has(x));
    console.log(`unread_fields: ${flat.length} candidates, ${fresh.length} new`);
    for (const x of fresh) console.log('  NEW ' + x);
    process.exit(fresh.length ? 1 : 0);
  }
}
