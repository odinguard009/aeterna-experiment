// owner 2026-11-13 (PF7.3): the phone field scrolls to the card that acts on a CPU side (its effect, its attack), not only to a
// card the CPU just played; in Watch CPU vs CPU both sides are CPU sides. A card on the human side never pulls the view.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
test('FA-01 an effect of a field card that is out of view scrolls it into view, on both sides (owner 2026-12-26: every Field)', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit');
    const row = p => { for (let i = 0; i < 9; i++) { const f = BS.mkInst(id); f.cores = 1; p.spirits.push(f); } return p.spirits; }, os = row(O), a = os[8], b = row(P)[8]; BS.render();      // nine cards: the last one is outside the row
    document.querySelectorAll('[data-scroll]').forEach(e => { e.scrollLeft = 0; });
    const seen = [], orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () { seen.push(this.dataset.v || ''); };
    const fire = (side, uid) => { seen.length = 0; BS.io.view({ type: 'effect', side, id, uid, text: 'x', trg: '' }); return seen.slice(); };
    const first = os.find(f => { const e = [...document.querySelectorAll('[data-v]')].find(x => x.dataset.v.endsWith(':' + f.uid)), q = e && e.getBoundingClientRect(); return q && q.left > 40 && q.right < innerWidth - 40; });
    const out = { shown: first && fire('opponent', first.uid), cpu: fire('opponent', a.uid), human: fire('player', b.uid) };
    P.cpu = true; out.watch = fire('player', b.uid);      // Watch CPU vs CPU: your side is a CPU side too
    Element.prototype.scrollIntoView = orig; return out;
  });
  assert.deepEqual(r.shown, [], 'a card that is fully visible moves nothing (v0.274.0)'); assert.equal(r.cpu.length, 1); assert.match(r.cpu[0], /^opponent:/);
  assert.equal(r.human.length, 1); assert.match(r.human[0], /^player:/);
  assert.equal(r.watch.length, 1); assert.match(r.watch[0], /^player:/);
  await ctx.close();
});
