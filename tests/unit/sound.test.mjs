// v0.275.0: the sound lab (13vb-synth.js) and the music director (13va-audio.js).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
const lab = new Function(readFileSync('apps/web/src/13vb-synth.js', 'utf8') + '\nreturn sndLab;')()(16000);      // half the rate: the same notes in half the time
const stat = b => { let p = 0, e = 0, dc = 0; for (const c of [b.L, b.R]) for (const v of c) { if (!Number.isFinite(v)) return { bad: true }; p = Math.max(p, Math.abs(v)); e += v * v; dc += v; } const n = b.L.length * 2; return { p, db: 10 * Math.log10(e / n), dc: dc / n, sec: b.L.length / b.rate }; };

test('SND1 every track is clean: no clipping, one loudness, a loop without a jump; the battle layer has the length of the battle track', () => {
  const T = Object.fromEntries(lab.tracks.map(n => [n, lab.track(n)]));
  for (const [n, b] of Object.entries(T)) {
    const s = stat(b); assert.ok(!s.bad && s.p < .95 && s.p > .4, n + ' peak ' + s.p); assert.ok(s.db > -18.5 && s.db < -12, n + ' level ' + s.db); assert.ok(Math.abs(s.dc) < .01, n + ' dc ' + s.dc);
    if (b.loop) { let big = 0; for (let i = 1; i < b.L.length; i++) big = Math.max(big, Math.abs(b.L[i] - b.L[i - 1])); assert.ok(Math.abs(b.L[0] - b.L[b.L.length - 1]) <= big, n + ' seam'); assert.ok(s.sec > 30, n); }
  }
  assert.equal(T.battle.L.length, T.drive.L.length);
});
test('SND2 every effect is short, audible and ends in silence', () => {
  for (const n of lab.effects) { const b = lab.fx(n), s = stat(b); assert.ok(!s.bad && s.p > .2 && s.p <= 1, n + ' peak ' + s.p); assert.ok(s.sec <= 6, n); assert.ok(Math.abs(b.L[b.L.length - 1]) < .01, n + ' end'); }
});
async function open() {
  const cx = await (await getBrowser()).newContext({ viewport: { width: 1000, height: 760 } }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SND.log = []; return 1; }); return { cx, page, errors };
}
test('SND3 browser: no sound before the first tap; the cues make their sounds; Off is silent', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), S = BS.SND, out = { before: !!S.ac }; BS.SETTINGS.sound = true; BS.SETTINGS.anim = 'full';
    const G = BS.testSetup(), id = t => Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === t && !BS.CARDS[i].token); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); BS.sndStart(); BS.snd('hit'); out.early = S.log.slice(); for (const n of ['summon', 'nexus', 'hit']) await BS.sndGet(n, true); await w(120); S.log = [];
    const a = BS.mkInst(id('Spirit')); a.cores = 1; G.p.player.spirits.push(a); G.p.player.nexus.push(BS.mkInst(id('Nexus'))); BS.render(); await w(2500); out.enter = S.log.slice(); S.log = [];
    G.p.opponent.life--; BS.render(); await w(1200); out.life = S.log.slice(); S.log = [];
    BS.SETTINGS.sound = false; G.p.opponent.life--; BS.render(); await w(1200); out.off = S.log.slice(); return out;
  });
  assert.equal(r.before, false); assert.deepEqual(r.early, ['(hit)'], 'not ready yet = not played'); assert.ok(r.enter.includes('summon') && r.enter.includes('nexus'), r.enter.join()); assert.ok(r.life.includes('hit'), r.life.join()); assert.deepEqual(r.off, []); assert.deepEqual(errors, []); await cx.close();
});
test('SND4 browser: lobby, battle, climax after a Key Card, the end piece; music Off stops it; the volume follows the slider', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), S = BS.SND, out = {}, cur = () => S.cur && S.cur.n; BS.SETTINGS.music = true; BS.SETTINGS.anim = 'full';
    BS.switchView('view-lobby'); BS.sndStart(); BS.musicTick(); out.lobby = cur();
    const G = BS.testSetup(), id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && !BS.CARDS[i].token); BS.switchView('view-playmat'); G.p.opponent.keySpirit = id; BS.fxCueReset(); BS.render(); BS.aeQueueReset(); BS.musicTick(); out.battle = cur();
    const f = BS.mkInst(id); f.cores = 1; G.p.opponent.spirits.push(f); BS.render(); for (let i = 0; i < 60 && cur() !== null; i++) await w(50); out.breath = cur(); await w(1200); BS.musicTick(); out.climax = cur();
    const v = document.getElementById('set-musicvol'); v.value = '10'; v.dispatchEvent(new Event('input', { bubbles: true })); out.vol = BS.SETTINGS.musicVol;
    G.over = true; G.winner = 'player'; BS.aeQueueReset(); BS.musicTick(); out.end = cur();
    const m = document.getElementById('set-music'); m.value = 'off'; m.dispatchEvent(new Event('change', { bubbles: true })); BS.musicTick(); out.off = [cur(), BS.SETTINGS.music]; return out;
  });
  assert.deepEqual(r, { lobby: 'lobby', battle: 'battle', breath: null, climax: 'rival', vol: 10, end: 'win', off: [null, false] }); assert.deepEqual(errors, []); await cx.close();
});
