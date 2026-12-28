// Owner review 2026-12-26 (v0.280.1): random deck in Online, CPU 1 vs CPU 2, the camera moves before the action, one slant for every button, a straight Key Card.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadPlaywright } from './lib/pw.mjs';
const PAGE = 'file://' + fileURLToPath(new URL('../../index.html', import.meta.url)).replace(/^(?=[A-Z]:)/, '/').replace(/\\/g, '/');
let browser;
before(async () => { const { chromium } = await loadPlaywright(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
async function open() {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto(PAGE); await page.waitForFunction(() => !!window.BS);
  return { page, errors };
}

test('the random legal deck can be chosen for an online match, on the Play page and in the online lobby', async () => {
  const { page, errors } = await open();
  const r = await page.evaluate(() => {
    BS.switchView('view-play'); const rb = document.getElementById('pl-rand'), o = {};
    for (const m of ['cpu', 'watch', 'online', 'puzzle']) { PLAY_MODE = m; renderLobby(); o[m] = !rb.hidden; }
    PLAY_MODE = 'online'; renderLobby(); rb.click(); o.on = BS.SETTINGS.randomDeck; o.line = document.getElementById('lobby-deck').textContent;
    onlineDeckLine(); o.lobby = document.getElementById('onl-rand').getAttribute('aria-pressed'); o.lobbyLine = document.getElementById('onl-deck').textContent;
    document.getElementById('onl-rand').click(); o.off = BS.SETTINGS.randomDeck; o.offLine = document.getElementById('onl-deck').textContent; return o;
  });
  assert.deepEqual([r.cpu, r.watch, r.online, r.puzzle], [true, true, true, false]);
  assert.equal(r.on, true); assert.match(r.line, /^Random deck/); assert.equal(r.lobby, 'true'); assert.match(r.lobbyLine, /^Random deck/);
  assert.equal(r.off, false); assert.doesNotMatch(r.offLine, /^Random deck/);
  assert.deepEqual(errors, []);
});

test('CPU vs CPU names both sides CPU 1 and CPU 2; a match against the CPU keeps its words', async () => {
  const { page, errors } = await open();
  const words = async o => page.evaluate(async o => { BS.startNewGame(o); await new Promise(r => setTimeout(r, 1500)); BS.render(); return [document.getElementById('app').innerText.toUpperCase(), BS.G.p.player.name, BS.G.p.opponent.name]; }, o);
  const w = await words({ watch: true }), c = await words({});
  assert.deepEqual(w.slice(1), ['CPU 1', 'CPU 2']);
  assert.match(w[0], /CPU 1 FIELD/); assert.match(w[0], /CPU 2 FIELD/); assert.match(w[0], /CPU [12]\s+TURN/); assert.doesNotMatch(w[0], /PLAYER|OPPONENT|YOUR /);
  assert.doesNotMatch(c[0], /CPU [12]\b/);
  assert.deepEqual(errors, []);
});

test('the row slides to a card that is out of view before its attack, block, change, destruction or effect plays; a card in view moves nothing', async () => {
  const { page, errors } = await open();
  const r = await page.evaluate(async () => {
    const wait = ms => new Promise(res => setTimeout(res, ms));
    Object.assign(BS.SETTINGS, { anim: 'full', speed: 'normal' }); BS.startNewGame({ watch: true }); await wait(1200); SESSION++;
    const id = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].effects || []).length && CARDS[k].levels[0].cores === 1), G = BS.G;
    const setup = async () => {
      G.attacker = G.blocker = null; for (const k of ['player', 'opponent']) { G.p[k].spirits = Array.from({ length: 6 }, () => Object.assign(BS.mkInst(id), { cores: 1 })); G.p[k].nexus = []; }
      closeModal(null); BS.SETTINGS.anim = 'off'; BS.render(); BS.SETTINGS.anim = 'full'; BS.render(); await wait(200);
      document.querySelectorAll('#app [data-scroll$="field"]').forEach(e => { e.scrollLeft = 0; }); document.getElementById('ae-fx').innerHTML = ''; document.getAnimations().filter(a => ['slide', 'in'].includes(a.id)).forEach(a => a.cancel()); BS.aeQueueReset();
    };
    const run = async (first, fn) => {
      cueTraceOn(true); BS.aeQueueReset(); fn(); const L = cueTraceLog(), s = L.find(c => c.g === 'slide'), a = L.find(c => first.test(c.g)), eff = document.querySelectorAll('.ae-eff').length; await wait(900);
      return { slide: !!s, after: !!s && !!a && a.start >= s.start + s.dur - 1, booked: !!a, effNow: eff, effLater: document.querySelectorAll('.ae-eff').length };
    };
    const o = {}, P = () => G.p.player.spirits, Q = () => G.p.opponent.spirits;
    await setup(); o.attack = await run(/^att/, () => { G.attacker = P()[5]; BS.render(); });
    o.block = await run(/^att/, () => { G.blocker = Q()[5]; BS.render(); });
    await setup(); o.change = await run(/^c\d/, () => { Q()[5].exhausted = true; BS.render(); });
    await setup(); o.gone = await run(/^d\d/, () => { Q().pop(); BS.render(); });
    await setup(); o.effect = await run(/^x/, () => webView({ type: 'effect', side: 'opponent', uid: Q()[5].uid, id, text: 'T', trg: 'ATTACKS' }));
    await setup(); o.near = await run(/^att/, () => { G.attacker = P()[0]; BS.render(); });
    return o;
  });
  for (const k of ['attack', 'block', 'change', 'gone']) assert.ok(r[k].slide && r[k].after, `${k}: ${JSON.stringify(r[k])}`);
  assert.deepEqual([r.effect.slide, r.effect.effNow, r.effect.effLater], [true, 0, 1], 'the effect panel waits for the slide');
  assert.deepEqual([r.near.slide, r.near.booked], [false, true], 'a card in view: no slide, the attack plays at once');
  assert.deepEqual(errors, []);
});

test('every slanted button leans the same 6 degrees on phone and in a dialog, and the Key Card picture is straight', async () => {
  const { page, errors } = await open();
  const r = await page.evaluate(async () => {
    const wait = ms => new Promise(res => setTimeout(res, ms)), bad = {}; let n = 0;
    const look = w => { for (const e of document.querySelectorAll('button,.btn,.chip,.seg,.tag,.sbox,.stat-pill')) {
      if (!e.offsetWidth || !e.offsetHeight || e.offsetHeight > 80) continue; const m = /^polygon\(([\d.]+)px 0/.exec(getComputedStyle(e).clipPath); if (!m || !/%/.test(getComputedStyle(e).clipPath) || getComputedStyle(e).clipPath.split(',').length !== 4) continue;
      n++; const d = Math.atan(m[1] / e.offsetHeight) * 180 / Math.PI; if (Math.abs(d - 6) > 1.7) bad[w + ' ' + (e.id || e.className)] = d.toFixed(1) + '/' + e.offsetHeight; } };
    for (const v of ['view-lobby', 'view-play', 'view-decks', 'view-deckbuilder', 'view-settings', 'view-profile']) { BS.switchView(v); await wait(150); look(v); }
    modal({ uiOnly: true, title: 'T', html: 'x', buttons: [{ label: 'OK', value: 1 }, { label: 'A long label that needs more than one line in a small dialog on a phone, so this button is high', value: 2 }] }); await wait(200); look('dialog'); closeModal(null);
    BS.startNewGame({ watch: true }); await wait(1200); look('battle'); const ring = [...document.querySelectorAll('.ae-tools button,.inline-next-btn')].filter(e => { e.focus({ focusVisible: true }); const c = getComputedStyle(e); return document.activeElement === e && (c.outlineStyle === 'none' || parseFloat(c.outlineOffset) > -2); }).map(e => e.className);
    const k = document.createElement('div'); k.className = 'ae-a-keycut'; k.innerHTML = '<i class="kc-art"></i>'; document.body.append(k); const art = getComputedStyle(k.firstChild).transform; k.remove();
    return { n, bad, art, ring };
  });
  assert.ok(r.n > 40, 'buttons were measured: ' + r.n); assert.deepEqual(r.bad, {}); assert.equal(r.art, 'none'); assert.deepEqual(r.ring, [], 'the keyboard ring lies inside the cut shape');
  assert.deepEqual(errors, []);
});
