// Where the game script parts live (M1 workspace layout, v0.60.1).
// The parts are still joined in file-name order as ONE classic script, across both folders:
//   packages/engine/src  <area>/NN-name.js: core, effects, state, rules, cpu, match (S4: folders only group the files; the order is still the file name)
//   apps/web/src         UI: error catcher, modals, human input, render, deck builder, images, events
// Every tool that reads the parts uses this list, so the order and the folders are defined once.
import { readdirSync } from 'node:fs';

/** Every .js file under `dir` (relative paths with '/'), folders included: engine parts live in packages/engine/src/<area>/. */
export function listJs(dir) {
  const out = [];
  const walk = (rel) => { for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(r); else if (e.name.endsWith('.js')) out.push(r); } };
  walk('');
  return out.sort();
}
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SRC_DIRS = ['packages/protocol/src', 'packages/engine/src', 'apps/web/src'];
export const PART_RE = /^\d\d[a-z]{0,2}-[\w-]+\.js$/;

// [{ name: '02a-effects-base.js', rel: 'packages/engine/src/effects/02a-effects-base.js' }, ...] in build order
export function srcParts(root = ROOT) {
  const out = [];
  for (const d of SRC_DIRS) for (const r of listJs(join(root, d))) { const f = r.split('/').pop(); if (PART_RE.test(f)) out.push({ name: f, rel: d + '/' + r }); }
  const seen = new Set();
  for (const p of out) { if (seen.has(p.name)) throw new Error('script part in two folders: ' + p.name); seen.add(p.name); }
  return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
export const srcPath = name => { const p = srcParts().find(x => x.name === name); if (!p) throw new Error('no script part ' + name); return p.rel; };
