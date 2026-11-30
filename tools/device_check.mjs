#!/usr/bin/env node
// Emulated phone and gamepad checks (Chromium, not a real device): no sideways scroll on phone widths, the gamepad buttons drive the match.
//   node tools/device_check.mjs            print the findings, exit 1 on a failed check
// A pass here does NOT mean "checked on a phone": touch feel, real browsers (Safari, Android Chrome), speed and a physical pad are not covered.
import { getBrowser, closeBrowser, PRODUCT_URL } from '../tests/unit/lib/game.mjs';

const PHONES = { '360x800': [360, 800], '390x844': [390, 844], '844x390 (landscape)': [844, 390] };
const SCREENS = {
  home: () => BS.switchView('view-lobby'),
  play: () => BS.switchView('view-play'),
  decks: () => BS.switchView('view-decks'),
  deckbuilder: () => BS.switchView('view-deckbuilder'),
  library: () => BS.switchView('view-library'),
  battle: () => BS.testSetup(),
};
export async function phoneChecks(b) {
  const out = [];
  for (const [vp, [width, height]] of Object.entries(PHONES)) for (const [name, act] of Object.entries(SCREENS)) {
    const ctx = await b.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
    await p.addInitScript('window.BS_FIXTURES = true');
    await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS); await p.evaluate(act); await p.waitForTimeout(400);
    const r = await p.evaluate(() => {
      const de = document.documentElement, vis = (e) => { const s = getComputedStyle(e), q = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && q.width > 0 && q.height > 0; };
      const small = [...document.querySelectorAll('button, [role=button], a[href]')].filter((e) => vis(e) && Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height) < 24).length;
      return { overflowX: de.scrollWidth - de.clientWidth, small };
    });
    out.push({ screen: name, vp, overflowX: r.overflowX, smallTargets: r.small, pageErrors: errs });
    await ctx.close();
  }
  return out;
}
export async function padChecks(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
  await p.addInitScript('window.BS_FIXTURES = true');
  await p.addInitScript(() => { window.__pad = { connected: true, index: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; });
  await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS && BS.testSetup);
  await p.evaluate(() => BS.testSetup()); await p.waitForTimeout(500);
  const press = async (i) => { await p.evaluate((k) => { window.__pad.buttons[k].pressed = true; }, i); await p.waitForTimeout(350); await p.evaluate((k) => { window.__pad.buttons[k].pressed = false; }, i); await p.waitForTimeout(250); };
  const r = {};
  await p.waitForTimeout(1200);
  r.hintChip = await p.evaluate(() => !!document.getElementById('pad-hint'));
  const step0 = await p.evaluate(() => BS.G.step); await press(0);
  r.aNext = (await p.evaluate(() => BS.G.step)) !== step0;                       // A = Next moves the step on
  await press(3);
  r.yLogOpens = await p.evaluate(() => document.getElementById('log-drawer').classList.contains('open'));   // Y = game log drawer
  await press(3);
  r.yLogCloses = await p.evaluate(() => !document.getElementById('log-drawer').classList.contains('open'));
  await p.evaluate(() => { window.__d = BS.io.decide('player', { kind: 'info', title: 'Pad check', html: 'x' }); }); await p.waitForTimeout(400);
  const open = await p.evaluate(() => !!document.querySelector('#action-modal.active'));
  const stepOpen = await p.evaluate(() => BS.G.step); await press(0);
  r.aIgnoredInDialog = (await p.evaluate(() => BS.G.step)) === stepOpen;                                      // negative: A does nothing while a dialog is open
  await press(1);
  r.bClosesDialog = open && !(await p.evaluate(() => !!document.querySelector('#action-modal.active')));      // B closes a dialog (negative: only when one is open)
  await press(9);
  r.startOptions = await p.evaluate(() => !document.getElementById('view-playmat').classList.contains('active') || !!document.querySelector('#action-modal.active'));
  await p.evaluate(() => { window.__pad.connected = false; }); await p.waitForTimeout(1300);
  r.hintGoneWhenDisconnected = await p.evaluate(() => !document.getElementById('pad-hint'));
  r.pageErrors = errs;
  await ctx.close();
  return r;
}
if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  const b = await getBrowser();
  const ph = await phoneChecks(b), pad = await padChecks(b);
  let bad = 0;
  for (const x of ph) { const f = x.overflowX > 0 || x.pageErrors.length; if (f) bad++; console.log(`${f ? 'FAIL' : 'ok  '} ${x.vp} ${x.screen}: sideways overflow ${x.overflowX}px, targets under 24px: ${x.smallTargets}${x.pageErrors.length ? ', page errors: ' + x.pageErrors.join(' | ') : ''}`); }
  for (const [k, v] of Object.entries(pad)) { if (k === 'pageErrors') { if (v.length) { bad++; console.log('FAIL pad page errors', v); } continue; } if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} gamepad ${k}`); }
  await closeBrowser(); process.exit(bad ? 1 : 0);
}
