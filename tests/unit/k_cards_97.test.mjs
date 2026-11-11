// Lane K cards, batch 97 (schema 584): BS75-CP05 OPP_NO_NONCOLOR, BP_BECOME, USE_FLASH_TRASH.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sharedBoard, closeBrowser } from './lib/node_board.mjs';

after(async () => { await closeBrowser(); });

test('K-1189 BS75-CP05 Manifest lock on non-Yellow cards, BP becomes 1000, Flash from the Trash (BS73-081)', async () => {
  const { page } = await sharedBoard();
  const r = await page.evaluate(`(async () => { BS.testSetup(); const G = BS.G, P = G.p.player, O = G.p.opponent; P.cpu = O.cpu = true; G.active = P.key; G.step = 5;
    const mk = (id, n) => { const s = BS.mkInst(id); s.cores = n; return s; }; const out = {};
    const cp = mk('BS75-CP05', 3); P.spirits = [cp];
    const nonY = Object.values(BS.CARDS).find(c => c.type === 'Spirit' && c.cost <= 2 && !BS.fxMatch(c, { color: 'yellow' }));
    const yel = Object.values(BS.CARDS).find(c => c.type === 'Spirit' && c.cost <= 2 && BS.fxMatch(c, { color: 'yellow' }));
    O.reserve.n = 10; const a = BS.mkInst(nonY.id), b = BS.mkInst(yel.id); O.hand = [a, b];
    out.before = BS.canPlayCard(O, a); out.beforeY = BS.canPlayCard(O, b); out.ycost = [yel.id, yel.cost, yel.color, yel.colors];
    await BS.fireFx(P, 'MANIFEST', cp);
    out.nonYellow = BS.canPlayCard(O, a); out.yellow = BS.canPlayCard(O, b);
    const t = mk(nonY.id, 2); O.spirits = [t]; const m = BS.mkInst('BS73-081'); P.trash = [m]; const bp0 = BS.bpOf(t);
    await BS.fireFx(P, 'ACTIVATE', cp, {});
    out.bp = BS.bpOf(t); out.bp0 = bp0; out.m = P.trash.includes(m);
    BS.testSetup(); const G2 = BS.G, P2 = G2.p.player, O2 = G2.p.opponent; P2.cpu = O2.cpu = true; G2.active = P2.key; G2.step = 5;
    const cp2 = mk('BS75-CP05', 3); P2.spirits = [cp2]; const t2 = mk(nonY.id, 2); O2.spirits = [t2]; P2.trash = []; await BS.fireFx(P2, 'ACTIVATE', cp2, {}); out.bp1000 = BS.bpOf(t2);
    out.ok = BS.CARDS['BS75-CP05'].fxComplete !== false && !!BS.CARDS['BS75-CP05'].manifest; return out; })()`);
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.before, true, JSON.stringify(r));
  assert.equal(r.nonYellow, false, JSON.stringify(r)); assert.equal(r.yellow, true, JSON.stringify(r));
  assert.equal(r.bp, 0, JSON.stringify(r)); assert.equal(r.m, true, JSON.stringify(r)); assert.equal(r.bp1000, 1000, JSON.stringify(r));
});
