// Lane K tests, file 28 (rule 1b: at most 25 tests per file, sharedBoard from lib/game.mjs).
// Bundle 14 of v0.202.0: 26RCB01-057 (Sakura Hurricane) and 26RBS03-X03 (Zekuga).
// Engine pieces: BP_REACHED match filter, TRASH_CORES_TO.toPick, SOUL_AWAKEN.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });
const SPEC = n => JSON.parse(readFileSync(new URL('../scenarios/' + n + '.json', import.meta.url), 'utf8'));

test('K-373 data: the bundle cards carry their printed clauses', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(() => ['26RCB01-057', '26RBS03-X03'].map(id => {
    const c = BS.CARDS[id];
    return [id, (c.effects || []).map(e => e.trigger).join(','), c.implemented === true];
  }));
  assert.deepEqual(r, [
    ['26RCB01-057', 'BP_REACHED,END_STEP', true],
    ['26RBS03-X03', 'ATTACKS,ALLY_BATTLE_END', true],
  ], JSON.stringify(r));
});

test('K-374 26RCB01-057 LV1-2 (Your Attack Step): a BP+ Flash effect on a GAIM Spirit draws once per turn with four or less cards in Hand', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const out = {};
    // 26RBS03-093 Luminous Recovery, Flash: BP+3000 to one Spirit (a real cast; the old test fired the trigger by hand with BP 0 before and hid that it never fired)
    const run = async (who, extra, ctx, times = 1, nexus = true) => {
      const l = BS.loadScenario(spec); if (l.error) return l.error;
      const G = BS.G, P = G.p.player; G.step = 5; G.active = P.key; P.cpu = true; if (!nexus) P.nexus = P.nexus.filter(n => n.id !== '26RCB01-057');
      const other = BS.mkInst('26RBS01-004'); other.cores = 1; P.spirits.push(other);
      const t = who === 'gaim' ? P.spirits.find(s => s.id === '26RCB01-001') : other;
      P.spirits = [t]; for (let i = 0; i < extra; i++) P.hand.push(BS.mkInst('26RBS01-005'));
      let d = 0;
      for (let k = 0; k < times; k++) { const m = BS.mkInst('26RBS03-093'); P.hand.push(m); const h = P.hand.length, bp = BS.bpOf(t); await BS.castMagic(P, { inst: m, target: null, plan: null, ctx, free: true }); if (ctx === 'flash' && BS.bpOf(t) !== bp + 3000) return 'no BP+'; d += P.hand.length - (h - 1); }
      return d;
    };
    out.gaim = await run('gaim', 0, 'flash'); out.other = await run('other', 0, 'flash'); out.five = await run('gaim', 5, 'flash');
    out.twice = await run('gaim', 0, 'flash', 2); out.main = await run('gaim', 0, 'main'); out.noNexus = await run('gaim', 0, 'flash', 1, false);
    return out;
  }, SPEC('sakura-and-zekuga'));
  assert.deepEqual(r, { gaim: 1, other: 0, five: 0, twice: 1, main: 0, noNexus: 0 }, JSON.stringify(r));
});

test('K-375 26RCB01-057 LV2 (Your End Step): up to two Trash cores go to a Kamen Rider Gaim', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const l = BS.loadScenario(spec); if (l.error) return ['scenario', l.error];
    const G = BS.G, P = G.p.player, t = window.SC.sakura, gaim = window.SC.gaim;
    G.step = 7; G.active = P.key;
    const c0 = gaim.cores, tc0 = P.trashCores.n;
    await BS.fireFx(P, 'END_STEP', t);
    return [gaim.cores - c0, tc0 - P.trashCores.n];
  }, SPEC('sakura-and-zekuga'));
  assert.deepEqual(r, [2, 2], JSON.stringify(r));
});

test('K-376 26RBS03-X03 LV1-2 (Soul Awaken): the Soul Core moves to it and it refreshes, once per turn', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const l = BS.loadScenario(spec); if (l.error) return ['scenario', l.error];
    const G = BS.G, P = G.p.player, t = window.SC.zekuga, soul = window.SC.soulNexus;
    G.step = 5; G.active = P.key;
    t.exhausted = true;
    const c0 = t.cores;
    await BS.fireFx(P, 'ATTACKS', t);
    const on = [t.cores + (t.soul ? 1 : 0) - c0, !!t.soul, !t.exhausted, !!soul.soul];      // the Soul Core is not one of .cores
    t.exhausted = true;
    await BS.fireFx(P, 'ATTACKS', t);                     // once per turn
    return [on, t.cores + (t.soul ? 1 : 0) - c0, t.exhausted];
  }, SPEC('sakura-and-zekuga'));
  assert.deepEqual(r[0], [1, true, true, false], JSON.stringify(r));
  assert.deepEqual(r[1], 1, JSON.stringify(r));
  assert.deepEqual(r[2], true, JSON.stringify(r));
});

test('K-377 26RBS03-X03 LV2 (During Attack): the end of its battle sends an opposing Life to the Reserve', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(async spec => {
    const l = BS.loadScenario(spec); if (l.error) return ['scenario', l.error];
    const G = BS.G, P = G.p.player, O = G.p.opponent, t = window.SC.zekuga;
    G.step = 5; G.active = P.key; G.attacker = t; G.battleNo = 5;
    const l0 = O.life, r0 = O.reserve.n;
    await BS.fireFx(P, 'ALLY_BATTLE_END', null, { subject: t });
    return [l0 - O.life, O.reserve.n - r0];
  }, SPEC('sakura-and-zekuga'));
  assert.deepEqual(r, [1, 1], JSON.stringify(r));
});
