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
    if (Object.keys(got).length >= 9) break;
    let view = null, over = false;
    const H = newRoomHost(E, { send: (m, key) => {
      if (key !== 'player') return; if (m.t === 'view') { view = m; return; } if (m.t === 'over') over = true; if (m.t !== 'decide') return;
      const d = m.d, id = d.kind !== 'choice' ? d.kind : 'choice: ' + (d.title.includes('Coin') ? 'coin' : d.title.includes('Hand') ? 'hand' : d.title.includes('Flash') ? 'flash' : d.confirmFx ? 'confirm-live' : (d.cards || []).length ? 'cards' : 'question');
      if (!got[id]) got[id] = JSON.parse(JSON.stringify({ view, m }));
    } });
    H.register('player'); assert.equal(H.start({ seed, deck: 'std01', deckB: 'std03' }).ok, true);
    for (let i = 0; i < 20000 && !over && Object.keys(got).length < 9; i++) { const o = H.pending(); if (!o) { await new Promise(r => setTimeout(r, 1)); continue; } if (o.d.kind === 'action' || o.d.kind === 'payment') H.answerCPU(o.seat); else H.answer(o.seat, firstAnswer(o.seat, o.d)); }
    H.stop();
  }
  const any = got.action; got.info = { view: any.view, m: { t: 'decide', d: { kind: 'info', title: 'Revealed Cards', html: 'Your opponent looked at the top three cards of the deck and put them back in any order.' } } };      // the one kind this match does not ask; written by hand
  /* the two sheets of the effects: the records the engine asks with (02d-effects-resolve.js), with cards of this match */
  const own = any.view.frame.p.player.hand.filter(id => E.CARDS[id]), it = (i, owner, optional) => ({ id: own[i % own.length], uid: i + 1, owner, trg: 'When Attacks', desc: 'draw 1 card, then discard 1 card from your hand', optional, zone: 'Field' });
  got['choice: order'] = { view: any.view, m: { t: 'decide', d: { kind: 'choice', title: '⚡ Order Pending Effects', peek: true, wide: true, order: [it(0, 'you', true), it(1, 'you', false), it(2, 'cpu', false)], html: 'Several effects trigger at the same time.', buttons: [{ label: 'Resolve In Shown Order', cls: 'primary', value: 'default' }] } } };
  got['choice: confirm'] = { view: any.view, m: { t: 'decide', d: { kind: 'choice', title: '✨ ' + E.CARDS[own[0]].name, peek: true, cards: [own[0]], confirmFx: { optional: true, trg: 'When Attacks', zone: 'Field' }, html: 'You can draw 1 card.', buttons: [{ label: 'Yes · Use Effect', cls: 'primary', value: true }, { label: 'No · Skip', cls: 'cancel', value: false }] } } };
  return { kinds: [...E.DECISION_KINDS], got };
}
before(async () => { [rec] = await Promise.all([record(), getBrowser()]); }); after(closeBrowser);

async function open(v, pvp = false) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.w < 900, hasTouch: v.w < 900 }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS);
  await p.evaluate(([t, pvp]) => {
    BS.closeModal(null); if (t) document.documentElement.dataset.ts = t; G = null;
    window.WebSocket = /** @type {any} */ (class { constructor() { this.readyState = 0; setTimeout(() => this.onopen && this.onopen(), 0); } send() {} close() {} });
    const long = {}; for (const c of Object.values(BS.CARDS)) if (!long[c.type] || c.name.length > long[c.type].name.length) long[c.type] = c;
    window.longer = o => { let s = JSON.stringify(o); for (const id of new Set(s.match(/[A-Z0-9]+-[A-Z]*\d+/g) || [])) { const c = BS.CARDS[id]; if (!c || long[c.type] === c) continue; const q = x => JSON.stringify(x).slice(1, -1); s = s.split(`"${id}"`).join(`"${long[c.type].id}"`).split(q(c.name)).join(q(long[c.type].name)); } return JSON.parse(s); };
    connectOnline('ws://test', 'TEST', { pvp }); onlineMsg({ t: 'welcome', token: 'x', seat: 'player', room: 'TEST' }); ON.back = false;
  }, [v.text || '', pvp]);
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
    const found = await p.evaluate(measure); if (n === 'choice: flash') { await p.evaluate(() => modalPress(0)); await p.waitForTimeout(60); found.push(...await p.evaluate(measure)); }      // its second page: the list of cards
    for (const f of found) { const s = `${f.rule} online ${n} ${f.what}`; if (!KNOWN.some(k => k.test(s))) bad.push(`${s} ${f.n || ''}`); }
  }
  assert.deepEqual(bad, []); assert.deepEqual(errs, []); await ctx.close();
}); });
test('OD-03 a card choice shows the cards themselves; View Field puts the dialog away and brings it back; a question that ends closes both', async () => {
  const { ctx, p } = await open(VIEWPORTS[1]); await show(p, rec.got['choice: cards']);
  const r = await p.evaluate(() => { const o = [], q = s => document.querySelector(s), st = () => [document.querySelectorAll('#modal-actions .cardbtn').length > 0, !!q('#action-modal.peeking'), !!q('#peek-bar.active')]; o.push(st()); q('#modal-actions [data-peek]').click(); o.push(st()); q('#peek-btns [data-peekfn="back"]').click(); o.push(st()); q('#modal-actions [data-peek]').click(); onlineDropAsk(); o.push([!!MODAL, !!q('#peek-bar.active')]); return o; });
  assert.deepEqual(r, [[true, false, false], [true, true, true], [true, false, false], [false, false]]); await ctx.close();
});
test('OD-04 the check sees a fault: a card row that leans and a button out of sight', async () => {
  const { ctx, p } = await open(VIEWPORTS[1]); await p.addStyleTag({ content: '#modal-actions .modal-btn.cancel{position:static!important;margin-top:900px!important}#modal-actions .cardbtn{clip-path:polygon(20px 0,100% 0,calc(100% - 20px) 100%,0 100%)!important}' });
  await show(p, rec.got['choice: flash']); await p.evaluate(() => modalPress(0)); const got = new Set((await p.evaluate(measure)).map(f => f.rule)); for (const r of ['LEAN', 'REACH']) assert.ok(got.has(r), r + ' in ' + [...got].join()); await ctx.close();
});
test('OD-05 the online board has the same quiet life as the local one: the layer of the playmat light, the light on the sleeve, the canvas switch and the weather; it ends with the match', async () => {
  const { ctx, p, errs } = await open(VIEWPORTS[1]); await p.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.SETTINGS.weather = 'on'; $('ae-fx').classList.remove('fx-cv'); });
  const x = JSON.parse(JSON.stringify(rec.got.action)); x.view.frame.p.player.burst = 'set'; x.view.frame.p.player.nexus = [{ id: '26RSD03-010', uid: 900, c: 0, s: 0, x: 0, h: 0, lv: 1, bp: 0 }]; await show(p, x);
  const st = () => p.evaluate(() => [!!$('ae-idle'), !!$('ae-wx'), $('ae-fx').classList.contains('fx-cv'), document.getAnimations().some(a => /** @type {any} */ (a).animationName === 'slv')]);
  assert.deepEqual(await st(), [true, true, true, true]); await p.evaluate(() => { ON.over = true; renderOnline(); }); assert.deepEqual((await st()).slice(0, 2), [false, false]); assert.deepEqual(errs, []); await ctx.close();
});
test('OD-06 the order sheet of an online match lets the player choose the order and sends it; a Flash question asks first, then lists the cards', async () => {
  const { ctx, p, errs } = await open(VIEWPORTS[1]); await p.evaluate(() => { window.sent = []; ON.sock.readyState = 1; ON.sock.send = s => window.sent.push(JSON.parse(s)); });
  await show(p, rec.got['choice: order']);
  await p.evaluate(() => { const q = s => /** @type {any} */ (document.querySelector(s)); q('[data-ford="2"]').click(); q('[data-ford="0"]').click(); q('[data-fno="0"]').click(); [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /^Resolve$/.test(b.textContent.trim())).click(); });
  await p.waitForFunction(() => window.sent.some(m => m.t === 'answer'));
  assert.deepEqual(await p.evaluate(() => window.sent.filter(m => m.t === 'answer')), [{ t: 'answer', v: { order: [2, 0, 1], yes: [], skip: [0] } }]);
  await show(p, rec.got['choice: flash']); const n = () => p.evaluate(() => document.querySelectorAll('#modal-actions .cardbtn').length); assert.equal(await n(), 0); await p.evaluate(() => modalPress(0)); assert.ok(await n() > 0);
  assert.deepEqual(errs, []); await ctx.close();
});
test('OD-07 a match against the CPU leaves nothing on the online board, and an online match nothing on the next local one', async () => {
  const { ctx, p, errs } = await open(VIEWPORTS[1]);
  await p.evaluate(() => { onlineLeft('view-lobby'); BS.SETTINGS.anim = 'full'; window.G = BS.testSetup(); G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; switchView('view-playmat'); BS.render(); connectOnline('ws://test', 'TEST', {}); onlineMsg({ t: 'welcome', token: 'x', seat: 'player', room: 'TEST' }); ON.back = false; });
  await show(p, rec.got['choice: cards']); const board = () => p.evaluate(() => [!!document.querySelector('[data-a="onext"]'), !!document.querySelector('[data-a="next"]')]);
  await p.evaluate(() => /** @type {any} */ (document.querySelector('#modal-actions [data-peek]')).click()); assert.deepEqual(await board(), [true, false]);
  await p.evaluate(() => /** @type {any} */ (document.querySelector('#peek-btns [data-peekfn="back"]')).click()); assert.deepEqual(await board(), [true, false]);
  assert.deepEqual(await p.evaluate(() => { ON.over = true; renderOnline(); onlineLeft('view-lobby'); window.G = BS.testSetup(); G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; switchView('view-playmat'); BS.render(); return [ON.frame === null, !!$('ae-idle'), !!document.querySelector('[data-a="next"]')]; }), [true, true, true]);
  assert.deepEqual(errs, []); await ctx.close();
});
test('OD-08 against a human the board and the order sheet say Opponent and stay tidy; Yes To All leaves the effect of the opponent open', async () => {
  for (const v of VIEWPORTS.filter(x => x.text || x.w === 1280)) {
    const { ctx, p, errs } = await open(v, true), bad = [], look = async n => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${v.name}-pvp-${n}.png` }); for (const f of await p.evaluate(measure)) { const s = `${f.rule} pvp ${n} ${f.what}`; if (!KNOWN.some(k => k.test(s))) bad.push(s); } };
    await show(p, rec.got.action); await look('action'); if (v.w >= 900) assert.match(await p.evaluate(() => document.querySelector('.opp-hand-pill').textContent), /^Opponent Hand \d+$/);
    const x = JSON.parse(JSON.stringify(rec.got['choice: order'])); x.m.d.order[2].optional = true; await show(p, x); await look('order');
    const r = await p.evaluate(async () => { const q = [...document.querySelectorAll('#modal-actions .modal-btn')], tag = document.querySelector('.fx-tag.cpu').textContent; window.sent = []; ON.sock.readyState = 1; ON.sock.send = s => window.sent.push(JSON.parse(s)); /** @type {any} */ (q.find(b => /Yes To All/.test(b.textContent))).click(); /** @type {any} */ ([...document.querySelectorAll('#modal-actions .modal-btn')].find(b => b.textContent.trim() === 'Resolve')).click(); await new Promise(r => setTimeout(r, 80)); return [tag, window.sent.find(m => m.t === 'answer').v]; });
    assert.deepEqual(r, ['Opponent', { order: [0, 1, 2], yes: [0], skip: [] }]); assert.deepEqual(bad, []); assert.deepEqual(errs, []); await ctx.close();
  }
});
