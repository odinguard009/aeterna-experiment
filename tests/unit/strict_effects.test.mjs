// v0.59.4 strict effects mode (Q1 quality bundle, Aegis idea): an unknown trigger, action, condition or STATIC flag name
// throws in automated runs (navigator.webdriver: these tests, sims, Playwright suites) and warns once + is skipped in the release build.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame(''); await g.page.evaluate(() => { BS.testSetup(); return 1; }); });
after(closeBrowser);

const run = fn => g.page.evaluate(fn);

test('S594-01 strict is on in automated runs', async () => {
  assert.equal(await run(() => BS.FX_STRICT), true);
});
test('S594-02 strict: unknown condition, flag, trigger and action names throw', async () => {
  const r = await run(async () => {
    BS.setFxStrict(true);
    const P = BS.G.p.player, O = BS.G.p.opponent, out = {};
    const t = (k, f) => { try { f(); out[k] = 'no throw'; } catch (e) { out[k] = e.message; } };
    t('cond', () => BS.fxIf(P, O, { lifeLee: 3 }, {}));
    t('flag', () => BS.flagActive(P, 'MUST_BLOK', P.spirits[0] || { id: 'x' }));
    t('trigger', () => BS.collectFx({ owner: P, trigger: 'ATACKS', src: null, ctx: {} }));
    const c = { p: P, opp: O, src: null, ctx: {} };
    try { await BS.runActions(c, { actions: [{ do: 'DRAWW', n: 1 }] }, 'SUMMONED'); out.action = 'no throw'; } catch (e) { out.action = e.message; }
    return out;
  });
  assert.equal(r.cond, 'unknown effect condition "lifeLee"');
  assert.equal(r.flag, 'unknown effect flag "MUST_BLOK"');
  assert.equal(r.trigger, 'unknown effect trigger "ATACKS"');
  assert.equal(r.action, 'unknown effect action "DRAWW"');
});
test('S594-03 release: unknown names are skipped (condition not met, no effects) and warn once per name', async () => {
  const r = await run(async () => {
    BS.setFxStrict(false); BS.FX_WARNED.clear();
    const P = BS.G.p.player, O = BS.G.p.opponent, warns = [], w0 = console.warn;
    console.warn = m => warns.push(m);
    try {
      const a = BS.fxIf(P, O, { lifeLee: 3 }, {}), b = BS.fxIf(P, O, { lifeLee: 3 }, {});
      const fx = BS.collectFx({ owner: P, trigger: 'ATACKS', src: null, ctx: {} });
      const hand = P.hand.length, c = { p: P, opp: O, src: P.deck[0], ctx: {} };
      await BS.runActions(c, { actions: [{ do: 'DRAWW', n: 1 }, { do: 'DRAW', n: 1 }] }, 'SUMMONED');
      return { a, b, fx: fx.length, drew: P.hand.length - hand, warns };
    } finally { console.warn = w0; BS.setFxStrict(true); }
  });
  assert.equal(r.a, false); assert.equal(r.b, false); assert.equal(r.fx, 0);
  assert.equal(r.drew, 1, 'the known action after the unknown one still runs');
  assert.deepEqual(r.warns, ['[effects] unknown effect condition "lifeLee"', '[effects] unknown effect trigger "ATACKS"', '[effects] unknown effect action "DRAWW"']);
});
test('S594-04 every condition key the parser accepts is known to fxIf', async () => {
  const bad = await run(() => {
    const keys = ['handLe', 'byOpp', 'hasSymbol', 'lifeLe', 'anyLifeLe', 'counterGe', 'soulGe', 'oppHandGe', 'voidGe', 'soulLe', 'putGe', 'lifeGe', 'oppRemovedGe', 'removedGe', 'oppSpiritsLe', 'oppNexusGe', 'oppNoAB', 'oppRemovedSpirit', 'controlName', 'hasName', 'soulOn', 'nexusBraved', 'oppTurn', 'attackStep', 'prev', 'utHit', 'sealed'];
    const P = BS.G.p.player, O = BS.G.p.opponent, out = [];
    for (const k of keys) { try { BS.fxIf(P, O, { [k]: k === 'hasSymbol' ? 'red' : /Name|soulOn|nexusBraved/.test(k) ? 'x' : /Ge$|Le$/.test(k) ? 1 : true }, {}); } catch (e) { out.push(k + ': ' + e.message); } }
    return out;
  });
  assert.deepEqual(bad, []);
});
test('S594-05 every built-in card effect uses known names', async () => {
  const bad = await run(() => {
    const out = [], flags = ['CORE_PLUS', 'SYM_ZERO', 'REMAIN_CORE', 'REMAIN_REMOVE', 'REMOVED_KEEP', 'REDUCTION_ALSO', 'BP_NO_REMAIN', 'BRAVE_NO_REMAIN', 'DECK_SAFE', 'IMMORTAL_FREE', 'LIFE_FX_ONE', 'REMAIN_SWAP', 'REMOVED_SAFE', 'SELF_REDUCTION', 'TRASH_SAFE', 'TREAT_LV3', 'UT_COST_PLUS', 'NAME_GIVE', 'BOMBARD_N', 'KIND_DRAW_LOCK', 'SUMMON_FX_MUTE', 'DRAW_FX_MUTE', 'OPP_NO_REDUCTION', 'OUGI_FREE', 'SOUL_OWN_DEPLETED', 'HAND_USE_TAX', 'PLUNDER_SPIRIT', 'QUANTUM_SET', 'GAIN_UNDER', 'MIRAGE_TRANCE', 'MIRAGE_SYNCHRO', 'BRAVE_LIMIT', 'REMAIN_DRAW', 'NEGATE_USE', 'RETURN_LIFE', 'DEPLETE_NO_FX', 'BRAVE_COST_ZERO', 'REMAIN_VOID', 'ADVENT_ANY', 'ADVENT_SEAL', 'ADVENT_COST', 'RESUMMON_UNDER', 'CORE_CAP', 'OPP_ACCEL_LOCK', 'GIVE_FX', 'REBIRTH_ZERO', 'REMAIN_DESTROYED', 'IGNORE_BRAVE_COND', 'NEXUS_COST_LOCK', 'RELOAD', 'CORE_LOCK', 'ULT_HAND', 'DISPERSE', 'LIFE_CAP_FX', 'FX_PIERCE', 'SET_NO_DISCARD', 'REMAIN_DISCARD', 'REMAIN_RESERVE', 'LIFE_SAFE_CORES', 'NO_BLOCK_BY', 'SHOW_UP_ALSO', 'SHOW_UP_STAY', 'NO_TARGET', 'DECK_LOCK_ON_MILL', 'LV_COST_FIXED', 'OPP_HEAVY_LOCK', 'MILL_OPP_PLUS', 'SRC_DRAW_PLUS', 'REBIRTH_ON_LEAVE', 'TRASH_LOCK', 'CANT_BRAVE', 'NO_REFRESH', 'SIX_HEAVEN_COLOR', 'SET_UNAFFECTED', 'FREE_REDUCTION', 'OPP_HAND_FLASH_ONLY', 'BURST_ON_DISCARD', 'NO_DRAW_REMOVED', 'REMOVED_LOCK', 'BOUNCE_COST_PLUS', 'NO_OPP_HANDUP', 'EXHAUST_ON_CORE_PUT', 'NO_FREE_SUMMON', 'PURSUIT', 'REMAIN_LIFE', 'LEAVE_VOID_LIFE', 'OPP_LEAVE_DRAW', 'OPP_CAB_FX_LOCK', 'OPP_RETURN_FX_LOCK', 'OPP_TRASH_SUMMON_LOCK', 'SYM_FIXED_ON_SUMMON', 'TRASH_SYMBOLS', 'FX_SUMMON_EXHAUSTED', 'SUMMON_EXHAUSTED', 'REMAIN_RETURN', 'REMAIN_DESTROY', 'NEXUS_SWAP', 'NO_BP_COMPARE', 'TREAT_HIGHEST', 'CHARGE', 'NO_DESTROY_OPP', 'MUST_ATTACK', 'SUMMON_TAX', 'SUMMON_DISCOUNT', 'MAGIC_WALL', 'MUST_BLOCK', 'NO_DECK_DISCARD', 'NO_ATTACK_LIFE', 'HAND_COST', 'DRAW_PLUS', 'TREAT_LV3', 'NO_RETURN', 'CORES_DRAW', 'UNAFFECTED_SOUL', 'COST_DESTROY_PLUS', 'EXTRA_REDUCTION', 'NO_END_ATTACK', 'UNAFFECTED', 'HAND_UNAFFECTED', 'BLOCK_EXHAUSTED', 'CANT_ATTACK', 'CANT_BLOCK', 'TRIBUTE_SAFE', 'IMMORTALITY', 'NO_BLOCK_INFERIOR', 'SUMMON_SYMBOL', 'CAMOU', 'CORE_SAFE', 'LIFE_CORE_TO_TRASH', 'EXTRA_SYMBOL', 'NO_BLOCK_SHAMAN', 'BP_VIA_SHAMAN', 'NO_ATTACK_ONE_CORE', 'RUMBLE_PLUS', 'UNBLOCKABLE_LOW', 'LOW_ATK_ONCE', 'BLOCKS_AS_ATTACKS', 'BLOCK_TAX', 'ZERO_BP_DECKBOTTOM', 'LIFE_HIT_PLUS', 'ATK_TAX', 'COST_RELIEF', 'NO_OPP_BURST', 'NO_DRAW_OUTSIDE', 'NO_DESTROY', 'SYM_ZERO_LOCKED', 'IGNORE_SUMMON_COND', 'ULT_SYMBOL_AS', 'ALSO_TREATED', 'LV_PLUS', 'DRAW_ONE', 'OPP_DESTROY_NO_FX', 'LIFE_BED_SAVE', 'OPP_CORE_MOVE_LOCK', 'SYM_ALL_COLORS', 'SOUL_TREATED', 'LIFE_CAP_EACH', 'NEXUS_SAFE_OPP', 'MAGIC_COST_EXHAUST', 'COST_PLUS', 'FLASH_COST_LOCK', 'EXHAUST_UNPREVENTABLE', 'DESTROY_UNPREVENTABLE', 'REMAIN_MILL_OPP', 'REMAIN_COUNTER', 'DISCARD_RELIEF', 'ACCEL_COST'];
    const walk = (id, list) => { for (const a of list || []) { if (!BS.FX_ACTIONS[a.do]) out.push(id + ' action ' + a.do); if (a.then) walk(id, [].concat(a.then)); if (a.cost && typeof a.cost === 'object') walk(id, [a.cost]); } };
    for (const [id, c] of Object.entries(BS.CARDS)) for (const e of c.effects || []) {
      if (e.trigger === 'STATIC' && e.flag && !flags.includes(e.flag)) out.push(id + ' flag ' + e.flag);
      walk(id, e.actions);
    }
    return out.slice(0, 10);
  });
  assert.deepEqual(bad, []);
});
