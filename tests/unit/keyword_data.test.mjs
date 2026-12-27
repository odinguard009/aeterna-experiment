// A card marked complete that prints a keyword the engine reads from data must carry that data (v0.259.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../packages/engine/headless.mjs';

const E = loadEngine({ format: 'eternal', fixtures: true });
test('complete cards carry High Speed, Awaken and Mani data when their text prints them', async () => {
  E.testSetup();
  const bad = JSON.parse(await E.__eval(`(() => { const out = [];
    for (const id of Object.keys(CARDS)) { const c = CARDS[id]; if (!c || c.partial) continue; const t = c.desc || '', acts = JSON.stringify([c.effects, c.magic, c.burst]);
      if (/(^|\\n)\\s*Flash\\s*-\\s*High Speed/.test(t) && !c.highSpeed && !(c.effects || []).some(e => e.trigger === 'ACTIVATE' && e.zone === 'hand' && JSON.stringify(e.actions).includes('SUMMON_THIS'))) out.push(id + ' highSpeed');
      if (/(^|\\n)(\\[LV[^\\n]*?)?\\s*Flash\\s*-\\s*Awaken\\b/.test(t) && !acts.includes('AWAKEN')) out.push(id + ' awaken');
      if (/(^|\\n)\\s*Flash\\s*-\\s*\\{\\{Mani\\|/.test(t) && !c.manifest) out.push(id + ' manifest'); }
    return JSON.stringify(out); })()`));
  assert.deepEqual(bad, []);
});
