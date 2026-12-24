// v0.134.0 U15: rank, daily missions, achievements and avatars, all derived from the saved match history.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

let ctx, page;
after(async () => { if (ctx) await ctx.close(); await closeBrowser(); });
const open = async (vp) => { ctx = await (await getBrowser()).newContext(vp); page = await ctx.newPage(); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS); };

test('PG1 rank follows the win count and shows the way to the next one', async () => {
  await open({ viewport: { width: 1366, height: 768 } });
  const r = await page.evaluate(() => [0, 2, 3, 24, 100, 400].map(w => { const k = BS.rankOf(w); return [k.name, k.left, k.pct]; }));
  assert.deepEqual(r, [['Rookie', 3, 0], ['Rookie', 1, 67], ['Apprentice', 7, 0], ['Adept', 1, 93], ['Legend', 0, 100], ['Legend', 0, 100]]);
});
test('PG2 daily missions: three per day, count only matches of today, rotate by day', async () => {
  const r = await page.evaluate(() => {
    const now = new Date(), old = now.getTime() - 3 * 864e5;
    const h = [{ t: now.getTime(), won: true, fmt: 'standard', turns: 6 }, { t: now.getTime(), won: false, fmt: 'eternal', turns: 12 }, { t: old, won: true, fmt: 'standard', turns: 5 }];
    const a = BS.dailyMissions(h, now), b = BS.dailyMissions(h, new Date(now.getTime() + 864e5));
    return { n: a.length, today: a.map(m => m.id + ':' + m.v), differs: a.map(m => m.id).join() !== b.map(m => m.id).join(), empty: BS.dailyMissions([], now).every(m => m.v === 0 && !m.done) };
  });
  assert.equal(r.n, 3); assert.equal(r.differs, true); assert.equal(r.empty, true);
  for (const s of r.today) { const [id, v] = s.split(':'); const want = { play2: 2, win1: 1, win2: 1, std: 1, fast: 1, eternal: 1 }[id]; assert.equal(Number(v), want, s); }
});
test('PG3 profile picture: an anime icon, frame and filter are stored and shown everywhere; a frame above the rank and an unknown icon are refused; old colours become the first icon', async () => {
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(x => setTimeout(x, ms)), out = {}; localStorage.setItem('bse.avatar.v1', 'blue');
    BS.switchView('view-profile'); out.first = BS.AVATAR; out.cards = BS.AVATARS.filter(a => !BS.CARDS[a[0]] || !/-X/.test(a[0])).length; document.querySelector('#pf-page [data-a="pf-avatars"]').click(); await w(100);
    const hit = v => document.querySelector(`#av-dlg [data-v="${v}"]`).click();
    BS.setAvatar('god'); BS.setAvatar('own'); BS.setAvatarLook('frame:prism'); BS.setAvatarLook('filter:x'); out.refused = [BS.AVATAR, BS.AV_LOOK]; out.locked = document.querySelectorAll('#av-dlg button:disabled').length;
    hit('BS09-X35'); hit('frame:silver'); hit('filter:mono');
    out.now = [BS.AVATAR, BS.AV_LOOK, localStorage.getItem('bse.avatar.v1'), localStorage.getItem('bse.avatar.look.v1')]; out.on = [...document.querySelectorAll('#av-dlg .on')].map(e => e.dataset.v);
    out.shown = [...document.querySelectorAll('.av-me, #pf-page .pav')].map(e => /fr-silver fl-mono/.test(e.className) && e.textContent === 'D'); BS.closeModal(null); out.ach = BS.ACHIEVEMENTS.length; return out;
  });
  assert.deepEqual([r.first, r.cards], ['BS01-X01', 0]); assert.deepEqual(r.refused, ['BS01-X01', 'theme|none']); assert.equal(r.locked, 4);
  assert.deepEqual(r.now, ['BS09-X35', 'silver|mono', 'BS09-X35', 'silver|mono']); assert.deepEqual(r.on, ['BS09-X35', 'frame:silver', 'filter:mono']);
  assert.deepEqual(r.shown, [true, true, true]); assert.ok(r.ach >= 5);
});
test('PG3b own picture: cut to a 256 px square, kept after a reload and after the card images are removed; a file that is no picture changes nothing', async () => {
  const r = await page.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 300; cv.getContext('2d').fillRect(0, 0, 600, 300); const pic = await new Promise(x => cv.toBlob(x));
    const bad = await BS.avatarUpload(new File(['x'], 'x.png', { type: 'image/png' })), before = BS.AVATAR, ok = await BS.avatarUpload(pic);
    const u = /url\("(.+?)"\)/.exec(document.querySelector('.av-me i').style.backgroundImage)[1], im = await createImageBitmap(await (await fetch(u)).blob()); await clearImages(); return { bad, before, ok, now: BS.AVATAR, size: [im.width, im.height] };
  });
  assert.deepEqual(r, { bad: false, before: 'BS09-X35', ok: true, now: 'own', size: [256, 256] });
  await page.reload(); await page.waitForFunction(() => window.BS && document.querySelector('.av-me i'), null, { timeout: 15000 });
  assert.match(await page.evaluate(() => BS.AVATAR + document.querySelector('.av-me i').style.backgroundImage), /^ownurl\("blob:/);
});
test('PG5 phone: match rows stay inside their card, long deck names are cut, the Replay button is inside', async () => {
  await ctx.close(); await open({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const r = await page.evaluate(() => {
    BS.HISTORY().push({ t: Date.now(), won: true, turns: 12, fmt: 'standard', you: 'A very long deck name that does not fit on a phone', cpu: 'Another very long name of an opponent deck', port: { v: 2, seed: 1 } }, { t: Date.now(), won: false, turns: 1, fmt: 'standard', you: 'B', cpu: 'C' });
    BS.switchView('view-profile'); const c = document.querySelector('#pf-page .mh'), b = c.parentElement.getBoundingClientRect();
    return { n: c.children.length, out: [...c.querySelectorAll('*')].filter(e => { const x = e.getBoundingClientRect(); return x.right > b.right || x.left < b.left; }).length, btn: c.querySelectorAll('[data-a="rv-watch"]').length, page: document.getElementById('pf-page').scrollWidth <= innerWidth };
  });
  assert.deepEqual(r, { n: 2, out: 0, btn: 1, page: true });
});
test('PG4 home shows today\'s missions; phone fits the width', async () => {
  const n = await page.evaluate(() => { BS.switchView('view-lobby'); return document.querySelectorAll('#home-missions .mission').length; });
  assert.equal(n, 3);
  await ctx.close(); await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.evaluate(() => BS.switchView('view-settings'));
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.equal(w[0], w[1]);
});
