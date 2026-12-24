// Timing audit (tools/timing_audit.py): the head of each printed clause (step, Once Per Turn, CSOPT, Can't Stack, "you can") against the effect data.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ROOT, sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });

test('TM01 no complete card is newly flagged by the timing audit (reviewed list: tests/timing-audit.json)', () => {
  try { execFileSync('python3', ['tools/timing_audit.py', '--check'], { cwd: ROOT, encoding: 'utf8' }); }
  catch (e) { assert.fail(String(e.stdout)); }
});

test('TM02 "sameName" without "once" on a trigger is refused: it would never limit anything', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(() => {
    const fx = more => BS.parseEffects([Object.assign({ trigger: 'ALLY_DIED', actions: [{ do: 'DRAW', n: 1 }] }, more)]);
    return [!!fx({ sameName: true }).error, !!fx({ once: true, sameName: true }).error];
  });
  assert.deepEqual(r, [true, false], JSON.stringify(r));
});

test('TM03 CSOPT: two copies of CODE Zeroider answer once per turn between them, and again next turn; not outside the Attack Step', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true;
    const zez = Object.values(BS.CARDS).find(c => c.type === 'Spirit' && (c.families || []).includes('ZEZTZ')).id;
    P.nexus = [0, 1].map(() => { const n = BS.mkInst('26RSD07-011'); n.cores = 5; return n; });
    const foe = BS.mkInst('26RBS01-004'); foe.cores = 9; O.spirits = [foe];
    const die = async () => { const c = foe.cores; await BS.fireFx(P, 'ALLY_DIED', null, { subject: BS.mkInst(zez) }); return c - foe.cores; };
    G.active = P.key; G.step = 4; const main = await die();
    G.step = 5; const first = await die(), second = await die(); G.turnNo++;
    return [main, first, second, await die()];
  });
  assert.deepEqual(r, [0, 1, 0, 1], JSON.stringify(r));
});
