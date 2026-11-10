// Visual regression (task F, 2026-11-10): 8 screens x 4 viewports vs tests/visual/baseline, tolerance diff, diff images in build/visual-diff.
//   node tools/visual_check.mjs            compare (exit 1 on any screen over tolerance or page error)
//   node tools/visual_check.mjs --update   rewrite the baselines (deliberate UI change only)
//   node tools/visual_check.mjs --only home,library
// Pixel diff runs in-page on canvas (no image library: npm is blocked). A pixel counts when any channel differs by > 24; a screen fails above 0.5% such pixels.
import { getBrowser, closeBrowser, PRODUCT_URL } from '../tests/unit/lib/game.mjs';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const UPDATE = process.argv.includes('--update'), oi = process.argv.indexOf('--only'), ONLY = oi > 0 ? process.argv[oi + 1].split(',') : null;
const BASE = 'tests/visual/baseline', DIFF = 'build/visual-diff', LIM = 0.005;
mkdirSync(BASE, { recursive: true }); mkdirSync(DIFF, { recursive: true });
const VP = { '360x800': [360, 800], '390x844': [390, 844], '768x1024': [768, 1024], '1366x768': [1366, 768] };
const SCREENS = {
  home: { act: () => BS.switchView('view-lobby') },
  play: { act: () => BS.switchView('view-play') },
  deck: { act: () => { BS.switchView('view-deckbuilder'); document.querySelector('[data-a="db-tab"][data-v="look"]')?.click(); } },
  library: { act: () => BS.switchView('view-library') },
  battle: { act: () => { BS.testSetup(); const ids = Object.keys(BS.CARDS).filter(k => BS.CARDS[k].type === 'Spirit' && !BS.CARDS[k].legacy).slice(0, 8); ['player', 'opponent'].forEach((k, j) => { const p = BS.G.p[k]; ids.slice(j * 4, j * 4 + 4).forEach(id => { const i = BS.mkInst(id); i.cores = 1; p.spirits.push(i); }); }); BS.render(); } },
  pay: { act: () => { BS.testSetup(); const p = BS.G.p.player; BS.G.payMode = 'manual'; p.cpu = false; const sp = Object.keys(BS.CARDS).find(k => BS.CARDS[k].type === 'Spirit' && BS.CARDS[k].cost === 1 && !BS.CARDS[k].tribute && !BS.CARDS[k].legacy); const i = BS.mkInst(sp); p.hand.push(i); p.reserve.n = 5; BS.G.turnNo = 3; BS.summon ? 0 : 0; BS.sendIntent && BS.sendIntent({ type: 'summon', uid: i.uid }); }, wait: () => !!document.querySelector('#action-modal .modal-box') },
  info: { act: () => { BS.switchView('view-card'); BS.openZoom ? 0 : 0; document.querySelector('[data-a="cp-open"]')?.click(); } },
  // result: opt-in (--only result): concede in a real game crashes headless Chromium ("Target crashed", same family as E23) - open, see docs/reports/test-speed-2026-11.md
  result: { act: () => { BS.startNewGame({ seed: 4501 }); }, wait: () => BS.G && BS.G.turnNo >= 1, then: 1, wait2: () => !!document.querySelector('#action-modal .modal-box') },
};
const b = await getBrowser(); let bad = 0, n = 0;
const cmp = await b.newPage();
const diff = async (a, c) => cmp.evaluate(async ([a, c]) => {
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
  const [x, y] = await Promise.all([load(a), load(c)]);
  if (x.width !== y.width || x.height !== y.height) return { ratio: 1, png: null };
  const px = i => { const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
  const A = px(x), B = px(y), O = new ImageData(x.width, x.height); let d = 0;
  for (let i = 0; i < A.data.length; i += 4) { const m = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > 24; if (m) d++; O.data.set(m ? [255, 0, 0, 255] : [A.data[i], A.data[i + 1], A.data[i + 2], 70], i); }
  const k = document.createElement('canvas'); k.width = x.width; k.height = x.height; k.getContext('2d').putImageData(O, 0, 0);
  return { ratio: d / (A.data.length / 4), png: k.toDataURL('image/png').split(',')[1] };
}, [a, c]);
for (const [name, s] of Object.entries(SCREENS)) {
  if (ONLY ? !ONLY.includes(name) : name === 'result') continue;
  for (const [vp, [width, height]] of Object.entries(VP)) {
    n++; const tag = `${name}-${vp}`, f = `${BASE}/${tag}.png`;
    const ctx = await b.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: 'reduce' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    try {
      await p.goto(PRODUCT_URL + (s.query || '')); await p.waitForFunction(() => !!window.BS);
      if (!s.then) await p.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
      await p.evaluate(s.act);
      if (s.wait) await p.waitForFunction(s.wait, null, { timeout: 120000, polling: 'raf' });
      if (s.then) { await p.waitForTimeout(800); await p.click('[data-a="leave"]'); await p.getByRole('button', { name: 'Concede', exact: true }).click(); await p.waitForFunction(s.wait2, null, { timeout: 30000 }); }
      await p.waitForTimeout(400);
      const shot = await p.screenshot({ type: 'png' });
      if (UPDATE || !existsSync(f)) { writeFileSync(f, shot); console.log(`${UPDATE ? 'updated' : 'NEW baseline'} ${tag}`); }
      else {
        const r = await diff(readFileSync(f).toString('base64'), shot.toString('base64'));
        if (r.ratio > LIM) { bad++; writeFileSync(`${DIFF}/${tag}.png`, Buffer.from(r.png || shot.toString('base64'), 'base64')); console.log(`DIFF ${tag} ${(r.ratio * 100).toFixed(2)}% -> ${DIFF}/${tag}.png`); }
      }
    } catch (e) { bad++; console.log(`ERR ${tag}: ${e.message.split('\n')[0]}`); }
    if (errs.length) { bad++; console.log(`PAGEERR ${tag}: ${errs.join(' | ')}`); }
    await ctx.close();
  }
}
await closeBrowser();
console.log(`[visual] ${n} screens, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
