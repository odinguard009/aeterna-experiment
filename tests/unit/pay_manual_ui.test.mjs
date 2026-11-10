// 2026-11-09 B3: the Manual payment dialog (two steps for a Spirit) in the real page, phone first then PC.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL, PRODUCT_URL } from './lib/game.mjs';

const SCREENS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1366, height: 768 } },
};
const ctxs = [];
after(async () => { for (const c of ctxs) await c.close(); await closeBrowser(); });

for (const screen of ['phone', 'pc']) {
  test(`PMU-1 ${screen}: Manual opens the pay dialog, then the place dialog; sizes fit; the engine uses the choice`, async () => {
    const ctx = await (await getBrowser()).newContext(SCREENS[screen]); ctxs.push(ctx);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
    await page.evaluate(() => {
      BS.testSetup(); const p = G.p.player; G.payMode = 'manual'; p.cpu = false;
      const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 1 && CARDS[k].levels[0].cores === 1 && !CARDS[k].tribute && !CARDS[k].legacy);
      window.__i = mkInst(sp); p.hand.push(window.__i); p.reserve.n = 5; p.reserve.soul = true; G.turnNo = 3;
      window.__r = 'open'; intentSummon(p, window.__i).then(v => { window.__r = v; });
    });
    const dlg = async () => { await page.waitForTimeout(700); return page.evaluate(() => {
      const box = document.querySelector('#action-modal .modal-box'), r = box.getBoundingClientRect();
      return { title: document.getElementById('modal-card-title').textContent.trim(), fits: r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, wide: document.documentElement.scrollWidth > innerWidth + 1,
        small: [...document.querySelectorAll('#action-modal button')].filter(b => b.offsetParent && (b.getBoundingClientRect().width < 36 || b.getBoundingClientRect().height < 36)).length };
    }); };
    await page.waitForSelector('#action-modal .modal-box', { state: 'visible' });
    await page.screenshot({ path: `build/shots/pay-${screen}-1.png` });
    const a = await dlg(); assert.match(a.title, /^Pay for/); assert.equal(a.wide, false); assert.deepEqual(a.fits, true, JSON.stringify(a)); assert.equal(a.small, 0, 'finger-sized buttons ' + JSON.stringify(a));
    await page.getByRole('button', { name: 'Auto' }).first().click();
    await page.getByRole('button', { name: /^Pay/ }).click();
    await page.waitForFunction(() => /Place cores/.test(document.getElementById('modal-card-title')?.textContent || ''));
    await page.screenshot({ path: `build/shots/pay-${screen}-2.png` });
    const b = await dlg(); assert.equal(b.wide, false); assert.deepEqual(b.fits, true, JSON.stringify(b));
    await page.getByRole('button', { name: 'Place' }).click();
    await page.waitForFunction(() => window.__r === true);
    assert.equal(await page.evaluate(() => G.p.player.spirits.includes(window.__i)), true);
    assert.deepEqual(errors, []);
  });
}

test('PMU-2 the Settings select sets and saves the payment mode, also mid-match', async () => {
  const ctx = await (await getBrowser()).newContext(SCREENS.phone); ctxs.push(ctx);
  const page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(() => {
    BS.testSetup(); G.sim = false; G.over = false; G.payMode = 'manual'; const el = document.getElementById('set-paypick'); const opts = [...el.options].map(o => o.value);
    el.value = 'auto'; el.dispatchEvent(new Event('change', { bubbles: true }));
    const a = [SETTINGS.payMode, G.payMode, JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /settings/i.test(k))) || '{}').payMode];
    el.value = 'manual'; el.dispatchEvent(new Event('change', { bubbles: true }));
    return { opts, a, b: [SETTINGS.payMode, G.payMode] };
  });
  assert.deepEqual(r.opts, ['manual', 'auto']);
  assert.deepEqual(r.a, ['auto', 'auto', 'auto']);
  assert.deepEqual(r.b, ['manual', 'manual']);
});

test('PMU-3 the Auto button pays even when the Reserve alone cannot (Soul Core), so Pay becomes available', async () => {
  const ctx = await (await getBrowser()).newContext(SCREENS.pc); ctxs.push(ctx);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const p = G.p.player; G.payMode = 'manual'; p.cpu = false; G.turnNo = 3;
    const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 1 && CARDS[k].levels[0].cores === 1 && !CARDS[k].tribute && !CARDS[k].legacy);
    const i = mkInst(sp); p.hand.push(i); p.reserve.n = 1; p.reserve.soul = true; intentSummon(p, i);
    await new Promise(res => setTimeout(res, 400));
    modalPress(modalBtns().findIndex(x => x.value === 'auto'));
    return { title: MODAL && MODAL.cfg.title, pay: modalBtns().find(x => x.value === 'ok') };
  });
  assert.ok(r.pay && !r.pay.dis, 'Pay is enabled after Auto');
  assert.deepEqual(errors, []);
});

for (const [fmt, url] of [['Standard', PRODUCT_URL], ['Eternal', GAME_URL]]) {
  test(`PMU-4 ${fmt}: the dialog opens prefilled with the full cost (Pay enabled)`, async () => {
    const ctx = await (await getBrowser()).newContext(SCREENS.phone); ctxs.push(ctx);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.goto(url); await page.waitForFunction(() => !!window.BS);
    const r = await page.evaluate(async () => {
      BS.testSetup(); const p = G.p.player; G.payMode = 'manual'; p.cpu = false; G.turnNo = 3; p.reserve.n = 6; p.reserve.soul = true;
      const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 2 && CARDS[k].levels[0].cores === 1 && !CARDS[k].tribute && !CARDS[k].legacy);
      const w = ms => new Promise(res => setTimeout(res, ms)), st = () => ({ title: MODAL && MODAL.cfg.title, pay: modalBtns().find(x => x.value === 'ok'), html: MODAL && MODAL.cfg.html });
      const i = mkInst(sp); p.hand.push(i); intentSummon(p, i); await w(500);
      const a = st(); modalPress(modalBtns().findIndex(x => x.value === 'dec:reserve')); await w(50);
      const dec = modalBtns().findIndex(x => x.value === 'dec:rsoul'), hasSoul = dec >= 0;
      const b = st(); closeModal(null); await w(300);
      return { a: { title: a.title, payOn: !!a.pay && !a.pay.dis, sel: /selected (\d+)\/2/.exec(a.html || '')[1] }, hasSoul, b: { payOn: !!b.pay && !b.pay.dis } };
    });
    assert.match(r.a.title, /^Pay for/); assert.equal(r.a.payOn, true, 'Pay enabled at open'); assert.equal(r.a.sel, '2');
    assert.deepEqual(errors, []);
  });
}

test('PMU-5 a cost of 0 skips the pay dialog; a cost above 0 opens it prefilled', async () => {
  const ctx = await (await getBrowser()).newContext(SCREENS.phone); ctxs.push(ctx);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(PRODUCT_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(async () => {
    BS.testSetup(); const p = G.p.player; G.payMode = 'manual'; p.cpu = false; p.reserve.n = 4;
    const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 2 && !CARDS[k].tribute && !CARDS[k].legacy);
    const w = ms => new Promise(res => setTimeout(res, ms));
    let done0 = false; webPayment(CARDS[sp], 0, 0).then(() => { done0 = true; }); await w(300);
    const open0 = !!MODAL && !done0; if (MODAL) closeModal(null);
    webPayment(CARDS[sp], 2, 0); await w(300);
    const open2 = !!MODAL; if (MODAL) closeModal(null); await w(100);
    return { done0, open0, open2 };
  });
  assert.equal(r.open0, false, 'cost 0 must not leave a pay dialog open'); assert.equal(r.open2, true);
  assert.deepEqual(errors, []);
});

test('PMU-6 the last Manual choice of a card kind is remembered and never holds the Soul Core', async () => {
  const ctx = await (await getBrowser()).newContext(SCREENS.phone); ctxs.push(ctx);
  const page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  await page.evaluate(() => {
    BS.testSetup(); const p = G.p.player; G.payMode = 'manual'; p.cpu = false;
    const sp = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].cost === 1 && CARDS[k].levels[0].cores === 1 && !CARDS[k].tribute && !CARDS[k].legacy);
    window.__i = mkInst(sp); p.hand.push(window.__i); p.reserve.n = 5; p.reserve.soul = true; G.turnNo = 3;
    for (const k in PAY_LAST) delete PAY_LAST[k];
    window.__r = 'open'; intentSummon(p, window.__i).then(v => { window.__r = v; });
  });
  await page.waitForSelector('#action-modal .modal-box', { state: 'visible' });
  await page.getByRole('button', { name: /^Pay/ }).click();
  await page.waitForFunction(() => /Place cores/.test(document.getElementById('modal-card-title')?.textContent || ''));
  await page.getByRole('button', { name: 'Place' }).click();
  await page.waitForFunction(() => window.__r === true);
  const m = await page.evaluate(() => PAY_LAST.Spirit);
  assert.ok(m && Object.keys(m).length > 0, 'memory saved');
  assert.equal(Object.values(m).reduce((a, b) => a + b, 0), 1);
  assert.ok(!('rsoul' in m));
});
