// Lane K tests, file 36 (rule 1b: at most 25 tests per file, sharedBoard from lib/game.mjs).
// Bundle 22 of v0.202.0: 26RDB01-051 (Penlight Wave).
// Engine piece: STATIC flag COST_RELIEF (forTeam) read by costRelief inside payInvokeCost.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });
const SPEC = n => JSON.parse(readFileSync(new URL('../scenarios/' + n + '.json', import.meta.url), 'utf8'));

test('K-404 data: Penlight Wave carries both printed clauses', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(() => {
    const c = BS.CARDS['26RDB01-051'];
    return [c.implemented === true, c.effects.map(e => e.trigger + (e.flag ? ':' + e.flag : '') + (e.bp ? ':' + e.bp : '')).join(',')];
  });
  assert.deepEqual(r, [true, 'STATIC:COST_RELIEF,STATIC:3000'], JSON.stringify(r));
});

test('K-405 26RDB01-051 LV1-2: only a Green Wave effect may exhaust it, one Nexus per payment, and the player may refuse', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const l = BS.loadScenario(spec); if (l.error) return ['scenario', l.error];
    const G = BS.G, P = G.p.player, O = G.p.opponent, sar = window.SC.saraswati, n = window.SC.penlight, was = BS.io.decide, out = {};
    G.step = 4; G.active = P.key; P.cpu = false;      // Main Step: her Invoke is a [Main] one and the Nexus prints no step
    const other = BS.mkInst('26RBS01-004'); other.cores = 1;      // not on the Field: Saraswati needs an all Green Wave Field
    const n2 = BS.mkInst('26RDB01-051'); P.nexus.push(n2);
    out.other = BS.costReliefNexus(P, other);                                 // a card of another team: no relief
    out.main = !!BS.costReliefNexus(P, sar);
    const idx = BS.CARDS[sar.id].effects.findIndex(e => e.trigger === 'ACTIVATE');
    const use = async yes => { sar.exhausted = true; sar.fxUsed = {}; P.onceUsed = {}; const c = P.reserve.n; BS.io.decide = async () => yes; await BS.activateFx(P, sar, idx); return c - P.reserve.n; };
    out.no = [await use(false), n.exhausted, n2.exhausted];
    out.yes = [await use(true), [n, n2].filter(x => x.exhausted).length];
    P.reserve.n = 0; P.reserve.soul = false; sar.cores = 1; n.cores = 0; sar.exhausted = true; sar.fxUsed = {}; P.onceUsed = {};
    out.freeOk = BS.activatable(P, sar, null).some(x => x.idx === idx);       // no core left: the Nexus alone pays the whole cost
    n.exhausted = n2.exhausted = true; out.freeNo = BS.activatable(P, sar, null).some(x => x.idx === idx);
    BS.io.decide = was;
    return out;
  }, SPEC('penlight-wave'));
  assert.deepEqual(r, { other: null, main: true, no: [1, false, false], yes: [0, 1], freeOk: true, freeNo: false }, JSON.stringify(r));
});

test('K-406 26RDB01-051 LV2: the Diva Saraswati Spirit gains 3000 BP', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const l = BS.loadScenario(spec); if (l.error) return ['scenario', l.error];
    const G = BS.G, P = G.p.player, sar = window.SC.saraswati, n = window.SC.penlight;
    G.step = 5; G.active = P.key;
    const on = BS.staticBp(sar);
    n.cores = 0;                                              // LV1: the True Release is off
    const off = BS.staticBp(sar);
    return [on, off];
  }, SPEC('penlight-wave'));
  assert.equal(r[0] - r[1], 3000, JSON.stringify(r));
});
