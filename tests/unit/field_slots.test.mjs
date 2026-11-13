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

test('FS-02 phone (PF3.3): a Nexus deployed after the Spirits and a later Spirit never move each other', async () => {
  const { ctx, page } = await board({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const sid = await spiritId(page), nid = await nexusId(page);
  const a = await add(page, sid, 'spirits'), b = await add(page, sid, 'spirits'), c = await add(page, sid, 'spirits'), n = await add(page, nid, 'nexus');
  const one = await xs(page);
  const d = await add(page, sid, 'spirits'), two = await xs(page);
  for (const u of [a, b, c, n]) assert.equal(two[u], one[u], `card ${u} moved after a Spirit arrived`);
  const m = await add(page, nid, 'nexus'), three = await xs(page);
  assert.ok(three[m] != null);
  for (const u of [a, b, c, n, d]) assert.equal(three[u], two[u], `card ${u} moved after a Nexus arrived`);
  await ctx.close();
});

// owner 2026-11-13 (PF7.2): on the phone an empty slot no longer stays as a gap between cards: a card that leaves closes up,
// a new card goes to the end and nobody else moves, starting from a single card.
test('FS-03 phone: no empty slot between cards; an arrival never moves the others', async () => {
  const { ctx, page } = await board({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const sid = await spiritId(page), nid = await nexusId(page), gaps = () => page.evaluate(() => document.querySelectorAll('#view-playmat .fslot.fgap').length);
  const a = await add(page, sid, 'spirits'), one = await xs(page);
  assert.equal(await gaps(), 0, 'one card: no padding slot');
  const b = await add(page, sid, 'spirits'), two = await xs(page);
  assert.equal(two[a], one[a], 'the first card stays when a second arrives');
  const n = await add(page, nid, 'nexus'); await xs(page); const c = await add(page, sid, 'spirits'), four = await xs(page);
  for (const u of [a, b]) assert.equal(four[u], two[u], `card ${u} moved after cards arrived`);
  await page.evaluate(() => { BS.G.p.player.spirits.splice(1, 1); return 1; });      // b leaves from the middle
  const left = await xs(page);
  assert.equal(await gaps(), 0, 'the hole closes');
  assert.equal(left[a], four[a], 'a card before the hole stays');
  const order = Object.entries(left).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  assert.deepEqual(order, [a, n, c], 'the others keep their order');
  await ctx.close();
});
