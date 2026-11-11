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
