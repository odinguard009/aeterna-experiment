// Owner 2026-12-28 (animations came late, not at all or on top of each other): the contract of every battle animation, on a phone board with Animations Full.
//  1 a step of the queue starts only when the one before it has ended; 2 what was booked is shown, unless its card left or a tap skipped it;
//  3 after a tap nothing booked before it plays; 4 the attacking card keeps its place; 5 a scroll is no tap, one heavy frame is no slow phone.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
before(getBrowser); after(closeBrowser);

async function open() {
  const cx = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 } }), page = await cx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => {
    BS.closeModal(null); BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; const G = window.G0 = BS.testSetup(), all = Object.values(BS.CARDS), of = t => all.filter(c => c.type === t && !c.token);
    window.S = of('Spirit').filter(c => c.rcode === 'C').map(c => c.id); window.X = of('Spirit').find(c => c.rcode === 'X').id; window.U = of('Ultimate')[0].id; window.N = of('Nexus')[0].id; window.w = ms => new Promise(r => setTimeout(r, ms));
    window.put = (k, id, o = {}) => { const a = BS.mkInst(id); a.cores = 1; Object.assign(a, o); G.p[k][BS.CARDS[id].type === 'Nexus' ? 'nexus' : 'spirits'].push(a); return a; };
    window.kill = (k, L) => { for (const x of L) { x.leftWhy = { w: 'destroyed', t: G.turnNo }; G.p[k].spirits = G.p[k].spirits.filter(y => y !== x); G.p[k].trash.push(x); } };
    window.CUES = []; const t = () => Math.round(performance.now()), fx = aeFx, cv = cvPlay;
    aeFx = (c, r, h, ms, p) => { const e = { n: c, at: t(), shown: 0 }, d = fx(c, r, h, ms, p); if (d) { d.cue = e; CUES.push(e); } return d; };
    cvPlay = (ms, dr, o = {}) => { const e = { n: 'canvas', at: t(), shown: 0 }; CUES.push(e); return cv(ms, dr, { ...o, start: () => { e.shown = t(); if (o.start) o.start(); } }); };
    const see = n => { if (n.cue && !n.cue.shown) n.cue.shown = t(); }; document.querySelectorAll('#ae-fx > *').forEach(see); new MutationObserver(L => { for (const m of L) m.addedNodes.forEach(see); }).observe(document.getElementById('ae-fx'), { childList: true });
    window.A = put('player', S[0]); window.B = put('opponent', S[1]); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); CUE_TRACE = [];
    /** the steps of the queue in the order they start, with the ones that begin under another step. A core that lands belongs to its flight. */
    window.under = () => { const M = new Map(); for (const c of CUE_TRACE) { if (/^land/.test(c.g)) continue; const k = c.g + '@' + c.start, g = M.get(k) || { g: c.g, s: c.start, e: 0 }; g.e = Math.max(g.e, c.start + c.dur); M.set(k, g); } const L = [...M.values()].sort((a, b) => a.s - b.s), bad = []; let end = 0, who = ''; for (const g of L) { if (g.s < end - 20) bad.push(`${g.g} starts ${end - g.s} ms before ${who} ends`); if (g.e > end) { end = g.e; who = g.g; } } return bad; };
    window.idle = async () => { for (let i = 0; i < 400 && AE_END > performance.now() - 80; i++) await w(40); };
    window.lost = () => CUES.filter(c => !c.shown).map(c => c.n);
  });
  await page.evaluate(async () => { await idle(); CUES.length = 0; CUE_TRACE = []; });      // the entrance of the first two cards is over
  return { cx, page, errors };
}
const SCENES = {
  'three quick summons with cores that travel': async () => { for (const id of [S[2], N, U]) { put('player', id); G0.p.player.reserve.n = Math.max(0, G0.p.player.reserve.n - 1); BS.render(); await w(150); } },
  'a card of X rarity after its window, and a Key Card': async () => { G0.p.player.keySpirit = S[3]; playedReveal({ id: X, side: 'player' }, 'SUMMON'); put('player', X); G0.p.player.reserve.n--; BS.render(); await w(100); put('player', S[3]); G0.p.player.reserve.n--; BS.render(); },
  'an attack on the Life': async () => { G0.attacker = A; A.exhausted = true; BS.render(); await w(300); strikeView({ side: 'player', uid: A.uid, foes: [], down: [], fall: false, life: 1, bp: 3000 }, u => rectOf(fieldEl(u)), () => CARDS[A.id], G0.turnNo); G0.p.opponent.life--; G0.p.opponent.reserve.n++; G0.attacker = null; BS.render(); },
  'a block and a destruction': async () => { G0.attacker = A; A.exhausted = true; BS.render(); await w(200); G0.blocker = B; BS.render(); await idle(); strikeView({ side: 'player', uid: A.uid, foes: [B.uid], down: [B.uid], fall: false, life: 0, bp: 3000 }, u => rectOf(fieldEl(u)), u => CARDS[u === A.uid ? A.id : B.id], G0.turnNo); await idle(); kill('opponent', [B]); G0.attacker = G0.blocker = null; BS.render(); },
  'three cards destroyed at once, then a new one': async () => { const L = [B, put('opponent', S[4]), put('opponent', S[5])]; BS.render(); await idle(); kill('opponent', L); BS.render(); await w(50); put('opponent', S[6]); BS.render(); },
};
describe('AC-01 one step after the other, all of them shown', { concurrency: 3 }, () => { for (const [name, act] of Object.entries(SCENES)) test('AC-01 ' + name, async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async src => { const p0 = () => { const q = fieldEl(A.uid).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }; await (0, eval)(`(${src})`)(); await idle(); const a = p0(); return { under: under(), lost: lost(), n: CUES.length, late: Math.max(...CUES.map(c => c.shown - c.at)), err: CV.err && String(CV.err), a }; }, act.toString());
  assert.deepEqual(r.under, []); assert.deepEqual(r.lost, []); assert.ok(r.n > 0); assert.equal(r.err, null); assert.deepEqual(errors, []); await cx.close();
}); });
test('AC-02 a tap shows the result at once and nothing booked before it plays later; a finger that scrolls skips nothing', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const o = {}, c = put('player', S[2]), info = []; playedReveal({ id: S[2], side: 'player' }, 'SUMMON'); G0.p.player.reserve.n--; BS.render(); aeLater(() => info.push(1)); await w(60);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.scroll = AE_JOBS.size > 0 && info.length === 0;
    document.body.click(); o.jobs = AE_JOBS.size; o.free = AE_END === 0; o.info = info.length; o.seen = getComputedStyle(fieldEl(c.uid)).opacity; o.left = document.querySelectorAll('#ae-fx [class*="ae-a-"],#ae-fx .ae-rib,#ae-fx .ae-magic').length;
    const t = performance.now(), n = CUES.length; await w(3200); o.after = CUES.filter((q, i) => i < n && q.shown > t + 20).map(q => q.n); o.jobs2 = AE_JOBS.size; return o; });
  assert.deepEqual(r, { scroll: true, jobs: 0, free: true, info: 1, seen: '1', left: 0, after: [], jobs2: 0 }); assert.deepEqual(errors, []); await cx.close();
});
test('AC-03 one heavy frame does not switch the phone to the short pictures; a card window does not shorten the entrance after it', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    cvPlay(1200, x => { x.fillRect(0, 0, 1, 1); }); await w(200); for (let i = 0; i < 2; i++) { const t = performance.now(); while (performance.now() - t < 700); await w(80); } const low = CV.low; await idle();
    BS.aeQueueReset(); playedReveal({ id: S[2], side: 'player' }, 'SUMMON'); return { low, pace: aePace() }; });
  assert.deepEqual(r, { low: 0, pace: 1 }); assert.deepEqual(errors, []); await cx.close();
});
