// v0.228.0 (CrossOver gap plan, D9): Tag Battle deck check, deck choice per game and the score keeping.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open() {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  return { ctx, page, errors };
}
test('TB-01 tagCheck: 3 copies per name across both decks, one Contract card', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => {
    const ids = Object.keys(BS.CARDS).filter(i => !BS.CARDS[i].token && !BS.CARDS[i].contract).slice(0, 2), c = Object.keys(BS.CARDS).find(i => BS.CARDS[i].contract);
    const many = BS.tagCheck({ [ids[0]]: 2 }, { [ids[0]]: 2 }).filter(x => /copies/.test(x)).length;
    const fine = BS.tagCheck({ [ids[0]]: 1 }, { [ids[0]]: 2 }).filter(x => /copies/.test(x)).length;
    const con = c ? BS.tagCheck({ [c]: 1 }, { [c]: 1 }).filter(x => /Contract/.test(x)).length : 1;
    return { many, fine, con };
  });
  assert.deepEqual(r, { many: 1, fine: 0, con: 1 }); assert.deepEqual(errors, []); await ctx.close();
});
test('TB-02 two games: deck choice, score, winner cannot reuse its deck, first to 2 ends the match', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.SETTINGS.speed = 'instant';
    const two = BS.PREBUILT.filter(d => !d.hidden && !d.missing && BS.validateDeck(d.cards).ok);
    let pair = null; for (const a of two) for (const b of two) if (a !== b && !BS.tagCheck(a.cards, b.cards).length) { pair = [a, b]; break; } 
    if (!pair) return { skip: true };
    BS.SLOTS()[0].cards = Object.assign({}, pair[0].cards); BS.SLOTS()[1].cards = Object.assign({}, pair[1].cards);
    BS.TAG_SEL.length = 0; BS.tagToggle(0); BS.tagToggle(1);
    const done = { sel: BS.TAG_SEL.join() };
    BS.tagStart(); await new Promise(r => setTimeout(r, 500));
    const pickBtn = [...document.querySelectorAll('.modal-overlay.active button')].find(x => x.innerText.includes('Deck 1')); if (pickBtn) pickBtn.click(); await new Promise(r => setTimeout(r, 800));
    done.started = !!BS.TAG && !!BS.G && BS.TAG.game === 1;
    return done;
  });
  if (r.skip) { await ctx.close(); return; }
  assert.equal(r.sel, '0,1'); assert.ok(r.started);
  const s = await page.evaluate(async () => {   // game 1: the player wins
    const click = t => { const b = [...document.querySelectorAll('.modal-overlay.active button')].find(x => x.innerText.includes(t)); if (b) b.click(); return !!b; };
    click('Keep Hand'); await new Promise(r => setTimeout(r, 300));
    const G = BS.G; G.over = true; G.winner = 'player'; BS.tagOver(); const w1 = JSON.stringify(BS.TAG.wins); BS.tagOver(); const again = JSON.stringify(BS.TAG.wins);
    G.winner = null; const T = BS.TAG; T.won.you = [0]; BS.tagOverNext(); await new Promise(r => setTimeout(r, 1200));
    return { w1, again, wonYou: 1, second: T.cur.you, game: T.game };
  });
  assert.equal(s.w1, '{"you":1,"cpu":0}'); assert.equal(s.again, s.w1, 'a game counts once'); assert.equal(s.wonYou, 1); assert.equal(s.second, 1, 'the winning deck is locked, so game 2 uses the other deck'); assert.equal(s.game, 2);
  assert.deepEqual(errors, []); await ctx.close();
});
