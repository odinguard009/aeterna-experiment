// PF6 (owner 2026-11-13): each pro-player bug is a class, and each class gets a screen over every card, not one fix per card.
// The screens read the printed text (BS.CARDS[id].desc) against the effect data and the engine limits; a hit is a card whose data
// disagrees with its own text. Engine side: packages/engine/src/rules/06m-text-screen.js (textDataScreen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('PF6-01 no complete card adds cores with a Void-sourced action while its text names another source (Reserve, Life, Trash)', async () => {
  const { page } = await sharedBoard();
  const bad = await page.evaluate(`(() => BS.textDataScreen().coreSource)()`);
  assert.deepEqual(bad, []);
});

test('PF6-02 every printed deck-copy rule ("any number of copies", "up to N copies of this card") matches maxCopies', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const s = BS.textDataScreen(); return [s.copyChecked, s.copies]; })()`);
  assert.ok(r[0] >= 20, `only ${r[0]} printed copy rules found`);
  assert.deepEqual(r[1], []);
});

test('PF6-03 a Spirit never says "deploy this" and a Nexus never says "summon this" in a complete card', async () => {
  const { page } = await sharedBoard();
  assert.deepEqual(await page.evaluate(`(() => BS.textDataScreen().verb)()`), []);
});

test('PF6-04 the screen sees a planted mismatch (negative case)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => {
    const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].partial), c = BS.CARDS[id], keep = [c.desc, c.effects];
    c.desc = 'When Summoned, put 1 core from your Reserve on this Spirit. You can put up to 7 copies of this card in your deck.';
    c.effects = [{ trigger: 'SUMMONED', actions: [{ do: 'CORE_TO_SELF', n: 1 }] }];
    const s = BS.textDataScreen(); [c.desc, c.effects] = keep;
    return [s.coreSource.includes(id), s.copies.some(x => x.id === id)];
  })()`);
  assert.deepEqual(r, [true, true]);
});

test('PF6-05 checkInvariants refuses a Magic card on the Field (the PF1 bug class) and passes a normal Field', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { BS.testSetup(); const P = BS.G.p.player; for (const q of Object.values(BS.G.p)) q.deckSize = q.deck.length;      // testSetup keeps deckSize (engine.test beforeEach)
    const sid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].levels && BS.CARDS[k].levels[0].cores === 1);
    const mid = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Magic');
    const ok = () => { try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } };
    const before = ok(), m = BS.mkInst(mid); P.deck.pop(); m.cores = 0; P.spirits.push(m); const bad = ok(); P.spirits.pop(); P.deck.push(m);
    return [!!sid, before, /Magic card on the Field/.test(bad), bad];
  })()`);
  assert.equal(r[1], 'ok', r[1]); assert.equal(r[2], true, r[3]);
});

test('PF6-06 a Nexus token on the Field is not a deck card for the card-count invariant (probe seed 70070, BS73-CX01 sends "Fungal Bed")', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { BS.testSetup(); const P = BS.G.p.player; for (const q of Object.values(BS.G.p)) q.deckSize = q.deck.length;
    const ok = () => { try { BS.checkInvariants(); return 'ok'; } catch (e) { return e.message; } };
    const t = BS.mkInst('BS73-T001'); t.token = true; P.nexus.push(t); const withTok = ok(); P.nexus.pop();
    const n = P.deck.pop(); P.nexus.push(n); const real = ok(); P.nexus.pop(); P.deck.push(n);
    return [BS.CARDS['BS73-T001'].type, withTok, real];
  })()`);
  assert.deepEqual(r, ['Nexus', 'ok', 'ok']);
});

// PF6.3 player options (the class behind Ayumu 8, Blood Sip vs 1-core Spirits): a human may use every Main-step Magic whose cost
// is payable on an empty opposing Field, even when the effect would do nothing; only printed gates (an "if" condition, a cost
// action, Can't Use in Main, Soul Magic, use from the Trash) may refuse it. The CPU keeps skipping Magic with no target.
const optionsScreen = cpu => `(() => { BS.testSetup(); const P = BS.G.p.player; P.cpu = ${cpu}; P.reserve.n += 30; P.made += 30;
  const refused = []; let checked = 0;
  for (const id of Object.keys(BS.CARDS)) { const c = BS.CARDS[id]; if (c.type !== 'Magic' || c.partial || c.token) continue;
    const m = c.magic || {}; if (m.noMain || (m.timing && !m.timing.includes('MAIN')) || m.soul || m.trashUse) continue;
    const fm = m.by ? m.by.MAIN : m; if (!fm || fm.if || (fm.actions && fm.actions.some(a => a.cost))) continue;
    const inst = BS.mkInst(id); P.hand.push(inst); checked++;
    let ok; try { ok = BS.magicUsable(P, inst, 'main'); } catch (e) { ok = 'throws ' + e.message; }
    P.hand.pop(); if (ok !== true) refused.push(id + ': ' + ok); }
  P.cpu = false; P.reserve.n -= 30; P.made -= 30; return [checked, refused]; })()`;

test('PF6-07 a human player is offered every Main Magic whose cost is payable, even with nothing to target', async () => {
  const { page } = await sharedBoard();
  const [checked, refused] = await page.evaluate(optionsScreen(false));
  assert.ok(checked >= 100, `only ${checked} Magic cards checked`);
  assert.deepEqual(refused, []);
});

test('PF6-08 the same board makes the CPU skip some Magic with no target (negative case: the screen can see a refusal)', async () => {
  const { page } = await sharedBoard();
  const [, refused] = await page.evaluate(optionsScreen(true));
  assert.ok(refused.length > 0);
});

test('PF6-09 every complete Burst fires on the event its text prints (BS69-033 said "(When Summoned)" but also fired after an Advent)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const s = BS.textDataScreen(); return [s.burstChecked, s.burst]; })()`);
  assert.ok(r[0] >= 60, `only ${r[0]} Burst conditions read`);
  assert.deepEqual(r[1], []);
});

test('PF6-10 the Burst screen sees a planted wrong event (negative case)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(() => { const c = BS.CARDS['BS60-042'], keep = c.burst.when; c.burst.when = 'OPP_ATTACK';
    const s = BS.textDataScreen(); c.burst.when = keep; return s.burst.filter(x => x.id === 'BS60-042'); })()`);
  assert.deepEqual(r, [{ id: 'BS60-042', want: 'LIFE_DECREASE', got: 'OPP_ATTACK' }]);
});
