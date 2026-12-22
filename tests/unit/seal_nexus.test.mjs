// I1 (Seal mechanic): the Constellation Seal Nexuses BS38-RV027 / RV029 / RV030, from their printed clauses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
/* a quiet board: the Nexus at Lv2, one Galaxian Spirit holding the Soul Core; the human prompt is answered with its first button */
const run = async body => {
  E.testSetup();
  E.bindHost({ name: 't', view() {}, log() {}, hold() { return null; }, async decide(seat, d) { if (d.kind === 'choice') return (d.buttons.find(b => !b.hidden && !b.dis) || {}).value; return d.uids && d.uids.length ? d.uids[0] : null; } });
  return JSON.parse(await E.__eval(`(async function(){
    const P = G.p.player, O = G.p.opponent;
    const fam = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && (CARDS[k].families || []).includes('Galaxian'));
    const plain = Object.keys(CARDS).find(k => CARDS[k].type === 'Spirit' && !(CARDS[k].families || []).some(f => f === 'Galaxian' || f === 'Astral Soul'));
    const put = (p, id, cores) => { const s = mkInst(id); s.cores = cores; p.spirits.push(s); return s; };
    const nexus = id => { const n = mkInst(id); n.cores = 3; P.nexus.push(n); return n; };
    P.reserve.soul = false; P.trashCores.soul = false;
    ${body} })()`));
};

test('Constellation Seal moves the Soul Core from a Galaxian Spirit to the Life, not from another Spirit', async () => {
  const r = await run(`const n = nexus('BS38-RV027'), s = put(P, plain, 3); s.soul = true;
    await fireFx(P, 'SUMMONED', n, {}); const before = !!P.lifeSoul; s.soul = false; const g = put(P, fam, 3); g.soul = true;
    await fireFx(P, 'SUMMONED', n, {}); return JSON.stringify([before, !!P.lifeSoul, !!g.soul]);`);
  assert.deepEqual(r, [false, true, false]);
});
test('BS38-RV027 gives +5000 BP only while sealed, in your Attack Step', async () => {
  const r = await run(`nexus('BS38-RV027'); const g = put(P, fam, 3); setStep(5); const a = bpOf(g); P.lifeSoul = true; return JSON.stringify([bpOf(g) - a]);`);
  assert.deepEqual(r, [5000]);
});
test('BS38-RV030 refreshes your Galaxian Spirits at your End Step when sealed, not when unsealed', async () => {
  const r = await run(`const n = nexus('BS38-RV030'), g = put(P, fam, 3); g.exhausted = true;
    await fireFx(P, 'END_STEP', n, {}); const a = g.exhausted; P.lifeSoul = true; await fireFx(P, 'END_STEP', n, {}); return JSON.stringify([a, g.exhausted]);`);
  assert.deepEqual(r, [true, false]);
});
