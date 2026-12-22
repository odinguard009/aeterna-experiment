// "(Once Per Turn)" on an end-of-battle refresh: without `once` it refreshed after every battle (endless attacks). Found by the ONCE clause audit, 2026-12-22.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ fixtures: true });
for (const id of ['26RBS02-012', '26RDB01-045'])
  test(`${id}: the end-of-battle refresh is offered once per turn`, async () => {
    E.testSetup(); let asked = 0;
    E.bindHost({ name: 't', view() {}, log() {}, hold() { return null; }, async decide(seat, d) {
      if (d.kind === 'choice') { asked++; return d.buttons[0].value; } return d.uids && d.uids.length ? d.uids[0] : null; } });
    await E.__eval(`(async function(){
      const P = G.p.player; P.cpu = false; const s = mkInst('${id}'); s.cores = 9; P.spirits.push(s);
      const t = mkInst('BSC31-043'); t.cores = 3; P.spirits.push(t);
      for (let i = 0; i < 2; i++) { t.exhausted = true; await fireFx(P, 'ALLY_BATTLE_END', s, { subject: s }); } })()`);
    assert.equal(asked, 1);
  });

// "(Once per Turn: Same Name)": the limit is shared by every copy, not one per card.
for (const id of ['BS63-021', 'BS68-004', 'BS71-023', 'BS71-054', 'BS73-TX02', 'BS74-005', 'BS75-X08'])
  test(`${id}: the once-per-turn limit is shared by name`, () => {
    E.testSetup();
    const r = JSON.parse(E.__eval(`(function(){ const es = (CARDS['${id}'].effects || []).filter(e => e.once); const P = G.p.player, a = mkInst('${id}'), b = mkInst('${id}');
      return JSON.stringify(es.map(e => { markUsed(P, a, 0, e); return usedThisTurn(P, b, 0, e); })); })()`));
    assert.ok(r.length && r.every(Boolean), JSON.stringify(r));
  });
