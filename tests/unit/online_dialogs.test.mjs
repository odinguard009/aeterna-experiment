// v0.289.1: the dialogs of an online match, measured like every other page (tools/lib/ui_measure.mjs). The messages are real: matches of a server room with fixed seeds are played until every kind came up and one
// message of each kind is kept, then the page gets it the way the socket brings it, with the longest card names in place of the short ones of the starter decks.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, PRODUCT_URL } from './lib/game.mjs';
import { VIEWPORTS, KNOWN, measure } from '../../tools/lib/ui_measure.mjs';
import { firstAnswer, loadEngine } from '../../packages/engine/headless.mjs';
import { newRoomHost } from '../../apps/server/src/host.mjs';

/** @type {{ kinds: string[], got: Record<string, any> }} */
let rec;
async function record() {
  const E = loadEngine({ sim: false, format: 'standard' }), got = {};
  for (const seed of [4, 7, 11, 12, 13]) {
    if (Object.keys(got).length >= 8) break;
    let view = null, over = false;
    const H = newRoomHost(E, { send: (m, key) => {
      if (key !== 'player') return; if (m.t === 'view') { view = m; return; } if (m.t === 'over') over = true; if (m.t !== 'decide') return;
      const d = m.d, id = d.kind !== 'choice' ? d.kind : 'choice: ' + (d.title.includes('Coin') ? 'coin' : d.title.includes('Hand') ? 'hand' : d.title.includes('Flash') ? 'flash' : (d.cards || []).length ? 'cards' : 'question');
      if (!got[id]) got[id] = JSON.parse(JSON.stringify({ view, m }));
    } });
    H.register('player'); assert.equal(H.start({ seed, deck: 'std01', deckB: 'std03' }).ok, true);
    for (let i = 0; i < 20000 && !over && Object.keys(got).length < 8; i++) { const o = H.pending(); if (!o) { await new Promise(r => setTimeout(r, 1)); continue; } if (o.d.kind === 'action' || o.d.kind === 'payment') H.answerCPU(o.seat); else H.answer(o.seat, firstAnswer(o.seat, o.d)); }
    H.stop();
  }
  const any = got.action; got.info = { view: any.view, m: { t: 'decide', d: { kind: 'info', title: 'Revealed Cards', html: 'Your opponent looked at the top three cards of the deck and put them back in any order.' } } };      // the one kind this match does not ask; written by hand
  return { kinds: [...E.DECISION_KINDS], got };
}
before(async () => { [rec] = await Promise.all([record(), getBrowser()]); }); after(closeBrowser);

async function open(v) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.w < 900, hasTouch: v.w < 900 }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS);
  await p.evaluate(t => {
    BS.closeModal(null); if (t) document.documentElement.dataset.ts = t; G = null;
    window.WebSocket = /** @type {any} */ (class { constructor() { this.readyState = 0; setTimeout(() => this.onopen && this.onopen(), 0); } send() {} close() {} });
    const long = {}; for (const c of Object.values(BS.CARDS)) if (!long[c.type] || c.name.length > long[c.type].name.length) long[c.type] = c;
    window.longer = o => { let s = JSON.stringify(o); for (const id of new Set(s.match(/[A-Z0-9]+-[A-Z]*\d+/g) || [])) { const c = BS.CARDS[id]; if (!c || long[c.type] === c) continue; const q = x => JSON.stringify(x).slice(1, -1); s = s.split(`"${id}"`).join(`"${long[c.type].id}"`).split(q(c.name)).join(q(long[c.type].name)); } return JSON.parse(s); };
    connectOnline('ws://test', 'TEST', {}); onlineMsg({ t: 'welcome', token: 'x', seat: 'player', room: 'TEST' }); ON.back = false;
  }, v.text || '');
  return { ctx, p, errs };
}
/** shows one message (the coin is tossed before the first board, so that one has no view); answers whether the page put its dialog, bar or board on the screen */
const show = (p, { view, m }) => p.evaluate(async ([view, m]) => {
  const w = ms => new Promise(r => setTimeout(r, ms)); onlineDropAsk(); await w(30); if (view) { view = longer(view); view.cues = []; onlineMsg(view); await w(60); } onlineMsg(longer(m)); await w(320);
  return m.d.kind === 'action' ? ON.myTurn && !!document.querySelector('#view-playmat .side-you') : !!document.querySelector(m.d.kind === 'pick' ? '#pick-bar.active' : '#action-modal.active');
}, [view, m]);

test('OD-01 every kind of question the engine can ask an online player is in the check', () => {
  assert.deepEqual(rec.kinds.filter(k => !Object.keys(rec.got).some(x => x.split(':')[0] === k)), []);
  for (const c of ['coin', 'hand', 'flash', 'cards', 'question']) assert.ok(rec.got['choice: ' + c], c);
});
describe('OD-02', { concurrency: 4 }, () => { for (const v of VIEWPORTS) test(`OD-02 ${v.name}: the dialogs of an online match are tidy with the longest names`, async () => {
  const { ctx, p, errs } = await open(v), bad = [];
  for (const [n, x] of Object.entries(rec.got)) {
    assert.equal(await show(p, x), true, n + ' is shown');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${v.name}-${n.replace(/\W+/g, '-')}.png` });
    for (const f of await p.evaluate(measure)) { const s = `${f.rule} online ${n} ${f.what}`; if (!KNOWN.some(k => k.test(s))) bad.push(`${s} ${f.n || ''}`); }
  }
  assert.deepEqual(bad, []); assert.deepEqual(errs, []); await ctx.close();
}); });
test('OD-03 a card choice shows the cards themselves; View Field puts the dialog away and brings it back; a new board of the server takes nothing from it', async () => {
  const { ctx, p } = await open(VIEWPORTS[1]); await show(p, rec.got['choice: cards']);
  const r = await p.evaluate(() => { const o = [], q = s => document.querySelector(s), st = () => [document.querySelectorAll('#modal-actions .cardbtn').length > 0, !!q('#action-modal.peeking'), !!q('#peek-bar.active')]; o.push(st()); q('#modal-actions [data-peek]').click(); o.push(st()); q('#peek-btns [data-peekfn="back"]').click(); o.push(st()); q('#modal-actions [data-peek]').click(); onlineDropAsk(); o.push([!!MODAL, !!q('#peek-bar.active')]); return o; });
  assert.deepEqual(r, [[true, false, false], [true, true, true], [true, false, false], [false, false]]); await ctx.close();
});
test('OD-04 the check sees a fault: a slanted second button and a button out of sight', async () => {
  const { ctx, p } = await open(VIEWPORTS[1]); await p.addStyleTag({ content: '#modal-actions .modal-btn.cancel{position:static!important;margin-top:900px!important;clip-path:polygon(20px 0,100% 0,calc(100% - 20px) 100%,0 100%)!important}' });
  await show(p, rec.got['choice: flash']); const got = new Set((await p.evaluate(measure)).map(f => f.rule)); for (const r of ['LEAN', 'REACH']) assert.ok(got.has(r), r + ' in ' + [...got].join()); await ctx.close();
});
test('OD-05 the online board has the same quiet life as the local one: the layer of the playmat light, the light on the sleeve, the canvas switch and the weather; it ends with the match', async () => {
  const { ctx, p, errs } = await open(VIEWPORTS[1]); await p.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.SETTINGS.weather = 'on'; $('ae-fx').classList.remove('fx-cv'); });
  const x = JSON.parse(JSON.stringify(rec.got.action)); x.view.frame.p.player.burst = 'set'; x.view.frame.p.player.nexus = [{ id: '26RSD03-010', uid: 900, c: 0, s: 0, x: 0, h: 0, lv: 1, bp: 0 }]; await show(p, x);
  const st = () => p.evaluate(() => [!!$('ae-idle'), !!$('ae-wx'), $('ae-fx').classList.contains('fx-cv'), document.getAnimations().some(a => /** @type {any} */ (a).animationName === 'slv')]);
  assert.deepEqual(await st(), [true, true, true, true]); await p.evaluate(() => { ON.over = true; renderOnline(); }); assert.deepEqual((await st()).slice(0, 2), [false, false]); assert.deepEqual(errs, []); await ctx.close();
});
