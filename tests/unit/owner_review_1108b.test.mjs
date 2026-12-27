// 2026-11-08 owner review (b): card text repairs, effect confirm / order dialogs, card option buttons, status markers, Brave stack,
// reveal view, result screen, phone lobby, battle tidiness, livelier animations (docs/ai/owner-review-2026-11-08b.md)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
async function open(w = 1366, h = 768, mobile = false) {
  const ctx = await (await getBrowser()).newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL);
  await page.waitForFunction(() => !!window.BS);
  return { ctx, page, errors };
}

test('RB-01 the card status line shows the symbols the card has now, effect symbols included', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => { BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4); P.life = 2;
    const nx = BS.mkInst('26RSD09-010'); P.nexus = [nx]; const a = BS.liveStatusHTML(nx); P.life = 5; const b = BS.liveStatusHTML(nx); return { a, b }; });
  assert.match(r.a, /2 symbols \(\+1 from effects\)/); assert.match(r.b, /1 symbol(?!s)/);
  assert.deepEqual(errors, []); await ctx.close();
});


// 2026-11-12 owner bug: a "this turn" extra symbol (SYMBOL_PLUS_TURN, e.g. Magma Call) was counted for attacks but not shown in the card status line / field mark
test('RB-01b the card status line and field mark include an extra symbol given for this turn', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => { BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4);
    const id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].token && BS.CARDS[k].symbols === 1 && !(BS.CARDS[k].effects || []).length);
    const s = BS.mkInst(id); s.cores = 1; P.spirits = [s]; const before = statusMarks(P, s).map(x => x.k);
    s.symTurn = { turn: G.turnNo, cols: ['red'] }; return { before, after: statusMarks(P, s).map(x => x.k), txt: BS.liveStatusHTML(s) }; });
  assert.ok(!r.before.includes('sym')); assert.ok(r.after.includes('sym')); assert.match(r.txt, /2 symbols \(\+1 from effects\)/);
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-02 order sheet: rows tap to numbers 1, 2, 3; optional rows have Yes / No; Resolve returns order, yes and skip', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const its = Object.keys(BS.CARDS).filter(id => BS.CARDS[id].type === 'Spirit' && !BS.CARDS[id].token).slice(0, 3)
      .map((id, i) => ({ id, uid: i, owner: 'you', trg: 'When Summoned', desc: 'draw 1 card', optional: i !== 0, zone: 'Field' }));
    const pr = ask({ title: 'Order', peek: true, order: its, wide: true, html: 'lead', buttons: [{ label: 'Resolve In Shown Order', value: 'default' }] });
    await new Promise(res => setTimeout(res, 30));
    const rows = () => [...document.querySelectorAll('#action-modal .fxo-row')];
    const n = rows().length, yn = rows().map(x => !!x.querySelector('.fxo-yn')), tags = rows().map(x => x.querySelector('.fx-tag.fxt-opt, .fx-tag.fxt-mand').textContent);
    rows()[2].click(); rows()[0].click();
    document.querySelector('#action-modal [data-fno="1"]').click();
    const badges = rows().map(x => (x.querySelector('.fxp-n') || {}).textContent || '');
    const art = rows().every(x => x.querySelector('.fxp-art').getBoundingClientRect().left > x.querySelector('.fxp-t').getBoundingClientRect().left);
    [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /^Resolve$/.test(b.textContent.trim())).click();
    const v = await pr; return { n, yn, tags, badges, art, v };
  });
  assert.deepEqual(r, { n: 3, yn: [false, true, true], tags: ['Mandatory', 'Optional', 'Optional'], badges: ['2', '', '1'], art: true, v: { order: [2, 0, 1], yes: [2], skip: [1] } });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-03 one optional own effect asks Yes / No in the effect panel (text left, picture right)', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const id = Object.keys(BS.CARDS).find(x => BS.CARDS[x].type === 'Spirit' && /\(When Summoned\)/.test(BS.CARDS[x].desc || ''));
    const pr = ask({ title: 't', peek: true, cards: [id], confirmFx: { optional: true, trg: 'When Summoned', zone: 'Field' }, html: '<span class="fx-tag fxt-opt">Optional</span> [When Summoned] You can draw 1 card.',
      buttons: [{ label: 'Yes · Use Effect', cls: 'primary', value: true }, { label: 'No · Skip', cls: 'cancel', value: false }] });
    await new Promise(res => setTimeout(res, 30));
    const p = document.querySelector('#action-modal .fxc'), labels = [...document.querySelectorAll('#modal-actions .modal-btn')].map(b => b.textContent.trim());
    const out = { panel: !!p, right: p.querySelector('.fxp-art').getBoundingClientRect().left > p.querySelector('.fxp-t').getBoundingClientRect().left, para: /When Summoned/.test(p.querySelector('.fxp-t').textContent), labels };
    [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /Skip/.test(b.textContent)).click();
    out.v = await pr; return out;
  });
  assert.equal(r.panel, true); assert.equal(r.right, true); assert.equal(r.para, true); assert.equal(r.v, false);
  assert.ok(r.labels.some(l => /Yes/.test(l)) && r.labels.some(l => /Skip/.test(l)));
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-04 Legacy asks first; No pays the full cost (Legacy off for that payment), the confirm setting follows automation', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4);
    const auto = confirmEffects(); SETTINGS.confirmEffects = true;
    const lid = Object.keys(BS.CARDS).find(x => BS.CARDS[x].legacy && BS.CARDS[x].type === 'Spirit'), col = (BS.CARDS[lid].colors || [BS.CARDS[lid].symbol])[0];
    const ex = Object.keys(BS.CARDS).find(x => BS.CARDS[x].exSymbols > 0 && (BS.CARDS[x].colors || [BS.CARDS[x].symbol]).includes(col));
    P.trash = [BS.mkInst(ex)]; P.reserve.n = 20;
    const plan = !!legacyPlan(P, BS.CARDS[lid]);
    const pr = askLegacy(P, BS.CARDS[lid], 0); await new Promise(res => setTimeout(res, 30));
    const title = document.querySelector('#modal-card-title').textContent;
    [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /^No/.test(b.textContent.trim())).click();
    const ok = await pr, off = P.legacyOff === lid, noPlan = legacyPlan(P, BS.CARDS[lid]) === null;
    SETTINGS.confirmEffects = null; return { auto, plan, title: /Legacy/.test(title), ok, off, noPlan };
  });
  assert.deepEqual(r, { auto: false, plan: true, title: true, ok: true, off: true, noPlan: true });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-05 a card option named by the engine (btn.card) is a card button: name, zone tag, effect sentence, no special colour; long text fades', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const id = 'BS74-CX03';
    BS.modal({ title: '⚡ Flash Timing', html: 'x', wide: true, buttons: [{ label: '⚡ The CovenantContractor Mitra: let a matching card enter Soul State', cls: 'primary', value: 'a:1:0', card: id, zone: 'Field', trg: 'Flash' }, { label: 'Pass', cls: 'cancel', value: null }] });
    await new Promise(res => requestAnimationFrame(() => setTimeout(res, 30)));
    const b = document.querySelector('#modal-actions .modal-btn.cardbtn');
    const out = { card: !!b, primary: b ? b.classList.contains('primary') : null, zone: b ? b.querySelector('.fx-tag.zone').textContent : '', name: b ? b.querySelector('.cb-nm').textContent : '',
      weight: b ? getComputedStyle(b.querySelector('.cb-fx')).fontWeight : '', art: !!(b && b.querySelector('.cb-art')), flash: b ? /\(Flash\)|Flash/.test(b.querySelector('.cb-fx').textContent) : false };
    const t = b.querySelector('.cb-tx'); out.more = t.scrollHeight > t.clientHeight + 2 ? t.classList.contains('more') : true;
    BS.closeModal(null); return out;
  });
  assert.deepEqual(r, { card: true, primary: false, zone: 'Field', name: 'The CovenantContractor Mitra', weight: '400', art: true, flash: true, more: true });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-06 status markers come from the engine state; the Brave card sits behind its Spirit; a usable Field card glows', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4);
    const ids = Object.keys(BS.CARDS), sp = ids.filter(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].bp), br = ids.find(k => BS.CARDS[k].type === 'Brave');
    const a = BS.mkInst(sp[3]); a.cores = 2; a.noAB = true; a.bpMod = 3000; P.spirits.push(a);
    const b = BS.mkInst(sp[5]); b.cores = 1; b.brave = BS.mkInst(br); P.spirits.push(b);
    const old = activatable; activatable = (p, f, t) => (f === b && t === 'MAIN' ? [{ idx: 0, e: {} }] : []);
    BS.render();
    const kinds = statusMarks(P, a).map(x => x.k), slotA = document.querySelector(`[data-v="player:spirit:${a.uid}"]`), slotB = document.querySelector(`[data-v="player:spirit:${b.uid}"]`);
    const out = { kinds, badges: slotA ? slotA.closest('.fslot').querySelectorAll('.st-marks .stm').length : -1, left: slotA ? slotA.closest('.fslot').querySelector('.st-marks').getBoundingClientRect().right <= slotA.getBoundingClientRect().left + 2 : false,
      brave: slotB ? !!slotB.closest('.fslot').querySelector('.bv-card') : false, glow: slotB ? slotB.classList.contains('can-act') : false, noGlowA: slotA ? !slotA.classList.contains('can-act') : false,
      info: /Can(&#0?39;|')t attack/.test(liveStatusHTML(a)) };
    activatable = old; return out;
  });
  assert.deepEqual(r, { kinds: ['noatk', 'noblk', 'bpup'], badges: 3, left: true, brave: true, glow: true, noGlowA: true, info: true });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-07 a reveal shows the cards in the battle area with a banner and a toast; a tap closes it; automation never waits', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    BS.testSetup(); BS.render();
    io.view({ type: 'reveal', side: 'opponent', ids: ['BS74-CX03', 'BS75-030'], src: 'Divine Oracle' });
    const el = document.querySelector('.ae-reveal');
    const out = { cards: el ? el.querySelectorAll('.rv-card').length : 0, ban: el ? [...el.querySelector('.rv-ban').children].map(x => x.textContent).join(' ') : '', toast: el ? /CPU revealed 2 cards with Divine Oracle/.test(el.querySelector('.rv-toast').textContent) : false, hold: revealHold() };
    el.click(); await new Promise(res => setTimeout(res, 300));
    out.closed = !document.querySelector('.ae-reveal'); return out;
  });
  assert.deepEqual(r, { cards: 2, ban: 'CPU Divine Oracle Reveal', toast: true, hold: null, closed: true });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-08 result screen: title, reason, both decks, five stat tiles; View Board keeps the board and a button reopens the screen', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G; G.meta = { fmt: 'standard', you: 'Deck A', cpu: 'Deck B' }; G.winner = 'player'; G.over = true; G.last = "CPU's Life reaches 0."; BS.render();
    showGameOver(); await new Promise(res => setTimeout(res, 50));
    const box = document.querySelector('#action-modal .modal-box');
    const out = { kind: box.dataset.kind, big: box.querySelector('.rs-big').textContent, why: box.querySelector('.rs-why').textContent, decks: [...box.querySelectorAll('.rs-dk-tx b')].map(b => b.textContent), tiles: box.querySelectorAll('.rs-tile').length,
      btns: [...document.querySelectorAll('#modal-actions .modal-btn')].map(b => b.textContent.trim()) };
    [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /View Board/.test(b.textContent)).click(); await new Promise(res => setTimeout(res, 50));
    out.reopen = !!document.getElementById('rs-reopen'); out.closed = !document.getElementById('action-modal').classList.contains('active');
    document.getElementById('rs-reopen').click(); await new Promise(res => setTimeout(res, 50));
    out.again = document.querySelector('#action-modal .modal-box').dataset.kind; BS.closeModal(null); return out;
  });
  assert.equal(r.kind, 'RESULT'); assert.equal(r.big, 'VICTORY'); assert.match(r.why, /Life reaches 0/); assert.deepEqual(r.decks, ['Deck A', 'Deck B']); assert.equal(r.tiles, 5);
  assert.deepEqual(r.btns, ['Rematch', 'Change Deck', 'Main Menu', 'View Board']);
  assert.equal(r.reopen, true); assert.equal(r.closed, true); assert.equal(r.again, 'RESULT');
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-09 animations: Off leaves nothing running on the battle screen; Full adds the summon light, the idle layer and the attack dash', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4);
    const sp = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].bp);
    const a = BS.mkInst(sp[1]); a.cores = 1; P.spirits.push(a); BS.render(); BS.render();
    await new Promise(res => setTimeout(res, 400));   // a dialog's 280 ms pop-in from page load is not a battle animation
    const running = () => document.getAnimations().filter(x => x.playState === 'running').length;
    const off = { mode: animMode(), running: running(), idle: !!document.getElementById('ae-idle') };
    SETTINGS.anim = 'full'; BS.render();
    const b = BS.mkInst(sp[2]); b.cores = 1; P.spirits.push(b); BS.render();
    for (let t = 0; t < 40 && !document.querySelector('#ae-fx .ae-a-burst'); t++) await new Promise(res => setTimeout(res, 50));   // 2026-11-09: the other card makes room first, then the new one appears
    const full = { burst: document.querySelectorAll('#ae-fx .ae-a-burst').length, idle: !!document.getElementById('ae-idle'), drop: ALIVE_ANIMS.size > 0 };
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); full.skipped = ALIVE_ANIMS.size === 0 && !document.querySelector('#ae-fx .ae-a-burst');
    delete SETTINGS.anim; BS.render(); full.idleOff = !document.getElementById('ae-idle');
    return { off, full };
  });
  assert.deepEqual(r, { off: { mode: 'off', running: 0, idle: false }, full: { burst: 1, idle: true, drop: true, skipped: true, idleOff: true } });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-10 your own reveal stays above its choice dialog and closes with it; the PC hand shows name and BP without hover', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G, P = G.p.player; G.active = P.key; BS.setStep(4); BS.render();
    const ids = ['BS74-CX03', 'BS75-030'];
    revealView({ type: 'reveal', side: 'player', ids, src: 'Divine Oracle' });
    const pr = ask({ title: 'Pick', peek: true, html: 'x', cards: ids, buttons: ids.map(id => ({ label: BS.CARDS[id].name, value: id })) });
    await new Promise(res => setTimeout(res, 30)); revealTick();
    const el = document.querySelector('.ae-reveal'), above = el && el.classList.contains('with-dlg') && +getComputedStyle(el).zIndex > +getComputedStyle(document.getElementById('action-modal')).zIndex;
    BS.closeModal(ids[0]); await pr; revealTick(); await new Promise(res => setTimeout(res, 300));
    const closed = !document.querySelector('.ae-reveal');
    P.hand = [BS.mkInst(Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].levels && BS.CARDS[k].levels[0].bp))]; BS.render();
    const c = document.querySelector('#view-playmat .hand-area .tcg-card'), bp = c.querySelector('.bp').getBoundingClientRect();
    return { above, closed, bpVisible: bp.bottom <= innerHeight && bp.top >= 0 };
  });
  assert.deepEqual(r, { above: true, closed: true, bpVisible: true });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-11 Standard hides Burst / Soul State until asked (Eternal keeps them); core icons in card text; card back sleeve; no Easy tag', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G; G.meta = Object.assign(G.meta || {}, { fmt: 'standard' }); BS.render();
    const vis = () => [...document.querySelectorAll('#view-playmat .burst-area, #view-playmat .soul-area')].filter(e => e.getBoundingClientRect().width > 0).length;
    const std = vis(); document.querySelector('#view-playmat .side-tog').click(); await new Promise(res => setTimeout(res, 50)); const shown = vis();
    document.querySelector('#view-playmat .side-tog').click(); await new Promise(res => setTimeout(res, 50));
    G.meta.fmt = 'eternal'; BS.render(); const et = vis(), tog = !!document.querySelector('#view-playmat .side-tog');
    showCardDetail('BS70-028'); await new Promise(res => setTimeout(res, 100));
    const core = document.querySelector('#modal-card-desc .fx-core.soul'), raw = [...document.querySelectorAll('#modal-card-desc .fx-line')].some(l => /\(Soul Core\)/.test(l.textContent)); BS.closeModal(null);
    const back = getComputedStyle(document.documentElement).getPropertyValue('--card-back').includes('data:image/webp');
    return { std, shown, et, tog, core: !!core, raw, back, easy: /mull-easy/.test(mullCardHTML ? mullCardHTML.toString() : '') };
  });
  assert.deepEqual(r, { std: 0, shown: 4, et: 4, tog: false, core: true, raw: false, back: true, easy: false });
  assert.deepEqual(errors, []); await ctx.close();
});

test('RB-12 the step hint stays silent while a field pick is open (the pick bar gives the instruction)', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G; G.active = 'player'; G.step = 4; BS.render();
    const before = hintText() !== '';
    const pr = webPick({ uids: [], text: 'Choose a target', buttons: [{ label: 'Cancel', value: null, cls: 'cancel' }] });
    const during = hintText(); clearPick(); await pr;
    return { before, during };
  });
  assert.deepEqual(r, { before: true, during: '' });
  assert.deepEqual(errors, []); await ctx.close();
});

// owner review of v0.223.0 (2026-11-09 09:44)
for (const [w, h, mob] of [[390, 844, true], [1366, 768, false]]) {
  test(`RC-01 ${mob ? 'phone' : 'pc'}: a conditional continuous effect says whether it is active now (Floating Crag: Life 2 or less, your Main Step); the +1 symbol badge follows`, async () => {
    const { ctx, page, errors } = await open(w, h, mob);
    const r = await page.evaluate(() => {
      const G = BS.testSetup(), P = G.p.player; G.active = 'player'; G.step = 4; const n = BS.mkInst('26RSD09-010'); n.cores = 1; P.nexus.push(n);
      const look = () => { BS.render(); const row = fieldFxRows().find(x => x.id === '26RSD09-010'); const e = document.querySelector(`[data-a="field"][data-v$=":${n.uid}"]`);
        const badge = e && e.parentElement.querySelector('.stm-sym'); return [row.tag, /Life is 2 or less/.test(row.t), !!badge]; };
      P.life = 5; const hi = look(); P.life = 2; const lo = look(); G.step = 5; const atk = look();
      return { hi, lo, atk };
    });
    assert.deepEqual(r, { hi: ['off', true, false], lo: ['on', true, true], atk: ['off', true, false] });
    assert.deepEqual(errors, []); await ctx.close();
  });
}
test('RC-02 PC and phone: your deck pile shows the sleeve like the CPU pile; a sleeve colour tints the whole card back; Home tile icons sit inside their diamond', async () => {
  for (const [w, h, mob] of [[1366, 768, false], [390, 844, true]]) {
    const { ctx, page, errors } = await open(w, h, mob);
    const r = await page.evaluate(() => {
      BS.testSetup(); BS.render();
      const vis = sel => [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).display !== 'none').length;
      const you = vis('#view-playmat .side-you .sleeve'), cpu = vis('#view-playmat .side-cpu .sleeve');
      BS.SLOTS()[BS.ACTIVE_SLOT].look = { sleeve: 'crimson', core: 'blue', soul: 'red' }; BS.switchView('view-deckbuilder'); document.querySelector('[data-a="db-tab"][data-v="look"]').click();
      const cf = document.querySelector('#db-look .cf.back'), cs = getComputedStyle(cf);
      BS.switchView('view-lobby'); BS.renderHome();
      const ic = [...document.querySelectorAll('#home-tiles .tile2>.ic')].map(e => { const a = e.getBoundingClientRect(), s = e.querySelector('svg').getBoundingClientRect(); const t = e.closest('.tile2').getBoundingClientRect(); return s.width > 0 && s.width <= a.width * 0.8 && Math.abs((s.left + s.width / 2) - (a.left + a.width / 2)) < 2 && a.left - t.left >= 18; });   // glyph drawn within 6..18 of 24: whole inside the diamond; clear of the slanted edge
      return { you: you > 0, cpu: cpu > 0, blend: cs.backgroundBlendMode.includes('multiply'), mul: cf.style.getPropertyValue('--slmul'), ic };
    });
    assert.deepEqual(r, { you: true, cpu: true, blend: true, mul: '#ff2e44', ic: [true, true, true, true] }, mob ? 'phone' : 'pc');
    assert.deepEqual(errors, []); await ctx.close();
  }
});
test('RC-03 one board update plays in order: destruction, Life break, then the cores travel; the other card keeps its slot (fixed slots, 2026-11-12)', async () => {
  const { ctx, page, errors } = await open(390, 844, true);
  const r = await page.evaluate(async () => {
    const G = BS.testSetup(), P = G.p.player, id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && BS.isSpiritForm(BS.CARDS[i]));
    const a = BS.mkInst(id), b = BS.mkInst(id); a.cores = 1; b.cores = 1; P.spirits = [a, b]; BS.SETTINGS.anim = 'full'; BS.SETTINGS.speed = 'fast'; BS.fxCueReset(); BS.render();
    const seen = {}, t0 = performance.now(), mark = k => { if (seen[k] == null) seen[k] = Math.round(performance.now() - t0); };
    new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.classList) for (const k of ['ae-a-die', 'ae-a-shard', 'ae-a-fly']) if (n.classList.contains(k)) mark(k); }).observe(document.getElementById('ae-fx'), { childList: true });
    P.spirits = [b]; P.life -= 1; P.reserve.n += 1; BS.render();
    const eb = document.querySelector(`[data-a="field"][data-v$=":${b.uid}"]`); const slide = eb.closest('.fslot,.slot').getAnimations().find(x => x.id === 'slide');      // v0.286.0: the whole place slides, so a Brave stays on its Spirit
    await Promise.resolve(); if (slide) seen.slide = Math.round(performance.now() - t0 + slide.effect.getTiming().delay);      // on the same clock as the marks, also on a busy machine
    await new Promise(res => setTimeout(res, 3000));
    return seen;
  });
  assert.ok(r['ae-a-die'] != null && r['ae-a-shard'] != null && r['ae-a-fly'] != null, JSON.stringify(r));
  // PF7.2 (owner 2026-11-13): the phone row closes the hole, so the other card slides in its own step after the destruction, before the cores travel
  assert.ok(r.slide != null && r['ae-a-die'] <= r.slide && r.slide < r['ae-a-fly'] && r['ae-a-die'] <= r['ae-a-shard'] && r['ae-a-shard'] < r['ae-a-fly'], JSON.stringify(r));
  assert.deepEqual(errors, []); await ctx.close();
});

test('PF8-f result screen: Rematch full width, Change Deck + Main Menu, one quiet extra; a tapped deck shows its cards (owner 2026-12-25)', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    BS.testSetup(); const G = BS.G; G.meta = { fmt: 'standard', you: 'A', cpu: 'B' }; G.winner = 'player'; G.over = true; BS.render();
    showGameOver(); await new Promise(res => setTimeout(res, 50));
    const B = [...document.querySelectorAll('#modal-actions .modal-btn')], w = b => Math.round(b.getBoundingClientRect().width);
    const out = { sec: B.filter(b => b.classList.contains('rs-sec')).map(b => b.textContent.trim()), main: w(B[0]), half: w(B[1]), last: w(B[3]) };
    document.querySelector('.rs-deck[data-v="dk-foe"]').click(); await new Promise(res => setTimeout(res, 50)); out.deck = document.getElementById('modal-card-title').textContent;
    return out;
  });
  await ctx.close();
  assert.ok(errors.length === 0, 'page errors: ' + errors.join(' | '));
  assert.deepEqual(r.sec, ['View Board']);
  assert.ok(r.main > r.half && r.last === r.main && /Opponent's deck/.test(r.deck), 'sizes: ' + JSON.stringify(r));
});

test('Active Effects shows the printed text of each continuous effect that holds at this level, not only its status (owner 2026-12-25)', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => {
    BS.testSetup(); const G = BS.G, P = G.p.player, id = Object.keys(BS.CARDS).find(k => BS.CARDS[k].name === 'War Feat: Occupation of the White Heaven Plain'), n = BS.mkInst(id), out = [];
    P.nexus = [n]; P.spirits = []; G.active = P.key; BS.setStep(5);
    for (const c of [0, BS.CARDS[id].levels[1].cores]) { n.cores = c; openFieldFx(); out.push([...document.querySelectorAll('#modal-card-desc .fxtx')].map(e => e.textContent)); out[out.length - 1].push([...document.querySelectorAll('#modal-card-desc .fxtag')].map(e => e.textContent).join()); BS.closeModal(null); }
    return out;
  });
  assert.equal(r[0].pop(), 'Always on'); assert.equal(r[1].pop(), 'Always on,Not active now', '(Your Main Step) during the Attack Step');
  assert.equal(r[0].length, 1); assert.match(r[0][0], /All your Cost 2\/4\/6\/8 "Topaz" family Spirits gain \+1000 BP/);
  assert.equal(r[1].length, 2); assert.match(r[1][1], /all your Cost 2 Spirits gain an extra Yellow symbol/);
  assert.deepEqual(errors, []); await ctx.close();
});
