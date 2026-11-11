// Lane K cards of the 2026-11 upgrade run, file 1 (Node only: sharedBoard from lib/node_board.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard } from './lib/node_board.mjs';

test('KU-001 BS75-CP05 Bijour-Joyaux: (When Manifests) locks non-Yellow cards for the opponent this turn only', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, C = BS.CARDS; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const col = k => (C[k].colors && C[k].colors.length ? C[k].colors : [C[k].symbol]);
    const ids = Object.keys(C).filter(k => !C[k].token && !C[k].summonIf && !C[k].magic);
    const red = ids.find(k => C[k].type === 'Spirit' && col(k).length === 1 && col(k)[0] === 'red'), yel = ids.find(k => C[k].type === 'Spirit' && col(k).length === 1 && col(k)[0] === 'yellow');
    O.reserve.n = 9; let m = null;
    for (const k of Object.keys(C)) { if (C[k].type !== 'Magic' || C[k].token || col(k).length !== 1 || col(k)[0] !== 'red') continue; const x = BS.mkInst(k); O.hand = [x]; if (BS.magicUsable(O, x, 'flash', true)) { m = x; break; } }
    const mag = [!!m && BS.magicUsable(O, m, 'flash', true)];
    const b = BS.mkInst('BS75-CP05'); b.cores = 1; P.spirits = [b];
    const before = [BS.summonOK(O, C[red]), BS.summonOK(O, C[yel])];
    await BS.fireFx(P, 'MANIFEST', b, { subject: b });
    const during = [BS.summonOK(O, C[red]), BS.summonOK(O, C[yel]), BS.summonOK(P, C[red])]; mag.push(BS.magicUsable(O, m, 'flash', true));
    G.turnNo++; mag.push(BS.magicUsable(O, m, 'flash', true));
    return { mag, partial: C['BS75-CP05'].partial, manifest: C['BS75-CP05'].manifest, before, during, after: [BS.summonOK(O, C[red]), BS.summonOK(O, C[yel])] }; })()`);
  assert.equal(r.partial, false, JSON.stringify(r)); assert.equal(r.manifest.counterGe, 8); assert.equal(r.manifest.ultra, true);
  assert.deepEqual(r.before, [true, true]); assert.deepEqual(r.during, [false, true, true], 'the opponent is locked out of the non-Yellow card only; the owner is not'); assert.deepEqual(r.after, [true, true]);
  assert.deepEqual(r.mag, [true, false, true], 'a Red Magic card is locked during that turn only');
});

test('KU-002 BS75-CP05 Bijour-Joyaux: the LV2 Flash makes an opposing Spirit 1000 BP for the turn, once per turn; later BP changes still count', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, C = BS.CARDS; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const big = Object.keys(C).find(k => C[k].type === 'Spirit' && !C[k].token && !(C[k].effects || []).length && C[k].levels[0].bp >= 5000);
    const b = BS.mkInst('BS75-CP05'); b.cores = 2; P.spirits = [b]; const t = BS.mkInst(big); t.cores = 1; O.spirits = [t]; const bp0 = BS.bpOf(t);
    const idx = C['BS75-CP05'].effects.findIndex(e => e.trigger === 'ACTIVATE');
    const lv1 = (() => { b.cores = 1; const x = BS.activatable(P, b, 'FLASH').length; b.cores = 2; return x; })();
    await BS.activateFx(P, b, idx); const bp1 = BS.bpOf(t); t.bpMod = (t.bpMod || 0) + 2000; const bp2 = BS.bpOf(t);
    const again = BS.activatable(P, b, 'FLASH').length;
    G.turnNo++; t.bpMod = 0; const bp3 = BS.bpOf(t);
    return { bp0, bp1, bp2, bp3, again, lv1 }; })()`);
  assert.ok(r.bp0 >= 5000, JSON.stringify(r)); assert.equal(r.bp1, 1000, JSON.stringify(r)); assert.equal(r.bp2, 3000, JSON.stringify(r)); assert.equal(r.bp3, r.bp0, JSON.stringify(r));
  assert.equal(r.again, 0, 'once per turn'); assert.equal(r.lv1, 0, 'the Flash needs LV2');
});

test('KU-003 sweep batch 1: BS05-008 (Destroyed: +5000 BP to your Spirits with two or more symbols only), BS02-013 (blocked: a core leaves the blocker); the five cards of the batch are complete', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent, C = BS.CARDS; P.cpu = O.cpu = true; G.active = P.key; G.step = 5; G.fxBy = P.key;
    const plain = n => Object.keys(C).find(k => C[k].type === 'Spirit' && !C[k].token && !(C[k].effects || []).length && (C[k].symbols || 0) === n && C[k].levels[0].cores === 1);
    const d = BS.mkInst('BS05-008'); d.cores = 1; const s1 = BS.mkInst(plain(1)); s1.cores = 1; const s2 = BS.mkInst(plain(2)); s2.cores = 1; P.spirits = [s1, s2];
    const b1 = BS.bpOf(s1), b2 = BS.bpOf(s2); d.lostLv = 0; P.trash.push(d); await BS.fireFx(P, 'DESTROYED', d, { subject: d });
    const a = { one: BS.bpOf(s1) - b1, two: BS.bpOf(s2) - b2 };
    BS.testSetup(); const G2 = BS.G, P2 = G2.p.player, O2 = G2.p.opponent; P2.cpu = O2.cpu = true; G2.active = P2.key; G2.step = 5; G2.fxBy = P2.key;
    const o = BS.mkInst('BS02-013'); o.cores = 3; P2.spirits = [o]; const blk = BS.mkInst(plain(1)); blk.cores = 2; O2.spirits = [blk]; G2.attacker = o; G2.blocker = blk; const r0 = O2.reserve.n;
    await BS.fireFx(P2, 'ALLY_BLOCKED', o, { attacker: o, blocker: blk, subject: o });
    const bl = { cores: blk.cores, reserve: O2.reserve.n - r0 };
    const nx = col => Object.keys(C).find(k => C[k].type === 'Nexus' && !C[k].token && !(C[k].effects || []).length && (C[k].colors && C[k].colors.length ? C[k].colors : [C[k].symbol]).join() === col);
    BS.testSetup(); const G3 = BS.G, P3 = G3.p.player; const f = BS.mkInst('BS10-053'); f.cores = 1; P3.spirits = [f]; const nb = BS.mkInst(nx('blue')), nr = BS.mkInst(nx('red')); P3.nexus = [nb, nr];
   
    return { a, bl, part: ['BS05-008', 'BS02-013', 'BS10-053', 'BS10-016', 'BS02-006'].map(k => C[k].partial), nexus: [!!nb, !!nr] }; })()`);
  assert.deepEqual(r.part, [false, false, false, false, false]);
  assert.deepEqual(r.a, { one: 0, two: 5000 }, JSON.stringify(r)); assert.deepEqual(r.bl, { cores: 1, reserve: 1 }, JSON.stringify(r));
});
