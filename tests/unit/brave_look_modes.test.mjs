// v0.284.0: the two looks of a Brave on the Field and the lit frame of a card whose mode is on (Over Counter, Rush, Seal, Advent, Double Drive)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';
after(closeBrowser);
async function board(fn, w = 1366, h = 768, mobile = false) {
  const ctx = await (await getBrowser()).newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS);
  const r = await page.evaluate(`(() => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; G.active = P.key; BS.setStep(4); document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-playmat'));
    const at = (id, cores, br, o) => { const i = Object.assign(BS.mkInst(id), { cores }, o || {}), L = (br || []).map(x => typeof x === 'string' ? BS.mkInst(x) : x); if (L.length) { i.brave = L[0]; if (L.length > 1) i.xb = L.slice(1); } P.spirits.push(i); return i; };
    const slot = f => document.querySelector('[data-v="player:spirit:' + f.uid + '"]').closest('.fslot'), box = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
    return (${fn})(); })()`);
  await ctx.close(); assert.deepEqual(errors, []); return r;
}
for (const [name, ...size] of [['PC', 1366, 768, false], ['phone', 412, 915, true]]) test(`BL01 ${name}: a Brave lies on its Spirit, shifted up; two lie left and right; the pile stays in its slot`, async () => {
  const r = await board(`() => { const a = at('BS60-007', 3, ['BS10-063']), b = at('BS60-029', 2, ['BS10-064', 'BS10-071']), c = at('BS35-001', 1); render();
    const pos = f => { const s = slot(f), S = box(s), h = box(s.querySelector('.tcg-card')), L = [...s.querySelectorAll('.bv-card')].map(box); return { n: L.length, above: L.every(x => x.t < h.t - 2 && x.b > h.t), inside: [h, ...L].every(x => x.l >= S.l - 3 && x.r <= S.r + 3 && x.t >= S.t - 3 && x.b <= S.b + 3), order: L.length < 2 || L[0].r <= L[1].l + 3 }; };
    return [pos(a), pos(b), slot(c).querySelectorAll('.bv-card, .bv-grp').length]; }`, ...size);
  assert.deepEqual(r, [{ n: 1, above: true, inside: true, order: true }, { n: 2, above: true, inside: true, order: true }, 0]);
});
test('BL02 an Imagine Brave with both sides combined is drawn once, between its hosts, and does not turn when one of them is exhausted', async () => {
  const r = await board(`() => { const im = BS.mkInst('BS38-CP03'), l = at('BS60-031', 2, [im], { braveSide: 'L' }); at('BS35-001', 1); const x = at('BS60-045', 1, [im], { braveSide: 'R', exhausted: true }); render();
    const c = document.querySelectorAll('#view-playmat .bv-card'), b = box(c[0]), L = box(slot(l).querySelector('.tcg-card')), R = box(slot(x).querySelector('.tcg-card')); return [c.length, L.l < b.l && b.l < R.l, b.b - b.t > b.r - b.l, P.spirits.indexOf(x)]; }`);
  assert.deepEqual(r, [1, true, true, 2]);
});
test('BL03 the exhausted pile turns as one; Settings > Brave cards: Strip shows one line per Brave instead', async () => {
  const r = await board(`() => { const a = at('BS60-029', 2, ['BS10-064', 'BS10-071'], { exhausted: true }); render(); const t = !!slot(a).querySelector('.bv-grp.turn'); const s = document.getElementById('set-bravelook'); s.value = 'strip'; s.dispatchEvent(new Event('change', { bubbles: true })); render(); return [t, slot(a).querySelectorAll('.bv-card').length, slot(a).querySelectorAll('.bv-strip').length, BS.SETTINGS.braveLook]; }`);
  assert.deepEqual(r, [true, 0, 2, 'strip']);
});
test('BL04 a card shows its mode only while the condition holds: Over Counter, Rush, Seal, Double Drive', async () => {
  const r = await board(`() => { const tags = f => { render(); return [...slot(f).querySelectorAll('.md-tags span')].map(x => x.textContent); }, find = q => Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && q(CARDS[k])), eff = (c, w) => (c.effects || []).some(e => JSON.stringify(e).includes(w));
    const plain = at(find(c => !(c.effects || []).length), 1), oc = at(find(c => c.overCount && (c.effects || []).some(e => e.oc)), 9), seal = at('SD47-001', 1), rush = at('BS22-033', 1), im = BS.mkInst('BS38-CP03'), gk = find(c => (c.families || []).includes('God-King') && !(c.effects || []).length) || find(c => (c.families || []).includes('God-King')), d1 = at(gk, 1, [im], { braveSide: 'L' });
    P.count = 0; P.lifeSoul = false; const no = [oc, seal, rush, d1].map(f => tags(f).length); P.count = 30; P.lifeSoul = true; P.reserve.soul = false; const px = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && CARDS[k].symbol === 'purple' && CARDS[k].symbols && !(CARDS[k].effects || []).length); at(px, 1); at(gk, 1, [im], { braveSide: 'R' });
    return { no, plain: tags(plain), oc: tags(oc).includes('OC'), seal: tags(seal), rush: tags(rush), dd: tags(d1).includes('DOUBLE'), frame: slot(seal).querySelector('.tcg-card').classList.contains('md') }; }`);
  assert.deepEqual(r, { no: [0, 0, 0, 0], plain: [], oc: true, seal: ['SEAL'], rush: ['RUSH'], dd: true, frame: true });
});
