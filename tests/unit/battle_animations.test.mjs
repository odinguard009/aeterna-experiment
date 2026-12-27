// (2026-11-09: cues queue one group at a time; each step below drops the queue with BS.aeQueueReset() so it checks its own cue at once)
// v0.92.0 U5b light battle animations (roadmap item U, owner 2026-10-21): attack beam, Life shatter, summon flash, destroy fade,
// BP pop, level-up glow, draw slide. Overlay layer #ae-fx only (transform / opacity), never blocks a tap or the engine;
// Settings "Animations: Full / Reduced / Off" (Off by default under automation and never in sims), reduced motion = Reduced.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

const SCREENS = {
  pc: { viewport: { width: 1366, height: 768 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const ctxs = [];
async function open(screen, query = '', extra = {}) {
  const ctx = await (await getBrowser()).newContext(Object.assign({}, SCREENS[screen], extra)); ctxs.push(ctx);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(GAME_URL + query); await page.waitForFunction(() => !!window.BS);
  return { page, errors };
}
after(async () => { for (const c of ctxs) await c.close(); await closeBrowser(); });
// a quiet board with one Spirit on each side; returns nothing (state lives in the page)
const board = page => page.evaluate(() => {
  const G = BS.testSetup(), id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.isSpiritForm(BS.CARDS[i]) && BS.CARDS[i].levels && BS.CARDS[i].levels.length > 1);
  window.__id = id;
  for (const k of ['player', 'opponent']) { const f = BS.mkInst(id); f.cores = 1; G.p[k].spirits.push(f); }
  BS.render(); return 1;
});
const count = (page, sel) => page.evaluate(s => document.querySelectorAll(s).length, sel);
// a cue may wait for an earlier group of the same update (other cards slide first): wait up to 3 s for it to appear
const waitCount = (page, sel) => page.waitForFunction(s => document.querySelectorAll(s).length > 0, sel, { timeout: 3000 }).then(() => count(page, sel), () => 0);

test('U92-1 Settings has Animations Full / Reduced / Off; automation defaults to Off; the choice is saved', async () => {
  const { page, errors } = await open('pc');
  const r = await page.evaluate(() => ({ def: BS.SETTINGS.anim || null, eff: BS.animMode(), opts: [...document.querySelectorAll('#set-anim option')].map(o => o.value) }));
  assert.deepEqual(r, { def: null, eff: 'off', opts: ['auto', 'full', 'reduced', 'off'] });
  await page.click('#app-nav [data-a="go-settings"]');
  await page.click('#set-menu [data-v="sound"]');
  await page.selectOption('#set-anim', 'reduced');
  assert.equal(await page.evaluate(() => [BS.SETTINGS.anim, BS.animMode(), JSON.parse(localStorage.getItem(BS.SET_KEY)).anim].join()), 'reduced,reduced,reduced');
  assert.deepEqual(errors, []);
});

for (const screen of ['pc', 'phone']) {
  test(`U92-2 ${screen}: Full shows every cue in the overlay layer, each gone within a second; Off shows none`, async () => {
    const { page, errors } = await open(screen);
    await board(page);
    await page.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.fxCueReset(); BS.render(); return 1; });
    await page.evaluate(() => { BS.aeQueueReset(); const G = BS.G, f = BS.mkInst(window.__id); f.cores = 1; G.p.player.spirits.push(f); window.__f = f; BS.render(); return 1; });
    assert.equal(await waitCount(page, '#ae-fx .ae-a-sum'), 1, 'summon flash');
    await page.evaluate(() => { BS.aeQueueReset(); window.__f.bpMod += 3000; BS.render(); return 1; });
    assert.match(await page.evaluate(() => (document.querySelector('#ae-fx .ae-a-bp') || {}).textContent || ''), /^\+3000$/, 'BP pop');
    await page.evaluate(() => { BS.aeQueueReset(); const f = window.__f, c = BS.CARDS[f.id]; f.cores = c.levels[c.levels.length - 1].cores; BS.render(); return 1; });
    assert.equal(await waitCount(page, '#ae-fx .ae-a-lv'), 1, 'level-up glow');
    await page.evaluate(() => { BS.aeQueueReset(); const G = BS.G; G.attacker = G.p.opponent.spirits[0]; BS.render(); return 1; });
    const beam = await page.evaluate(() => { const b = document.querySelector('#ae-fx .ae-a-beam'); return b && { w: parseFloat(b.style.width), cpu: b.classList.contains('cpu') }; });
    assert.ok(beam && beam.w > 40 && beam.cpu, JSON.stringify(beam));
    await page.evaluate(() => { BS.aeQueueReset(); const G = BS.G; G.attacker = null; G.p.player.life -= 2; BS.render(); return 1; });
    assert.ok(await waitCount(page, '#ae-fx .ae-a-shard') >= 5, 'Life shatter');
    await page.evaluate(() => { BS.aeQueueReset(); const G = BS.G; G.p.player.spirits = G.p.player.spirits.filter(x => x !== window.__f); G.p.player.hand.push(BS.mkInst(window.__id)); BS.render(); return 1; });
    assert.equal(await waitCount(page, '#ae-fx .ae-a-die'), 1, 'destroy fade');
    assert.equal(await count(page, '.hand-area .tcg-card.ae-a-draw'), 1, 'draw slide');
    const r = await page.evaluate(() => { const l = getComputedStyle(document.getElementById('ae-fx')); return { pe: l.pointerEvents, kids: [...document.querySelectorAll('#ae-fx [class^="ae-a-"]')].every(e => getComputedStyle(e).pointerEvents === 'none' || l.pointerEvents === 'none') }; });
    assert.deepEqual(r, { pe: 'none', kids: true });
    await page.waitForFunction(() => !document.querySelector('#ae-fx [class*="ae-a-"]'), null, { timeout: 4000 }).catch(() => {});   // queued groups play one after the other
    assert.equal(await count(page, '#ae-fx [class*="ae-a-"]'), 0, 'every cue removes itself');
    await page.evaluate(() => { BS.SETTINGS.anim = 'off'; const G = BS.G; G.p.player.life -= 1; G.p.player.spirits.push(BS.mkInst(window.__id)); BS.render(); return 1; });
    assert.equal(await count(page, '#ae-fx [class*="ae-a-"]'), 0, 'Off');
    assert.deepEqual(errors, []);
  });
}

// v0.99.0 U8a: an explicit Full now wins over the device's reduced motion (owner); that case moved to u8a.test.mjs U8A-1
test('U92-3 Reduced keeps fades only: no shards, a still beam', async () => {
  for (const [mode, extra] of [['reduced', {}]]) {
    const { page, errors } = await open('pc', '', extra);
    await board(page);
    await page.evaluate(m => { BS.SETTINGS.anim = m; BS.fxCueReset(); BS.render(); const G = BS.G; G.p.player.life -= 1; G.attacker = G.p.opponent.spirits[0]; BS.render(); return 1; }, mode);
    // the Life hit and the beam are two groups that play one after the other: watch the layer until both have shown
    const r = await page.evaluate(() => new Promise(res => { const seen = { eff: BS.animMode(), shards: 0, hit: 0, still: false }, t0 = performance.now();
      (function look() { seen.shards = Math.max(seen.shards, document.querySelectorAll('#ae-fx .ae-a-shard').length); seen.hit = Math.max(seen.hit, document.querySelectorAll('#ae-fx .ae-a-hit').length);
        seen.still = seen.still || !!document.querySelector('#ae-fx .ae-a-beam.still'); if ((seen.hit && seen.still) || performance.now() - t0 > 5000) res(seen); else requestAnimationFrame(look); })(); }));
    assert.deepEqual(r, { eff: 'reduced', shards: 0, hit: 1, still: true }, mode);
    assert.deepEqual(errors, []);
  }
});

test('U92-4 sims draw no animation; a watched CPU match with Full runs on without errors', async () => {
  const s = await open('pc', '?sim=1');
  await s.page.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'fast'; BS.startNewGame({ seed: 4501 }); return 1; });
  await s.page.waitForFunction(() => BS.G && BS.G.turnNo >= 3, null, { timeout: 30000 });
  assert.equal(await count(s.page, '#ae-fx [class*="ae-a-"]'), 0);
  const w = await open('pc');
  await w.page.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'fast'; BS.startNewGame({ watch: true, seed: 4501 }); return 1; });
  let most = 0; const t0 = Date.now();
  while (Date.now() - t0 < 60000) { most = Math.max(most, await count(w.page, '#ae-fx [class*="ae-a-"]')); if (await w.page.evaluate(() => BS.G && BS.G.over)) break; await w.page.waitForTimeout(100); }
  assert.ok(await w.page.evaluate(() => BS.G.over && BS.G.turnNo >= 3), 'the match plays to its end');
  assert.ok(most < 40, 'cues never pile up: ' + most);
  assert.deepEqual(s.errors.concat(w.errors), []);
});

test('U92-5 phone: a scrolled field row keeps its place at once after a render (cues measure the real card places)', async () => {
  const { page, errors } = await open('phone');
  await board(page);
  const r = await page.evaluate(() => {
    const G = BS.G; for (let n = 0; n < 7; n++) { const f = BS.mkInst(window.__id); f.cores = 1; G.p.player.spirits.push(f); }
    BS.render(); const row = () => document.querySelector('[data-scroll="player-field"]');
    const max = row().scrollWidth - row().clientWidth; row().style.scrollBehavior = 'auto'; row().scrollLeft = max; row().style.scrollBehavior = '';
    BS.render(); return { max, now: row().scrollLeft };
  });
  assert.ok(r.max > 50, JSON.stringify(r)); assert.ok(Math.abs(r.now - r.max) <= 1, JSON.stringify(r));
  assert.deepEqual(errors, []);
});

// owner 2026-11-15 (PF8 n): when a Field card leaves, the cards beside it slide in their own group after the destroy fade (never together
// with it) on the phone, whose rows re-centre (a slower slide); PC slots are fixed, so nothing slides there. Negative: Off draws no slide.
for (const screen of ['pc', 'phone']) {
  test(`U92-6 ${screen}: neighbours slide after the destroy fade, not with it`, async () => {
    const { page, errors } = await open(screen);
    await board(page);
    await page.evaluate(() => { const G = BS.G; for (let i = 0; i < 2; i++) { const f = BS.mkInst(window.__id); f.cores = 1; G.p.player.spirits.push(f); } BS.SETTINGS.anim = 'full'; BS.fxCueReset(); BS.render(); return 1; });
    await page.waitForFunction(() => !document.querySelector('#ae-fx [class*="ae-a-"]'), null, { timeout: 5000 }).catch(() => {});
    const r = await page.evaluate(() => { BS.aeQueueReset(); const G = BS.G, gone = G.p.player.spirits[0]; G.p.player.spirits.splice(0, 1); BS.render();
      const die = document.querySelector('#ae-fx .ae-a-die'), dieA = die && die.getAnimations()[0], dieEnd = dieA ? (dieA.effect.getTiming().delay || 0) + dieA.effect.getTiming().duration : null;
      const sl = G.p.player.spirits.map(f => document.querySelector(`[data-a="field"][data-v$=":${f.uid}"]`)).flatMap(e => e ? [...e.getAnimations(), ...(e.closest('.fslot,.slot') || e).getAnimations()] : []).map(a => a.effect.getTiming()).filter(t => t.fill === 'backwards');
      return { die: !!die, dieEnd, slides: sl.map(t => ({ delay: Math.round(t.delay), dur: Math.round(t.duration) })), gone: gone.uid }; });
    assert.ok(r.die, 'destroy fade ' + JSON.stringify(r));
    if (screen === 'pc') assert.equal(r.slides.length, 0, 'PC Field slots are fixed: the neighbours keep their place ' + JSON.stringify(r));
    else assert.ok(r.slides.length >= 1, 'a neighbour slides ' + JSON.stringify(r));
    for (const x of r.slides) assert.ok(x.delay >= (r.dieEnd || 0) - 30, 'slide waits for the destroy fade ' + JSON.stringify(r));
    if (screen === 'phone') assert.ok(r.slides.every(x => x.dur >= 400), 'phone slide is the slower one ' + JSON.stringify(r));
    const off = await page.evaluate(() => { BS.SETTINGS.anim = 'off'; BS.aeQueueReset(); const G = BS.G; G.p.player.spirits.splice(0, 1); BS.render();
      return G.p.player.spirits.map(f => document.querySelector(`[data-a="field"][data-v$=":${f.uid}"]`)).flatMap(e => e ? [...e.getAnimations(), ...(e.closest('.fslot,.slot') || e).getAnimations()] : []).length; });
    assert.equal(off, 0, 'Off: no slide');
    assert.deepEqual(errors, []);
  });
}

// owner 2026-11-15 (phone screenshot: the arrow started from an empty spot): a cue is anchored to its card, so it starts where the card is when it plays
// and follows the card while it shows. Without the anchor the beam keeps the rect of the board update.
test('U92-9 the attack beam follows its attacker when the card moves after the cue was queued', async () => {
  const { page, errors } = await open('phone');
  await board(page);
  await page.evaluate(() => { BS.SETTINGS.anim = 'full'; BS.fxCueReset(); BS.render(); BS.aeQueueReset(); const G = BS.G; G.attacker = G.p.opponent.spirits[0]; BS.render(); return 1; });
  const r = await page.evaluate(() => new Promise(res => {
    const b = document.querySelector('#ae-fx .ae-a-beam'), x0 = parseFloat(b.style.left);
    const e = document.querySelector(`[data-a="field"][data-v$=":${BS.G.attacker.uid}"]`); e.style.marginLeft = '60px';
    // the beam re-reads its card each frame; a slow CI runner may skip frames, so wait up to 30 frames for it to land (CI flake 2026-11-15)
    let k = 0; const tick = () => { const er = e.getBoundingClientRect(), r = { moved: parseFloat(b.style.left) - x0, centre: Math.abs(parseFloat(b.style.left) - (er.left + er.width / 2)) }; if ((r.moved > 20 && r.centre < 2) || ++k >= 30) res(r); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
  assert.ok(r.moved > 20 && r.centre < 2, JSON.stringify(r));
  assert.deepEqual(errors, []);
});

test('PF9-1a one update, summon + destruction: the summon burst ends before the destruction cue starts (animAlive re-entered the summon group with a longer cue)', async () => {
  const { page } = await open('pc');
  await board(page);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; BS.render(); BS.aeQueueReset();
    const t = {}, L = document.getElementById('ae-fx'), t0 = performance.now();
    const ob = new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList) t['+' + n.classList[0]] ??= performance.now() - t0; for (const n of m.removedNodes) if (n.classList) t['-' + n.classList[0]] ??= performance.now() - t0; } });
    ob.observe(L, { childList: true });
    const G = BS.G, f = BS.mkInst(window.__id); f.cores = 1; G.p.player.spirits.push(f); G.p.opponent.spirits.pop(); BS.render();
    await new Promise(res => setTimeout(res, 2500)); ob.disconnect(); return t;
  });
  assert.ok(r['+ae-a-burst'] != null && r['+ae-a-die'] != null, JSON.stringify(r));
  assert.ok(r['-ae-a-burst'] <= r['+ae-a-die'] + 80, `burst ends ${Math.round(r['-ae-a-burst'])} ms, destruction starts ${Math.round(r['+ae-a-die'])} ms`);
});

test('PF9-1b the turn ribbon and the played-card reveal wait for the cue queue and never overlap; a null ribbon drops a waiting one', async () => {
  const { page } = await open('pc');
  await board(page);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; BS.render(); BS.aeQueueReset();
    const t = {}, L = document.getElementById('ae-fx'), t0 = performance.now();
    const ob = new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList) t['+' + n.classList[0]] ??= performance.now() - t0; for (const n of m.removedNodes) if (n.classList) t['-' + n.classList[0]] ??= performance.now() - t0; } });
    ob.observe(L, { childList: true });
    const f = BS.mkInst(window.__id); f.cores = 1; BS.G.p.player.spirits.push(f); BS.render();     // a summon: its cues are queued first
    BS.aeRibbon('PLAYER TURN 9'); const ribAtOnce = !!L.querySelector('.ae-rib');
    playedReveal({ side: 'player', id: window.__id }, 'SUMMON');
    await new Promise(res => setTimeout(res, 4500));
    BS.aeQueueReset(); BS.render(); BS.G.p.player.spirits.push(BS.mkInst(window.__id)); BS.render();   // a new cue, then a ribbon that the match end cancels
    BS.aeRibbon('OPPONENT TURN 9'); BS.aeRibbon(null);
    await new Promise(res => setTimeout(res, 1500)); ob.disconnect();
    return { t, ribAtOnce, late: [...L.querySelectorAll('.ae-rib')].map(e => e.textContent) };
  });
  const t = r.t;
  assert.equal(r.ribAtOnce, false, 'the ribbon waits for the summon cue');
  assert.ok(t['+ae-rib'] >= t['-ae-a-sum'] - 30, `ribbon ${Math.round(t['+ae-rib'])} ms, summon cue ends ${Math.round(t['-ae-a-sum'])} ms`);
  assert.ok(t['+ae-magic'] >= t['-ae-rib'] - 30, `reveal ${Math.round(t['+ae-magic'])} ms, ribbon ends ${Math.round(t['-ae-rib'])} ms`);
  assert.deepEqual(r.late, []);
});

test('PF9-2a a queued card cue is dropped when its card leaves before the cue plays; a cue keeps following a card that stays', async () => {
  const { page } = await open('pc');
  await board(page);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; BS.render(); BS.aeQueueReset();
    aeGroup('wait'); aeSlot(400);                                  // something else plays first
    const f = BS.G.p.player.spirits[0], gone = BS.G.p.opponent.spirits[0];
    aeGroup('cue'); aeFx('ae-a-lv', anc(gone.uid, { x: 1, y: 1, w: 50, h: 70 }), '', 300); aeFx('ae-a-bp', anc(f.uid, null), '+1', 300);
    BS.G.p.opponent.spirits.pop(); BS.render();                   // the opponent's card leaves while its cue waits
    await new Promise(res => setTimeout(res, 550));
    const bp = document.querySelector('#ae-fx .ae-a-bp'), card = document.querySelector(`[data-a="field"][data-v$=":${f.uid}"]`).getBoundingClientRect();
    return { lv: document.querySelectorAll('#ae-fx .ae-a-lv').length, bp: !!bp, onCard: bp && Math.abs(parseFloat(bp.style.left) - card.x) < 2 };
  });
  assert.deepEqual(r, { lv: 0, bp: true, onCard: true });
});

test('PF9-2b a core gem reads its start point when its turn comes, not when it was queued', async () => {
  const { page } = await open('pc');
  await board(page);
  const r = await page.evaluate(async () => {
    BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; BS.render(); BS.aeQueueReset();
    let x = 100; aeGroup('wait'); aeSlot(300); setTimeout(() => { x = 400; }, 100);   // the start moves while the gem waits
    aeGroup('gem'); flyGem(() => ({ x, y: 300, w: 40, h: 40 }), { x: 700, y: 300, w: 40, h: 40 }, 'player', false, 0);
    await new Promise(res => setTimeout(res, 380));
    const g = document.querySelector('#ae-fx .ae-a-fly'); return g && Math.round(parseFloat(g.style.left));
  });
  assert.equal(r, 400 + 20 - 10);
});

// owner 2026-12-25: cards moved while another card was still animated (the row scrolled at once; a second board update lost the waiting cues; a slide undid the turn of an exhausted card)
test('AC-1 a card holds its place and its turn until its own step, also when the board is drawn again; a destroyed card stays until its destruction', async () => {
  const { page, errors } = await open('phone');
  const r = await page.evaluate(async () => {
    const G = BS.testSetup(), O = G.p.opponent, id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.isSpiritForm(BS.CARDS[i])), mk = () => { const f = BS.mkInst(id); f.cores = 1; return f; };
    O.cpu = true; O.spirits = [mk(), mk(), mk(), mk()]; O.spirits[1].exhausted = true; BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'normal'; BS.render();
    const el = f => document.querySelector(`[data-a="field"][data-v$=":${f.uid}"]`), at = f => { const b = el(f).getBoundingClientRect(); return { x: b.x + b.width / 2, w: b.width }; }, [a, b, c, d] = O.spirits;
    await new Promise(x => setTimeout(x, 700)); BS.aeQueueReset();
    aeGroup('busy'); aeSlot(900);                                  // another cue is playing
    const was = [at(b), at(c)], far = mk(); O.spirits = [b, c, d, far]; BS.render();      // a leaves, a new card arrives out of view
    const moved = () => [at(b), at(c)].map((p, i) => Math.max(Math.abs(p.x - was[i].x), Math.abs(p.w - was[i].w)));
    const out = { first: moved(), ghost: document.querySelectorAll('#ae-fx .ae-a-ghost').length, hidden: getComputedStyle(el(far)).opacity };
    BS.render(); BS.render(); await new Promise(x => setTimeout(x, 300)); out.again = moved(); out.hidden2 = getComputedStyle(el(far)).opacity;
    await new Promise(x => setTimeout(x, 3500)); const row = el(far).closest('[data-scroll]').getBoundingClientRect(), f = el(far).getBoundingClientRect();
    out.end = { moved: Math.max(...moved()) > 10, seen: f.left >= row.left - 2 && f.right <= row.right + 2, opacity: getComputedStyle(el(far)).opacity, ghost: document.querySelectorAll('#ae-fx .ae-a-ghost').length, left: el(b).getAnimations().length };
    return out;
  });
  assert.ok(Math.max(...r.first, ...r.again) < 3, JSON.stringify(r)); assert.equal(r.ghost, 1); assert.equal(r.hidden, '0'); assert.equal(r.hidden2, '0');
  assert.deepEqual(r.end, { moved: true, seen: true, opacity: '1', ghost: 0, left: 0 }); assert.deepEqual(errors, []);
});
