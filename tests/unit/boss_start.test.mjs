// v0.260: Gauntlet bosses start with extra Life / Reserve cores; the start is recorded, so the match replays; a normal start is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, playHeadless, firstAnswer } from '../../packages/engine/headless.mjs';

const start = boss => `startNewGame({ seed: 8, boss: ${JSON.stringify(boss)} }).catch(() => {}); const P = G.p.player, O = G.p.opponent;`;
test('boss start adds Life and Reserve cores to the opponent only, capped', async () => {
  const E = loadEngine({ sim: true });
  const read = async boss => JSON.parse(await E.__eval(`(() => { ${start(boss)} const r = [P.life, O.life, O.reserve.n - P.reserve.n, !!G.rec.boss, !!G.prec.boss]; SESSION++; return JSON.stringify(r); })()`));
  assert.deepEqual(await read(null), [5, 5, 0, false, false]);
  assert.deepEqual(await read({ life: 1, core: 1 }), [5, 6, 1, true, true]);
  assert.deepEqual(await read({ life: 99, core: -4 }), [5, 8, 0, true, true]);
});
test('a boss match replays to the same result', async () => {
  const r = await playHeadless({ seed: 8, real: true, answer: firstAnswer, boss: { life: 1, core: 1 } });
  assert.deepEqual(r.errors, []); assert.ok(r.over);
  assert.deepEqual(r.port.boss, { life: 1, core: 1 });
  const back = await loadEngine({ sim: false }).runPortRecord(JSON.parse(JSON.stringify(r.port)), { timeoutMs: 60000 });
  assert.ok(back.ok && back.same, back.reason);
});
test('every Gauntlet deck id is a ready-made deck that both formats allow', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../../apps/web/src/14e-gauntlet.js', import.meta.url), 'utf8');
  const ids = [...src.matchAll(/deck: '([^']+)'/g)].map(m => m[1]);
  assert.equal(ids.length, 8);
  const E = loadEngine({ fixtures: true }); E.testSetup();
  assert.deepEqual(JSON.parse(await E.__eval(`(() => JSON.stringify(['eternal', 'standard'].flatMap(f => { setFormat(f); return ${JSON.stringify(ids)}.filter(i => !PREBUILT.some(d => d.id === i && !d.hidden && !d.missing && validateDeck(d.cards, f).ok)).map(i => f + ':' + i); })))()`)), []);
});
