// 2026-11-12 (owner): field cards changed place on the battle page although no effect moves them. Fixed slots (13-render.js fieldSlots):
// a card keeps its on-screen place while it stays on the Field; a card that leaves leaves an empty slot the next new card fills.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);

async function board(vp) {
  const ctx = await (await getBrowser()).newContext(vp), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.testSetup(); return 1; });
  return { ctx, page };
}
// x centre of every field card of the player, by uid, after one render
const xs = page => page.evaluate(() => { BS.render(); const o = {}; for (const b of document.querySelectorAll('#view-playmat .field-row .mag-btn[data-u]')) { const r = b.closest('.fslot').getBoundingClientRect(); o[b.dataset.u] = Math.round(r.x + r.width / 2); } return o; });
const spiritId = page => page.evaluate(() => Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels.length));
const nexusId = page => page.evaluate(() => Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Nexus'));
const add = (page, id, zone) => page.evaluate(([id, zone]) => { const f = BS.mkInst(id); f.cores = 1; BS.G.p.player[zone].push(f); return String(f.uid); }, [id, zone]);

for (const [name, vp] of [['PC', { viewport: { width: 1366, height: 768 } }]]) {      // PF7.2: the phone closes holes (FS-03)
  test(`FS-01 ${name}: a Spirit leaving or arriving never moves the other field cards; the newcomer takes the freed slot`, async () => {
    const { ctx, page } = await board(vp);
    const sid = await spiritId(page), nid = await nexusId(page);
    const n = await add(page, nid, 'nexus'), a = await add(page, sid, 'spirits'), b = await add(page, sid, 'spirits'), c = await add(page, sid, 'spirits');
    const before = await xs(page);
    await page.evaluate(() => { BS.G.p.player.spirits.shift(); return 1; });           // the first Spirit leaves: the others keep their place
    const gone = await xs(page);
    assert.equal(gone[a], undefined);
    for (const u of [n, b, c]) assert.equal(gone[u], before[u], `card ${u} moved after a Spirit left`);
    const d = await add(page, sid, 'spirits');                                          // a new Spirit fills the empty slot, nobody moves
    const back = await xs(page);
    assert.equal(back[d], before[a]);
    for (const u of [n, b, c]) assert.equal(back[u], before[u], `card ${u} moved after a Spirit arrived`);
    const e = await add(page, sid, 'spirits'), more = await xs(page);                  // one more Spirit: no card moves (PF3.3: the phone row's Nexus no longer moves either)
    assert.ok(more[e] != null);
    for (const u of [n, b, c, d]) assert.equal(more[u], back[u], `card ${u} moved after the field grew`);
    await page.evaluate(() => { BS.G.p.player.spirits.pop(); return 1; });             // ...and it does not move back when that Spirit leaves
    const less = await xs(page);
    for (const u of [n, b, c, d]) assert.equal(less[u], more[u], `card ${u} moved after the last Spirit left`);
    await page.evaluate(() => { BS.G.p.player.spirits.shift(); return 1; });           // a hole at the front, then an Advent onto c: it takes c's slot, not the hole
    const adv = await page.evaluate(([sid, c]) => { const P = BS.G.p.player, i = P.spirits.findIndex(f => String(f.uid) === c), old = P.spirits[i], f = BS.mkInst(sid); f.cores = 1; f.under = [old]; P.spirits.splice(i, 1); P.spirits.push(f); return String(f.uid); }, [sid, c]);
    const after = await xs(page);
    assert.equal(after[adv], more[c], 'the Advent card takes the slot of the card it went onto');
    await ctx.close();
  });
}

// owner 2026-11-15 (PF8 g): the first card starts in the middle of its row on PC and phone; a render with no arrival or leave moves nobody.
const rowMid = page => page.evaluate(() => { const r = document.querySelector('#view-playmat .field-row[data-scroll^="player"]').getBoundingClientRect(); return Math.round(r.x + r.width / 2); });
for (const [name, vp, tol] of [['PC', { viewport: { width: 1366, height: 768 } }, 'slot'], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 2]]) {
  test(`FS-02 ${name}: the first card starts in the middle of the row; re-rendering or exhausting a card moves nobody`, async () => {
    const { ctx, page } = await board(vp);
    const sid = await spiritId(page);
    const a = await add(page, sid, 'spirits'), one = await xs(page), mid = await rowMid(page);
    const w = await page.evaluate(() => Math.round(document.querySelector('#view-playmat .fslot').getBoundingClientRect().width));
    assert.ok(Math.abs(one[a] - mid) <= (tol === 'slot' ? w : tol), `first card at ${one[a]}, row middle ${mid}`);
    const b = await add(page, sid, 'spirits'), two = await xs(page);
    await page.evaluate(() => { BS.G.p.player.spirits[0].exhausted = true; return 1; });
    const same = await xs(page);
    for (const u of [a, b]) assert.equal(same[u], two[u], `card ${u} moved without an arrival or a leave`);
    assert.ok(two[a] < two[b], 'arrival order is kept left to right');
    await ctx.close();
  });
}

// owner 2026-11-13 (PF7.2): on the phone an empty slot no longer stays as a gap between cards: a card that leaves closes up,
// a new card goes to the end; the row is centred while it fits (PF8 g).
test('FS-03 phone: no empty slot between cards; arrival order kept', async () => {
  const { ctx, page } = await board({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const sid = await spiritId(page), nid = await nexusId(page), gaps = () => page.evaluate(() => document.querySelectorAll('#view-playmat .fslot.fgap').length);
  const a = await add(page, sid, 'spirits'), one = await xs(page);
  assert.equal(await gaps(), 0, 'one card: no padding slot');
  const b = await add(page, sid, 'spirits'), two = await xs(page), slotW = await page.evaluate(() => Math.round(document.querySelector('#view-playmat .fslot').getBoundingClientRect().width) + 8);
  assert.ok(Math.abs(two[a] - one[a]) <= slotW / 2 + 1, 'while the row fits, an arrival shifts the first card by at most half a slot (centred row, PF8 g)');
  const n = await add(page, nid, 'nexus'); await xs(page); const c = await add(page, sid, 'spirits'), four = await xs(page);
  assert.ok(four[a] < four[b], 'arrival order kept');
  await page.evaluate(() => { BS.G.p.player.spirits.splice(1, 1); return 1; });      // b leaves from the middle
  const left = await xs(page);
  assert.equal(await gaps(), 0, 'the hole closes');
  const order = Object.entries(left).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  assert.deepEqual(order, [a, n, c], 'the others keep their order');
  await ctx.close();
});

for (const [name, vp] of [['PC', { viewport: { width: 1366, height: 768 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  test(`FS-09 ${name}: Field order "By cost" shows field cards cheapest first; "As played" keeps arrival order; the engine array is untouched (PF9 item 3)`, async () => {
    const { ctx, page } = await board(vp);
    const ids = await page.evaluate(() => { const s = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels.length && !BS.CARDS[k].token); const by = c => s.find(k => BS.CARDS[k].cost === c); return [by(6), by(1), by(3)]; });
    const u = []; for (const id of ids) u.push(await add(page, id, 'spirits'));
    const order = () => page.evaluate(() => { BS.render(); return [...document.querySelectorAll('#view-playmat .side-you .field-row .mag-btn[data-u]')].map(b => b.dataset.u); });
    const asPlayed = await order();
    await page.evaluate(() => { BS.SETTINGS.fieldSort = 'cost'; return 1; });
    const sorted = await order();
    const engine = await page.evaluate(() => BS.G.p.player.spirits.map(f => String(f.uid)));
    await page.evaluate(() => { delete BS.SETTINGS.fieldSort; return 1; });
    const back = await order();
    assert.deepEqual(asPlayed.slice().sort(), u.slice().sort());     // PC as played: the newcomer takes the free slot nearest the centre (PF8 g)
    assert.deepEqual(sorted, [u[1], u[2], u[0]]);
    assert.deepEqual(engine, u);
    assert.deepEqual(back, asPlayed, 'turning the sort off rebuilds the as-played slots');
    if (name === 'PC') {     // the sorted PC row is centred like the as-played one, not packed to the left
      const r = await page.evaluate(() => { BS.SETTINGS.fieldSort = 'cost'; BS.render(); const x = e => e.getBoundingClientRect().x, left = Math.min(...[...document.querySelectorAll('#view-playmat .side-you .fslot')].map(x)), first = Math.min(...[...document.querySelectorAll('#view-playmat .side-you .field-row .mag-btn[data-u]')].map(b => x(b.closest('.fslot')))); delete BS.SETTINGS.fieldSort; return { left, first }; });
      assert.ok(r.first > r.left + 1, `sorted row starts at ${r.first}, leftmost slot ${r.left}`);
    }
    await ctx.close();
  });
}
