// v0.277.0: the sound files (apps/web/audio) and the music director (13va-audio.js).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
const DIR = 'apps/web/audio/', src = readFileSync('apps/web/src/13va-audio.js', 'utf8'), FX = JSON.parse(src.match(/const SND_FX = (\[.*?\])/)[1].replace(/'/g, '"')).concat(src.match(/const SND_FX = [^\n]*\n\s*'(.*?)'\.split/)[1].split(' ')), EMPTY = JSON.parse(src.match(/const SND_EMPTY = (\[.*?\]);/)[1].replace(/'/g, '"')), TRACKS = ['lobby', 'battle', 'climax', 'rival', 'win', 'lose'].filter(x => !EMPTY.includes(x));
const files = readdirSync(DIR).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4));

test('SND1 every track and effect the game asks for has a file, no file is unused, and all together stay small', () => {
  assert.deepEqual([...files].sort(), [...FX, ...TRACKS].sort());
  const size = f => statSync(DIR + f + '.mp3').size, sum = files.reduce((a, f) => a + size(f), 0); assert.ok(sum < 6e6, String(sum)); for (const f of FX) assert.ok(size(f) > 500 && size(f) < 60000, f);
});
test('SND2 the credits name the source and the CC0 licence of every file; the lobby track is the owner\'s', () => {
  const c = readFileSync(DIR + 'CREDITS.md', 'utf8'); assert.match(c, /^\| lobby \| .*supplied by the project owner/m); for (const f of files) if (f !== 'lobby') assert.match(c, new RegExp('^\\| ' + f + ' \\|.*(opengameart\\.org|tools/make_sfx\\.py).*CC0', 'm'), f);
});
async function open() {
  const cx = await (await getBrowser()).newContext({ viewport: { width: 1000, height: 760 } }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await cx.route('**/audio/*.mp3', r => r.fulfill({ body: readFileSync(DIR + r.request().url().split('/').pop()), contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*' } })); await page.goto(GAME_URL); await page.waitForFunction(() => window.BS);
  await page.evaluate(() => { BS.closeModal(null); BS.SND.log = []; BS.SND.net = true; return 1; }); return { cx, page, errors };
}
test('SND3 browser: no sound before the first tap; the cues make their sounds; Off is silent', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), S = BS.SND, out = { before: !!S.ac }; BS.SETTINGS.sound = true; BS.SETTINGS.anim = 'full';
    const G = BS.testSetup(), id = t => Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === t && !BS.CARDS[i].token); BS.fxCueReset(); BS.render(); BS.aeQueueReset(); BS.sndStart(); BS.snd('hit'); out.early = S.log.slice(); for (const n of ['summon', 'nexus', 'hit']) await BS.sndGet(n); await w(120); S.log = [];
    const a = BS.mkInst(id('Spirit')); a.cores = 1; G.p.player.spirits.push(a); G.p.player.nexus.push(BS.mkInst(id('Nexus'))); BS.render(); await w(2500); out.enter = S.log.slice(); S.log = [];
    G.p.opponent.life--; BS.render(); await w(1200); out.life = S.log.slice(); S.log = [];
    BS.SETTINGS.sound = false; G.p.opponent.life--; BS.render(); await w(1200); out.off = S.log.slice(); return out;
  });
  assert.equal(r.before, false); assert.deepEqual(r.early, ['(hit)'], 'not ready yet = not played'); assert.ok(r.enter.some(n => /^(summon|tier\d)$/.test(n)) && r.enter.includes('nexus'), r.enter.join()); assert.ok(r.life.includes('hit'), r.life.join()); assert.deepEqual(r.off, []); assert.deepEqual(errors, []); await cx.close();
});
test('SND4 browser: lobby, battle from the loading page on, climax when a Key Card enters at 2 Life or less, battle again when it leaves the Field, the end piece; music Off stops it; the volume follows the slider', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), S = BS.SND, out = {}, cur = () => S.cur && S.cur.n; BS.SETTINGS.music = true; BS.SETTINGS.anim = 'full';
    BS.switchView('view-lobby'); BS.sndStart(); BS.musicTick(); out.lobby = cur();
    const gate = document.createElement('div'); gate.id = 'gate'; document.body.append(gate); BS.musicTick(); out.loading = cur(); gate.remove();
    const G = BS.testSetup(), id = Object.keys(BS.CARDS).find(i => BS.CARDS[i].type === 'Spirit' && !BS.CARDS[i].token); BS.switchView('view-playmat'); G.p.opponent.keySpirit = id; BS.fxCueReset(); BS.render(); BS.aeQueueReset(); BS.musicTick(); out.battle = cur();
    G.p.player.life = 3; const f0 = BS.mkInst(id); f0.cores = 1; G.p.opponent.spirits.push(f0); BS.render(); await w(6500); BS.musicTick(); out.early = cur(); G.p.player.life = 2; BS.render(); await w(2500); BS.musicTick(); out.stays = cur();
    G.p.opponent.spirits = []; BS.render(); await w(2500); BS.musicTick();
    const f = BS.mkInst(id); f.cores = 1; G.p.opponent.spirits.push(f); BS.render(); for (let i = 0; i < 60 && cur() !== null; i++) await w(50); out.breath = cur(); await w(1200); BS.musicTick(); out.climax = cur();
    G.p.opponent.spirits = []; BS.render(); BS.musicTick(); await w(3500); BS.musicTick(); out.gone = cur();
    const f2 = BS.mkInst(id); f2.cores = 1; G.p.opponent.spirits.push(f2); BS.render(); await w(6500); BS.musicTick(); out.again = cur();
    const v = document.getElementById('set-musicvol'); v.value = '10'; v.dispatchEvent(new Event('input', { bubbles: true })); out.vol = BS.SETTINGS.musicVol;
    G.over = true; G.winner = 'player'; BS.aeQueueReset(); BS.musicTick(); out.end = cur();
    const m = document.getElementById('set-music'); m.value = 'off'; m.dispatchEvent(new Event('change', { bubbles: true })); BS.musicTick(); out.off = [cur(), BS.SETTINGS.music]; return out;
  });
  assert.deepEqual(r, { lobby: 'lobby', loading: 'battle', battle: 'battle', early: 'battle', stays: 'battle', breath: null, climax: 'rival', gone: 'battle', again: 'rival', vol: 10, end: 'win', off: [null, false] }); assert.deepEqual(errors, []); await cx.close();
});
test('SND5 browser: battle and Key Card have no built-in track: silence, and Settings says so; an own file plays by the same rules', async () => {
  const { cx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), S = BS.SND, out = {}; BS.SETTINGS.music = true; BS.sndStart(); BS.testSetup(); BS.switchView('view-playmat'); BS.musicTick(); await w(200); out.cur = [S.cur.n, S.cur.src.length];
    BS.switchView('view-settings'); BS.sndSettings(); out.label = [...document.querySelectorAll('#set-own small')].map(x => x.textContent);
    const n = 8000, b = new DataView(new ArrayBuffer(44 + n * 2)), t = (o, x) => [...x].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, n * 2, true);
    BS.switchView('view-playmat'); await BS.sndOwn('battle', new Blob([b.buffer]), 'mine.wav'); BS.musicTick(); await w(100); out.own = [S.cur.n, S.cur.src.length, S.cur.src[0] && S.cur.src[0].loop]; return out;
  });
  assert.deepEqual(r, { cur: ['battle', 0], label: ['Built-in track', 'No track yet', 'No track yet'], own: ['battle', 1, true] }); assert.deepEqual(errors, []); await cx.close();
});
test('SND6 browser: every real press clicks once, on a button and (softer) beside it; a scripted click and Effects Off are silent (owner 2026-12-26)', async () => {
  const { cx, page, errors } = await open();
  await page.evaluate(async () => { BS.SETTINGS.sound = true; BS.SETTINGS.music = false; BS.sndStart(); for (let i = 0; i < 60 && !BS.SND.buf.tap; i++) await new Promise(r => setTimeout(r, 50)); BS.SND.log = []; });
  const taps = () => page.evaluate(() => { const n = BS.SND.log.filter(x => x === 'tap').length; BS.SND.log = []; return n; }), rest = () => page.waitForTimeout(150);
  await page.click('[data-nav="view-play"]:visible'); assert.equal(await taps(), 1, 'a button'); await rest();
  await page.click('#pl-speed [data-v="fast"]'); assert.equal(await taps(), 1, 'a chip'); await rest();
  await page.click('#view-play h2'); assert.equal(await taps(), 1, 'beside a button'); await rest();
  await page.evaluate(() => document.querySelector('[data-nav="view-lobby"]').click()); assert.equal(await taps(), 0, 'a scripted click'); await rest();
  await page.evaluate(() => { BS.SETTINGS.sound = false; }); await page.click('[data-nav="view-play"]:visible'); assert.equal(await taps(), 0, 'Effects Off');
  assert.deepEqual(errors, []); await cx.close();
});
test('SND7 browser: the lobby track is ready before the first press; where the browser keeps sound locked the opening ends with "Tap to start", and that press opens the lobby with its music (owner 2026-12-26)', async () => {
  const cx = await (await getBrowser()).newContext({ viewport: { width: 400, height: 800 } }), page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await cx.route('**/audio/*.mp3', r => r.fulfill({ path: DIR + r.request().url().split('/').pop(), contentType: 'audio/mpeg' }));
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    const R = AudioContext.prototype.resume, S = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get; let open = false;      // the lock of a real browser, the same on every machine
    Object.defineProperty(AudioContext.prototype, 'state', { get() { return open ? S.call(this) : 'suspended'; } }); AudioContext.prototype.resume = function () { open = true; return R.call(this); };
  });
  await page.goto(GAME_URL); await page.waitForSelector('#loader.tap', { timeout: 30000 });
  const a = await page.evaluate(() => [!!BS.SND.buf.lobby, BS.SND.cur, document.querySelector('#loader .lbl').textContent, !!document.querySelector('#cotd .cfw')]);
  assert.deepEqual(a, [true, null, 'Tap to start', true], 'track ready and silent, Home already filled');
  await page.mouse.click(200, 600);
  const b = await page.evaluate(() => [document.getElementById('loader').classList.contains('done'), BS.SND.cur && BS.SND.cur.n]); assert.deepEqual(b, [true, 'lobby']);
  await page.waitForFunction(() => BS.SND.cur.src.length === 1, null, { timeout: 2000 }); await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 3000 });
  assert.deepEqual(errors, []); await cx.close();
});
test('SND-M browser: every sound file is sound: no clipping, no hard cut at the end, and an effect is heard next to the others (measured; nobody listens in a test)', async () => {
  const { cx, page } = await open(), bad = [];
  for (let i = 0; i < files.length; i += 20) bad.push(...await page.evaluate(async list => (await Promise.all(list.map(async ([n, s]) => {
    const B = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), x = B.getChannelData(0), W = 2205, o = []; let pk = 0, clip = 0, loud = 0, end = 0;
    for (let i = 0, e = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; if (a >= .999) clip++; e += a * a; if (i % W === W - 1) { loud = Math.max(loud, Math.sqrt(e / W)); e = 0; } if (i > x.length - 176) end = Math.max(end, a); }
    if (clip > 3) o.push(n + ' clips'); if (end > pk * .05) o.push(n + ' is cut off'); if (loud * (SND_UP[n] || 1) < .04) o.push(n + ' is too quiet'); return o;
  }))).flat(), files.slice(i, i + 20).map(f => [f, readFileSync(DIR + f + '.mp3').toString('base64')])));
  assert.deepEqual(bad, []); await cx.close();
});
