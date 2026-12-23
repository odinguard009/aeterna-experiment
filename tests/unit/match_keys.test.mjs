// 2026-12-23: every "match" filter written in the card data must survive parsing (a dropped one widens the effect silently).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadEngine } from '../../packages/engine/headless.mjs';

test('no "match" key of a complete card is dropped by the parser', () => {
  const E = loadEngine({ fixtures: true }), bad = [], dir = new URL('../../data/cards/', import.meta.url);
  for (const f of readdirSync(dir).filter(f => /^saga-.*json$/.test(f))) for (const c of JSON.parse(readFileSync(new URL(f, dir)))) {
    const P = E.CARDS[c.id]; if (!P || !c.fxComplete) continue;
    for (const e of c.effects || []) {
      if (!e.match || e.match.anyOf) continue;
      const q = (P.effects || []).filter(x => x.trigger === e.trigger && x.match);
      for (const k of Object.keys(e.match)) if (q.length && !q.some(x => x.match[k] !== undefined)) bad.push(`${c.id} ${e.trigger}.${k}`);
    }
  }
  assert.deepEqual(bad, []);
});
