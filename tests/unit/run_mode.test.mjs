// 2026-12-23 Run (draft): a legal complete start deck, three distinct complete offers, a legal swap, the loss ends the run; the deck slots stay.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

test('offers and swap keep the run deck legal with complete cards', async () => {
  const r = await g.page.evaluate(() => {
    const run = BS.runNew(3, 'standard'), ids = BS.runOffers(run), d = BS.runSwap(run.deck, ids[0], run.key, 'standard');
    return { start: validateDeck(run.deck, 'standard').ok && Object.keys(run.deck).every(BS.runComplete), ids, again: BS.runOffers(run),
      complete: ids.every(BS.runComplete), names: new Set(ids.map(i => CARDS[i].name)).size, ok: validateDeck(d, 'standard').ok, got: d[ids[0]] };
  });
  assert.equal(r.start, true); assert.equal(r.ids.length, 3); assert.deepEqual(r.again, r.ids);
  assert.equal(r.complete, true); assert.equal(r.names, 3); assert.equal(r.ok, true); assert.equal(r.got, 3);
});
test('a win advances and owes a pick, a loss ends the run', async () => {
  const r = await g.page.evaluate(() => {
    const st = { run: BS.runNew(3, 'standard'), best: 0, clears: 0 };
    BS.runResult(st, true); const win = [st.run.stage, st.run.pick, st.best];
    BS.runResult(st, false); return { win, lost: st.run, best: st.best };
  });
  assert.deepEqual(r.win, [1, true, 1]); assert.equal(r.lost, null); assert.equal(r.best, 1);
});
test('the Run chip starts a match with the run deck and leaves the deck slots alone', async () => {
  const r = await g.page.evaluate(async () => {
    const slots = JSON.stringify(SLOTS); BS.setFormat('standard'); playSet('mode', 'run'); renderPlay(); playGo();
    await new Promise(z => setTimeout(z, 1500));
    const run = BS.runLoad().run;
    renderPlay();
    return { panel: document.getElementById('pl-gauntlet').textContent.includes('Stage'), same: JSON.stringify(SLOTS) === slots,
      deck: !!run && JSON.stringify(G.rec.deckA) === JSON.stringify(run.deck), saveable: resumeSaveable() };
  });
  assert.deepEqual(r, { panel: true, same: true, deck: true, saveable: false });   // a resumed stage would not be counted
});
