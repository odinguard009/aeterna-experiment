// CPU plan P2 (packages/engine/src/match/15c-match-snapshot.js): a snapshot restored in place must not change the match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../packages/engine/headless.mjs';

const GAME = { seed: 5, deckA: 'red', deckB: 'mitra', format: 'eternal', timeoutMs: 90000, smart: true };

test('P2-01 restoring the state to itself at every 10th board view leaves the final result unchanged', async () => {
  const base = await playHeadless(GAME);
  assert.ok(base.over && base.errors.length === 0);
  let k = 0, bad = 0;
  const r = await playHeadless({ ...GAME,
    onBoard: E => {
      if (++k % 10) return;
      const before = E.__eval('JSON.stringify(matchSnapshot())');
      E.__eval('globalThis.__s = matchSnapshot(); matchRestore(globalThis.__s)');
      if (E.__eval('JSON.stringify(matchSnapshot())') !== before) bad++;
    } });
  assert.equal(bad, 0, 'snapshot changed by its own restore');
  assert.deepEqual(r.errors, []);
  assert.equal(r.hash, base.hash);
});

test('P2-02 restore after a deliberate change of the live state (RNG draws, life, cores, trash, turn) gives the baseline result', async () => {
  const base = await playHeadless(GAME);
  let k = 0;
  const r = await playHeadless({ ...GAME,
    onBoard: E => {
      if (++k % 3) return;
      E.__eval(`globalThis.__s = matchSnapshot(); for (let i = 0; i < 5; i++) rng(); G.p.player.life -= 1; G.p.opponent.life -= 1; G.p.player.deck.reverse(); if (G.p.opponent.spirits[0]) G.p.opponent.spirits[0].cores = 99; G.p.player.trash.push({ id: 'BS01-001', uid: -1 }); G.turnNo += 1; matchRestore(globalThis.__s);`);
    } });
  assert.deepEqual(r.errors, []);
  assert.equal(r.hash, base.hash);
});

test('P2-03 a shared reference (the attacking Spirit is also a field card) stays shared after a restore', async () => {
  let checked = 0, broke = 0;
  await playHeadless({ ...GAME,
    onBoard: E => {
      const shared = '(() => { const a = G.attacker; return !!a && [G.p.player, G.p.opponent].some(p => [...p.spirits, ...p.nexus].includes(a)); })()';
      if (!E.__eval(shared)) return;
      checked++;
      E.__eval('globalThis.__s = matchSnapshot(); matchRestore(globalThis.__s)');
      if (!E.__eval(shared)) broke++;
    } });
  assert.ok(checked > 0, 'the game never had an attacker on the field');
  assert.equal(broke, 0);
});

test('P2-04 a value the snapshot cannot copy (a class instance) is refused, not copied silently', async () => {
  let msg = null;
  await playHeadless({ ...GAME,
    onBoard: E => {
      if (msg !== null) return;
      msg = E.__eval(`(() => { G.__probe = new Map(); try { matchSnapshot(); return 'copied'; } catch (e) { return e.message; } finally { delete G.__probe; } })()`);
    } });
  assert.match(msg, /class instance Map/);
});

test('P2-05 a card moved between zones and restored keeps its object identity, and the board stays valid', async () => {
  // regression: restore used to refill live objects by position, so a moved card was orphaned (hand 4 -> 4 with other objects)
  let out = null;
  await playHeadless({ ...GAME,
    onBoard: E => {
      if (out) return;
      out = E.__eval(`(function(){
        const p = G.p.player; if (p.hand.length < 2) return { skip: true };
        const before = p.hand.slice(), bs = p.spirits.slice();
        const snap = matchSnapshot();
        const moved = p.hand[1]; p.hand.splice(1, 1); p.spirits.push(moved);
        matchRestore(snap);
        let inv = 'ok'; try { checkInvariants(); } catch (e) { inv = e.message; }
        return { handSame: p.hand.length === before.length && p.hand.every((x, i) => x === before[i]),
                 spSame: p.spirits.length === bs.length && p.spirits.every((x, i) => x === bs[i]), inv };
      })()`);
    } });
  assert.ok(out && !out.skip, 'a board with two hand cards was needed');
  assert.equal(out.handSame, true, 'hand objects keep their identity after restore');
  assert.equal(out.spSame, true, 'spirit objects keep their identity after restore');
  assert.equal(out.inv, 'ok');
});
