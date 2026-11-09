// Property tests over seeded CPU-vs-CPU matches with the blue (Nuadha) and purple (Hades) decks; split from props.test.mjs on 2026-11-09
// so each file stays under the 300 s per-file timeout. Rerun one seed: PROP_ONLY=<seed> node --test tests/unit/props_colors.test.mjs
import { before, after } from 'node:test';
import { closeBrowser } from './lib/game.mjs';
import { playAll, propChecks } from './lib/props_checks.mjs';

const RUNS = Number(process.env.PROP_RUNS || 10), N = Math.max(3, Math.ceil(RUNS / 3));
const results = {};
before(async () => { for (const m of ['blue', 'bluemirror', 'purple', 'purplemirror']) results[m] = await playAll(m, N); });      // v0.37 blue Nuadha deck, v0.39 purple Hades deck
after(async () => { await closeBrowser(); });
propChecks(results, ['blue', 'bluemirror', 'purple', 'purplemirror']);
