// v0.289.0 (docs/ai/battle-fx-plan.md section 12): Key Card in the lobby, light on rare cards, opening screen, badges, reactions of the CPU, best moment, chain counter, playmats
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function open(mob = false, vp = mob ? { width: 390, height: 780 } : { width: 1280, height: 760 }) {
  const cx = await (await getBrowser()).newContext({ viewport: vp, isMobile: mob, hasTouch: mob }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SETTINGS.anim = 'full'; PAGE_FX.test = true; window.w = ms => new Promise(r => setTimeout(r, ms)); homeMore(); window.of = f => Object.values(CARDS).find(c => !c.token && f(c)).id;
    window.match = () => { const G = window.G = BS.testSetup(); G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; G.p.player.keySpirit = of(c => c.type === 'Spirit' && c.rcode === 'X'); switchView('view-playmat'); BS.render(); return G; }; window.put = (k, id) => { const a = BS.mkInst(id || of(c => c.type === 'Spirit' && c.rcode === 'C')); a.cores = 1; G.p[k].spirits.push(a); return a; }; });
  return { cx, page, errors };
}
test('ML-01 the Key Card of the deck in use stands in the lobby, covers nothing, opens its page and follows the deck; without a deck there is none', async () => {
  for (const mob of [false, true]) {
    const { cx, page, errors } = await open(mob);
    const r = await page.evaluate(async () => { switchView('view-lobby'); await w(700); const b = document.querySelector('#lobkey'), id = dkCover(SLOTS[ACTIVE_SLOT].cards, SLOTS[ACTIVE_SLOT].key)[0], q = b.getBoundingClientRect(), o = [b.dataset.v === id, getComputedStyle(b).visibility, q.width > 60, document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2).closest('#lobkey') === b, q.right <= innerWidth];
      b.click(); await w(400); o.push(document.querySelector('.app-view.active').id, CP_ID === id); const keep = PLAYER_DECK; PLAYER_DECK = {}; switchView('view-lobby'); o.push(!!document.querySelector('#lobkey')); PLAYER_DECK = keep; return o; });
    assert.deepEqual(r, [true, 'visible', true, true, true, 'view-card', true, false], mob ? 'phone' : 'PC'); assert.deepEqual(errors, []); await cx.close();
  }
});
test('ML-02 a rare card has a light by its tier, a common one none; the Deck Builder has none', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(async () => { const t = f => { const m = /data-t="(\d)"/.exec(libCardHTML(of(f))); return m ? +m[1] : 0; }, o = [t(c => c.rcode === 'C'), t(c => c.rcode === 'M'), t(c => c.rcode === 'X'), t(c => c.rcode === 'XX')]; openCardPage(of(c => c.rcode === 'X')); o.push(document.querySelectorAll('#cp-tilt .fo').length); switchView('view-deckbuilder'); await w(300); o.push(document.querySelectorAll('#view-deckbuilder .fo').length); return o; });
  assert.deepEqual(r, [0, 4, 5, 6, 1, 0]); await cx.close();
});
test('ML-03 the opening screen shows both Key Cards and always ends: by itself, at a tap; with Animations Off there is none; a side without a Key Card shows no card', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const G = match(), o = [], n = () => document.querySelectorAll('#gate .gk').length; CPU_KEY = null; let p = gateOpen(); o.push(n(), !!document.querySelector('#gate .gk-vs')); await w(560); const t0 = performance.now(); document.querySelector('#gate').click(); await p; o.push(performance.now() - t0 < 200); await w(500); o.push(!!document.querySelector('#gate'));
    CPU_KEY = of(c => c.type === 'Spirit' && c.rcode === 'XX'); p = gateOpen(); o.push(n(), !!document.querySelector('#gate .gk-vs')); const t1 = performance.now(); await p; o.push(Math.abs(performance.now() - t1 - GATE_MS) < 500); BS.SETTINGS.anim = 'off'; o.push(gateOpen()); return o; });
  assert.deepEqual(r.slice(1), [false, true, false, 2, true, true, null], String(r)); assert.ok(r[0] <= 1); assert.deepEqual(errors, []); await cx.close();
});
test('ML-04 a badge drops in once, stays when the history is cleared, and old badges do not drop again; 10 cores on one Spirit counts, 9 do not', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const o = [], play = (win, cores) => { const G = match(); const a = put('player'); a.cores = cores; goalNote(); G.over = true; G.winner = win ? 'player' : 'opponent'; recordMatch(G.winner); return G.meta.badges; };
    localStorage.clear(); HISTORY.length = 0; HISTORY.push(...Array.from({ length: 10 }, () => ({ t: 1, fmt: 'eternal', won: true, turns: 9 })), { t: 1, fmt: 'standard', won: true, turns: 9 }); o.push(play(false, 9)); o.push(play(true, 9).includes('10 cores on one Spirit')); const c = play(true, 10); o.push(c.join()); o.push(play(true, 10).includes('10 cores on one Spirit')); HISTORY.length = 0; o.push(badgeOn(ACHIEVEMENTS.find(a => a.n === '10 wins')), play(false, 1).length);
    G.meta.badges = ['First win']; BS.closeModal(null); showGameOver(); o.push(document.querySelectorAll('.rs-badge').length); BS.closeModal('board'); const g = match(); g.watch = true; put('player').cores = 12; goalNote(); o.push(!!g.meta.c10); return o; });
  assert.deepEqual(r, [[], false, '10 cores on one Spirit', false, true, 0, 1, false]); assert.deepEqual(errors, []); await cx.close();
});
test('ML-05 the CPU reacts to a big hit and to its last Life, not to one Life, a guard, in a watched match or when it is switched off; the engine draws no random number for it', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const G = match(), o = [], hit = async (side, life, x = {}) => { feelStrike({ side, life, ...x }); await w(60); const n = document.querySelectorAll('.ae-feel').length; document.querySelectorAll('.ae-feel').forEach(e => e.remove()); return n; }, fresh = () => { FEEL_AT = -1e6; BS.aeQueueReset(); }; let draws = 0; const old = rng; rng = (...a) => { draws++; return old(...a); };
    G.p.opponent.life = 5; fresh(); o.push(await hit('player', 1)); o.push(await hit('player', 2)); o.push(await hit('player', 2)); fresh(); o.push(await hit('player', 2, { guard: true })); G.p.opponent.life = 2; o.push(await hit('player', 1)); G.watch = true; fresh(); o.push(await hit('opponent', 3)); G.watch = false; o.push(await hit('opponent', 3)); BS.SETTINGS.cpuEmote = 'off'; fresh(); o.push(await hit('opponent', 3)); o.push(draws); return o; });
  assert.deepEqual(r, [0, 1, 0, 0, 1, 0, 1, 0, 0]); assert.deepEqual(errors, []); await cx.close();
});
test('ML-06 the strongest strike is kept and played again on a stage that goes away at a tap and by itself; a guarded attack is none', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => { const G = match(), A = put('player'), B = put('opponent'), card = u => CARDS[[A, B].find(x => x.uid === u).id], o = [], ev = x => Object.assign({ type: 'strike', side: 'player', uid: A.uid, foes: [], down: [], fall: false, life: 0, bp: 3000 }, x);
    bestNote(ev({ life: 2, guard: true }), card, 1, G); o.push(bestOf(G)); bestNote(ev({ life: 1 }), card, 2, G); bestNote(ev({ foes: [B.uid], down: [B.uid] }), card, 3, G); bestNote(ev({ foes: [B.uid] }), card, 4, G); o.push(bestOf(G).turn); bestNote(ev({ life: 3 }), card, 5, G); bestNote(ev({ life: 1 }), card, 6, G); o.push(bestOf(G).turn, bestOf({})); G.over = true; G.p.player.spirits = []; BS.render();
    let p = bestShow(bestOf(G)); await w(800); o.push(document.querySelectorAll('#moment .mo-c').length); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await p; o.push(!!document.querySelector('#moment')); p = bestShow({ ev: ev({}), c: A.id, foes: [B.id], dn: [true], turn: 3 }); await w(100); o.push(document.querySelectorAll('#moment .mo-c').length); await p; o.push(!!document.querySelector('#moment')); return o; });
  assert.deepEqual(r, [null, 2, 5, null, 1, false, 2, false]); assert.deepEqual(errors, []); await cx.close();
});
test('ML-07 the chain counter appears from the third effect on and starts again on the other side; Effect pop-ups Off has none', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(() => { match(); const t = () => { const e = document.querySelector('#ae-combo'); return e ? e.textContent : ''; }, o = [], e = s => comboNote({ side: s }); e('player'); e('player'); o.push(t()); e('player'); o.push(t()); e('player'); o.push(t()); document.querySelector('#ae-combo').remove(); e('opponent'); o.push(t()); BS.SETTINGS.effPop = 'off'; e('opponent'); e('opponent'); o.push(t()); return o; });
  assert.deepEqual(r, ['', '3 effects in a chain', '4 effects in a chain', '', '']); await cx.close();
});
test('ML-08 a built-in playmat is chosen, kept and taken back; seasons and day parts follow the clock', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(() => { const s = document.querySelector('#set-matbg'), set = v => { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); return document.documentElement.dataset.mat || ''; }, o = [set('grove'), BS.SETTINGS.mat, set(''), 'mat' in BS.SETTINGS]; BS.SETTINGS.mat = 'x"y'; matStyle(); o.push(document.documentElement.dataset.mat || ''); delete BS.SETTINGS.mat;
    o.push([0, 2, 5, 6, 9, 11].map(seasonOf).join(), [3, 7, 12, 18, 22].map(dayPart).join()); lobbySky(new Date(2026, 3, 1, 12)); o.push(document.querySelectorAll('.lob-se').length); BS.SETTINGS.weather = 'on'; lobbySky(new Date(2026, 3, 1, 12)); o.push(document.querySelector('.lob-se').dataset.s); return o; });
  assert.deepEqual(r, ['grove', 'grove', '', false, '', 'snow,petal,spark,spark,leaf,snow', 'night,morning,day,evening,night', 0, 'petal']); await cx.close();
});
test('ML-09 the light on your sleeves: on the set Burst on PC, phone and landscape, on the deck pile of the PC, never on the Trash or the other side; it keeps its place in time when the board is drawn again; Reduced and Off have none', async () => {
  for (const [vp, mob, want] of /** @type {any} */ ([[{ width: 1280, height: 760 }, false, 2], [{ width: 390, height: 780 }, true, 1], [{ width: 844, height: 390 }, true, 1]])) {
    const { cx, page, errors } = await open(mob, vp);
    const r = await page.evaluate(async () => { const G = match(), id = of(c => c.type === 'Spirit'), o = [], slv = () => document.getAnimations().filter(a => /** @type {any} */ (a).animationName === 'slv').filter(a => a.effect.target.getBoundingClientRect().width > 15), at = () => slv().map(a => Math.round(+a.currentTime));
      G.p.player.burst = { id }; G.p.opponent.burst = { id }; G.p.player.trash.push(BS.mkInst(id)); BS.render(); await w(700); o.push(slv().length, slv().every(a => a.effect.target.closest('.side-you') && !a.effect.target.closest('.trash2')));
      const t = at()[0]; for (let i = 0; i < 4; i++) { BS.render(); await w(100); } o.push(at()[0] >= t + 380); for (const m of ['reduced', 'off']) { BS.SETTINGS.anim = m; BS.render(); await w(60); o.push(slv().length); } return o; });
    assert.deepEqual(r, [want, true, true, 0, 0], JSON.stringify(vp)); assert.deepEqual(errors, []); await cx.close();
  }
});
test('ML-10 the CPU reacts to its own Burst, not to yours', async () => {
  const { cx, page } = await open();
  const r = await page.evaluate(async () => { const G = match(), o = [], id = of(c => c.type === 'Spirit'); for (const side of ['opponent', 'player']) { FEEL_AT = -1e6; BS.aeQueueReset(); webView({ type: 'burst', side, id }); await w(120); o.push(document.querySelectorAll('.ae-feel').length); document.querySelectorAll('.ae-feel').forEach(e => e.remove()); } return o; });
  assert.deepEqual(r, [1, 0]); await cx.close();
});
