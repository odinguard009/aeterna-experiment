// v0.285.0 battle pictures in the page (13gb-styles.js, 13gc-strike.js, 13gd-enter.js; plan docs/ai/battle-fx-plan.md)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(set = {}, vp = { width: 1280, height: 800 }) {
  const cx = await (await getBrowser()).newContext({ viewport: vp }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(set => { BS.closeModal(null); Object.assign(BS.SETTINGS, { anim: 'full' }, set); const G = BS.testSetup(), id = Object.keys(BS.CARDS).filter(i => BS.CARDS[i].type === 'Spirit' && BS.CARDS[i].rcode === 'C' && !BS.CARDS[i].token);
    window.put = (k, i = 0, o = {}) => { const a = BS.mkInst(typeof i === 'number' ? id[i] : i); a.cores = 1; Object.assign(a, o); G.p[k].spirits.push(a); return a; }; window.w = ms => new Promise(r => setTimeout(r, ms)); window.A = put('player'); window.B = put('opponent', 1); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); }, set);
  return { cx, page, errors };
}
test('FX-01 every family of a Spirit or an Ultimate has an attack style', async () => {
  const { cx, page } = await open();
  const miss = await page.evaluate(() => { const n = {}; for (const c of Object.values(CARDS)) if (['Spirit', 'Ultimate'].includes(c.type)) for (const f of c.families || []) if (!STRIKE_OF.has(f)) n[f] = (n[f] || 0) + 1; return n; });
  assert.deepEqual(miss, {}); await cx.close();
});
test('FX-02 every style, material, entrance and tier draws at every moment without an error', async () => {
  const { cx, page, errors } = await open();
  const n = await page.evaluate(() => { const x = document.createElement('canvas').getContext('2d'); let n = 0; const T = [0, .01, .3, .5, .77, .99, 1], g = { x: 90, y: 90, w: 60, h: 84, s: 84, c1: '#ff5533', c2: '#ffddaa', fx: 5, fy: 9, side: 'opponent' };
    const s = { ax: 20, ay: 200, bx: 200, by: 30, s: 80, c1: '#ff5533', c2: '#ffddaa', d1: '#88aaff', d: 250, an: -.75 };
    for (const k in STRIKE_DRAW) for (const t of T) { STRIKE_DRAW[k](x, s, t * 900); n++; } for (const sk of SHIELD_KEYS) for (const ult of [false, true]) for (const t of T) { const q = Object.assign({}, s, { sk, ult }); shieldRise(x, q, 60, t); shieldAct(x, q, t * 900, true); shieldAct(x, q, t * 900, false); n += 3; } for (const k in HITS) for (const t of T) { HITS[k](x, s, t); n++; }
    for (const k in ENTER) if (ENTER[k][1]) for (const t of T) { ENTER[k][1](x, g, t); n++; } for (let i = 1; i < 7; i++) for (const t of T) { tierDraw(i, x, g, t); n++; } for (const k in MAGIC_LIGHT) for (const t of T) for (let i = 0; i < 26; i++) MAGIC_LIGHT[k](x, g, t, i); return [n, Object.keys(STRIKES).filter(k => !STRIKE_DRAW[k]), Object.values(STRIKES).filter(v => !HITS[v[0]])]; });
  assert.ok(n[0] > 300); assert.deepEqual(n.slice(1), [[], []]); assert.deepEqual(errors, []); await cx.close();
});
test('FX-03 the attacker keeps its place: a strike moves the hit card only', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { await w(1800); strikeView({ side: 'player', uid: A.uid, foes: [B.uid], down: [], fall: false, life: 0, bp: 3000 }, u => rectOf(fieldEl(u)), u => CARDS[u === A.uid ? A.id : B.id], G.turnNo); let att = 0, cv = 0; const p0 = fieldEl(A.uid).getBoundingClientRect();
    for (let i = 0; i < 24; i++) { await w(40); const q = fieldEl(A.uid).getBoundingClientRect(); att = Math.max(att, Math.abs(q.x - p0.x) + Math.abs(q.y - p0.y)); cv = Math.max(cv, document.querySelectorAll('.ae-cv').length); } await w(900); return { att: Math.round(att), cv, left: document.querySelectorAll('.ae-cv').length }; });
  assert.deepEqual(r, { att: 0, cv: 1, left: 0 }); assert.deepEqual(errors, []); await cx.close();
});
test('FX-04 Off and Reduced: no canvas of a style, no flight; Short: no large picture; a tap ends everything', async () => {
  for (const [set, big, cv] of [[{ anim: 'off' }, 0, 0], [{ anim: 'full', battleFx: 'short' }, 0, 1], [{ anim: 'full' }, 1, 1]]) {
    const { cx, page, errors } = await open(set);
    const r = await page.evaluate(async () => { const X = Object.values(CARDS).find(c => c.rcode === 'X' && c.type === 'Spirit'); put('player', X.id); BS.render(); let big = 0, cv = 0; for (let i = 0; i < 80; i++) { await w(40); big = Math.max(big, document.querySelectorAll('.ae-magic.big5').length); cv = Math.max(cv, document.querySelectorAll('.ae-cv').length); } return { big, cv }; });
    assert.deepEqual(r, { big, cv }, JSON.stringify(set)); assert.deepEqual(errors, []); await cx.close();
  }
});
test('FX-05 the large picture comes once per name and match; every way of coming ends with the card visible at its place', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const X = Object.values(CARDS).find(c => c.rcode === 'X' && c.type === 'Spirit'); put('player', X.id); BS.render(); await w(200); const a = bigEnter(X, false); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await w(3200);
    const bad = []; for (const how of Object.keys(ENTER)) { const c = put('player', 2, { how, howBy: A.uid }); BS.render(); await w(30); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await w(60); const e = fieldEl(c.uid); if (!e || getComputedStyle(e).opacity !== '1') bad.push(how); G.p.player.spirits.pop(); BS.aeQueueReset(); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); } return { a, bad }; });
  assert.deepEqual(r, { a: false, bad: [] }); assert.deepEqual(errors, []); await cx.close();
});
test('FX-06 small signs: guard once in two seconds, the trigger window with its word, two cards destroyed together in one group, cards from the deck fan out', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const o = {}; guardShow(A.uid); const n1 = GUARDED.get(A.uid); guardShow(A.uid); o.once = n1 === GUARDED.get(A.uid);
    BS.aeQueueReset(); triggerView({ side: 'player', id: B.id, cost: 3, need: 6, hit: true }); await w(900); o.word = document.querySelector('.ae-trg > b').textContent; o.note = document.querySelector('.ae-trg > span').textContent; await w(1500); o.gone = !document.querySelector('.ae-trg');
    const C = put('opponent', 3); BS.render(); await w(900); BS.aeQueueReset(); CUE_TRACE = []; G.p.opponent.spirits = []; for (const x of [B, C]) x.leftWhy = { w: 'destroyed', t: G.turnNo }; G.p.opponent.trash.push(B, C); BS.render(); const g = CUE_TRACE.filter(x => /^d/.test(x.g)).map(x => x.g); o.groups = [...new Set(g)]; await w(1500);
    BS.aeQueueReset(); for (let i = 0; i < 7; i++) G.p.player.trash.push(BS.mkInst(B.id)); G.p.player.deck.splice(0, 7); BS.render(); let m = 0, t = ''; for (let i = 0; i < 25; i++) { await w(30); const L = document.querySelectorAll('.ae-a-drop'); m = Math.max(m, L.length); t = t || (document.querySelector('.ae-a-drop b') || {}).textContent; } o.fan = m; o.more = t; return o; });
  assert.deepEqual(r, { once: true, word: 'Hit', note: 'Cost 3, below 6', gone: true, groups: ['dall'], fan: 5, more: '+2' }); assert.deepEqual(errors, []); await cx.close();
});
test('FX-07 weather: off by default; on: the colour of the newest Nexus of the turn player, gone with Off, without a Nexus and with Reduced', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(() => { const o = [], see = () => { BS.render(); const e = document.getElementById('ae-wx'); o.push(e ? e.dataset.c + e.children.length : ''); }, nx = c => Object.values(CARDS).find(x => x.type === 'Nexus' && (x.colors || [x.symbol]).join() === c).id, add = (k, c) => G.p[k].nexus.push(BS.mkInst(nx(c)));
    add('opponent', 'green'); see(); SETTINGS.weather = 'on'; see(); add('player', 'red'); see(); G.active = 'opponent'; see(); SETTINGS.anim = 'reduced'; see(); SETTINGS.anim = 'full'; G.p.player.nexus = []; G.p.opponent.nexus = []; see(); return o; });
  assert.deepEqual(r, ['', 'green14', 'red14', 'green14', '', '']); assert.deepEqual(errors, []); await cx.close();
});
test('FX-08 a core an effect takes off a card cracks; a core its owner moves or a card gives to another card does not', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const run = async f => { BS.aeQueueReset(); f(); BS.render(); let n = 0; for (let i = 0; i < 20; i++) { await w(30); n = Math.max(n, document.querySelectorAll('.ae-a-chip').length); } await w(700); return n; }, o = [];
    A.cores = 4; B.cores = 4; const C = put('player', 2); BS.render(); await w(1500);
    o.push(await run(() => { coreFly({ side: 'opponent', kind: 'core', from: B.uid, to: 'void', nth: 0 }); B.cores--; G.p.opponent.void++; }));
    o.push(await run(() => { B.cores--; G.p.opponent.reserve.n++; })); o.push(await run(() => { A.cores--; G.p.player.reserve.n++; })); o.push(await run(() => { coreFly({ side: 'player', kind: 'core', from: A.uid, to: C.uid, nth: 0 }); A.cores--; C.cores++; })); o.push(document.querySelectorAll('.ae-a-chip,.ae-a-fly').length); return o; });
  assert.deepEqual(r, [6, 6, 0, 0, 0]); assert.deepEqual(errors, []); await cx.close();
});
