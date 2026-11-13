// owner 2026-11-13 (PF7.3): the phone field scrolls to the card that acts on a CPU side (its effect, its attack), not only to a
// card the CPU just played; in Watch CPU vs CPU both sides are CPU sides. A card on the human side never pulls the view.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
test('FA-01 an effect of a CPU-side field card scrolls it into view; the same on the human side does not', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit');
    const a = BS.mkInst(id), b = BS.mkInst(id); a.cores = 1; b.cores = 1; O.spirits.push(a); P.spirits.push(b); BS.render();
    const seen = [], orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () { seen.push(this.dataset.v || ''); };
    const fire = (side, uid) => { seen.length = 0; BS.io.view({ type: 'effect', side, id, uid, text: 'x', trg: '' }); return seen.slice(); };
    const out = { cpu: fire('opponent', a.uid), human: fire('player', b.uid) };
    P.cpu = true; out.watch = fire('player', b.uid);      // Watch CPU vs CPU: your side is a CPU side too
    Element.prototype.scrollIntoView = orig; return out;
  });
  assert.equal(r.cpu.length, 1); assert.match(r.cpu[0], /^opponent:/);
  assert.deepEqual(r.human, [], 'a human-side card never pulls the view');
  assert.equal(r.watch.length, 1); assert.match(r.watch[0], /^player:/);
  await ctx.close();
});
